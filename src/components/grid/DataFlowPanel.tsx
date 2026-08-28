import { DataFlowHealth, DataSource } from '../../types/grid';
import { Database, CheckCircle, AlertTriangle, XCircle, Clock, Zap, Server, Cpu, Factory, Wind } from 'lucide-react';

interface Props {
  dataFlowHealth: DataFlowHealth[];
}

function statusIcon(status: string) {
  switch (status) {
    case 'verified': return <CheckCircle size={12} className="text-emerald-400" />;
    case 'warning': return <AlertTriangle size={12} className="text-yellow-400" />;
    case 'failed': return <XCircle size={12} className="text-red-400" />;
    default: return <Clock size={12} className="text-cyber-text-dim" />;
  }
}

const sourceIcons: Partial<Record<DataSource, typeof Zap>> = {
  EIA_GRID: Zap,
  ENTSOE: Zap,
  USGS_EGRID: Factory,
  OPENELEC: Wind,
  SYNTHETIC: Database,
  DATACENTER_MAP: Server,
  AI_CLUSTER: Cpu,
};

const sourceColors: Partial<Record<DataSource, string>> = {
  EIA_GRID: '#f59e0b',
  ENTSOE: '#00ffcc',
  USGS_EGRID: '#3b82f6',
  OPENELEC: '#10b981',
  SYNTHETIC: '#6b7280',
  DATACENTER_MAP: '#ec4899',
  AI_CLUSTER: '#ef4444',
};

function sourceIcon(source: DataSource) {
  const Icon = sourceIcons[source] ?? Database;
  const color = sourceColors[source] ?? '#6b7280';
  return <Icon size={12} style={{ color }} />;
}

function statusColor(status: string): string {
  switch (status) {
    case 'verified': return 'text-emerald-400';
    case 'warning': return 'text-yellow-400';
    case 'failed': return 'text-red-400';
    default: return 'text-cyber-text-dim';
  }
}

function formatLatency(ms: number): string {
  if (ms < 1000) return ms + 'ms';
  return (ms / 1000).toFixed(1) + 's';
}

function formatBytes(b: number): string {
  if (b < 1024) return b + 'B';
  if (b < 1048576) return (b / 1024).toFixed(1) + 'KB';
  return (b / 1048576).toFixed(1) + 'MB';
}

function scoreColor(score: number): string {
  if (score >= 80) return 'bg-emerald-500';
  if (score >= 60) return 'bg-yellow-500';
  if (score >= 40) return 'bg-orange-500';
  return 'bg-red-500';
}

export default function DataFlowPanel({ dataFlowHealth }: Props) {
  return (
    <div className="border-b border-cyber-border">
      <div className="p-3">
        <div className="flex items-center gap-2 mb-2">
          <Database size={14} className="text-cyber-accent" />
          <h3 className="text-xs font-bold text-cyber-text">Data Flow Pipeline</h3>
        </div>
        {dataFlowHealth.length === 0 ? (
          <div className="text-xs text-cyber-text-dim italic py-2">No pipeline data yet.</div>
        ) : (
          <div className="space-y-2">
            {dataFlowHealth.map((flow) => (
              <div key={flow.source} className="bg-cyber-bg/50 px-2 py-2 rounded border border-cyber-border text-xs space-y-1">
                <div className="flex items-center gap-2">
                  {statusIcon(flow.status)}
                  {sourceIcon(flow.source)}
                  <span className="text-cyber-text font-medium">{flow.sourceName || flow.source}</span>
                  <span className={'text-[10px] ' + statusColor(flow.status) + ' uppercase ml-auto'}>{flow.status}</span>
                </div>
                <div className="grid grid-cols-3 gap-1 text-[10px] text-cyber-text-dim">
                  <div><span className="text-cyber-text">{formatLatency(flow.fetchLatencyMs)}</span> latency</div>
                  <div><span className="text-cyber-text">{flow.assetsReceived}</span> assets</div>
                  <div><span className="text-cyber-text">{formatBytes(flow.payloadSizeBytes)}</span></div>
                </div>
                {(flow.duplicateCount > 0 || flow.outOfOrderCount > 0 || flow.missingFieldCount > 0) && (
                  <div className="flex gap-2 text-[10px] text-orange-400">
                    {flow.duplicateCount > 0 && <span>{flow.duplicateCount} dups</span>}
                    {flow.outOfOrderCount > 0 && <span>{flow.outOfOrderCount} reordered</span>}
                    {flow.missingFieldCount > 0 && <span>{flow.missingFieldCount} missing</span>}
                  </div>
                )}
                <div className="h-1 bg-cyber-border rounded-full overflow-hidden">
                  <div
                    className={'h-full ' + scoreColor(flow.pipelineScore) + ' transition-all duration-500'}
                    style={{ width: Math.min(flow.pipelineScore, 100) + '%' }}
                  />
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
