import { useState, useEffect } from 'react';
import { HardDrive, TrendingUp, Activity } from 'lucide-react';

interface BandwidthUsage {
  processName: string;
  processId: number;
  bytesSent: number;
  bytesReceived: number;
  totalBytes: number;
  connections: number;
  timestamp: number;
}

export default function BandwidthPanel() {
  const [bandwidthData, setBandwidthData] = useState<BandwidthUsage[]>([]);
  const [totalBandwidth, setTotalBandwidth] = useState({ sent: 0, received: 0, total: 0 });

  useEffect(() => {
    const fetchData = async () => {
      try {
        // @ts-ignore
        const snapshot = await window.electronAPI.getNetBandwidthSnapshot();
        setBandwidthData(snapshot);
        
        // @ts-ignore
        const total = await window.electronAPI.getNetTotalBandwidth();
        setTotalBandwidth(total);
      } catch (error) {
        console.error('Failed to fetch bandwidth data:', error);
      }
    };

    fetchData();
    const interval = setInterval(fetchData, 5000);
    return () => clearInterval(interval);
  }, []);

  const formatBytes = (bytes: number) => {
    if (bytes === 0) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  };

  return (
    <div className="bg-cyber-card border border-cyber-border rounded-lg p-6">
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-lg font-semibold text-cyber-text flex items-center gap-2">
          <HardDrive className="w-5 h-5" />
          Live Bandwidth Usage
        </h3>
        <div className="text-sm text-cyber-text/60">
          Total: {formatBytes(totalBandwidth.total)}
        </div>
      </div>

      <div className="grid grid-cols-3 gap-4 mb-4">
        <div className="bg-cyber-bg p-3 rounded border border-cyber-border">
          <div className="flex items-center gap-2 text-cyber-text mb-1">
            <TrendingUp className="w-3 h-3 text-green-400" />
            <span className="text-xs">Sent</span>
          </div>
          <p className="text-lg font-bold text-cyber-text">{formatBytes(totalBandwidth.sent)}</p>
        </div>
        <div className="bg-cyber-bg p-3 rounded border border-cyber-border">
          <div className="flex items-center gap-2 text-cyber-text mb-1">
            <TrendingUp className="w-3 h-3 text-blue-400" />
            <span className="text-xs">Received</span>
          </div>
          <p className="text-lg font-bold text-cyber-text">{formatBytes(totalBandwidth.received)}</p>
        </div>
        <div className="bg-cyber-bg p-3 rounded border border-cyber-border">
          <div className="flex items-center gap-2 text-cyber-text mb-1">
            <Activity className="w-3 h-3 text-cyber-accent" />
            <span className="text-xs">Connections</span>
          </div>
          <p className="text-lg font-bold text-cyber-text">{bandwidthData.length}</p>
        </div>
      </div>

      <div className="space-y-2 max-h-64 overflow-y-auto">
        {bandwidthData.slice(0, 10).map((item, index) => (
          <div key={index} className="flex items-center justify-between p-3 bg-cyber-bg rounded border border-cyber-border/50">
            <div className="flex-1">
              <p className="text-sm font-medium text-cyber-text">{item.processName}</p>
              <p className="text-xs text-cyber-text/60">PID: {item.processId} • {item.connections} connections</p>
            </div>
            <div className="text-right">
              <p className="text-sm font-bold text-cyber-text">{formatBytes(item.totalBytes)}</p>
              <p className="text-xs text-cyber-text/60">{formatBytes(item.bytesSent)} ↑ / {formatBytes(item.bytesReceived)} ↓</p>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
