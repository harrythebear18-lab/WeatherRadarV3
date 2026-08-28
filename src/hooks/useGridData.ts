import { useState, useEffect, useCallback } from 'react';
import {
  GridAsset,
  AssetMeasurement,
  Interconnect,
  GridStats,
  GridAlert,
  GridIntegrityUpdate,
  AssetHealth,
  GridCrossVerification,
  GridTrafficDataPoint,
  MonitorSettings,
  DEFAULT_GRID_SETTINGS,
} from '../types/grid';

export function useGridData() {
  const [assets, setAssets] = useState<GridAsset[]>([]);
  const [measurements, setMeasurements] = useState<Map<string, AssetMeasurement>>(new Map());
  const [measurementHistory, setMeasurementHistory] = useState<Map<string, AssetMeasurement[]>>(new Map());
  const [interconnects, setInterconnects] = useState<Interconnect[]>([]);
  const [stats, setStats] = useState<GridStats | null>(null);
  const [isConnected, setIsConnected] = useState(false);
  const [pendingFetches, setPendingFetches] = useState(0);
  const [lastUpdateTimestamp, setLastUpdateTimestamp] = useState<number | null>(null);
  const [trafficHistory, setTrafficHistory] = useState<GridTrafficDataPoint[]>([]);
  const [alerts, setAlerts] = useState<GridAlert[]>([]);
  const [integrity, setIntegrity] = useState<GridIntegrityUpdate | null>(null);
  const [whitelist, setWhitelist] = useState<string[]>([]);
  const [snoozeUntil, setSnoozeUntil] = useState<number | null>(null);
  const [settings, setSettings] = useState<MonitorSettings>(DEFAULT_GRID_SETTINGS);
  const [crossDomainEnabled, setCrossDomainEnabled] = useState(false);

  useEffect(() => {
    const api = (window as any).electronAPI;
    if (!api) return;

    setIsConnected(true);

    // Load cross-domain state
    api.getCrossDomain?.().then((enabled: boolean) => {
      setCrossDomainEnabled(enabled);
    });

    const unsubUpdate = api.onGridUpdate?.((data: any) => {
      setAssets(data.assets ?? []);
      const m = new Map<string, AssetMeasurement>();
      if (data.measurements) {
        for (const [id, measurement] of data.measurements) {
          m.set(id, measurement);
        }
      }
      setMeasurements(m);
      setInterconnects(data.interconnects ?? []);
      setStats(data.stats ?? null);
      setLastUpdateTimestamp(data.timestamp ?? Date.now());
      setPendingFetches(data.pendingFetches ?? 0);

      // Track measurement history per asset
      setMeasurementHistory((prev) => {
        const next = new Map(prev);
        for (const [id, measurement] of m.entries()) {
          const arr = next.get(id) ?? [];
          arr.push(measurement);
          if (arr.length > 60) arr.shift();
          next.set(id, arr);
        }
        return next;
      });
    });

    const unsubIntegrity = api.onGridIntegrity?.((data: any) => {
      setIntegrity(data);
      setLastUpdateTimestamp(data.timestamp ?? Date.now());
    });

    const unsubAlert = api.onGridAlert?.((alert: GridAlert) => {
      setAlerts((prev) => [alert, ...prev].slice(0, 100));
    });

    const unsubTraffic = api.onGridTraffic?.((data: GridTrafficDataPoint) => {
      setTrafficHistory((prev) => [...prev, data].slice(-60));
    });

    const unsubSettings = api.onGridSettings?.((s: MonitorSettings) => {
      setSettings(s);
    });

    // Load initial settings
    api.getGridSettings?.().then((s: MonitorSettings | null) => {
      if (s) setSettings(s);
    });
    api.getGridWhitelist?.().then((w: string[]) => {
      if (w) setWhitelist(w);
    });

    return () => {
      unsubUpdate?.();
      unsubIntegrity?.();
      unsubAlert?.();
      unsubTraffic?.();
      unsubSettings?.();
    };
  }, []);

  const clearAlerts = useCallback(() => {
    setAlerts([]);
  }, []);

  const snoozeAlerts = useCallback((minutes: number) => {
    (window as any).electronAPI?.snoozeGridAlerts?.(minutes);
    setSnoozeUntil(minutes > 0 ? Date.now() + minutes * 60 * 1000 : null);
  }, []);

  const whitelistAsset = useCallback((assetId: string) => {
    (window as any).electronAPI?.whitelistAsset?.(assetId);
    setWhitelist((prev) => [...prev, assetId]);
  }, []);

  const unwhitelistAsset = useCallback((assetId: string) => {
    (window as any).electronAPI?.unwhitelistAsset?.(assetId);
    setWhitelist((prev) => prev.filter((id) => id !== assetId));
  }, []);

  const updateSettings = useCallback((partial: Partial<MonitorSettings>) => {
    (window as any).electronAPI?.updateGridSettings?.(partial);
    setSettings((prev) => ({ ...prev, ...partial }));
  }, []);

  const toggleCrossDomain = useCallback((enabled: boolean) => {
    (window as any).electronAPI?.setCrossDomain?.(enabled);
    setCrossDomainEnabled(enabled);
  }, []);

  return {
    assets,
    measurements,
    measurementHistory,
    interconnects,
    stats,
    isConnected,
    pendingFetches,
    lastUpdateTimestamp,
    trafficHistory,
    alerts,
    integrity,
    whitelist,
    snoozeUntil,
    settings,
    crossDomainEnabled,
    clearAlerts,
    snoozeAlerts,
    whitelistAsset,
    unwhitelistAsset,
    updateSettings,
    toggleCrossDomain,
  };
}
