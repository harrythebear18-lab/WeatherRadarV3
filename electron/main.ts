import { app, BrowserWindow, ipcMain, session } from 'electron';
import { join } from 'path';
import * as fs from 'fs';
import * as path from 'path';
import { ClimateMonitor } from './climateMonitor';
import { ClimateAlert, IntegrityUpdate } from './climateTypes';
import { PredictionEngine } from './predictionEngine';
import { PredictionUpdate } from './predictionTypes';
import { GridMonitor } from './grid/gridMonitor';
import { GridMonitorUpdate } from './grid/gridMonitor';
import { GridAlert, GridIntegrityUpdate, MonitorSettings } from './grid/gridTypes';
import { stormsToWeatherEvents, lightningToWeatherEvents } from './grid/weatherGridInfluence';
import { generateSeismicGridAlerts } from './grid/seismicGridInfluence';
import { generateSpaceWeatherGridAlerts } from './grid/spaceWeatherGridInfluence';
import { generateWeatherAircraftAlerts } from './grid/weatherAircraftInfluence';
import { Storm, LightningStrike } from './climateTypes';
import { AircraftFetcher } from './weatherFetcher';
import { WeatherHttpServer } from './weatherHttpServer';
import { GeoIPService } from './network/geoip';
import { NetworkMonitor } from './network/networkMonitor';
import { VPNDetector } from './network/vpnDetector';
import { SpeedTestService } from './network/speedTest';
import { DNSTestService } from './network/dnsTest';
import { NotificationService } from './network/notificationService';
import { MonitorUpdate, VPNStatus, NetworkConnection, TrafficDataPoint, ConnectionAlert, NetworkHealth, OutageEvent, UserConfig, SpeedTestResult, DNSTestResult, BandwidthUsage, ConnectionQuality, TracerouteHop } from './network/networkTypes';

let mainWindow: BrowserWindow | null = null;
let climateMonitor: ClimateMonitor | null = null;
let predictionEngine: PredictionEngine | null = null;
let gridMonitor: GridMonitor | null = null;
let networkMonitor: NetworkMonitor | null = null;
let geoIP: GeoIPService | null = null;
let vpnDetector: VPNDetector | null = null;
let speedTestService: SpeedTestService | null = null;
let dnsTestService: DNSTestService | null = null;
let notificationService: NotificationService | null = null;
let weatherHttpServer: WeatherHttpServer | null = null;

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1400,
    height: 900,
    minWidth: 900,
    minHeight: 600,
    backgroundColor: '#0a0e17',
    title: 'Unified Weather & Climate Tracker',
    autoHideMenuBar: true,
    webPreferences: {
      preload: join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  const isDev = !app.isPackaged;
  if (isDev) {
    mainWindow.loadURL('http://localhost:5173');
    mainWindow.webContents.openDevTools({ mode: 'detach' });
  } else {
    mainWindow.loadFile(join(__dirname, '..', 'dist-renderer', 'index.html'));
  }

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

function sendToRenderer(channel: string, data: any) {
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send(channel, data);
  }
}

async function sendNetVPNStatus() {
  if (!mainWindow || mainWindow.isDestroyed() || !vpnDetector) return;
  try {
    const status = await vpnDetector.detect();
    sendToRenderer('net:vpn', status);
    if (status.publicIPGeo) {
      sendToRenderer('net:userLocation', status.publicIPGeo);
    }
  } catch (e) {
    console.error('VPN detection error:', e);
  }
}

// Input validation for network IPC
function validateProcessName(name: unknown): boolean {
  if (typeof name !== 'string') return false;
  return /^[a-zA-Z0-9._\-\s]+$/.test(name) && name.length > 0 && name.length <= 256;
}
function validateMinutes(minutes: unknown): boolean {
  if (typeof minutes !== 'number') return false;
  return minutes >= 0 && minutes <= 1440;
}
function validateIP(ip: unknown): boolean {
  if (typeof ip !== 'string') return false;
  return /^(?:(?:25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)\.){3}(?:25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)$/.test(ip);
}

