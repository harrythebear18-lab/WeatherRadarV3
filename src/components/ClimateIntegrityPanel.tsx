import { useState } from 'react';
import { IntegrityUpdate, ClimateAlert, IntegrityStatus, SensorHealth, SensorCheck, DataFlowHealth, PipelineCheck, CrossVerification, VerificationFlag, NearbyComparison, PhysicalCheck, StatisticalCheck, TemporalCheck, CrossSourceCheck, ClimateDataSource } from '../types';
import { Shield, Activity, AlertTriangle, CheckCircle, XCircle, Clock, Radio, Database, GitCompare, Radar, Waves, Droplets, Wind, Thermometer, Cloud, Zap, Info, AlertCircle, Bell, BellOff, ChevronDown, ChevronRight, Gauge, TrendingDown, MapPin, Layers } from 'lucide-react';

interface Props {
  integrity: IntegrityUpdate | null;
  alerts: ClimateAlert[];
  onSnooze?: (ms: number) => void;
  onWhitelist?: (stationId: string) => void;
}

function scoreColor(score: number): string {
  if (score >= 80) return 'text-emerald-400';
  if (score >= 60) return 'text-yellow-400';
  if (score >= 40) return 'text-orange-400';
  return 'text-red-400';
}

function scoreBg(score: number): string {
  if (score >= 80) return 'bg-emerald-500';
  if (score >= 60) return 'bg-yellow-500';
  if (score >= 40) return 'bg-orange-500';
  return 'bg-red-500';
}

function ScoreBar({ label, score }: { label: string; score: number }) {
  return (
    <div className="space-y-1">
      <div className="flex justify-between text-xs">
        <span className="text-cyber-text-dim">{label}</span>
        <span className={scoreColor(score)}>{score.toFixed(1)}</span>
      </div>
      <div className="h-1.5 bg-cyber-border rounded-full overflow-hidden">
        <div
          className={`h-full ${scoreBg(score)} transition-all duration-500`}
          style={{ width: `${Math.min(score, 100)}%` }}
        />
      </div>
    </div>
  );
}

function statusIcon(status: string) {
  switch (status) {
    case 'verified':
      return <CheckCircle size={12} className="text-emerald-400" />;
    case 'warning':
      return <AlertTriangle size={12} className="text-yellow-400" />;
    case 'failed':
      return <XCircle size={12} className="text-red-400" />;
    case 'stale':
      return <Clock size={12} className="text-orange-400" />;
    default:
      return <Radio size={12} className="text-cyber-text-dim" />;
  }
}

function statusColor(status: string): string {
  switch (status) {
    case 'verified': return 'text-emerald-400';
    case 'warning': return 'text-yellow-400';
    case 'failed': return 'text-red-400';
    case 'stale': return 'text-orange-400';
    default: return 'text-cyber-text-dim';
  }
}

function formatAge(ms: number): string {
  const min = Math.floor(ms / 60000);
  if (min < 60) return `${min}m ago`;
  const hr = Math.floor(min / 60);
  if (hr < 24) return `${hr}h ago`;
  return `${Math.floor(hr / 24)}d ago`;
}

function formatLatency(ms: number): string {
  if (ms < 1000) return `${ms}ms`;
  return `${(ms / 1000).toFixed(1)}s`;
}

function formatBytes(b: number): string {
  if (b < 1024) return `${b}B`;
  if (b < 1048576) return `${(b / 1024).toFixed(1)}KB`;
  return `${(b / 1048576).toFixed(1)}MB`;
}

function flagIcon(severity: string) {
  switch (severity) {
    case 'critical':
      return <AlertCircle size={12} className="text-red-400" />;
    case 'warning':
      return <AlertTriangle size={12} className="text-yellow-400" />;
    default:
      return <Info size={12} className="text-cyber-accent" />;
  }
}

function flagColor(severity: string): string {
  switch (severity) {
    case 'critical': return 'text-red-400';
    case 'warning': return 'text-yellow-400';
    default: return 'text-cyber-accent';
  }
}

const sourceIcons: Partial<Record<ClimateDataSource, typeof Waves>> = {
  NOAA_NDBC: Waves,
  ARGO: Droplets,
  BGC_ARGO: Droplets,
  NOAA_ERDDAP: Waves,
  GTSPP: Droplets,
  TAO_PIRATA: Waves,
  PMEL_CO2: Wind,
  NWS_WEATHER: Cloud,
  NHC_STORM: Cloud,
  BLITZORTUNG_LIGHTNING: Zap,
};

