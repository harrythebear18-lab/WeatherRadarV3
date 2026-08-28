import { useMemo } from 'react';
import { GridAsset, AssetMeasurement, EnergyType, EnergyMixData, EnergyMixEntry, ENERGY_TYPE_COLORS, ENERGY_TYPE_LABELS, ASSET_TYPE_LABELS } from '../../types/grid';
import { Leaf, Cpu, Server, Zap, TrendingUp } from 'lucide-react';

interface EnergyMixPanelProps {
  assets: GridAsset[];
  measurements: Map<string, AssetMeasurement>;
}

function computeEnergyMix(assets: GridAsset[], measurements: Map<string, AssetMeasurement>): EnergyMixData {
  const entriesMap = new Map<EnergyType, EnergyMixEntry>();
  let totalGeneration = 0;
  let totalCapacity = 0;

  for (const asset of assets) {
    const et = asset.energyType ?? 'unknown';
    const m = measurements.get(asset.id);
    const gen = m?.generationMw ?? 0;
    const cap = asset.capacityMw ?? 0;
    const carbon = m?.carbonIntensityGco2Kwh ?? 0;

    const existing = entriesMap.get(et);
    if (existing) {
      existing.assetCount++;
      existing.totalCapacityMw += cap;
      existing.totalGenerationMw += gen;
      existing.avgCarbonIntensity += carbon;
    } else {
      entriesMap.set(et, {
        energyType: et,
        assetCount: 1,
        totalCapacityMw: cap,
        totalGenerationMw: gen,
        avgCarbonIntensity: carbon,
        color: ENERGY_TYPE_COLORS[et],
      });
    }
    totalGeneration += gen;
    totalCapacity += cap;
  }

  const entries = Array.from(entriesMap.values()).map((e) => ({
    ...e,
    avgCarbonIntensity: e.avgCarbonIntensity / e.assetCount,
  })).sort((a, b) => b.totalGenerationMw - a.totalGenerationMw);

  const renewableTypes: EnergyType[] = ['hydro', 'wind', 'solar', 'geothermal'];
  const fossilTypes: EnergyType[] = ['coal', 'gas', 'mixed'];
  const nuclearTypes: EnergyType[] = ['nuclear'];

  const renewableGen = entries.filter((e) => renewableTypes.includes(e.energyType)).reduce((s, e) => s + e.totalGenerationMw, 0);
  const fossilGen = entries.filter((e) => fossilTypes.includes(e.energyType)).reduce((s, e) => s + e.totalGenerationMw, 0);
  const nuclearGen = entries.filter((e) => nuclearTypes.includes(e.energyType)).reduce((s, e) => s + e.totalGenerationMw, 0);

  const totalCarbonIntensity = totalGeneration > 0
    ? entries.reduce((s, e) => s + e.avgCarbonIntensity * e.totalGenerationMw, 0) / totalGeneration
    : 0;
  const estimatedCo2TonsPerHour = (totalCarbonIntensity * totalGeneration) / 1000;

  return {
    entries,
    totalGenerationMw: totalGeneration,
    totalCapacityMw: totalCapacity,
    totalCarbonIntensity,
    estimatedCo2TonsPerHour,
    renewablePercent: totalGeneration > 0 ? (renewableGen / totalGeneration) * 100 : 0,
    fossilPercent: totalGeneration > 0 ? (fossilGen / totalGeneration) * 100 : 0,
    nuclearPercent: totalGeneration > 0 ? (nuclearGen / totalGeneration) * 100 : 0,
  };
}

function computeComputeEnergy(assets: GridAsset[], measurements: Map<string, AssetMeasurement>) {
  const computeTypes = ['data_center', 'ai_center', 'edge_node'] as const;
  const result: { type: string; count: number; totalLoadMw: number; itLoadMw: number; coolingLoadMw: number; avgPue: number; totalCarbon: number; capacityMw: number }[] = [];

  for (const type of computeTypes) {
    const filtered = assets.filter((a) => a.type === type);
    if (filtered.length === 0) continue;
    let totalLoad = 0, itLoad = 0, coolingLoad = 0, pueSum = 0, carbonSum = 0, capacity = 0;
    for (const a of filtered) {
      const m = measurements.get(a.id);
      totalLoad += m?.totalFacilityLoadMw ?? 0;
      itLoad += m?.itLoadMw ?? 0;
      coolingLoad += m?.coolingLoadMw ?? 0;
      pueSum += m?.pue ?? 0;
      carbonSum += m?.carbonIntensityGco2Kwh ?? 0;
      capacity += a.capacityMw ?? 0;
    }
    result.push({
      type,
      count: filtered.length,
      totalLoadMw: totalLoad,
      itLoadMw: itLoad,
      coolingLoadMw: coolingLoad,
      avgPue: pueSum / filtered.length,
      totalCarbon: (carbonSum / filtered.length) * totalLoad / 1000,
      capacityMw: capacity,
    });
  }
  return result;
}