app.whenReady().then(() => {
  session.defaultSession.webRequest.onHeadersReceived((details, callback) => {
    callback({
      responseHeaders: {
        ...details.responseHeaders,
        'Content-Security-Policy': [
          "default-src 'self'; " +
          "script-src 'self' 'unsafe-inline' 'unsafe-eval'; " +
          "style-src 'self' 'unsafe-inline' https:; " +
          "img-src 'self' data: https:; " +
          "connect-src 'self' https: wss://*.blitzortung.org wss://ws1.blitzortung.org wss://ws7.blitzortung.org wss://ws8.blitzortung.org; " +
          "font-src 'self' data: https:; " +
          "frame-src https:; " +
          "media-src https:;"
        ],
      },
    });
  });

  createWindow();

  // Start the ClimateMonitor — fetches NDBC, ARGO, METAR, CO2, vessels, storms, lightning
  // and runs the full 4-layer verification system directly in this process
  climateMonitor = new ClimateMonitor(
    (stations, measurements, stats) => {
      sendToRenderer('climate:update', { stations, measurements, stats, timestamp: Date.now() });
    },
    (traffic) => {
      sendToRenderer('climate:traffic', traffic);
    },
    (alert: ClimateAlert) => {
      sendToRenderer('climate:alert', alert);
    },
    (update: IntegrityUpdate) => {
      sendToRenderer('climate:integrity', update);
    }
  );
  climateMonitor.start();

  // Start the Weather HTTP Server — exposes weather data to external consumers
  // (e.g. HyperForge engine via weather_bridge.exe). Runs on localhost:7777.
  weatherHttpServer = new WeatherHttpServer(climateMonitor);
  weatherHttpServer.start(7777).catch(err => {
    console.error('[Main] Weather HTTP server failed to start:', err.message);
    weatherHttpServer = null;
  });

  // Start the Prediction Engine — runs radar nowcast, storm track, climate anomaly, and sensor failure predictions
  predictionEngine = new PredictionEngine((update: PredictionUpdate) => {
    sendToRenderer('prediction:update', update);
  });
  climateMonitor.setPredictionEngine(predictionEngine);
  predictionEngine.start();

  // Start the GridMonitor — fetches power grid, data center, and AI center assets
  // and runs the 4-layer grid verification system (asset/dataFlow/results/heuristic)
  gridMonitor = new GridMonitor({ fetchIntervalMs: 10000 });
  gridMonitor.on('gridUpdate', (update: GridMonitorUpdate) => {
    sendToRenderer('grid:update', {
      ...update,
      measurements: Array.from(update.measurements.entries()),
    });
  });
  gridMonitor.on('integrityUpdate', (update: GridIntegrityUpdate) => {
    sendToRenderer('grid:integrity', {
      ...update,
      assetHealth: Array.from(update.assetHealth.entries()),
    });
  });
  gridMonitor.on('trafficUpdate', (data: any) => {
    sendToRenderer('grid:traffic', data);
  });
  gridMonitor.on('alert', (alert: GridAlert) => {
    sendToRenderer('grid:alert', alert);
  });
  gridMonitor.on('settingsUpdate', (settings: MonitorSettings) => {
    sendToRenderer('grid:settings', settings);
  });
  gridMonitor.start();

  // Cross-domain influence: periodically feed weather events (storms, lightning)
  // from ClimateMonitor into GridMonitor so it can generate weather-correlated
  // grid risk alerts for assets near hazardous weather.
  // Also feeds seismic events, space weather, and generates aircraft weather alerts.
  const crossDomainTimer = setInterval(() => {
    if (!gridMonitor || !climateMonitor) return;
    const storms = climateMonitor.getStorms();
    const lightning = climateMonitor.getLightning();
    const events = [
      ...stormsToWeatherEvents(storms),
      ...lightningToWeatherEvents(lightning),
    ];
    if (events.length > 0) {
      gridMonitor.setWeatherEvents(events);
    }

    // Seismic → Grid alerts
    const earthquakes = climateMonitor.getEarthquakes();
    if (earthquakes.length > 0) {
      const seismicAlerts = generateSeismicGridAlerts(earthquakes, gridMonitor.getAssets());
      for (const alert of seismicAlerts) {
        gridMonitor.emit('alert', alert);
      }
    }

    // Space weather → Grid alerts
    const spaceWx = climateMonitor.getSpaceWeather();
    if (spaceWx) {
      const spaceWxAlerts = generateSpaceWeatherGridAlerts(spaceWx, gridMonitor.getAssets());
      for (const alert of spaceWxAlerts) {
        gridMonitor.emit('alert', alert);
      }
    }

    // Weather → Aircraft alerts
    const aircraft = climateMonitor.getAircraft();
    if (events.length > 0 && aircraft.length > 0) {
      const aircraftAlerts = generateWeatherAircraftAlerts(events, aircraft);
      if (aircraftAlerts.length > 0) {
        sendToRenderer('aircraft:weather-alerts', aircraftAlerts);
      }
    }
  }, 60_000); // every 60s

  // Start the NetworkMonitor — monitors active TCP/UDP connections, GeoIP lookups,
  // VPN detection, network health, outages, bandwidth, and quality
  geoIP = new GeoIPService();
  vpnDetector = new VPNDetector(geoIP);
  speedTestService = new SpeedTestService();
  dnsTestService = new DNSTestService();
  notificationService = new NotificationService();

  networkMonitor = new NetworkMonitor(
    geoIP,
    (connections: NetworkConnection[]) => {
      if (!mainWindow || mainWindow.isDestroyed()) return;
      const stats = networkMonitor!.getStats(connections);
      const update: MonitorUpdate = {
        connections,
        stats,
        myLocation: null,
        pendingGeoLookups: geoIP!.getPendingCount(),
        timestamp: Date.now(),
      };
      sendToRenderer('net:update', update);
    },
    (dataPoint: TrafficDataPoint) => {
      sendToRenderer('net:traffic', dataPoint);
    },
    (alert: ConnectionAlert) => {
      sendToRenderer('net:alert', alert);
    },
    (health: NetworkHealth) => {
      sendToRenderer('net:health', health);
    },
    (outage: OutageEvent) => {
      sendToRenderer('net:outage', outage);
    }
  );
  networkMonitor.start();

  // Initial VPN detection
  sendNetVPNStatus();
  // Periodic VPN refresh (every 30s)
  setInterval(() => sendNetVPNStatus(), 30000);

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on('window-all-closed', () => {
  if (climateMonitor) {
    climateMonitor.stop();
    climateMonitor = null;
  }
  if (predictionEngine) {
    predictionEngine.stop();
    predictionEngine = null;
  }
  if (gridMonitor) {
    gridMonitor.stop();
    gridMonitor = null;
  }
  if (networkMonitor) {
    networkMonitor.stop();
    networkMonitor = null;
  }
  if (weatherHttpServer) {
    weatherHttpServer.stop();
    weatherHttpServer = null;
  }
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

ipcMain.handle('get-app-version', () => app.getVersion());

// Climate monitor control IPC
ipcMain.handle('climate:whitelist', (_e, stationId: string) => {
  climateMonitor?.whitelistStation(stationId);
});

ipcMain.handle('climate:unwhitelist', (_e, stationId: string) => {
  climateMonitor?.unwhitelistStation(stationId);
});

ipcMain.handle('climate:snooze', (_e, ms: number) => {
  climateMonitor?.setSnooze(ms);
});

ipcMain.handle('climate:get-snooze', () => {
  return climateMonitor?.isSnoozed() ?? false;
});

// Viewport bounds — renderer sends current map viewport so backend can cull
// vessels/aircraft to only what's visible (reduces IPC payload dramatically)
ipcMain.on('climate:set-viewport', (_e, bounds: { n: number; s: number; e: number; w: number } | null) => {
  climateMonitor?.setViewportBounds(bounds);
});

// Aircraft metadata (on-demand, cached in backend)
ipcMain.handle('aircraft:metadata', async (_e, icao24: string) => {
  return await AircraftFetcher.fetchMetadata(icao24);
});

// Aircraft flight track (on-demand trajectory)
ipcMain.handle('aircraft:track', async (_e, icao24: string) => {
  return await AircraftFetcher.fetchTrack(icao24);
});

// Windy Webcams API proxy — bypasses CORS by fetching from main process
ipcMain.handle('windy:fetch', async (_e, url: string, apiKey: string) => {
  try {
    const res = await fetch(url, {
      headers: { 'x-windy-api-key': apiKey },
    });
    const text = await res.text();
    return { ok: res.ok, status: res.status, body: text };
  } catch (err: any) {
    return { ok: false, status: 0, body: err?.message || 'fetch failed' };
  }
});

// Grid monitor control IPC
ipcMain.handle('grid:whitelist', (_e, assetId: string) => {
  gridMonitor?.whitelistAsset(assetId);
});

ipcMain.handle('grid:unwhitelist', (_e, assetId: string) => {
  gridMonitor?.unwhitelistAsset(assetId);
});

ipcMain.handle('grid:get-whitelist', () => {
  return gridMonitor?.getWhitelist() ?? [];
});

ipcMain.handle('grid:snooze', (_e, minutes: number) => {
  gridMonitor?.snoozeAlerts(minutes);
});

ipcMain.handle('grid:get-snooze', () => {
  return gridMonitor?.isSnoozed() ?? false;
});

ipcMain.handle('grid:get-settings', () => {
  return gridMonitor?.getSettings() ?? null;
});

ipcMain.handle('grid:update-settings', (_e, partial: Partial<MonitorSettings>) => {
  gridMonitor?.updateSettings(partial);
});

// Cross-domain influence toggle
ipcMain.handle('grid:set-cross-domain', (_e, enabled: boolean) => {
  gridMonitor?.setCrossDomainEnabled(enabled);
});

ipcMain.handle('grid:get-cross-domain', () => {
  return gridMonitor?.isCrossDomainEnabled() ?? false;
});

// ─── Network IPC handlers ───
ipcMain.handle('net:vpn:refresh', async () => {
  if (!vpnDetector) return null;
  const status = await vpnDetector.detect();
  if (status.publicIPGeo) sendToRenderer('net:userLocation', status.publicIPGeo);
  return status;
});

ipcMain.handle('net:geoip:lookup', async (_e, ip: string) => {
  if (!validateIP(ip) || !geoIP) return null;
  return geoIP.lookup(ip);
});

ipcMain.handle('net:geoip:clearCache', async () => {
  geoIP?.clearCache();
});

ipcMain.handle('net:alerts:whitelist', async (_e, processName: string) => {
  if (!validateProcessName(processName)) return;
  networkMonitor?.whitelistProcess(processName);
});

ipcMain.handle('net:alerts:unwhitelist', async (_e, processName: string) => {
  if (!validateProcessName(processName)) return;
  networkMonitor?.unwhitelistProcess(processName);
});

ipcMain.handle('net:alerts:getWhitelist', async () => {
  return networkMonitor?.getWhitelistedProcesses() ?? [];
});

ipcMain.handle('net:alerts:snooze', async (_e, minutes: number) => {
  if (!validateMinutes(minutes)) return;
  networkMonitor?.setSnooze(minutes * 60 * 1000);
});

ipcMain.handle('net:alerts:isSnoozed', async () => {
  return networkMonitor?.isSnoozed() ?? false;
});

ipcMain.handle('net:health:getCurrent', async () => {
  return networkMonitor?.getNetworkHealth() ?? null;
});

ipcMain.handle('net:health:getOutageHistory', async () => {
  return networkMonitor?.getOutageHistory() ?? [];
});

ipcMain.handle('net:health:getActiveOutage', async () => {
  return networkMonitor?.getActiveOutage() ?? null;
});

ipcMain.handle('net:config:save', async (_e, config: UserConfig) => {
  try {
    const configPath = path.join(app.getPath('userData'), 'net-user-config.json');
    fs.writeFileSync(configPath, JSON.stringify(config, null, 2), 'utf-8');
    if (networkMonitor) {
      const fd = networkMonitor.getFaultDetector();
      if (fd && config.faultDetection) {
        fd.updateConfig({
          checkInterval: config.faultDetection.checkInterval,
          latencyThreshold: config.faultDetection.latencyThreshold,
          packetLossThreshold: config.faultDetection.packetLossThreshold,
          consecutiveFailures: config.faultDetection.consecutiveFailures,
        });
      }
    }
    if (notificationService) {
      if (config.alerts?.email) notificationService.setEmailConfig(config.alerts.email);
      if (config.alerts?.sms) notificationService.setSMSConfig(config.alerts.sms);
    }
    return true;
  } catch (error) {
    console.error('Failed to save net config:', error);
    return false;
  }
});

ipcMain.handle('net:config:load', async () => {
  try {
    const configPath = path.join(app.getPath('userData'), 'net-user-config.json');
    if (fs.existsSync(configPath)) {
      return JSON.parse(fs.readFileSync(configPath, 'utf-8'));
    }
    return null;
  } catch (error) {
    console.error('Failed to load net config:', error);
    return null;
  }
});

ipcMain.handle('net:speedtest:run', async () => {
  if (!speedTestService) return null;
  try {
    return await speedTestService.runSpeedTest();
  } catch (error) {
    console.error('Speed test failed:', error);
    return null;
  }
});

ipcMain.handle('net:speedtest:progress', (_e, callback: (progress: number) => void) => {
  speedTestService?.setOnProgress(callback);
});

ipcMain.handle('net:dnstest:run', async () => {
  if (!dnsTestService) return [];
  try {
    return await dnsTestService.testAllServers();
  } catch (error) {
    console.error('DNS test failed:', error);
    return [];
  }
});

ipcMain.handle('net:dnstest:custom', async (_e, servers: string[]) => {
  if (!dnsTestService) return [];
  try {
    return await dnsTestService.testCustomServers(servers);
  } catch (error) {
    console.error('Custom DNS test failed:', error);
    return [];
  }
});

ipcMain.handle('net:dnstest:defaults', async () => {
  return dnsTestService?.getDefaultServers() ?? [];
});

ipcMain.handle('net:export:outageHistory', async (_e, format: 'csv' | 'json') => {
  if (!networkMonitor) return null;
  try {
    const history = networkMonitor.getOutageHistory();
    const userDataPath = app.getPath('userData');
    const ts = new Date().toISOString().replace(/[:.]/g, '-');
    let filePath: string;
    let content: string;
    if (format === 'csv') {
      filePath = path.join(userDataPath, `net-outage-history-${ts}.csv`);
      const headers = ['ID', 'Start', 'End', 'Duration', 'Type', 'Severity', 'Description', 'Resolved'];
      const rows = history.map(o => [o.id, new Date(o.startTime).toISOString(), o.endTime ? new Date(o.endTime).toISOString() : '', o.duration || '', o.type, o.severity, o.description, o.resolved]);
      content = [headers, ...rows].map(r => r.join(',')).join('\n');
    } else {
      filePath = path.join(userDataPath, `net-outage-history-${ts}.json`);
      content = JSON.stringify(history, null, 2);
    }
    fs.writeFileSync(filePath, content, 'utf-8');
    return filePath;
  } catch (error) {
    console.error('Failed to export outage history:', error);
    return null;
  }
});

ipcMain.handle('net:export:connectionLogs', async (_e, format: 'csv' | 'json') => {
  if (!networkMonitor) return null;
  try {
    const connections = networkMonitor.getConnections();
    const userDataPath = app.getPath('userData');
    const ts = new Date().toISOString().replace(/[:.]/g, '-');
    let filePath: string;
    let content: string;
    if (format === 'csv') {
      filePath = path.join(userDataPath, `net-connection-logs-${ts}.csv`);
      const headers = ['ID', 'Process', 'Remote IP', 'Remote Port', 'Protocol', 'State', 'First Seen', 'Last Seen'];
      const rows = connections.map((c: any) => [c.id, c.processName, c.remoteAddress, c.remotePort, c.protocol, c.state, new Date(c.firstSeen).toISOString(), new Date(c.lastSeen).toISOString()]);
      content = [headers, ...rows].map(r => r.join(',')).join('\n');
    } else {
      filePath = path.join(userDataPath, `net-connection-logs-${ts}.json`);
      content = JSON.stringify(connections, null, 2);
    }
    fs.writeFileSync(filePath, content, 'utf-8');
    return filePath;
  } catch (error) {
    console.error('Failed to export connection logs:', error);
    return null;
  }
});

ipcMain.handle('net:report:generateHealthReport', async () => {
  if (!networkMonitor) return null;
  try {
    const userDataPath = app.getPath('userData');
    const ts = new Date().toISOString().replace(/[:.]/g, '-');
    const reportPath = path.join(userDataPath, `net-health-report-${ts}.json`);
    const health = networkMonitor.getHealth();
    const outageHistory = networkMonitor.getOutageHistory();
    const connections = networkMonitor.getConnections();
    const report = {
      generatedAt: Date.now(),
      currentHealth: health,
      outageHistory: { totalOutages: outageHistory.length, resolved: outageHistory.filter(o => o.resolved).length },
      connections: { total: connections.length, uniqueIPs: new Set(connections.map(c => c.remoteAddress)).size },
    };
    fs.writeFileSync(reportPath, JSON.stringify(report, null, 2), 'utf-8');
    return reportPath;
  } catch (error) {
    console.error('Failed to generate health report:', error);
    return null;
  }
});

ipcMain.handle('net:notification:testEmail', async (_e, subject: string, message: string) => {
  if (!notificationService) return false;
  try { return await notificationService.sendEmailAlert(subject, message); }
  catch (error) { console.error('Test email failed:', error); return false; }
});

ipcMain.handle('net:notification:testSMS', async (_e, message: string) => {
  if (!notificationService) return false;
  try { return await notificationService.sendSMSAlert(message); }
  catch (error) { console.error('Test SMS failed:', error); return false; }
});

ipcMain.handle('net:bandwidth:getSnapshot', async () => {
  if (!networkMonitor) return [];
  try { return networkMonitor.getBandwidthMonitor().captureSnapshot(); }
  catch (error) { console.error('Bandwidth snapshot failed:', error); return []; }
});

ipcMain.handle('net:bandwidth:getHistory', async (_e, processName: string, processId: number) => {
  if (!networkMonitor) return [];
  try { return networkMonitor.getBandwidthMonitor().getBandwidthHistory(processName, processId); }
  catch (error) { console.error('Bandwidth history failed:', error); return []; }
});

ipcMain.handle('net:bandwidth:getTopUsers', async (_e, limit: number = 10) => {
  if (!networkMonitor) return [];
  try { return networkMonitor.getBandwidthMonitor().getTopBandwidthUsers(limit); }
  catch (error) { console.error('Top bandwidth users failed:', error); return []; }
});

ipcMain.handle('net:bandwidth:getTotal', async () => {
  if (!networkMonitor) return { sent: 0, received: 0, total: 0 };
  try { return networkMonitor.getBandwidthMonitor().getTotalBandwidth(); }
  catch (error) { console.error('Total bandwidth failed:', error); return { sent: 0, received: 0, total: 0 }; }
});

ipcMain.handle('net:quality:getSnapshot', async () => {
  if (!networkMonitor) return [];
  try { return networkMonitor.getQualityMonitor().captureQualitySnapshot(); }
  catch (error) { console.error('Quality snapshot failed:', error); return []; }
});

ipcMain.handle('net:quality:getHistory', async (_e, remoteAddress: string, remotePort: number) => {
  if (!networkMonitor) return [];
  try { return networkMonitor.getQualityMonitor().getQualityHistory(remoteAddress, remotePort); }
  catch (error) { console.error('Quality history failed:', error); return []; }
});

ipcMain.handle('net:quality:getHeatmap', async () => {
  if (!networkMonitor) return [];
  try { return networkMonitor.getQualityMonitor().getQualityHeatmapData(); }
  catch (error) { console.error('Quality heatmap failed:', error); return []; }
});

ipcMain.handle('net:traceroute:runDetailed', async () => {
  if (!networkMonitor) return [];
  try { return await networkMonitor.getFaultDetector().performDetailedTraceroute(); }
  catch (error) { console.error('Traceroute failed:', error); return []; }
});

ipcMain.handle('net:topology:getMap', async () => {
  if (!networkMonitor) return { nodes: [], edges: [], timestamp: Date.now() };
  try {
    const connections = networkMonitor.getConnections();
    const nodes = new Map<string, { id: string; label: string; type: string; x?: number; y?: number }>();
    const edges: Array<{ source: string; target: string; latency?: number; quality?: number }> = [];
    nodes.set('local', { id: 'local', label: 'Local Machine', type: 'local', x: 50, y: 50 });
    const ipGroups = new Map<string, { count: number; protocols: Set<string> }>();
    for (const conn of connections) {
      if (!ipGroups.has(conn.remoteAddress)) {
        ipGroups.set(conn.remoteAddress, { count: 0, protocols: new Set() });
      }
      ipGroups.get(conn.remoteAddress)!.count++;
    }
    let index = 0;
    for (const [ip] of ipGroups) {
      const angle = (index / Math.max(ipGroups.size, 1)) * 2 * Math.PI;
      const radius = 30 + Math.random() * 20;
      nodes.set(ip, { id: ip, label: ip, type: 'remote', x: 50 + radius * Math.cos(angle), y: 50 + radius * Math.sin(angle) });
      edges.push({ source: 'local', target: ip });
      index++;
    }
    return { nodes: Array.from(nodes.values()), edges, timestamp: Date.now() };
  } catch (error) {
    console.error('Topology map failed:', error);
    return { nodes: [], edges: [], timestamp: Date.now() };
  }
});
