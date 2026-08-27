import { useState, useMemo } from 'react';
import { ClimateStats, TrafficDataPoint, ClimateStationType } from '../types';
import { ClimateGraph } from './ClimateGraph';
import { Search, Waves, Droplets, Wind, Clock, Thermometer, Cloud, Zap, Ship, ChevronDown, ChevronUp, Globe, Plane, FlaskConical, Activity, Server } from 'lucide-react';

export interface ClimatePanelProps {
  stations: any[];
  measurements: any[];
  isConnected: boolean;
  lastUpdate: number | null;
  stats?: ClimateStats | null;
  traffic?: TrafficDataPoint[];
  vessels?: any[];
  integrity?: any;
}

type SortBy = 'recent' | 'name' | 'source' | 'temp';

const sourceColors: Record<string, string> = {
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

const typeIcons: Record<string, typeof Waves> = {
  buoy: Waves,
  argo_float: Droplets,
  bgc_argo_float: Droplets,
  carbon_station: Wind,
  weather_station: Cloud,
  storm: Cloud,
  lightning: Zap,
};

const allTypes: ClimateStationType[] = ['buoy', 'argo_float', 'bgc_argo_float', 'carbon_station', 'weather_station', 'storm', 'lightning'];

function tempColor(temp: number): string {
  if (temp < 0) return '#2563eb';
  if (temp < 10) return '#06b6d4';
  if (temp < 20) return '#10b981';
  if (temp < 28) return '#f59e0b';
  return '#ef4444';
}

function tempTextClass(temp: number): string {
  if (temp > 25) return 'text-red-400';
  if (temp > 15) return 'text-orange-400';
  if (temp > 5) return 'text-lime-400';
  return 'text-blue-400';
}

function timeAgo(timestamp: number): string {
  const seconds = Math.floor((Date.now() - timestamp) / 1000);
  if (seconds < 60) return `${seconds}s`;
  if (seconds < 3600) return `${Math.floor(seconds / 60)}m`;
  if (seconds < 86400) return `${Math.floor(seconds / 3600)}h`;
  return `${Math.floor(seconds / 86400)}d`;
}

export default function ClimatePanel({ stations, measurements, isConnected, lastUpdate, stats, traffic, vessels, integrity }: ClimatePanelProps) {
  const [search, setSearch] = useState('');
  const [sortBy, setSortBy] = useState<SortBy>('recent');
  const [filterSource, setFilterSource] = useState<string>('all');
  const [typeFilters, setTypeFilters] = useState<Set<ClimateStationType>>(new Set());
  const [showRegions, setShowRegions] = useState(false);

  const measurementMap = useMemo(() => {
    const m = new Map<string, any>();
    for (const [id, meas] of measurements) {
      m.set(id, meas);
    }
    return m;
  }, [measurements]);

  const verMap = useMemo(() => {
    const m = new Map<string, any>();
    if (integrity?.crossVerifications) {
      for (const v of integrity.crossVerifications) m.set(v.stationId, v);
    }
    return m;
  }, [integrity]);

  const filtered = useMemo(() => {
    let result = stations.filter((s: any) => {
      if (filterSource !== 'all' && s.source !== filterSource) return false;
      if (typeFilters.size > 0 && !typeFilters.has(s.type)) return false;
      if (!search) return true;
      const q = search.toLowerCase();
      return (
        s.name.toLowerCase().includes(q) ||
        s.id.toLowerCase().includes(q) ||
        s.source.toLowerCase().includes(q) ||
        (s.region ?? '').toLowerCase().includes(q) ||
        (s.country ?? '').toLowerCase().includes(q)
      );
    });

    result = [...result].sort((a: any, b: any) => {
      switch (sortBy) {
        case 'name':
          return a.name.localeCompare(b.name);
        case 'source':
          return a.source.localeCompare(b.source);
        case 'temp': {
          const ta = measurementMap.get(a.id)?.waterTemp ?? -999;
          const tb = measurementMap.get(b.id)?.waterTemp ?? -999;
          return tb - ta;
        }
        case 'recent':
        default:
          return b.lastUpdate - a.lastUpdate;
      }
    });

    return result;
  }, [stations, search, sortBy, filterSource, typeFilters, measurementMap]);

  const sources = ['all', ...Array.from(new Set(stations.map((s: any) => s.source)))];

  const typeCounts: Record<string, number> = {};
  for (const s of stations) {
    typeCounts[s.type] = (typeCounts[s.type] ?? 0) + 1;
  }

  const regions = stats?.regionalAverages ?? [];
  const oceanRegions = regions.filter((r) => r.regionType === 'ocean');
  const landRegions = regions.filter((r) => r.regionType === 'land');

  const toggleTypeFilter = (t: ClimateStationType) => {
    setTypeFilters((prev) => {
      const next = new Set(prev);
      if (next.has(t)) next.delete(t);
      else next.add(t);
      return next;
    });
  };

  return (
    <div className="flex flex-col h-full overflow-hidden">
      {/* Header */}
      <div className="flex items-center justify-between px-3 py-2 border-b border-cyber-border flex-shrink-0">
        <span className="text-xs font-bold text-cyber-text uppercase tracking-wider">Ocean / Climate</span>
        <div className="flex items-center gap-1.5">
          <div className={`w-1.5 h-1.5 rounded-full ${isConnected ? 'bg-cyber-accent status-pulse' : 'bg-cyber-danger'}`} />
          <span className={`text-[10px] ${isConnected ? 'text-cyber-accent' : 'text-cyber-danger'}`}>
            {isConnected ? 'Live' : 'Offline'}
          </span>
          {lastUpdate && (
            <span className="text-[10px] text-cyber-text-dim ml-1">
              {new Date(lastUpdate).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}
            </span>
          )}
        </div>
      </div>

      {/* Traffic Graph */}
      {traffic && traffic.length > 0 && (
        <ClimateGraph data={traffic} />
      )}

      {/* Stats Summary */}
      {stats && (
        <div className="px-3 py-2 border-b border-cyber-border flex-shrink-0">
          <div className="grid grid-cols-4 gap-2 text-[10px]">
            <StatItem icon={Server} label="Total" value={stats.totalStations} color="text-cyber-accent" />
            <StatItem icon={Activity} label="Active" value={stats.activeStations} color="text-green-400" />
            <StatItem icon={Thermometer} label="Avg Water" value={`${stats.avgWaterTemp.toFixed(1)}°C`} color={tempTextClass(stats.avgWaterTemp)} />
            <StatItem icon={Thermometer} label="Avg Air" value={stats.avgAirTemp !== 0 ? `${stats.avgAirTemp.toFixed(1)}°C` : '--'} color="text-lime-400" />
            <StatItem icon={Waves} label="Buoys" value={stats.buoys} color="text-ocean-cool" />
            <StatItem icon={Droplets} label="Argo" value={stats.argoFloats} color="text-blue-400" />
            <StatItem icon={FlaskConical} label="BGC Argo" value={stats.bgcArgoFloats} color="text-cyan-400" />
            <StatItem icon={Globe} label="Avg CO2" value={stats.avgCO2 > 0 ? `${stats.avgCO2.toFixed(0)}ppm` : '--'} color="text-cyber-warning" />
          </div>

          {/* Regional Averages */}
          {regions.length > 0 && (
            <div className="mt-2">
              <button
                onClick={() => setShowRegions(!showRegions)}
                className="flex items-center gap-1 text-[9px] uppercase tracking-wider text-cyber-text-dim hover:text-cyber-text transition-colors"
              >
                <Globe size={10} />
                Regional Averages
                {showRegions ? <ChevronUp size={10} /> : <ChevronDown size={10} />}
              </button>
              {showRegions && (
                <div className="mt-1.5 space-y-2">
                  {oceanRegions.length > 0 && (
                    <div>
                      <div className="text-[9px] uppercase tracking-wider text-ocean-cool mb-1 flex items-center gap-1">
                        <Waves size={9} /> Ocean Basins (Water Temp)
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {oceanRegions.map((r) => (
                          <div key={r.regionId} className="flex flex-col">
                            <span className="text-[9px] text-cyber-text-dim">{r.name}</span>
                            <div className="flex items-baseline gap-1">
                              <span className={`text-xs font-bold ${tempTextClass(r.avgTemp)}`}>{r.avgTemp.toFixed(1)}°C</span>
                              <span className="text-[8px] text-cyber-text-dim">{r.stationCount} st</span>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                  {landRegions.length > 0 && (
                    <div>
                      <div className="text-[9px] uppercase tracking-wider text-lime-400 mb-1 flex items-center gap-1">
                        <Plane size={9} /> Continents (Air Temp)
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {landRegions.map((r) => (
                          <div key={r.regionId} className="flex flex-col">
                            <span className="text-[9px] text-cyber-text-dim">{r.name}</span>
                            <div className="flex items-baseline gap-1">
                              <span className={`text-xs font-bold ${tempTextClass(r.avgTemp)}`}>{r.avgTemp.toFixed(1)}°C</span>
                              <span className="text-[8px] text-cyber-text-dim">{r.stationCount} st</span>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* Type filter chips */}
      <div className="px-3 py-1.5 border-b border-cyber-border flex-shrink-0">
        <div className="flex flex-wrap gap-1 mb-1.5">
          {allTypes.map((t) => {
            const Icon = typeIcons[t] || Waves;
            const active = typeFilters.has(t);
            const count = typeCounts[t] ?? 0;
            if (count === 0) return null;
            return (
              <button
                key={t}
                onClick={() => toggleTypeFilter(t)}
                className={`flex items-center gap-1 px-1.5 py-0.5 text-[9px] rounded transition-colors ${
                  active
                    ? 'bg-cyber-accent/20 text-cyber-accent border border-cyber-accent/30'
                    : 'text-cyber-text-dim hover:text-cyber-text border border-transparent'
                }`}
              >
                <Icon size={9} />
                {t === 'bgc_argo_float' ? 'BGC Argo' : t.replace(/_/g, ' ')}
                <span className="text-cyber-text-dim">{count}</span>
              </button>
            );
          })}
        </div>

        {/* Search + Source filter */}
        <div className="relative mb-1.5">
          <Search size={12} className="absolute left-2 top-1/2 -translate-y-1/2 text-cyber-text-dim" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search name, source, region..."
            className="w-full bg-cyber-bg border border-cyber-border rounded pl-7 pr-2 py-1 text-xs text-cyber-text placeholder:text-cyber-text-dim focus:outline-none focus:border-cyber-accent-dim"
          />
        </div>

        <div className="flex gap-1 flex-wrap">
          {sources.map((s) => (
            <button
              key={s}
              onClick={() => setFilterSource(s)}
              className={`px-1.5 py-0.5 text-[8px] rounded uppercase tracking-wider transition-colors ${
                filterSource === s
                  ? 'bg-cyber-accent/20 text-cyber-accent border border-cyber-accent/30'
                  : 'text-cyber-text-dim hover:text-cyber-text border border-transparent'
              }`}
            >
              {s === 'all' ? 'ALL' : s.replace('_', ' ')}
            </button>
          ))}
        </div>

        <div className="flex gap-1 mt-1">
          {(['recent', 'name', 'source', 'temp'] as const).map((s) => (
            <button
              key={s}
              onClick={() => setSortBy(s)}
              className={`px-1.5 py-0.5 text-[9px] rounded uppercase tracking-wider transition-colors ${
                sortBy === s
                  ? 'bg-cyber-accent/20 text-cyber-accent border border-cyber-accent/30'
                  : 'text-cyber-text-dim hover:text-cyber-text border border-transparent'
              }`}
            >
              {s}
            </button>
          ))}
        </div>
      </div>

      {/* Station list */}
      <div className="flex-1 overflow-y-auto">
        {filtered.length === 0 ? (
          <div className="p-4 text-center text-xs text-cyber-text-dim">
            {stations.length === 0
              ? (isConnected ? 'Waiting for climate data...' : 'Climate monitor not connected.')
              : 'No stations match filters.'}
          </div>
        ) : (
          <>
            <div className="px-3 py-1 text-[9px] text-cyber-text-dim border-b border-cyber-border/50">
              Showing {filtered.length} of {stations.length} stations
              {vessels && vessels.length > 0 && (
                <span className="ml-2 text-ocean-cool">
                  · {vessels.length} vessels <Ship size={8} className="inline" />
                </span>
              )}
            </div>
            {filtered.slice(0, 200).map((station: any) => {
              const color = sourceColors[station.source] || '#00ffcc';
              const Icon = typeIcons[station.type] || Waves;
              const m = measurementMap.get(station.id);
              const ver = verMap.get(station.id);

              return (
                <div
                  key={station.id}
                  className={`px-3 py-2 border-b border-cyber-border/50 transition-colors hover:bg-cyber-border/30 ${
                    station.invalidated ? 'opacity-50' : ''
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-1.5 mb-0.5">
                        <Icon size={10} style={{ color }} className="flex-shrink-0" />
                        <span className="text-xs font-medium text-cyber-text truncate">{station.name}</span>
                      </div>
                      <div className="text-[10px] text-cyber-text-dim ml-3 truncate">
                        {station.source.replace(/_/g, ' ')}
                        {station.country ? ` - ${station.country}` : ''}
                      </div>
                      {m && (
                        <div className="text-[10px] text-cyber-text-dim ml-3 mt-0.5 flex flex-wrap gap-2">
                          {m.waterTemp !== undefined && (
                            <span style={{ color: tempColor(m.waterTemp) }}>{m.waterTemp.toFixed(1)}°C</span>
                          )}
                          {(m.depth !== undefined || station.depth !== undefined) && (
                            <span className="text-purple-400">{(m?.depth ?? station.depth)!.toFixed(0)}m</span>
                          )}
                          {m.salinity !== undefined && (
                            <span className="text-ocean-cool">{m.salinity.toFixed(1)} PSU</span>
                          )}
                          {m.co2 !== undefined && (
                            <span className="text-cyber-warning">{m.co2.toFixed(0)}ppm</span>
                          )}
                          {m.waveHeight !== undefined && (
                            <span className="text-ocean-cool">{m.waveHeight.toFixed(1)}m</span>
                          )}
                          {m.airTemp !== undefined && (
                            <span style={{ color: tempColor(m.airTemp) }}>Air {m.airTemp.toFixed(1)}°C</span>
                          )}
                          {m.windSpeed !== undefined && (
                            <span className="text-cyber-text">Wind {m.windSpeed.toFixed(1)}</span>
                          )}
                          {m.pressure !== undefined && (
                            <span className="text-cyber-text">{m.pressure.toFixed(0)}hPa</span>
                          )}
                        </div>
                      )}
                      {station.invalidated && (
                        <div className="text-[9px] text-red-500 mt-0.5 ml-3">
                          ⚠ Invalidated{station.invalidationReason ? `: ${station.invalidationReason}` : ''}
                        </div>
                      )}
                    </div>

                    <div className="flex flex-col items-end gap-0.5 flex-shrink-0">
                      <span
                        className="w-2 h-2 rounded-full"
                        style={{
                          backgroundColor: station.invalidated ? '#dc2626' : (station.active ? color : '#5a6478'),
                          boxShadow: station.invalidated ? '0 0 4px #dc2626' : (station.active ? `0 0 4px ${color}` : 'none'),
                        }}
                      />
                      {ver && (
                        <span
                          className="w-2 h-2 rounded-full"
                          style={{
                            backgroundColor: ver.status === 'verified' ? '#10b981' : ver.status === 'warning' ? '#f59e0b' : ver.status === 'failed' ? '#ef4444' : '#6b7280',
                          }}
                          title={ver.status}
                        />
                      )}
                      <span className="text-[9px] text-cyber-text-dim flex items-center gap-0.5">
                        <Clock size={8} />
                        {timeAgo(station.lastUpdate)}
                      </span>
                    </div>
                  </div>
                </div>
              );
            })}
          </>
        )}
      </div>
    </div>
  );
}

function StatItem({ icon: Icon, label, value, color }: { icon: typeof Waves; label: string; value: string | number; color: string }) {
  return (
    <div className="flex items-center gap-1.5">
      <Icon size={11} className={color} />
      <div className="flex flex-col">
        <span className="text-[8px] text-cyber-text-dim uppercase tracking-wider">{label}</span>
        <span className={`text-xs font-bold ${color}`}>{value}</span>
      </div>
    </div>
  );
}
