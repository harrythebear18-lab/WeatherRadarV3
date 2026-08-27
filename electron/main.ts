import { app, BrowserWindow, ipcMain, session } from 'electron';
import { join } from 'path';
import { ClimateMonitor } from './climateMonitor';
import { ClimateAlert, IntegrityUpdate } from './climateTypes';
import { PredictionEngine } from './predictionEngine';
import { PredictionUpdate } from './predictionTypes';

let mainWindow: BrowserWindow | null = null;
let climateMonitor: ClimateMonitor | null = null;
let predictionEngine: PredictionEngine | null = null;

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

  // Start the Prediction Engine — runs radar nowcast, storm track, climate anomaly, and sensor failure predictions
  predictionEngine = new PredictionEngine((update: PredictionUpdate) => {
    sendToRenderer('prediction:update', update);
  });
  climateMonitor.setPredictionEngine(predictionEngine);
  predictionEngine.start();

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
