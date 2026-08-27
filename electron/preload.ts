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

  // Climate monitor controls
  whitelistStation: (stationId: string) => ipcRenderer.invoke('climate:whitelist', stationId),
  unwhitelistStation: (stationId: string) => ipcRenderer.invoke('climate:unwhitelist', stationId),
  snoozeAlerts: (ms: number) => ipcRenderer.invoke('climate:snooze', ms),
  isSnoozed: () => ipcRenderer.invoke('climate:get-snooze'),

  // Windy Webcams API proxy
  windyFetch: (url: string, apiKey: string) => ipcRenderer.invoke('windy:fetch', url, apiKey),
});
