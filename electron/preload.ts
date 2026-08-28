import { contextBridge, ipcRenderer, IpcRendererEvent } from 'electron';

contextBridge.exposeInMainWorld('electronAPI', {
  getAppVersion: () => ipcRenderer.invoke('get-app-version'),

  // Climate data subscriptions
  onClimateUpdate: (callback: (data: any) => void) => {
    const handler = (_e: IpcRendererEvent, data: any) => callback(data);
    ipcRenderer.on('climate:update', handler);
    return () => ipcRenderer.removeListener('climate:update', handler);
  },
  onClimateIntegrity: (callback: (data: any) => void) => {
    const handler = (_e: IpcRendererEvent, data: any) => callback(data);
    ipcRenderer.on('climate:integrity', handler);
    return () => ipcRenderer.removeListener('climate:integrity', handler);
  },
  onClimateAlert: (callback: (alert: any) => void) => {
    const handler = (_e: IpcRendererEvent, alert: any) => callback(alert);
    ipcRenderer.on('climate:alert', handler);
    return () => ipcRenderer.removeListener('climate:alert', handler);
  },
  onClimateTraffic: (callback: (data: any) => void) => {
    const handler = (_e: IpcRendererEvent, data: any) => callback(data);
    ipcRenderer.on('climate:traffic', handler);
    return () => ipcRenderer.removeListener('climate:traffic', handler);
  },
  onPredictionUpdate: (callback: (data: any) => void) => {
    const handler = (_e: IpcRendererEvent, data: any) => callback(data);
    ipcRenderer.on('prediction:update', handler);
    return () => ipcRenderer.removeListener('prediction:update', handler);
  },

  // Aircraft weather alerts (cross-domain: weather → aircraft)
  onAircraftWeatherAlerts: (callback: (data: any) => void) => {
    const handler = (_e: IpcRendererEvent, data: any) => callback(data);
    ipcRenderer.on('aircraft:weather-alerts', handler);
    return () => ipcRenderer.removeListener('aircraft:weather-alerts', handler);
  },

  // Climate monitor controls
  whitelistStation: (stationId: string) => ipcRenderer.invoke('climate:whitelist', stationId),
  unwhitelistStation: (stationId: string) => ipcRenderer.invoke('climate:unwhitelist', stationId),
  snoozeAlerts: (ms: number) => ipcRenderer.invoke('climate:snooze', ms),
  isSnoozed: () => ipcRenderer.invoke('climate:get-snooze'),
  setViewport: (bounds: { n: number; s: number; e: number; w: number } | null) => ipcRenderer.send('climate:set-viewport', bounds),

  // Aircraft metadata and tracks (on-demand)
  getAircraftMetadata: (icao24: string) => ipcRenderer.invoke('aircraft:metadata', icao24),
  getAircraftTrack: (icao24: string) => ipcRenderer.invoke('aircraft:track', icao24),

  // Windy Webcams API proxy
  windyFetch: (url: string, apiKey: string) => ipcRenderer.invoke('windy:fetch', url, apiKey),

  // Grid data subscriptions
  onGridUpdate: (callback: (data: any) => void) => {
    const handler = (_e: IpcRendererEvent, data: any) => callback(data);
    ipcRenderer.on('grid:update', handler);
    return () => ipcRenderer.removeListener('grid:update', handler);
  },
  onGridIntegrity: (callback: (data: any) => void) => {
    const handler = (_e: IpcRendererEvent, data: any) => callback(data);
    ipcRenderer.on('grid:integrity', handler);
    return () => ipcRenderer.removeListener('grid:integrity', handler);
  },
  onGridAlert: (callback: (alert: any) => void) => {
    const handler = (_e: IpcRendererEvent, alert: any) => callback(alert);
    ipcRenderer.on('grid:alert', handler);
    return () => ipcRenderer.removeListener('grid:alert', handler);
  },
  onGridTraffic: (callback: (data: any) => void) => {
    const handler = (_e: IpcRendererEvent, data: any) => callback(data);
    ipcRenderer.on('grid:traffic', handler);
    return () => ipcRenderer.removeListener('grid:traffic', handler);
  },
  onGridSettings: (callback: (settings: any) => void) => {
    const handler = (_e: IpcRendererEvent, settings: any) => callback(settings);
    ipcRenderer.on('grid:settings', handler);
    return () => ipcRenderer.removeListener('grid:settings', handler);
  },

  // Grid monitor controls
  whitelistAsset: (assetId: string) => ipcRenderer.invoke('grid:whitelist', assetId),
  unwhitelistAsset: (assetId: string) => ipcRenderer.invoke('grid:unwhitelist', assetId),
  getGridWhitelist: () => ipcRenderer.invoke('grid:get-whitelist'),
  snoozeGridAlerts: (minutes: number) => ipcRenderer.invoke('grid:snooze', minutes),
  isGridSnoozed: () => ipcRenderer.invoke('grid:get-snooze'),
  getGridSettings: () => ipcRenderer.invoke('grid:get-settings'),
  updateGridSettings: (partial: any) => ipcRenderer.invoke('grid:update-settings', partial),

  // Cross-domain influence
  setCrossDomain: (enabled: boolean) => ipcRenderer.invoke('grid:set-cross-domain', enabled),
  getCrossDomain: () => ipcRenderer.invoke('grid:get-cross-domain'),

  // ─── Network monitoring ───
  onNetUpdate: (cb: (update: any) => void) => {
    const h = (_e: IpcRendererEvent, u: any) => cb(u);
    ipcRenderer.on('net:update', h);
    return () => ipcRenderer.removeListener('net:update', h);
  },
  onNetTraffic: (cb: (data: any) => void) => {
    const h = (_e: IpcRendererEvent, d: any) => cb(d);
    ipcRenderer.on('net:traffic', h);
    return () => ipcRenderer.removeListener('net:traffic', h);
  },
  onNetAlert: (cb: (alert: any) => void) => {
    const h = (_e: IpcRendererEvent, a: any) => cb(a);
    ipcRenderer.on('net:alert', h);
    return () => ipcRenderer.removeListener('net:alert', h);
  },
  onNetHealth: (cb: (health: any) => void) => {
    const h = (_e: IpcRendererEvent, h2: any) => cb(h2);
    ipcRenderer.on('net:health', h);
    return () => ipcRenderer.removeListener('net:health', h);
  },
  onNetOutage: (cb: (outage: any) => void) => {
    const h = (_e: IpcRendererEvent, o: any) => cb(o);
    ipcRenderer.on('net:outage', h);
    return () => ipcRenderer.removeListener('net:outage', h);
  },
  onNetVPN: (cb: (status: any) => void) => {
    const h = (_e: IpcRendererEvent, s: any) => cb(s);
    ipcRenderer.on('net:vpn', h);
    return () => ipcRenderer.removeListener('net:vpn', h);
  },
  onNetUserLocation: (cb: (loc: any) => void) => {
    const h = (_e: IpcRendererEvent, l: any) => cb(l);
    ipcRenderer.on('net:userLocation', h);
    return () => ipcRenderer.removeListener('net:userLocation', h);
  },
  onNetPreciseLocation: (cb: (coords: any) => void) => {
    const h = (_e: IpcRendererEvent, c: any) => cb(c);
    ipcRenderer.on('net:preciseLocation', h);
    return () => ipcRenderer.removeListener('net:preciseLocation', h);
  },
  onSpeedTestProgress: (cb: (progress: number) => void) => {
    const h = (_e: IpcRendererEvent, p: any) => cb(p);
    ipcRenderer.on('speedtest:progress', h);
    return () => ipcRenderer.removeListener('speedtest:progress', h);
  },

  refreshNetVPN: () => ipcRenderer.invoke('net:vpn:refresh'),
  lookupNetGeoIP: (ip: string) => ipcRenderer.invoke('net:geoip:lookup', ip),
  clearNetGeoIPCache: () => ipcRenderer.invoke('net:geoip:clearCache'),
  whitelistNetProcess: (name: string) => ipcRenderer.invoke('net:alerts:whitelist', name),
  unwhitelistNetProcess: (name: string) => ipcRenderer.invoke('net:alerts:unwhitelist', name),
  getNetWhitelist: () => ipcRenderer.invoke('net:alerts:getWhitelist'),
  snoozeNetAlerts: (minutes: number) => ipcRenderer.invoke('net:alerts:snooze', minutes),
  isNetSnoozed: () => ipcRenderer.invoke('net:alerts:isSnoozed'),
  getNetHealth: () => ipcRenderer.invoke('net:health:getCurrent'),
  getNetOutageHistory: () => ipcRenderer.invoke('net:health:getOutageHistory'),
  getNetActiveOutage: () => ipcRenderer.invoke('net:health:getActiveOutage'),
  saveNetConfig: (config: any) => ipcRenderer.invoke('net:config:save', config),
  loadNetConfig: () => ipcRenderer.invoke('net:config:load'),
  runSpeedTest: () => ipcRenderer.invoke('net:speedtest:run'),
  runDNSTest: () => ipcRenderer.invoke('net:dnstest:run'),
  runCustomDNSTest: (servers: string[]) => ipcRenderer.invoke('net:dnstest:custom', servers),
  getDefaultDNSServers: () => ipcRenderer.invoke('net:dnstest:defaults'),
  exportNetOutageHistory: (format: 'csv' | 'json') => ipcRenderer.invoke('net:export:outageHistory', format),
  exportNetConnectionLogs: (format: 'csv' | 'json') => ipcRenderer.invoke('net:export:connectionLogs', format),
  generateNetHealthReport: () => ipcRenderer.invoke('net:report:generateHealthReport'),
  testNetEmail: (subject: string, message: string) => ipcRenderer.invoke('net:notification:testEmail', subject, message),
  testNetSMS: (message: string) => ipcRenderer.invoke('net:notification:testSMS', message),
  getNetBandwidthSnapshot: () => ipcRenderer.invoke('net:bandwidth:getSnapshot'),
  getNetBandwidthHistory: (processName: string, processId: number) => ipcRenderer.invoke('net:bandwidth:getHistory', processName, processId),
  getNetTopBandwidthUsers: (limit?: number) => ipcRenderer.invoke('net:bandwidth:getTopUsers', limit),
  getNetTotalBandwidth: () => ipcRenderer.invoke('net:bandwidth:getTotal'),
  getNetQualitySnapshot: () => ipcRenderer.invoke('net:quality:getSnapshot'),
  getNetQualityHistory: (remoteAddress: string, remotePort: number) => ipcRenderer.invoke('net:quality:getHistory', remoteAddress, remotePort),
  getNetQualityHeatmap: () => ipcRenderer.invoke('net:quality:getHeatmap'),
  runNetTraceroute: () => ipcRenderer.invoke('net:traceroute:runDetailed'),
  getNetTopology: () => ipcRenderer.invoke('net:topology:getMap'),
});