function DonutChart({ entries, total }: { entries: EnergyMixEntry[]; total: number }) {
  const size = 120;
  const stroke = 16;
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  let offset = 0;

  return (
    <div className="relative" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={radius} fill="none" stroke="#1a2030" strokeWidth={stroke} />
        {total > 0 && entries.map((e, i) => {
          const fraction = e.totalGenerationMw / total;
          const dash = fraction * circumference;
          const seg = (
            <circle
              key={i}
              cx={size / 2}
              cy={size / 2}
              r={radius}
              fill="none"
              stroke={e.color}
              strokeWidth={stroke}
              strokeDasharray={`${dash} ${circumference - dash}`}
              strokeDashoffset={-offset}
              style={{ transition: 'stroke-dasharray 0.5s, stroke-dashoffset 0.5s' }}
            />
          );
          offset += dash;
          return seg;
        })}
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="text-[9px] text-cyber-text-dim uppercase">Total Gen</span>
        <span className="text-sm font-bold text-cyber-text">{(total / 1000).toFixed(1)}</span>
        <span className="text-[9px] text-cyber-text-dim">GW</span>
      </div>
    </div>
  );
}

function Bar({ label, value, max, color }: { label: string; value: number; max: number; color: string }) {
  const pct = max > 0 ? (value / max) * 100 : 0;
  return (
    <div className="space-y-0.5">
      <div className="flex justify-between text-[10px]">
        <span className="text-cyber-text-dim">{label}</span>
        <span className="text-cyber-text font-medium">{value.toFixed(0)} MW</span>
      </div>
      <div className="h-1.5 bg-cyber-border rounded-full overflow-hidden">
        <div className="h-full rounded-full transition-all duration-500" style={{ width: `${pct}%`, backgroundColor: color }} />
      </div>
    </div>
  );
}

