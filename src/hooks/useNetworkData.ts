import { useState, useEffect, useCallback, useRef } from 'react';
import {
  NetworkConnection,
  MonitorUpdate,
  TrafficDataPoint,
  ConnectionAlert,
  NetworkHealth,
  OutageEvent,
  VPNStatus,
  GeoLocation,
  NetworkStats,
} from '../types/network';

export function useNetworkData() {
  const [connections, setConnections] = useState<NetworkConnection[]>([]);
  const [stats, setStats] = useState<NetworkStats | null>(null);
  const [trafficHistory, setTrafficHistory] = useState<TrafficDataPoint[]>([]);
  const [alerts, setAlerts] = useState<ConnectionAlert[]>([]);
  const [health, setHealth] = useState<NetworkHealth | null>(null);
  const [outages, setOutages] = useState<OutageEvent[]>([]);
  const [activeOutage, setActiveOutage] = useState<OutageEvent | null>(null);
  const [vpnStatus, setVpnStatus] = useState<VPNStatus | null>(null);
  const [userLocation, setUserLocation] = useState<GeoLocation | null>(null);
  const [pendingGeoLookups, setPendingGeoLookups] = useState(0);
  const [isConnected, setIsConnected] = useState(false);
  const [whitelist, setWhitelist] = useState<string[]>([]);
  const [isSnoozed, setIsSnoozed] = useState(false);
  const alertsRef = useRef<ConnectionAlert[]>([]);

  useEffect(() => {
    const api = (window as any).electronAPI;
    if (!api) return;

    setIsConnected(true);

    const unsubUpdate = api.onNetUpdate?.((update: MonitorUpdate) => {
      setConnections(update.connections);
      setStats(update.stats);
      setPendingGeoLookups(update.pendingGeoLookups);
    });

    const unsubTraffic = api.onNetTraffic?.((data: TrafficDataPoint) => {
      setTrafficHistory((prev) => [...prev.slice(-59), data]);
    });

    const unsubAlert = api.onNetAlert?.((alert: ConnectionAlert) => {
      setAlerts((prev) => {
        const next = [alert, ...prev].slice(0, 100);
        alertsRef.current = next;
        return next;
      });
    });

    const unsubHealth = api.onNetHealth?.((h: NetworkHealth) => {
      setHealth(h);
    });

    const unsubOutage = api.onNetOutage?.((o: OutageEvent) => {
      if (o.resolved) {
        setActiveOutage(null);
        setOutages((prev) => [...prev, o].slice(-200));
      } else {
        setActiveOutage(o);
      }
    });

    const unsubVPN = api.onNetVPN?.((status: VPNStatus) => {
      setVpnStatus(status);
    });

    const unsubLoc = api.onNetUserLocation?.((loc: GeoLocation) => {
      setUserLocation(loc);
    });

    // Load initial state
    api.getNetWhitelist?.().then((wl: string[]) => setWhitelist(wl));
    api.isNetSnoozed?.().then((s: boolean) => setIsSnoozed(s));
    api.getNetHealth?.().then((h: NetworkHealth | null) => { if (h) setHealth(h); });
    api.getNetOutageHistory?.().then((o: OutageEvent[]) => setOutages(o));
    api.getNetActiveOutage?.().then((o: OutageEvent | null) => setActiveOutage(o));

    return () => {
      unsubUpdate?.();
      unsubTraffic?.();
      unsubAlert?.();
      unsubHealth?.();
      unsubOutage?.();
      unsubVPN?.();
      unsubLoc?.();
    };
  }, []);

  const clearAlerts = useCallback(() => {
    setAlerts([]);
    alertsRef.current = [];
  }, []);

  const snoozeAlerts = useCallback((minutes: number) => {
    (window as any).electronAPI?.snoozeNetAlerts?.(minutes);
    setIsSnoozed(minutes > 0);
  }, []);

  const whitelistProcess = useCallback((name: string) => {
    (window as any).electronAPI?.whitelistNetProcess?.(name);
    setWhitelist((prev) => [...prev, name]);
  }, []);

  const unwhitelistProcess = useCallback((name: string) => {
    (window as any).electronAPI?.unwhitelistNetProcess?.(name);
    setWhitelist((prev) => prev.filter((n) => n !== name));
  }, []);

  const refreshVPN = useCallback(async () => {
    const status = await (window as any).electronAPI?.refreshNetVPN?.();
    if (status) setVpnStatus(status);
    return status;
  }, []);

  return {
    connections,
    stats,
    trafficHistory,
    alerts,
    health,
    outages,
    activeOutage,
    vpnStatus,
    userLocation,
    pendingGeoLookups,
    isConnected,
    whitelist,
    isSnoozed,
    clearAlerts,
    snoozeAlerts,
    whitelistProcess,
    unwhitelistProcess,
    refreshVPN,
  };
}
