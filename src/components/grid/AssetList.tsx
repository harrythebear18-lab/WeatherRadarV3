import { useState, useMemo } from 'react';
import { GridAsset, AssetMeasurement, AssetType, IntegrityStatus, CrossVerification } from '../../types/grid';
import { Search, Filter, Zap, Server, Cpu, Battery, Wind, Factory, Activity, Radio, Box } from 'lucide-react';

interface AssetListProps {
  assets: GridAsset[];
  measurements: Map<string, AssetMeasurement>;
  selectedAsset: GridAsset | null;
  onSelectAsset: (asset: GridAsset | null) => void;
  typeFilters?: Set<AssetType>;
  statusFilters?: Set<IntegrityStatus>;
  onToggleTypeFilter?: (t: AssetType) => void;
  onToggleStatusFilter?: (s: IntegrityStatus) => void;
  verMap?: Map<string, CrossVerification>;
}

const typeIcons: Record<AssetType, typeof Zap> = {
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

const typeColors: Record<AssetType, string> = {
  power_plant: '#f59e0b',
  substation: '#00ffcc',
  transformer: '#3b82f6',
  transmission_line: '#6b7280',
  renewable_farm: '#10b981',
  battery_storage: '#8b5cf6',
  data_center: '#ec4899',
  ai_center: '#ef4444',
  edge_node: '#84cc16',
};

const allTypes: AssetType[] = ['power_plant', 'substation', 'transformer', 'transmission_line', 'renewable_farm', 'battery_storage', 'data_center', 'ai_center', 'edge_node'];
const allStatuses: IntegrityStatus[] = ['verified', 'warning', 'failed', 'stale', 'unknown', 'invalidated'];

const statusColors: Record<IntegrityStatus, string> = {
  verified: '#10b981',
  warning: '#f59e0b',
  failed: '#ef4444',
  stale: '#f97316',
  unknown: '#6b7280',
  invalidated: '#dc2626',
};

export default function AssetList({
  assets,
  measurements,
  selectedAsset,
  onSelectAsset,
  typeFilters,
  statusFilters,
  onToggleTypeFilter,
  onToggleStatusFilter,
  verMap,
}: AssetListProps) {
  const [search, setSearch] = useState('');
  const [sortBy, setSortBy] = useState<'recent' | 'name' | 'type' | 'load'>('recent');
  const activeFilterCount = (typeFilters?.size ?? 0) + (statusFilters?.size ?? 0);

  const filtered = useMemo(() => {
    let result = assets.filter((a) => {
      if (!search) return true;
      const q = search.toLowerCase();
      return (
        a.name.toLowerCase().includes(q) ||
        a.id.toLowerCase().includes(q) ||
        a.type.toLowerCase().includes(q) ||
        a.source.toLowerCase().includes(q) ||
        a.region?.toLowerCase().includes(q) ||
        a.country?.toLowerCase().includes(q)
      );
    });

    result = [...result].sort((a, b) => {
      switch (sortBy) {
        case 'name':
          return a.name.localeCompare(b.name);
        case 'type':
          return a.type.localeCompare(b.type);
        case 'load': {
          const la = measurements.get(a.id)?.loadMw ?? -999;
          const lb = measurements.get(b.id)?.loadMw ?? -999;
          return lb - la;
        }
        case 'recent':
        default:
          return b.lastUpdate - a.lastUpdate;
      }
    });

    return result;
  }, [assets, search, sortBy, measurements]);

  return (
    <div className="flex flex-col h-full bg-cyber-card border-r border-cyber-border">
      <div className="p-3 border-b border-cyber-border">
        <div className="flex items-center justify-between mb-2">
          <h2 className="text-xs font-bold text-cyber-accent uppercase tracking-wider">Assets</h2>
          <div className="flex items-center gap-2">
            {activeFilterCount > 0 && (
              <button
                onClick={() => {
                  onToggleTypeFilter && allTypes.forEach((t) => typeFilters?.has(t) && onToggleTypeFilter(t));
                  onToggleStatusFilter && allStatuses.forEach((s) => statusFilters?.has(s) && onToggleStatusFilter(s));
                }}
                className="text-[9px] text-orange-400 hover:text-orange-300 transition-colors"
              >
                Clear ({activeFilterCount})
              </button>
            )}
            <span className="text-xs text-cyber-text-dim">{filtered.length}</span>
          </div>
        </div>

        <div className="relative mb-2">
          <Search size={12} className="absolute left-2 top-1/2 -translate-y-1/2 text-cyber-text-dim" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search assets..."
            className="w-full bg-cyber-bg border border-cyber-border rounded pl-7 pr-2 py-1.5 text-xs text-cyber-text placeholder:text-cyber-text-dim focus:outline-none focus:border-cyber-accent-dim"
          />
        </div>

        <div className="flex gap-1 mb-2">
          {(['recent', 'name', 'type', 'load'] as const).map((s) => (
            <button
              key={s}
              onClick={() => setSortBy(s)}
              className={`px-2 py-1 text-[10px] rounded uppercase tracking-wider transition-colors ${
                sortBy === s
                  ? 'bg-cyber-accent/20 text-cyber-accent border border-cyber-accent/30'
                  : 'text-cyber-text-dim hover:text-cyber-text border border-transparent'
              }`}
            >
              {s}
            </button>
          ))}
        </div>

        {onToggleTypeFilter && (
          <div className="mb-1">
            <div className="flex items-center gap-1 mb-1">
              <Filter size={9} className="text-cyber-text-dim" />
              <span className="text-[9px] text-cyber-text-dim uppercase tracking-wider">Type</span>
            </div>
            <div className="flex flex-wrap gap-1">
              {allTypes.map((t) => {
                const Icon = typeIcons[t];
                const active = typeFilters?.has(t) ?? false;
                return (
                  <button
                    key={t}
                    onClick={() => onToggleTypeFilter(t)}
                    className={`flex items-center gap-1 px-1.5 py-0.5 text-[9px] rounded transition-colors ${
                      active
                        ? 'bg-cyber-accent/20 text-cyber-accent border border-cyber-accent/30'
                        : 'text-cyber-text-dim hover:text-cyber-text border border-transparent'
                    }`}
                    title={t}
                  >
                    <Icon size={10} style={{ color: typeColors[t] }} />
                    {t.replace(/_/g, ' ')}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {onToggleStatusFilter && (
          <div>
            <div className="flex items-center gap-1 mb-1">
              <Activity size={9} className="text-cyber-text-dim" />
              <span className="text-[9px] text-cyber-text-dim uppercase tracking-wider">Status</span>
            </div>
            <div className="flex flex-wrap gap-1">
              {allStatuses.map((s) => {
                const active = statusFilters?.has(s) ?? false;
                return (
                  <button
                    key={s}
                    onClick={() => onToggleStatusFilter(s)}
                    className={`px-1.5 py-0.5 text-[9px] rounded transition-colors ${
                      active
                        ? 'bg-cyber-accent/20 text-cyber-accent border border-cyber-accent/30'
                        : 'text-cyber-text-dim hover:text-cyber-text border border-transparent'
                    }`}
                    style={active ? {} : { color: statusColors[s] }}
                  >
                    {s}
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>

      <div className="flex-1 overflow-y-auto custom-scrollbar p-2 space-y-1">
        {filtered.map((asset) => {
          const m = measurements.get(asset.id);
          const ver = verMap?.get(asset.id);
          const status = asset.invalidated ? 'invalidated' : ver?.status ?? 'unknown';
          const Icon = typeIcons[asset.type];
          const isSelected = selectedAsset?.id === asset.id;
          return (
            <button
              key={asset.id}
              onClick={() => onSelectAsset(asset.id === selectedAsset?.id ? null : asset)}
              className={`w-full text-left px-2 py-1.5 rounded border text-xs transition-colors ${
                isSelected
                  ? 'bg-cyber-accent/10 border-cyber-accent'
                  : 'bg-cyber-bg/50 border-cyber-border hover:border-cyber-text-dim'
              }`}
            >
              <div className="flex items-center gap-2">
                <Icon size={12} style={{ color: typeColors[asset.type] }} />
                <span className="text-cyber-text font-medium truncate flex-1">{asset.name}</span>
                <span className="w-2 h-2 rounded-full flex-shrink-0" style={{ backgroundColor: statusColors[status] }} />
              </div>
              <div className="text-[10px] text-cyber-text-dim mt-0.5 truncate">
                {asset.type.replace(/_/g, ' ')} · {asset.country ?? 'Unknown'}
                {m?.loadMw !== undefined ? ` · ${m.loadMw.toFixed(0)} MW` : ''}
                {m?.utilizationPercent !== undefined ? ` · ${m.utilizationPercent.toFixed(0)}%` : ''}
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
