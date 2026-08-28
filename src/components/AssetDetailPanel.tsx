import { useRef, useEffect } from 'react';
import { GridAsset, AssetMeasurement, AssetHealth, GridCrossVerification, ASSET_TYPE_LABELS, ENERGY_TYPE_LABELS, ENERGY_TYPE_COLORS } from '../types/grid';
import { X, Zap, Server, Cpu, Wind, Battery, Factory, Radio, Box, Activity, Thermometer, Gauge, Clock, Link2, AlertTriangle, CheckCircle, XCircle, TrendingUp } from 'lucide-react';

interface AssetDetailPanelProps {
  asset: GridAsset;
  measurement: AssetMeasurement | undefined;
  health: AssetHealth | undefined;
  verification: GridCrossVerification | undefined;
  interconnects: { id: string; sourceAssetId: string; targetAssetId: string; type: string; capacityTbps?: number; capacityMw?: number; latencyMs?: number; active: boolean; lastUpdate: number }[];
  history: AssetMeasurement[];
  onClose: () => void;
}

const typeIcons: Record<string, typeof Zap> = {
  power_plant: Factory,
  substation: Zap,
  transformer: Box,
  transmission_line: Activity,
  renewable_farm: Wind,
  battery_storage: Battery,
  data_center: Server,
  ai_center: Cpu,
  edge_node: Radio,
};

const statusColors: Record<string, string> = {
  verified: 'text-emerald-400',
  warning: 'text-yellow-400',
  failed: 'text-red-400',
  stale: 'text-orange-400',
  unknown: 'text-cyber-text-dim',
  invalidated: 'text-red-500',
};

function formatVal(v: number | undefined, suffix: string): string {
  if (v === undefined) return '--';
  if (Math.abs(v) >= 1000) return `${(v / 1000).toFixed(2)} k${suffix}`;
  return `${v.toFixed(1)} ${suffix}`;
}

function Sparkline({ data, field, color }: { data: AssetMeasurement[]; field: keyof AssetMeasurement; color: string }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);

    const values = data.map((m) => Number(m[field] ?? 0)).filter((v) => v !== 0);
    if (values.length < 2) {
      ctx.fillStyle = '#5a6478';
      ctx.font = '9px monospace';
      ctx.fillText('Collecting...', 4, h / 2);
      return;
    }

    const min = Math.min(...values);
    const max = Math.max(...values);
    const range = max - min || 1;
    const pad = 3;

    ctx.strokeStyle = 'rgba(0,255,204,0.08)';
    ctx.lineWidth = 1;
    for (let i = 0; i <= 3; i++) {
      const y = pad + ((h - pad * 2) / 3) * i;
      ctx.beginPath();
      ctx.moveTo(pad, y);
      ctx.lineTo(w - pad, y);
      ctx.stroke();
    }

    ctx.beginPath();
    values.forEach((v, i) => {
      const x = pad + ((w - pad * 2) / (values.length - 1)) * i;
      const y = h - pad - ((v - min) / range) * (h - pad * 2);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.lineTo(w - pad, h - pad);
    ctx.lineTo(pad, h - pad);
    ctx.closePath();
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, color + '40');
    grad.addColorStop(1, color + '00');
    ctx.fillStyle = grad;
    ctx.fill();

    const lastX = pad + ((w - pad * 2) / (values.length - 1)) * (values.length - 1);
    const lastY = h - pad - ((values[values.length - 1] - min) / range) * (h - pad * 2);
    ctx.beginPath();
    ctx.arc(lastX, lastY, 2.5, 0, Math.PI * 2);
    ctx.fillStyle = color;
    ctx.fill();
  }, [data, field, color]);

  return <canvas ref={canvasRef} width={280} height={50} className="w-full" style={{ height: '50px' }} />;
}