const sourceColors: Partial<Record<ClimateDataSource, string>> = {
  NOAA_NDBC: '#00ffcc',
  ARGO: '#06b6d4',
  BGC_ARGO: '#22d3ee',
  NOAA_ERDDAP: '#3b82f6',
  GTSPP: '#8b5cf6',
  TAO_PIRATA: '#f59e0b',
  PMEL_CO2: '#ec4899',
  NWS_WEATHER: '#84cc16',
  NHC_STORM: '#ef4444',
  BLITZORTUNG_LIGHTNING: '#fbbf24',
};

function sourceIcon(source: ClimateDataSource) {
  const Icon = sourceIcons[source] ?? Thermometer;
  const color = sourceColors[source] ?? '#6b7280';
  return <Icon size={12} style={{ color }} />;
}

const severityColors: Record<string, string> = {
  critical: '#ef4444',
  warning: '#f59e0b',
  info: '#3b82f6',
};

export function ClimateIntegrityPanel({ integrity, alerts, onSnooze, onWhitelist }: Props) {
  const [showAlerts, setShowAlerts] = useState(true);
  const [showFlaggedOnly, setShowFlaggedOnly] = useState(true);
  const [expandedSensors, setExpandedSensors] = useState<Set<string>>(new Set());
  const [expandedFlows, setExpandedFlows] = useState<Set<string>>(new Set());
  const [expandedVers, setExpandedVers] = useState<Set<string>>(new Set());

  const toggleSet = (set: Set<string>, id: string): Set<string> => {
    const next = new Set(set);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    return next;
  };

  if (!integrity || !integrity.summary) {
    return (
      <div className="h-full flex items-center justify-center text-cyber-text-dim text-sm">
        <div className="text-center space-y-2">
          <Shield size={32} className="mx-auto opacity-30" />
          <p>Waiting for integrity data...</p>
        </div>
      </div>
    );
  }

  const summary = integrity.summary;

  // Sensor Health sub-panel
  const sensors = (integrity.sensorHealth ?? []).map(([id, h]: [string, SensorHealth]) => ({ id, ...h }));
  const sortedSensors = sensors.sort((a, b) => {
    const order: Record<string, number> = { failed: 0, stale: 1, warning: 2, unknown: 3, verified: 4 };
    return (order[a.status] ?? 5) - (order[b.status] ?? 5);
  });
  const flaggedSensors = sortedSensors.filter((s) => s.status !== 'verified');
  const displayedSensors = showFlaggedOnly ? flaggedSensors.slice(0, 50) : sortedSensors.slice(0, 100);
  const verifiedCount = sortedSensors.filter((s) => s.status === 'verified').length;

  // Cross-verification sub-panel
  const crossVers = integrity.crossVerifications ?? [];
  const flaggedVers = crossVers.filter((v) => v.flags.length > 0 || v.status === 'invalidated');
  const invalidatedVers = crossVers.filter((v) => v.status === 'invalidated');
  const sortedVers = [...(showFlaggedOnly ? flaggedVers : crossVers)].sort((a, b) => {
    const sevOrder: Record<string, number> = { critical: 0, warning: 1, info: 2 };
    const aMax = a.flags.length > 0 ? Math.min(...a.flags.map((f) => sevOrder[f.severity] ?? 3)) : 4;
    const bMax = b.flags.length > 0 ? Math.min(...b.flags.map((f) => sevOrder[f.severity] ?? 3)) : 4;
    return aMax - bMax;
  });

  return (
    <div className="overflow-y-auto">
      {/* Overall Score */}
      <div className="p-3 border-b border-cyber-border">
        <div className="flex items-center gap-2 mb-3">
          <Shield size={16} className="text-cyber-accent" />
          <h2 className="text-sm font-bold text-cyber-text">Integrity Dashboard</h2>
        </div>

        <div className="grid grid-cols-3 gap-2 mb-3">
          <div className="text-center">
            <div className={`text-2xl font-bold ${scoreColor(summary.overallScore)}`}>
              {summary.overallScore.toFixed(0)}
            </div>
            <div className="text-[10px] text-cyber-text-dim">Overall</div>
          </div>
          <div className="text-center">
            <div className="text-2xl font-bold text-cyber-text">
              {summary.totalSensorsMonitored}
            </div>
            <div className="text-[10px] text-cyber-text-dim">Sensors</div>
          </div>
          <div className="text-center">
            <div className="text-2xl font-bold text-cyber-text">
              {summary.dataPointsVerified}
            </div>
            <div className="text-[10px] text-cyber-text-dim">Data Pts</div>
          </div>
        </div>

        <div className="space-y-2">
          <ScoreBar label="Sensor Layer" score={summary.sensorLayerScore} />
          <ScoreBar label="Data Flow Layer" score={summary.dataFlowLayerScore} />
          <ScoreBar label="Results Layer" score={summary.resultsLayerScore} />
        </div>
      </div>

      {/* Quick Stats */}
      <div className="p-3 border-b border-cyber-border grid grid-cols-2 gap-2 text-xs">
        <div className="flex items-center gap-1.5">
          <CheckCircle size={12} className="text-emerald-400" />
          <span className="text-cyber-text-dim">Verified:</span>
          <span className="text-cyber-text">{summary.sensorsVerified}</span>
        </div>
        <div className="flex items-center gap-1.5">
          <AlertTriangle size={12} className="text-yellow-400" />
          <span className="text-cyber-text-dim">Warning:</span>
          <span className="text-cyber-text">{summary.sensorsWarning}</span>
        </div>
        <div className="flex items-center gap-1.5">
          <XCircle size={12} className="text-red-400" />
          <span className="text-cyber-text-dim">Failed:</span>
          <span className="text-cyber-text">{summary.sensorsFailed}</span>
        </div>
        <div className="flex items-center gap-1.5">
          <Activity size={12} className="text-cyber-accent" />
          <span className="text-cyber-text-dim">Pipelines:</span>
          <span className="text-cyber-text">{summary.pipelinesActive}/{summary.pipelinesActive + summary.pipelinesDegraded}</span>
        </div>
        <div className="flex items-center gap-1.5">
          <GitCompare size={12} className="text-cyber-accent" />
          <span className="text-cyber-text-dim">Cross-src:</span>
          <span className="text-cyber-text">{summary.crossSourceMatches}/{summary.crossSourceMatches + summary.crossSourceMismatches}</span>
        </div>
        <div className="flex items-center gap-1.5">
          <AlertTriangle size={12} className="text-orange-400" />
          <span className="text-cyber-text-dim">Flags:</span>
          <span className="text-cyber-text">{summary.totalFlags}</span>
          {summary.criticalFlags > 0 && (
            <span className="text-red-400">({summary.criticalFlags} crit)</span>
          )}
        </div>
      </div>

      {/* Snooze + View controls */}
      <div className="px-3 py-2 border-b border-cyber-border flex items-center gap-2 flex-wrap">
        {onSnooze && (
          <>
            <button
              onClick={() => onSnooze(30 * 60 * 1000)}
              className="flex items-center gap-1 px-2 py-1 text-[10px] rounded border border-cyber-border text-cyber-text-dim hover:text-cyber-warning hover:border-cyber-warning transition-colors"
            >
              <BellOff size={10} /> Snooze 30m
            </button>
            <button
              onClick={() => onSnooze(0)}
              className="flex items-center gap-1 px-2 py-1 text-[10px] rounded border border-cyber-border text-cyber-text-dim hover:text-cyber-accent hover:border-cyber-accent transition-colors"
            >
              <Bell size={10} /> Resume
            </button>
          </>
        )}
        <button
          onClick={() => setShowFlaggedOnly(!showFlaggedOnly)}
          className={`flex items-center gap-1 px-2 py-1 text-[10px] rounded border transition-colors ml-auto ${
            showFlaggedOnly
              ? 'border-cyber-accent/30 text-cyber-accent bg-cyber-accent/10'
              : 'border-cyber-border text-cyber-text-dim hover:text-cyber-text'
          }`}
        >
          {showFlaggedOnly ? 'Flagged only' : 'Showing all'}
        </button>
      </div>

      {/* Alerts */}
      {alerts.length > 0 && (
        <div className="border-b border-cyber-border">
          <div className="p-3">
            <button
              onClick={() => setShowAlerts(!showAlerts)}
              className="flex items-center gap-2 mb-2 w-full"
            >
              <AlertCircle size={14} className="text-red-400" />
              <h3 className="text-xs font-bold text-cyber-text">Alerts</h3>
              <span className="text-xs text-cyber-text-dim ml-auto">{alerts.length}</span>
              {showAlerts ? <span className="text-cyber-text-dim">▾</span> : <span className="text-cyber-text-dim">▸</span>}
            </button>
            {showAlerts && (
              <div className="space-y-1.5 max-h-40 overflow-y-auto">
                {alerts.slice(0, 30).map((alert) => (
                  <div
                    key={alert.id}
                    className="flex items-start gap-2 text-xs bg-cyber-bg/50 px-2 py-1.5 rounded border border-cyber-border"
                    style={{ borderLeft: `2px solid ${severityColors[alert.severity] ?? '#6b7280'}` }}
                  >
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span
                          className="text-[9px] uppercase font-bold"
                          style={{ color: severityColors[alert.severity] ?? '#6b7280' }}
                        >
                          {alert.severity}
                        </span>
                        <span className="text-[10px] text-cyber-text-dim">{alert.type.replace(/_/g, ' ')}</span>
                      </div>
                      <div className="text-[10px] text-cyber-text mt-0.5">{alert.message}</div>
                      <div className="text-[9px] text-cyber-text-dim mt-0.5">
                        {alert.stationName} · {new Date(alert.timestamp).toLocaleTimeString()}
                      </div>
                    </div>
                    {onWhitelist && (
                      <button
                        onClick={() => onWhitelist(alert.stationId)}
                        className="text-[8px] text-cyber-text-dim hover:text-cyber-accent transition-colors flex-shrink-0"
                        title="Whitelist station"
                      >
                        WL
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* New Sensors Detected */}
      {integrity.newStations && integrity.newStations.length > 0 && (
        <div className="p-3 border-b border-cyber-border">
          <div className="flex items-center gap-2 mb-2">
            <Radar size={14} className="text-cyan-400 animate-pulse" />
            <h3 className="text-xs font-bold text-cyber-text">
              New Sensors ({integrity.newStations.length})
            </h3>
          </div>
          <div className="space-y-1.5 max-h-48 overflow-y-auto">
            {integrity.newStations.slice(0, 50).map((s) => (
              <div
                key={s.id}
                className="flex items-center justify-between text-xs bg-cyber-bg/50 rounded px-2 py-1.5 border border-cyber-border/50"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span className={`w-2 h-2 rounded-full flex-shrink-0 ${
                    s.type === 'argo_float' ? 'bg-cyan-400' :
                    s.type === 'buoy' ? 'bg-teal-400' :
                    s.type === 'weather_station' ? 'bg-lime-400' :
                    s.type === 'carbon_station' ? 'bg-pink-400' :
                    'bg-blue-400'
                  }`} />
                  <div className="min-w-0">
                    <div className="text-cyber-text truncate font-medium">{s.name}</div>
                    <div className="text-cyber-text-dim text-[10px]">
                      {s.type.replace(/_/g, ' ')} · {s.source.replace(/_/g, ' ')}
                    </div>
                  </div>
                </div>
                <div className="text-cyber-text-dim text-[10px] flex-shrink-0 ml-2">
                  {s.lat.toFixed(1)}°, {s.lon.toFixed(1)}°
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Sensor Health Sub-panel */}
      <div className="border-b border-cyber-border">
        <div className="p-3">
          <div className="flex items-center gap-2 mb-2">
            <Radio size={14} className="text-cyber-accent" />
            <h3 className="text-xs font-bold text-cyber-text">Sensor Health</h3>
            <span className="text-xs text-cyber-text-dim ml-auto">
              {verifiedCount}/{sortedSensors.length} verified
            </span>
          </div>

          {displayedSensors.length === 0 ? (
            <div className="text-xs text-cyber-text-dim italic py-2 flex items-center gap-1.5">
              <CheckCircle size={12} className="text-emerald-400" />
              All {sortedSensors.length} sensors transmitting normally.
            </div>
          ) : (
            <div className="space-y-1.5 max-h-64 overflow-y-auto">
              {displayedSensors.map((s) => {
                const isExpanded = expandedSensors.has(s.id);
                return (
                  <div
                    key={s.id}
                    className="text-xs bg-cyber-bg/50 px-2 py-1.5 rounded border border-cyber-border"
                  >
                    <div
                      className="flex items-center gap-2 cursor-pointer"
                      onClick={() => setExpandedSensors((prev) => toggleSet(prev, s.id))}
                    >
                      {statusIcon(s.status)}
                      <div className="flex-1 min-w-0">
                        <div className="text-cyber-text truncate">{s.stationId}</div>
                        <div className="text-cyber-text-dim text-[10px]">
                          {formatAge(Date.now() - s.lastTransmission)} · {s.transmissionCount} tx
                          {s.driftDetected && ' · drift detected'}
                          {s.calibrationStatus === 'drift' && ' · needs cal'}
                        </div>
                      </div>
                      <span className={`text-[10px] ${statusColor(s.status)} uppercase`}>
                        {s.status}
                      </span>
                      {s.checks && s.checks.length > 0 && (
                        isExpanded
                          ? <ChevronDown size={12} className="text-cyber-text-dim flex-shrink-0" />
                          : <ChevronRight size={12} className="text-cyber-text-dim flex-shrink-0" />
                      )}
                    </div>
                    {isExpanded && s.checks && s.checks.length > 0 && (
                      <div className="mt-1.5 ml-5 space-y-1 border-l border-cyber-border pl-2">
                        <div className="grid grid-cols-2 gap-1 text-[9px] text-cyber-text-dim mb-1">
                          <div>Score: <span className="text-cyber-text">{s.integrityScore.toFixed(0)}</span></div>
                          <div>Uptime: <span className="text-cyber-text">{s.uptimePercent.toFixed(1)}%</span></div>
                          <div>Regularity: <span className="text-cyber-text">{(s.transmissionRegularity * 100).toFixed(0)}%</span></div>
                          <div>Missed: <span className="text-cyber-text">{s.missedTransmissions}</span></div>
                          {s.fieldsMissing.length > 0 && (
                            <div className="col-span-2">Missing fields: <span className="text-orange-400">{s.fieldsMissing.join(', ')}</span></div>
                          )}
                          {s.driftDetails.length > 0 && (
                            <div className="col-span-2">Drift: <span className="text-yellow-400">{s.driftDetails.join('; ')}</span></div>
                          )}
                        </div>
                        {s.checks.map((c: SensorCheck, i: number) => (
                          <div key={i} className="flex items-start gap-1.5">
                            {statusIcon(c.status)}
                            <div className="flex-1 min-w-0">
                              <span className="text-cyber-text">{c.check}</span>
                              {c.value && <span className="text-cyber-text-dim ml-1">{c.value}</span>}
                              <div className="text-[9px] text-cyber-text-dim">{c.message}</div>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Data Flow Pipeline Sub-panel */}
      <div className="border-b border-cyber-border">
        <div className="p-3">
          <div className="flex items-center gap-2 mb-2">
            <Database size={14} className="text-cyber-accent" />
            <h3 className="text-xs font-bold text-cyber-text">Data Flow Pipeline</h3>
          </div>

          {(integrity.dataFlowHealth ?? []).length === 0 ? (
            <div className="text-xs text-cyber-text-dim italic py-2">No pipeline data yet.</div>
          ) : (
            <div className="space-y-2">
              {(integrity.dataFlowHealth ?? []).map((flow: DataFlowHealth, flowIdx: number) => {
                const isExpanded = expandedFlows.has(`${flow.source}-${flowIdx}`);
                return (
                  <div
                    key={`${flow.source}-${flowIdx}`}
                    className="bg-cyber-bg/50 px-2 py-2 rounded border border-cyber-border text-xs space-y-1"
                  >
                    <div
                      className="flex items-center gap-2 cursor-pointer"
                      onClick={() => setExpandedFlows((prev) => toggleSet(prev, `${flow.source}-${flowIdx}`))}
                    >
                      {statusIcon(flow.status)}
                      {sourceIcon(flow.source)}
                      <span className="text-cyber-text font-medium">{flow.sourceName || flow.source}</span>
                      <span className={`text-[10px] ${statusColor(flow.status)} uppercase ml-auto`}>
                        {flow.status}
                      </span>
                      {flow.pipelineChecks && flow.pipelineChecks.length > 0 && (
                        isExpanded
                          ? <ChevronDown size={12} className="text-cyber-text-dim flex-shrink-0" />
                          : <ChevronRight size={12} className="text-cyber-text-dim flex-shrink-0" />
                      )}
                    </div>

                    <div className="grid grid-cols-3 gap-1 text-[10px] text-cyber-text-dim">
                      <div>
                        <span className="text-cyber-text">{formatLatency(flow.fetchLatencyMs)}</span> latency
                      </div>
                      <div>
                        <span className="text-cyber-text">{flow.stationsReceived}</span> stations
                      </div>
                      <div>
                        <span className="text-cyber-text">{formatBytes(flow.payloadSizeBytes)}</span>
                      </div>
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
                        className={`h-full ${
                          flow.pipelineScore >= 80 ? 'bg-emerald-500' :
                          flow.pipelineScore >= 60 ? 'bg-yellow-500' :
                          flow.pipelineScore >= 40 ? 'bg-orange-500' : 'bg-red-500'
                        } transition-all duration-500`}
                        style={{ width: `${Math.min(flow.pipelineScore, 100)}%` }}
                      />
                    </div>

                    {isExpanded && flow.pipelineChecks && flow.pipelineChecks.length > 0 && (
                      <div className="mt-1.5 ml-5 space-y-1 border-l border-cyber-border pl-2">
                        <div className="grid grid-cols-2 gap-1 text-[9px] text-cyber-text-dim mb-1">
                          <div>Expected: <span className="text-cyber-text">{flow.stationsExpected}</span></div>
                          <div>Received: <span className="text-cyber-text">{flow.stationsReceived}</span></div>
                          <div>Completeness: <span className="text-cyber-text">{flow.completenessPercent.toFixed(1)}%</span></div>
                          <div>Avg latency: <span className="text-cyber-text">{formatLatency(flow.avgLatencyMs)}</span></div>
                          <div>Packets: <span className="text-cyber-text">{flow.totalPackets}</span></div>
                          <div>Dropped: <span className={flow.droppedPackets > 0 ? 'text-orange-400' : 'text-cyber-text'}>{flow.droppedPackets}</span></div>
                        </div>
                        {flow.pipelineChecks.map((c: PipelineCheck, i: number) => (
                          <div key={i} className="flex items-start gap-1.5">
                            {statusIcon(c.status)}
                            <div className="flex-1 min-w-0">
                              <span className="text-cyber-text">{c.check}</span>
                              <div className="text-[9px] text-cyber-text-dim">{c.message}</div>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Cross-Verification Sub-panel */}
      <div className="border-b border-cyber-border">
        <div className="p-3">
          <div className="flex items-center gap-2 mb-2">
            <GitCompare size={14} className="text-cyber-accent" />
            <h3 className="text-xs font-bold text-cyber-text">Cross-Verification</h3>
            <span className="text-xs text-cyber-text-dim ml-auto">
              {crossVers.length - flaggedVers.length}/{crossVers.length} clean
            </span>
          </div>

          {invalidatedVers.length > 0 && (
            <div className="mb-2 space-y-1">
              <div className="px-2 py-1 bg-red-900/20 border border-red-800/40 rounded text-[10px] text-red-400">
                {invalidatedVers.length} station{invalidatedVers.length !== 1 ? 's' : ''} auto-invalidated — awaiting next data transmission to re-verify
              </div>
              {invalidatedVers.slice(0, 10).map((v) => (
                <div key={v.stationId} className="px-2 py-1 bg-red-900/10 border border-red-800/20 rounded text-[10px]">
                  <div className="flex items-center gap-1.5">
                    <XCircle size={9} className="text-red-400 flex-shrink-0" />
                    <span className="text-cyber-text font-medium truncate">{v.stationName || v.stationId}</span>
                    <span className="text-[8px] text-red-500 font-bold bg-red-900/30 px-1 rounded ml-auto">INVALIDATED</span>
                  </div>
                  {v.flags.filter(f => f.severity === 'critical').slice(0, 2).map((f, i) => (
                    <div key={i} className="text-[9px] text-cyber-text-dim ml-3 mt-0.5">
                      {f.type.replace(/_/g, ' ')}: {f.message}
                    </div>
                  ))}
                </div>
              ))}
            </div>
          )}

          {sortedVers.length === 0 ? (
            <div className="text-xs text-cyber-text-dim italic py-2 flex items-center gap-1.5">
              <CheckCircle size={12} className="text-emerald-400" />
              All {crossVers.length} measurements pass verification.
            </div>
          ) : (
            <div className="space-y-1.5 max-h-64 overflow-y-auto">
              {sortedVers.slice(0, 50).map((v: CrossVerification) => {
                const isExpanded = expandedVers.has(v.stationId);
                return (
                  <div
                    key={v.stationId}
                    className="bg-cyber-bg/50 px-2 py-1.5 rounded border border-cyber-border text-xs space-y-1"
                  >
                    <div
                      className="flex items-center gap-1.5 cursor-pointer"
                      onClick={() => setExpandedVers((prev) => toggleSet(prev, v.stationId))}
                    >
                      <span className="text-cyber-text font-medium truncate">{v.stationName || v.stationId}</span>
                      {v.status === 'invalidated' && (
                        <span className="text-[8px] text-red-500 font-bold bg-red-900/30 px-1 rounded">INVALIDATED</span>
                      )}
                      <span className="text-[10px] text-cyber-text-dim ml-auto">
                        {v.verificationScore.toFixed(0)}/100
                      </span>
                      {isExpanded
                        ? <ChevronDown size={12} className="text-cyber-text-dim flex-shrink-0" />
                        : <ChevronRight size={12} className="text-cyber-text-dim flex-shrink-0" />}
                    </div>

                    {v.flags.map((f: VerificationFlag, i: number) => (
                      <div key={i} className="flex items-start gap-1.5">
                        {flagIcon(f.severity)}
                        <div className="flex-1 min-w-0">
                          <span className={`text-[10px] ${flagColor(f.severity)} uppercase`}>
                            {f.type.replace(/_/g, ' ')}
                          </span>
                          {f.field && (
                            <span className="text-[10px] text-cyber-text-dim"> · {f.field}</span>
                          )}
                          <div className="text-[10px] text-cyber-text-dim">{f.message}</div>
                        </div>
                      </div>
                    ))}

                    {isExpanded && (
                      <div className="mt-1 ml-3 space-y-2 border-l border-cyber-border pl-2">
                        {/* Physical Plausibility */}
                        {v.physicalPlausibility && v.physicalPlausibility.length > 0 && (
                          <div className="space-y-0.5">
                            <div className="flex items-center gap-1 text-[9px] text-cyber-text-dim uppercase">
                              <Gauge size={9} /> Physical Bounds
                            </div>
                            {v.physicalPlausibility.map((p: PhysicalCheck, i: number) => (
                              <div key={i} className="flex items-center gap-1.5 text-[10px]">
                                {p.passed
                                  ? <CheckCircle size={9} className="text-emerald-400 flex-shrink-0" />
                                  : <XCircle size={9} className="text-red-400 flex-shrink-0" />}
                                <span className="text-cyber-text-dim">{p.field}</span>
                                <span className={p.passed ? 'text-cyber-text' : 'text-red-400'}>
                                  {p.value.toFixed(2)}
                                </span>
                                <span className="text-cyber-text-dim">[{p.min}, {p.max}]</span>
                              </div>
                            ))}
                          </div>
                        )}

                        {/* Statistical Outlier */}
                        {v.statisticalOutlier && (
                          <div className="space-y-0.5">
                            <div className="flex items-center gap-1 text-[9px] text-cyber-text-dim uppercase">
                              <TrendingDown size={9} /> Statistical Outlier
                            </div>
                            <div className="text-[10px] text-cyber-text-dim">
                              z-score: <span className={Math.abs(v.statisticalOutlier.zScore) > 3 ? 'text-red-400' : Math.abs(v.statisticalOutlier.zScore) > 2 ? 'text-yellow-400' : 'text-cyber-text'}>{v.statisticalOutlier.zScore.toFixed(2)}</span>
                              <span className="ml-2">mean: <span className="text-cyber-text">{v.statisticalOutlier.mean.toFixed(2)}</span></span>
                              <span className="ml-2">σ: <span className="text-cyber-text">{v.statisticalOutlier.stdDev.toFixed(2)}</span></span>
                              <span className="ml-2">n: <span className="text-cyber-text">{v.statisticalOutlier.sampleSize}</span></span>
                            </div>
                            <div className="text-[9px] text-cyber-text-dim">{v.statisticalOutlier.message}</div>
                          </div>
                        )}

                        {/* Temporal Consistency */}
                        {v.temporalConsistency && (
                          <div className="space-y-0.5">
                            <div className="flex items-center gap-1 text-[9px] text-cyber-text-dim uppercase">
                              <Clock size={9} /> Temporal Consistency
                            </div>
                            <div className="text-[10px] text-cyber-text-dim">
                              rate: <span className={Math.abs(v.temporalConsistency.rateOfChange) > v.temporalConsistency.maxExpectedRate ? 'text-red-400' : 'text-cyber-text'}>{v.temporalConsistency.rateOfChange.toFixed(2)}/s</span>
                              <span className="ml-2">max: <span className="text-cyber-text">{v.temporalConsistency.maxExpectedRate}/s</span></span>
                              {v.temporalConsistency.previousValue !== undefined && (
                                <span className="ml-2">prev: <span className="text-cyber-text">{v.temporalConsistency.previousValue.toFixed(2)}</span></span>
                              )}
                              <span className="ml-2">curr: <span className="text-cyber-text">{v.temporalConsistency.currentValue.toFixed(2)}</span></span>
                            </div>
                            <div className="text-[9px] text-cyber-text-dim">{v.temporalConsistency.message}</div>
                          </div>
                        )}

                        {/* Nearby Comparisons */}
                        {v.nearbyComparisons && v.nearbyComparisons.length > 0 && (
                          <div className="space-y-0.5">
                            <div className="flex items-center gap-1 text-[9px] text-cyber-text-dim uppercase">
                              <MapPin size={9} /> Nearby Comparisons ({v.nearbyComparisons.length})
                            </div>
                            {v.nearbyComparisons.slice(0, 8).map((nc: NearbyComparison, i: number) => (
                              <div key={i} className="flex items-center gap-1.5 text-[10px]">
                                {nc.withinTolerance
                                  ? <CheckCircle size={9} className="text-emerald-400 flex-shrink-0" />
                                  : <AlertTriangle size={9} className="text-yellow-400 flex-shrink-0" />}
                                <span className="text-cyber-text-dim truncate">{nc.stationName}</span>
                                <span className="text-cyber-text-dim">{nc.field}</span>
                                <span className="text-cyber-text">{nc.ourValue.toFixed(1)}</span>
                                <span className="text-cyber-text-dim">vs</span>
                                <span className="text-cyber-text">{nc.theirValue.toFixed(1)}</span>
                                <span className={nc.withinTolerance ? 'text-emerald-400' : 'text-yellow-400'}>Δ{nc.delta.toFixed(1)}</span>
                                <span className="text-cyber-text-dim ml-auto">{nc.distanceKm.toFixed(0)}km</span>
                              </div>
                            ))}
                          </div>
                        )}

                        {/* Cross-Source Agreement */}
                        {v.crossSourceAgreement && v.crossSourceAgreement.length > 0 && (
                          <div className="space-y-0.5">
                            <div className="flex items-center gap-1 text-[9px] text-cyber-text-dim uppercase">
                              <Layers size={9} /> Cross-Source Agreement
                            </div>
                            {v.crossSourceAgreement.map((cs: CrossSourceCheck, i) => (
                              <div key={i} className="flex items-center gap-1.5 text-[10px]">
                                {cs.agreement
                                  ? <CheckCircle size={9} className="text-emerald-400 flex-shrink-0" />
                                  : <XCircle size={9} className="text-red-400 flex-shrink-0" />}
                                <span className="text-cyber-text-dim">{cs.field}</span>
                                <span className="text-cyber-text">{cs.sources.join(' vs ')}</span>
                                <span className={cs.agreement ? 'text-emerald-400' : 'text-red-400'}>
                                  {cs.agreement ? 'match' : `Δ${cs.spread.toFixed(1)}`}
                                </span>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    )}

                    {!isExpanded && v.crossSourceAgreement && v.crossSourceAgreement.length > 0 && (
                      <div className="flex gap-2 text-[10px] pt-0.5 border-t border-cyber-border">
                        {v.crossSourceAgreement.map((cs, i) => (
                          <span
                            key={i}
                            className={cs.agreement ? 'text-emerald-400' : 'text-red-400'}
                          >
                            {cs.sources.join(' vs ')}: {cs.agreement ? 'match' : `Δ${cs.spread.toFixed(1)}`}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
