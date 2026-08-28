import type { OutageEvent } from '../../types/network';
import { History, AlertCircle, CheckCircle, Clock, X, Globe, Home, Server, MapPin } from 'lucide-react';
import { useState } from 'react';

interface OutageHistoryProps {
  outages: OutageEvent[];
  activeOutage: OutageEvent | null;
  onClear?: () => void;
}

function formatDuration(ms: number): string {
  const seconds = Math.floor(ms / 1000);
  if (seconds < 60) return `${seconds}s`;
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m`;
  const hours = Math.floor(minutes / 60);
  return `${hours}h ${minutes % 60}m`;
}

function timeAgo(timestamp: number): string {
  const seconds = Math.floor((Date.now() - timestamp) / 1000);
  if (seconds < 60) return `${seconds}s ago`;
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  return `${Math.floor(minutes / 60)}h ago`;
}

function getSeverityColor(severity: OutageEvent['severity']) {
  switch (severity) {
    case 'minor': return 'text-yellow-400 border-yellow-400/30 bg-yellow-400/10';
    case 'major': return 'text-orange-400 border-orange-400/30 bg-orange-400/10';
    case 'critical': return 'text-red-400 border-red-400/30 bg-red-400/10';
  }
}

function getTypeIcon(type: OutageEvent['type']) {
  switch (type) {
    case 'internet': return '🌐';
    case 'dns': return '🔍';
    case 'local': return '🏠';
    case 'high_latency': return '⏱️';
    case 'packet_loss': return '📉';
  }
}

function getScopeIcon(scope?: OutageEvent['scope']) {
  switch (scope) {
    case 'local': return <Home size={10} className="text-orange-400" />;
    case 'isp': return <Server size={10} className="text-yellow-400" />;
    case 'area': return <MapPin size={10} className="text-red-400" />;
    case 'regional': return <Globe size={10} className="text-purple-400" />;
    default: return null;
  }
}

function getScopeLabel(scope?: OutageEvent['scope']) {
  switch (scope) {
    case 'local': return 'Local';
    case 'isp': return 'ISP';
    case 'area': return 'Area';
    case 'regional': return 'Regional';
    default: return 'Unknown';
  }
}

export default function OutageHistory({ outages, activeOutage, onClear }: OutageHistoryProps) {
  const [expanded, setExpanded] = useState(false);

  if (outages.length === 0 && !activeOutage) return null;

  const allOutages = activeOutage ? [activeOutage, ...outages] : outages;
  const recentOutages = allOutages.slice(0, expanded ? undefined : 5);

  return (
    <div className="bg-cyber-panel border border-cyber-border rounded p-3">
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <History size={14} className="text-cyber-accent" />
          <span className="text-[10px] uppercase tracking-wider text-cyber-text-dim">
            Outage History
          </span>
          <span className="text-[9px] text-cyber-text-dim/50">
            ({allOutages.length})
          </span>
        </div>
        {onClear && outages.length > 0 && (
          <button
            onClick={onClear}
            className="text-cyber-text-dim hover:text-cyber-danger transition-colors"
            title="Clear history"
          >
            <X size={10} />
          </button>
        )}
      </div>

      <div className="space-y-2 max-h-48 overflow-y-auto">
        {recentOutages.map((outage) => (
          <div
            key={outage.id}
            className={`p-2 rounded border ${getSeverityColor(outage.severity)} ${
              !outage.resolved ? 'ring-1 ring-cyber-accent' : ''
            }`}
          >
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-1.5 flex-1 min-w-0">
                <span className="text-sm">{getTypeIcon(outage.type)}</span>
                <div className="flex-1 min-w-0">
                  <div className="text-[10px] font-medium text-cyber-text truncate">
                    {outage.description}
                  </div>
                  <div className="flex items-center gap-2 mt-0.5">
                    <span className="text-[8px] text-cyber-text-dim uppercase">
                      {outage.type}
                    </span>
                    {outage.scope && (
                      <span className="text-[8px] text-cyber-text-dim/70 flex items-center gap-1">
                        {getScopeIcon(outage.scope)}
                        {getScopeLabel(outage.scope)}
                      </span>
                    )}
                    <span className="text-[8px] text-cyber-text-dim/50">
                      {timeAgo(outage.startTime)}
                    </span>
                  </div>
                  {outage.isp && (
                    <div className="text-[8px] text-cyber-text-dim/60 mt-0.5">
                      ISP: {outage.isp}
                    </div>
                  )}
                  {outage.failurePoint && outage.failurePoint !== 'unknown' && (
                    <div className="text-[8px] text-cyber-text-dim/60 mt-0.5">
                      Failed at: {outage.failurePoint}
                    </div>
                  )}
                </div>
              </div>
              <div className="flex items-center gap-1 flex-shrink-0">
                {outage.resolved ? (
                  <CheckCircle size={10} className="text-green-400" />
                ) : (
                  <AlertCircle size={10} className="text-cyber-accent animate-pulse" />
                )}
              </div>
            </div>

            {outage.resolved && outage.duration && (
              <div className="flex items-center gap-1 mt-1.5 pt-1.5 border-t border-current/20">
                <Clock size={8} className="text-cyber-text-dim/50" />
                <span className="text-[8px] text-cyber-text-dim/70">
                  Duration: {formatDuration(outage.duration)}
                </span>
              </div>
            )}

            {!outage.resolved && (
              <div className="flex items-center gap-1 mt-1.5 pt-1.5 border-t border-current/20">
                <Clock size={8} className="text-cyber-accent animate-pulse" />
                <span className="text-[8px] text-cyber-accent">
                  Ongoing: {formatDuration(Date.now() - outage.startTime)}
                </span>
              </div>
            )}
          </div>
        ))}
      </div>

      {allOutages.length > 5 && !expanded && (
        <button
          onClick={() => setExpanded(true)}
          className="w-full mt-2 text-[9px] text-cyber-accent hover:text-cyber-accent-dim transition-colors"
        >
          Show all ({allOutages.length - 5} more)
        </button>
      )}

      {expanded && allOutages.length > 5 && (
        <button
          onClick={() => setExpanded(false)}
          className="w-full mt-2 text-[9px] text-cyber-accent hover:text-cyber-accent-dim transition-colors"
        >
          Show less
        </button>
      )}
    </div>
  );
}
