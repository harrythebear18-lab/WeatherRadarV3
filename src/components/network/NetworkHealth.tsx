import type { NetworkHealth } from '../../types/network';
import { Activity, Wifi, Globe, Clock, CheckCircle, XCircle, AlertTriangle, Zap, Cable, Radio, Cpu } from 'lucide-react';

interface NetworkHealthProps {
  health: NetworkHealth | null;
}

function formatDuration(ms: number): string {
  const seconds = Math.floor(ms / 1000);
  if (seconds < 60) return `${seconds}s ago`;
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  return `${Math.floor(minutes / 60)}h ago`;
}

export default function NetworkHealth({ health }: NetworkHealthProps) {
  if (!health) return null;

  const getStatusColor = (status: NetworkHealth['status']) => {
    switch (status) {
      case 'healthy': return 'text-green-400';
      case 'degraded': return 'text-yellow-400';
      case 'critical': return 'text-red-400';
      case 'offline': return 'text-gray-500';
    }
  };

  const getStatusIcon = (status: NetworkHealth['status']) => {
    switch (status) {
      case 'healthy': return <CheckCircle size={14} className="text-green-400" />;
      case 'degraded': return <AlertTriangle size={14} className="text-yellow-400" />;
      case 'critical': return <XCircle size={14} className="text-red-400" />;
      case 'offline': return <XCircle size={14} className="text-gray-500" />;
    }
  };

  const getScoreColor = (score: number) => {
    if (score >= 80) return 'text-green-400';
    if (score >= 50) return 'text-yellow-400';
    return 'text-red-400';
  };

  const getMediumIcon = (medium?: string) => {
    switch (medium) {
      case 'fiber': return <Zap size={12} className="text-cyan-400" />;
      case 'copper': return <Cable size={12} className="text-orange-400" />;
      case 'wireless': return <Radio size={12} className="text-blue-400" />;
      default: return <Wifi size={12} className="text-gray-400" />;
    }
  };

  const getMediumLabel = (medium?: string) => {
    switch (medium) {
      case 'fiber': return 'Fiber';
      case 'copper': return 'Copper';
      case 'wireless': return 'Wireless';
      default: return 'Unknown';
    }
  };

  const getDetectionMethodLabel = (method?: string) => {
    switch (method) {
      case 'adapter': return 'OS Adapter';
      case 'statistical': return 'Statistical';
      case 'speed': return 'Speed-based';
      case 'name': return 'Adapter Name';
      case 'hybrid': return 'Hybrid';
      default: return 'Unknown';
    }
  };

  return (
    <div className="bg-cyber-panel border border-cyber-border rounded p-3">
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <Activity size={14} className="text-cyber-accent" />
          <span className="text-[10px] uppercase tracking-wider text-cyber-text-dim">Network Health</span>
        </div>
        <div className="flex items-center gap-1.5">
          {getStatusIcon(health.status)}
          <span className={`text-[10px] font-medium uppercase ${getStatusColor(health.status)}`}>
            {health.status}
          </span>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2 mb-3">
        <div className="bg-cyber-bg/50 rounded p-2">
          <div className="flex items-center gap-1 mb-1">
            <Wifi size={10} className="text-cyber-text-dim" />
            <span className="text-[8px] text-cyber-text-dim uppercase">Connectivity Score</span>
          </div>
          <div className={`text-lg font-bold ${getScoreColor(health.connectivityScore)}`}>
            {health.connectivityScore}%
          </div>
        </div>

        <div className="bg-cyber-bg/50 rounded p-2">
          <div className="flex items-center gap-1 mb-1">
            <Clock size={10} className="text-cyber-text-dim" />
            <span className="text-[8px] text-cyber-text-dim uppercase">Latency</span>
          </div>
          <div className="text-lg font-bold text-cyber-text">
            {health.latency > 0 ? `${health.latency}ms` : '--'}
          </div>
        </div>
      </div>

      <div className="space-y-1.5">
        <div className="flex items-center justify-between text-[9px]">
          <span className="text-cyber-text-dim">Local Network</span>
          {health.localNetwork ? (
            <CheckCircle size={10} className="text-green-400" />
          ) : (
            <XCircle size={10} className="text-red-400" />
          )}
        </div>
        <div className="flex items-center justify-between text-[9px]">
          <span className="text-cyber-text-dim">DNS Resolution</span>
          {health.dnsResolution ? (
            <CheckCircle size={10} className="text-green-400" />
          ) : (
            <XCircle size={10} className="text-red-400" />
          )}
        </div>
        <div className="flex items-center justify-between text-[9px]">
          <span className="text-cyber-text-dim">Internet Access</span>
          {health.internetAccess ? (
            <CheckCircle size={10} className="text-green-400" />
          ) : (
            <XCircle size={10} className="text-red-400" />
          )}
        </div>
        <div className="flex items-center justify-between text-[9px]">
          <span className="text-cyber-text-dim">Packet Loss</span>
          <span className={health.packetLoss > 5 ? 'text-red-400' : 'text-green-400'}>
            {health.packetLoss.toFixed(1)}%
          </span>
        </div>
        {health.inferredMedium && (
          <div className="flex items-center justify-between text-[9px]">
            <span className="text-cyber-text-dim">Inferred Medium</span>
            <div className="flex items-center gap-1">
              {getMediumIcon(health.inferredMedium)}
              <span className="text-cyber-text">{getMediumLabel(health.inferredMedium)}</span>
            </div>
          </div>
        )}
        {health.detectionMethod && (
          <div className="flex items-center justify-between text-[9px]">
            <span className="text-cyber-text-dim">Detection Method</span>
            <div className="flex items-center gap-1">
              <Cpu size={8} className="text-cyber-text-dim" />
              <span className="text-cyber-text">{getDetectionMethodLabel(health.detectionMethod)}</span>
            </div>
          </div>
        )}
        {health.detectionConfidence !== undefined && (
          <div className="flex items-center justify-between text-[9px]">
            <span className="text-cyber-text-dim">Confidence</span>
            <span className={health.detectionConfidence >= 70 ? 'text-green-400' : health.detectionConfidence >= 40 ? 'text-yellow-400' : 'text-red-400'}>
              {health.detectionConfidence}%
            </span>
          </div>
        )}
        {health.latencyVariance !== undefined && health.latencyVariance > 0 && (
          <div className="flex items-center justify-between text-[9px]">
            <span className="text-cyber-text-dim">Jitter (Variance)</span>
            <span className={health.latencyVariance > 10 ? 'text-yellow-400' : 'text-green-400'}>
              {health.latencyVariance.toFixed(1)}ms
            </span>
          </div>
        )}
      </div>

      <div className="mt-2 pt-2 border-t border-cyber-border/50">
        <div className="flex items-center gap-1 text-[8px] text-cyber-text-dim/50">
          <Clock size={8} />
          <span>Last check: {formatDuration(Date.now() - health.lastCheck)}</span>
        </div>
      </div>
    </div>
  );
}
