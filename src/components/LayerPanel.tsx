import { LayerState, MapStyle } from '../types';
import { Radar, Satellite, Thermometer, Wind, Cloud, Gauge, Zap, Map, Droplets, Eye, CloudRain, Snowflake, AlertTriangle, Flower, Waves, Anchor, Ship, CloudSun, FlaskConical, Globe, Factory, TowerControl, Server, Cpu, Leaf, BatteryCharging, Network, Wifi, Plane, Flame, Activity, Sun } from 'lucide-react';

interface LayerPanelProps {
  layers: LayerState;
  onToggle: (key: keyof LayerState) => void;
  mapStyle: MapStyle;
  onMapStyleChange: (style: MapStyle) => void;
  aircraftAltitudeFilter?: { min: number; max: number };
  onAircraftAltitudeFilterChange?: (filter: { min: number; max: number }) => void;
}

const LAYER_CONFIG: { key: keyof LayerState; label: string; icon: typeof Radar; color: string; available: boolean; note?: string }[] = [
  // Map tile layers
  { key: 'radar', label: 'Radar', icon: Radar, color: 'text-cyber-accent', available: true },
  { key: 'satellite', label: 'Satellite', icon: Satellite, color: 'text-cyber-accent', available: true },
  { key: 'lightning', label: 'Lightning', icon: Zap, color: 'text-cyber-warning', available: true },
  { key: 'stormCells', label: 'Storm Cells', icon: Zap, color: 'text-cyber-danger', available: true },
  // Weather grid layers (canvas overlay)
  { key: 'temperature', label: 'Temperature', icon: Thermometer, color: 'text-weather-light', available: true },
  { key: 'precipitation', label: 'Precipitation', icon: Droplets, color: 'text-cyber-accent', available: true },
  { key: 'wind', label: 'Wind', icon: Wind, color: 'text-cyber-accent-dim', available: true },
  { key: 'clouds', label: 'Clouds', icon: Cloud, color: 'text-cyber-text', available: true },
  { key: 'humidity', label: 'Humidity', icon: Droplets, color: 'text-cyber-accent', available: true },
  { key: 'visibility', label: 'Visibility', icon: Eye, color: 'text-cyber-text-dim', available: true },
  { key: 'pressure', label: 'Pressure', icon: Gauge, color: 'text-cyber-warning', available: true },
  { key: 'dewpoint', label: 'Dew Point', icon: Thermometer, color: 'text-weather-light', available: true },
  // Region overlay
  { key: 'regionTemps', label: 'Region Temps', icon: Globe, color: 'text-cyber-accent', available: true, note: 'Ocean & land temps' },
  // Alert filter layers (filter the alerts panel)
  { key: 'tropicalCyclone', label: 'Tropical Cyclone', icon: CloudRain, color: 'text-cyber-danger', available: true, note: 'Alert filter' },
  { key: 'winterWeather', label: 'Winter Weather', icon: Snowflake, color: 'text-cyber-accent', available: true, note: 'Alert filter' },
  { key: 'severeWeather', label: 'Severe Weather', icon: AlertTriangle, color: 'text-cyber-danger', available: true, note: 'Alert filter' },
  { key: 'pollen', label: 'Pollen', icon: Flower, color: 'text-weather-light', available: false, note: 'Coming soon' },
  // Ocean / Climate layers (from ClimateOcean Tracker bridge)
  { key: 'climateStations', label: 'Ocean', icon: Waves, color: 'text-cyber-accent', available: true },
  { key: 'oceanBuoys', label: 'Buoys', icon: Anchor, color: 'text-cyber-accent', available: true },
  { key: 'argoFloats', label: 'ARGO', icon: Droplets, color: 'text-weather-light', available: true },
  { key: 'weatherStations', label: 'Land Weather', icon: CloudSun, color: 'text-lime-400', available: true },
  { key: 'carbonStations', label: 'CO2', icon: FlaskConical, color: 'text-pink-400', available: true },
  { key: 'vessels', label: 'Vessels', icon: Ship, color: 'text-cyber-accent-dim', available: true },
  { key: 'aircraft', label: 'Aircraft', icon: Plane, color: 'text-sky-400', available: true, note: 'ADS-B (OpenSky)' },
  { key: 'earthquakes', label: 'Seismic', icon: Activity, color: 'text-red-400', available: true, note: 'USGS earthquakes' },
  { key: 'wildfires', label: 'Wildfires', icon: Flame, color: 'text-orange-400', available: true, note: 'NASA FIRMS' },
  { key: 'spaceWeather', label: 'Space Wx', icon: Sun, color: 'text-amber-300', available: true, note: 'NOAA SWPC' },
  // Power grid / infrastructure layers (from GridMonitor)
  { key: 'powerPlants', label: 'Power Plants', icon: Factory, color: 'text-amber-400', available: true, note: 'Grid layer' },
  { key: 'substations', label: 'Substations', icon: TowerControl, color: 'text-cyan-400', available: true, note: 'Grid layer' },
  { key: 'dataCenters', label: 'Data Centers', icon: Server, color: 'text-pink-400', available: true, note: 'Grid layer' },
  { key: 'aiCenters', label: 'AI Centers', icon: Cpu, color: 'text-red-400', available: true, note: 'Grid layer' },
  { key: 'renewableFarms', label: 'Renewables', icon: Leaf, color: 'text-emerald-400', available: true, note: 'Grid layer' },
  { key: 'batteryStorage', label: 'Batteries', icon: BatteryCharging, color: 'text-purple-400', available: true, note: 'Grid layer' },
  { key: 'gridInterconnects', label: 'Grid Links', icon: Network, color: 'text-cyber-text-dim', available: true, note: 'Grid interconnects' },
  { key: 'networkConnections', label: 'Net Connections', icon: Wifi, color: 'text-cyan-400', available: true, note: 'Active TCP/UDP arcs' },
];