export default function AssetDetailPanel({ asset, measurement, health, verification, interconnects, history, onClose }: AssetDetailPanelProps) {
  const Icon = typeIcons[asset.type] ?? Activity;
  const status = asset.invalidated ? 'invalidated' : verification?.status ?? health?.status ?? 'unknown';
  const connectedLinks = interconnects.filter((l) => l.sourceAssetId === asset.id || l.targetAssetId === asset.id);

  const metrics: { label: string; value: string; icon: typeof Activity }[] = [];

  if (measurement?.generationMw !== undefined) metrics.push({ label: 'Generation', value: formatVal(measurement.generationMw, 'MW'), icon: Zap });
  if (measurement?.loadMw !== undefined) metrics.push({ label: 'Load', value: formatVal(measurement.loadMw, 'MW'), icon: Activity });
  if (measurement?.voltageKv !== undefined) metrics.push({ label: 'Voltage', value: `${measurement.voltageKv.toFixed(0)} kV`, icon: Zap });
  if (measurement?.frequencyHz !== undefined) metrics.push({ label: 'Frequency', value: `${measurement.frequencyHz.toFixed(2)} Hz`, icon: Activity });
  if (measurement?.temperatureC !== undefined) metrics.push({ label: 'Temperature', value: `${measurement.temperatureC.toFixed(1)}°C`, icon: Thermometer });
  if (measurement?.utilizationPercent !== undefined) metrics.push({ label: 'Utilization', value: `${measurement.utilizationPercent.toFixed(1)}%`, icon: Gauge });
  if (measurement?.pue !== undefined) metrics.push({ label: 'PUE', value: measurement.pue.toFixed(2), icon: TrendingUp });
  if (measurement?.itLoadMw !== undefined) metrics.push({ label: 'IT Load', value: formatVal(measurement.itLoadMw, 'MW'), icon: Cpu });
  if (measurement?.totalFacilityLoadMw !== undefined) metrics.push({ label: 'Facility Load', value: formatVal(measurement.totalFacilityLoadMw, 'MW'), icon: Server });
  if (measurement?.coolingLoadMw !== undefined) metrics.push({ label: 'Cooling', value: formatVal(measurement.coolingLoadMw, 'MW'), icon: Thermometer });
  if (measurement?.storedMwh !== undefined) metrics.push({ label: 'Stored', value: formatVal(measurement.storedMwh, 'MWh'), icon: Battery });
  if (measurement?.maxStorageMwh !== undefined) metrics.push({ label: 'Max Storage', value: formatVal(measurement.maxStorageMwh, 'MWh'), icon: Battery });
  if (measurement?.carbonIntensityGco2Kwh !== undefined) metrics.push({ label: 'CO₂ Intensity', value: `${measurement.carbonIntensityGco2Kwh.toFixed(0)} g/kWh`, icon: Activity });
  if (measurement?.throughputTbps !== undefined) metrics.push({ label: 'Throughput', value: `${measurement.throughputTbps.toFixed(1)} Tbps`, icon: Activity });
  if (measurement?.latencyMs !== undefined) metrics.push({ label: 'Latency', value: `${measurement.latencyMs.toFixed(0)} ms`, icon: Clock });
  if (measurement?.availableRacks !== undefined) metrics.push({ label: 'Avail. Racks', value: String(measurement.availableRacks), icon: Server });

  const sparkField: keyof AssetMeasurement = asset.type === 'data_center' || asset.type === 'ai_center' || asset.type === 'edge_node'
    ? 'itLoadMw'
    : asset.type === 'battery_storage'
    ? 'storedMwh'
    : asset.type === 'power_plant' || asset.type === 'renewable_farm'
    ? 'generationMw'
    : 'loadMw';

  const sparkColor = asset.type === 'data_center' || asset.type === 'ai_center' ? '#ec4899' : asset.type === 'renewable_farm' ? '#10b981' : asset.type === 'battery_storage' ? '#8b5cf6' : '#00ffcc';

  return (
    <div className="absolute bottom-0 left-0 right-0 z-[500] bg-cyber-card/98 border-t border-cyber-accent/30 shadow-2xl backdrop-blur-md max-h-[45%] overflow-y-auto custom-scrollbar">
      <div className="flex items-center justify-between p-3 border-b border-cyber-border sticky top-0 bg-cyber-card z-10">
        <div className="flex items-center gap-2">
          <Icon size={16} style={{ color: ENERGY_TYPE_COLORS[asset.energyType ?? 'unknown'] }} />
          <div>
            <div className="text-sm font-bold text-cyber-text">{asset.name}</div>
            <div className="text-[10px] text-cyber-text-dim">
              {ASSET_TYPE_LABELS[asset.type]}
              {asset.energyType && ` · ${ENERGY_TYPE_LABELS[asset.energyType]}`}
              {` · ${asset.country ?? 'Unknown'}`}
              {asset.region && ` · ${asset.region}`}
            </div>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <span className={`text-[10px] uppercase font-bold ${statusColors[status]}`}>{status}</span>
          {health && (
            <span className={`text-[10px] ${statusColors[status]}`}>
              {health.integrityScore.toFixed(0)}/100
            </span>
          )}
          <button onClick={onClose} className="text-cyber-text-dim hover:text-cyber-danger transition-colors">
            <X size={16} />
          </button>
        </div>
      </div>

      <div className="p-3 space-y-3">
        {/* Metrics grid */}
        {metrics.length > 0 && (
          <div className="grid grid-cols-4 gap-2">
            {metrics.map((m, i) => {
              const MetricIcon = m.icon;
              return (
                <div key={i} className="bg-cyber-bg/50 rounded px-2 py-1.5 border border-cyber-border/50">
                  <div className="flex items-center gap-1 mb-0.5">
                    <MetricIcon size={10} className="text-cyber-text-dim" />
                    <span className="text-[9px] text-cyber-text-dim uppercase tracking-wider">{m.label}</span>
                  </div>
                  <div className="text-xs font-bold text-cyber-text">{m.value}</div>
                </div>
              );
            })}
          </div>
        )}

        {/* Sparkline */}
        {history.length > 1 && (
          <div className="bg-cyber-bg/50 rounded px-3 py-2 border border-cyber-border/50">
            <div className="flex items-center justify-between mb-1">
              <span className="text-[10px] text-cyber-text-dim uppercase tracking-wider">
                {sparkField.replace(/([A-Z])/g, ' $1').trim()} History
              </span>
              <span className="text-[10px] text-cyber-text-dim">{history.length} samples</span>
            </div>
            <Sparkline data={history} field={sparkField} color={sparkColor} />
          </div>
        )}

        <div className="grid grid-cols-2 gap-3">
          {/* Health checks */}
          {health && (
            <div>
              <div className="flex items-center gap-1.5 mb-1.5">
                <Activity size={12} className="text-cyber-accent" />
                <span className="text-[10px] uppercase tracking-wider text-cyber-text-dim font-bold">Health Checks</span>
              </div>
              <div className="space-y-1">
                {health.checks.map((check, i) => (
                  <div key={i} className="flex items-center gap-1.5 text-[10px]">
                    {check.status === 'verified' ? <CheckCircle size={10} className="text-emerald-400" /> :
                     check.status === 'warning' ? <AlertTriangle size={10} className="text-yellow-400" /> :
                     check.status === 'failed' ? <XCircle size={10} className="text-red-400" /> :
                     <Clock size={10} className="text-orange-400" />}
                    <span className="text-cyber-text-dim">{check.check}</span>
                    <span className={`ml-auto ${statusColors[check.status] ?? 'text-cyber-text-dim'}`}>{check.message}</span>
                  </div>
                ))}
              </div>
              <div className="mt-2 grid grid-cols-2 gap-1 text-[10px] text-cyber-text-dim">
                <div>Uptime: <span className="text-cyber-text">{health.uptimePercent.toFixed(1)}%</span></div>
                <div>TX Count: <span className="text-cyber-text">{health.transmissionCount}</span></div>
                <div>Missed: <span className="text-cyber-text">{health.missedTransmissions}</span></div>
                <div>Regularity: <span className="text-cyber-text">{(health.transmissionRegularity * 100).toFixed(0)}%</span></div>
              </div>
            </div>
          )}

          {/* Verification flags */}
          {verification && verification.flags.length > 0 && (
            <div>
              <div className="flex items-center gap-1.5 mb-1.5">
                <AlertTriangle size={12} className="text-cyber-warning" />
                <span className="text-[10px] uppercase tracking-wider text-cyber-text-dim font-bold">Verification Flags</span>
              </div>
              <div className="space-y-1">
                {verification.flags.map((flag, i) => (
                  <div key={i} className="text-[10px]">
                    <span className={flag.severity === 'critical' ? 'text-red-400' : flag.severity === 'warning' ? 'text-yellow-400' : 'text-cyber-accent'}>
                      {flag.type.replace(/_/g, ' ')}
                    </span>
                    {flag.field && <span className="text-cyber-text-dim"> · {flag.field}</span>}
                    <div className="text-cyber-text-dim">{flag.message}</div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Interconnects */}
          {connectedLinks.length > 0 && (
            <div className="col-span-2">
              <div className="flex items-center gap-1.5 mb-1.5">
                <Link2 size={12} className="text-cyber-accent" />
                <span className="text-[10px] uppercase tracking-wider text-cyber-text-dim font-bold">
                  Interconnects ({connectedLinks.length})
                </span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {connectedLinks.slice(0, 12).map((link) => {
                  const otherId = link.sourceAssetId === asset.id ? link.targetAssetId : link.sourceAssetId;
                  const isPower = link.type === 'ac_line' || link.type === 'dc_line';
                  return (
                    <div key={link.id} className="flex items-center gap-1 px-2 py-1 bg-cyber-bg/50 rounded border border-cyber-border/50 text-[10px]">
                      <span style={{ color: isPower ? '#f59e0b' : '#00ffcc' }} className="font-mono">
                        {isPower ? '⚡' : '🔗'}
                      </span>
                      <span className="text-cyber-text-dim">{otherId}</span>
                      {link.capacityMw && <span className="text-cyber-text-dim">· {link.capacityMw} MW</span>}
                      {link.capacityTbps && <span className="text-cyber-text-dim">· {link.capacityTbps.toFixed(0)} Tbps</span>}
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Asset metadata */}
        <div className="grid grid-cols-4 gap-2 text-[10px] border-t border-cyber-border pt-2">
          {asset.capacityMw && <div><span className="text-cyber-text-dim">Capacity:</span> <span className="text-cyber-text">{asset.capacityMw} MW</span></div>}
          {asset.voltageKv && <div><span className="text-cyber-text-dim">Voltage:</span> <span className="text-cyber-text">{asset.voltageKv} kV</span></div>}
          {asset.owner && <div><span className="text-cyber-text-dim">Owner:</span> <span className="text-cyber-text">{asset.owner}</span></div>}
          {asset.operator && <div><span className="text-cyber-text-dim">Operator:</span> <span className="text-cyber-text">{asset.operator}</span></div>}
          <div><span className="text-cyber-text-dim">Source:</span> <span className="text-cyber-text">{asset.source.replace(/_/g, ' ')}</span></div>
          <div><span className="text-cyber-text-dim">ID:</span> <span className="text-cyber-text font-mono">{asset.id}</span></div>
          <div><span className="text-cyber-text-dim">Coords:</span> <span className="text-cyber-text">{asset.lat.toFixed(2)}°, {asset.lon.toFixed(2)}°</span></div>
          <div><span className="text-cyber-text-dim">Active:</span> <span className={asset.active ? 'text-emerald-400' : 'text-red-400'}>{asset.active ? 'Yes' : 'No'}</span></div>
        </div>
      </div>
    </div>
  );
}