export default function EnergyMixPanel({ assets, measurements }: EnergyMixPanelProps) {
  const mix = useMemo(() => computeEnergyMix(assets, measurements), [assets, measurements]);
  const computeData = useMemo(() => computeComputeEnergy(assets, measurements), [assets, measurements]);
  const totalComputeLoad = computeData.reduce((s, d) => s + d.totalLoadMw, 0);
  const totalComputeCarbon = computeData.reduce((s, d) => s + d.totalCarbon, 0);
  const gridGen = mix.totalGenerationMw;
  const computePctOfGrid = gridGen > 0 ? (totalComputeLoad / gridGen) * 100 : 0;

  return (
    <div className="p-3 space-y-3">
      {/* Header */}
      <div className="flex items-center gap-2">
        <Leaf size={14} className="text-emerald-400" />
        <h3 className="text-xs font-bold text-cyber-text">Energy Mix & Carbon</h3>
      </div>

      {/* Donut + legend */}
      <div className="flex items-center gap-4">
        <DonutChart entries={mix.entries} total={mix.totalGenerationMw} />
        <div className="flex-1 space-y-1">
          {mix.entries.slice(0, 8).map((e) => (
            <div key={e.energyType} className="flex items-center gap-1.5 text-[10px]">
              <span className="w-2 h-2 rounded-sm flex-shrink-0" style={{ backgroundColor: e.color }} />
              <span className="text-cyber-text-dim flex-1 truncate">{ENERGY_TYPE_LABELS[e.energyType]}</span>
              <span className="text-cyber-text">{(e.totalGenerationMw / 1000).toFixed(2)} GW</span>
              <span className="text-cyber-text-dim w-10 text-right">{mix.totalGenerationMw > 0 ? ((e.totalGenerationMw / mix.totalGenerationMw) * 100).toFixed(0) : 0}%</span>
            </div>
          ))}
        </div>
      </div>

      {/* Source breakdown bars */}
      <div className="space-y-1.5">
        {mix.entries.slice(0, 6).map((e) => (
          <Bar key={e.energyType} label={ENERGY_TYPE_LABELS[e.energyType]} value={e.totalGenerationMw} max={mix.totalGenerationMw} color={e.color} />
        ))}
      </div>

      {/* Summary stats */}
      <div className="grid grid-cols-3 gap-2">
        <div className="bg-cyber-bg/50 rounded px-2 py-1.5 border border-cyber-border/50 text-center">
          <div className="text-[9px] text-cyber-text-dim uppercase">Renewable</div>
          <div className="text-sm font-bold text-emerald-400">{mix.renewablePercent.toFixed(0)}%</div>
        </div>
        <div className="bg-cyber-bg/50 rounded px-2 py-1.5 border border-cyber-border/50 text-center">
          <div className="text-[9px] text-cyber-text-dim uppercase">Fossil</div>
          <div className="text-sm font-bold text-orange-400">{mix.fossilPercent.toFixed(0)}%</div>
        </div>
        <div className="bg-cyber-bg/50 rounded px-2 py-1.5 border border-cyber-border/50 text-center">
          <div className="text-[9px] text-cyber-text-dim uppercase">Nuclear</div>
          <div className="text-sm font-bold text-purple-400">{mix.nuclearPercent.toFixed(0)}%</div>
        </div>
      </div>

      {/* Carbon stats */}
      <div className="bg-cyber-bg/50 rounded px-3 py-2 border border-cyber-border/50 space-y-1">
        <div className="flex items-center gap-1.5 mb-1">
          <TrendingUp size={11} className="text-orange-400" />
          <span className="text-[10px] uppercase tracking-wider text-cyber-text-dim font-bold">Carbon Impact</span>
        </div>
        <div className="flex justify-between text-[10px]">
          <span className="text-cyber-text-dim">Avg Carbon Intensity</span>
          <span className="text-cyber-text">{mix.totalCarbonIntensity.toFixed(0)} gCO₂/kWh</span>
        </div>
        <div className="flex justify-between text-[10px]">
          <span className="text-cyber-text-dim">Est. CO₂ Emissions</span>
          <span className="text-orange-400 font-bold">{mix.estimatedCo2TonsPerHour.toFixed(0)} t/hr</span>
        </div>
        <div className="flex justify-between text-[10px]">
          <span className="text-cyber-text-dim">Daily CO₂</span>
          <span className="text-orange-400">{(mix.estimatedCo2TonsPerHour * 24 / 1000).toFixed(1)} kt/day</span>
        </div>
      </div>

      {/* Compute / AI energy spotlight */}
      <div className="border-t border-cyber-border pt-3">
        <div className="flex items-center gap-1.5 mb-2">
          <Cpu size={12} className="text-pink-400" />
          <span className="text-[10px] uppercase tracking-wider text-cyber-text-dim font-bold">Compute Energy Spotlight</span>
        </div>

        {computeData.length === 0 ? (
          <div className="text-[10px] text-cyber-text-dim italic">No compute assets.</div>
        ) : (
          <div className="space-y-2">
            {computeData.map((d) => {
              const icon = d.type === 'ai_center' ? Cpu : d.type === 'data_center' ? Server : Zap;
              const color = d.type === 'ai_center' ? '#ef4444' : d.type === 'data_center' ? '#ec4899' : '#84cc16';
              const Icon = icon;
              return (
                <div key={d.type} className="bg-cyber-bg/50 rounded px-2 py-1.5 border border-cyber-border/50 space-y-1">
                  <div className="flex items-center gap-1.5">
                    <Icon size={11} style={{ color }} />
                    <span className="text-[10px] text-cyber-text font-medium">{ASSET_TYPE_LABELS[d.type as keyof typeof ASSET_TYPE_LABELS]}</span>
                    <span className="text-[9px] text-cyber-text-dim ml-auto">{d.count} sites</span>
                  </div>
                  <div className="grid grid-cols-2 gap-1 text-[10px]">
                    <div><span className="text-cyber-text-dim">Facility:</span> <span className="text-cyber-text">{d.totalLoadMw.toFixed(0)} MW</span></div>
                    <div><span className="text-cyber-text-dim">IT Load:</span> <span className="text-cyber-text">{d.itLoadMw.toFixed(0)} MW</span></div>
                    <div><span className="text-cyber-text-dim">Cooling:</span> <span className="text-cyber-text">{d.coolingLoadMw.toFixed(0)} MW</span></div>
                    <div><span className="text-cyber-text-dim">Avg PUE:</span> <span className="text-cyber-text">{d.avgPue.toFixed(2)}</span></div>
                    <div><span className="text-cyber-text-dim">Capacity:</span> <span className="text-cyber-text">{d.capacityMw.toFixed(0)} MW</span></div>
                    <div><span className="text-cyber-text-dim">CO₂:</span> <span className="text-orange-400">{d.totalCarbon.toFixed(1)} t/hr</span></div>
                  </div>
                </div>
              );
            })}

            {/* Compute vs grid comparison */}
            <div className="bg-pink-900/10 rounded px-3 py-2 border border-pink-800/30 space-y-1">
              <div className="flex justify-between text-[10px]">
                <span className="text-cyber-text-dim">Total Compute Load</span>
                <span className="text-pink-400 font-bold">{totalComputeLoad.toFixed(0)} MW</span>
              </div>
              <div className="flex justify-between text-[10px]">
                <span className="text-cyber-text-dim">% of Grid Generation</span>
                <span className="text-pink-400 font-bold">{computePctOfGrid.toFixed(1)}%</span>
              </div>
              <div className="flex justify-between text-[10px]">
                <span className="text-cyber-text-dim">Compute CO₂</span>
                <span className="text-orange-400">{totalComputeCarbon.toFixed(0)} t/hr</span>
              </div>
              <div className="text-[9px] text-cyber-text-dim italic pt-0.5">
                Compute facilities draw {totalComputeLoad.toFixed(0)} MW — equivalent to {(totalComputeLoad / 1000).toFixed(1)} GW of continuous power demand
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