const MAP_STYLES: { value: MapStyle; label: string }[] = [
  { value: 'dark', label: 'Dark' },
  { value: 'satellite', label: 'Satellite' },
  { value: 'streets', label: 'Streets' },
  { value: 'topo', label: 'Topo' },
];

export default function LayerPanel({ layers, onToggle, mapStyle, onMapStyleChange, aircraftAltitudeFilter, onAircraftAltitudeFilterChange }: LayerPanelProps) {
  return (
    <div className="bg-cyber-panel border-b border-cyber-border p-3">
      <div className="flex items-center gap-2 mb-2">
        <Map size={14} className="text-cyber-accent" />
        <span className="text-xs font-bold text-cyber-text uppercase tracking-wider">Map Layers</span>
      </div>

      <div className="flex flex-wrap gap-1.5">
        {LAYER_CONFIG.map(({ key, label, icon: Icon, color, available, note }) => (
          <button
            key={key}
            onClick={() => available && onToggle(key)}
            disabled={!available}
            title={note}
            className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded text-xs border transition-all ${
              !available
                ? 'bg-cyber-bg border-cyber-border text-cyber-text-dim opacity-40 cursor-not-allowed'
                : layers[key]
                ? 'bg-cyber-accent/10 border-cyber-accent/40 text-cyber-text'
                : 'bg-cyber-bg border-cyber-border text-cyber-text-dim hover:border-cyber-text-dim'
            }`}
          >
            <Icon size={12} className={available && layers[key] ? color : ''} />
            <span>{label}</span>
            {available && (
              <div className={`w-1.5 h-1.5 rounded-full ${layers[key] ? 'bg-cyber-accent status-pulse' : 'bg-cyber-text-dim'}`} />
            )}
            {!available && note && (
              <span className="text-[7px] text-cyber-text-dim">{note}</span>
            )}
          </button>
        ))}
      </div>

      {/* Aircraft altitude filter — shown when aircraft layer is active */}
      {layers.aircraft && aircraftAltitudeFilter && onAircraftAltitudeFilterChange && (
        <div className="flex items-center gap-2 mt-2 px-1">
          <Plane size={11} className="text-sky-400 flex-shrink-0" />
          <span className="text-[9px] text-cyber-text-dim uppercase tracking-wider">Alt Filter:</span>
          <select
            value={`${aircraftAltitudeFilter.min}_${aircraftAltitudeFilter.max}`}
            onChange={(e) => {
              const [min, max] = e.target.value.split('_').map(Number);
              onAircraftAltitudeFilterChange({ min, max });
            }}
            className="text-[10px] bg-cyber-bg border border-cyber-border rounded px-1 py-0.5 text-cyber-text"
          >
            <option value="-Infinity_Infinity">All Altitudes</option>
            <option value="0_5000">Ground - 5k ft</option>
            <option value="5000_15000">5k - 15k ft</option>
            <option value="15000_30000">15k - 30k ft</option>
            <option value="30000_50000">30k - 50k ft</option>
            <option value="0_15000">Below 15k ft (GA)</option>
            <option value="30000_Infinity">Above 30k ft (Cruise)</option>
          </select>
        </div>
      )}

      <div className="flex items-center gap-1.5 mt-2.5 pt-2.5 border-t border-cyber-border">
        <span className="text-xs text-cyber-text-dim mr-1">Base:</span>
        {MAP_STYLES.map(({ value, label }) => (
          <button
            key={value}
            onClick={() => onMapStyleChange(value)}
            className={`px-2 py-1 rounded text-xs border transition-all ${
              mapStyle === value
                ? 'bg-cyber-accent/10 border-cyber-accent/40 text-cyber-accent'
                : 'bg-cyber-bg border-cyber-border text-cyber-text-dim hover:border-cyber-text-dim'
            }`}
          >
            {label}
          </button>
        ))}
      </div>
    </div>
  );
}
