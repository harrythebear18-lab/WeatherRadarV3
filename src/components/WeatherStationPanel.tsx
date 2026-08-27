import { useState, useEffect, useCallback } from 'react';
import { WeatherStation, StationObservation } from '../types';
import { fetchNearbyStations, fetchStationObservation } from '../api/weatherStations';
import { Radio, RefreshCw, Thermometer, Wind, Droplets, Gauge, Eye, ArrowDown, CloudRain, Waves } from 'lucide-react';

interface WeatherStationPanelProps {
  lat: number | null;
  lon: number | null;
  onSelectStation: (station: WeatherStation) => void;
}

export default function WeatherStationPanel({ lat, lon, onSelectStation }: WeatherStationPanelProps) {
  const [stations, setStations] = useState<WeatherStation[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [observations, setObservations] = useState<Record<string, StationObservation | null>>({});
  const [loadingObs, setLoadingObs] = useState<Set<string>>(new Set());

  const loadStations = useCallback(async () => {
    if (lat == null || lon == null) return;
    setIsLoading(true);
    try {
      const nearby = await fetchNearbyStations(lat, lon);
      setStations(nearby);
    } catch {
      setStations([]);
    } finally {
      setIsLoading(false);
    }
  }, [lat, lon]);

  useEffect(() => {
    loadStations();
  }, [loadStations]);

  const loadObservation = useCallback(async (station: WeatherStation) => {
    const id = station.id;
    setLoadingObs((prev) => new Set(prev).add(id));
    const obs = await fetchStationObservation(id, station.lat, station.lon);
    setObservations((prev) => ({ ...prev, [id]: obs }));
    setLoadingObs((prev) => {
      const next = new Set(prev);
      next.delete(id);
      return next;
    });
  }, []);

  const handleExpand = (station: WeatherStation) => {
    const id = station.id;
    if (expandedId === id) {
      setExpandedId(null);
      return;
    }
    setExpandedId(id);
    onSelectStation(station);
    if (!observations[id] && (station.source === 'nws' || station.source === 'openmeteo' || station.source === 'custom')) {
      loadObservation(station);
    }
  };

  return (
    <div className="flex flex-col h-full bg-cyber-panel">
      <div className="flex items-center justify-between px-3 py-2 border-b border-cyber-border">
        <div className="flex items-center gap-2">
          <Radio size={14} className="text-cyber-accent" />
          <span className="text-xs font-bold text-cyber-text uppercase tracking-wider">Weather Stations</span>
        </div>
        <button
          onClick={loadStations}
          className="p-1 rounded text-cyber-text-dim hover:text-cyber-accent hover:bg-cyber-border transition-all"
          title="Refresh stations"
        >
          <RefreshCw size={12} className={isLoading ? 'animate-spin' : ''} />
        </button>
      </div>

      {lat == null && (
        <div className="p-4 text-center text-xs text-cyber-text-dim">
          Select a location to find nearby weather stations
        </div>
      )}

      {lat != null && isLoading && (
        <div className="p-4 text-center text-xs text-cyber-text-dim">
          <RefreshCw size={16} className="animate-spin inline mr-2" />
          Finding nearby stations...
        </div>
      )}

      {!isLoading && stations.length === 0 && lat != null && (
        <div className="p-4 text-center text-xs text-cyber-text-dim">
          No stations found nearby
        </div>
      )}

      <div className="flex-1 overflow-y-auto">
        {stations.map((station) => {
          const isExpanded = expandedId === station.id;
          const obs = observations[station.id] || station.observation;
          const isLoadingObs = loadingObs.has(station.id);
          const isUK = station.id.startsWith('ea-');
          const isNWS = station.source === 'nws';
          const sourceColor = isNWS ? 'text-cyber-accent' : isUK ? 'text-weather-light' : 'text-cyber-warning';
          const sourceLabel = isNWS ? 'NWS' : isUK ? 'UK EA' : station.source === 'openmeteo' ? 'OM' : 'CUSTOM';
          const isOfficial = isNWS || isUK;

          return (
            <div key={station.id} className="border-b border-cyber-border animate-slide-in">
              <button
                onClick={() => handleExpand(station)}
                className="w-full flex items-center gap-2 px-3 py-2 hover:bg-cyber-border transition-colors text-left"
              >
                <div className={`w-1.5 h-1.5 rounded-full ${isNWS ? 'bg-cyber-accent' : isUK ? 'bg-weather-light' : 'bg-cyber-warning'} status-pulse flex-shrink-0`} />
                <div className="flex-1 min-w-0">
                  <div className="text-xs text-cyber-text truncate">{station.name}</div>
                  <div className="flex items-center gap-2 text-[10px] text-cyber-text-dim">
                    <span className={sourceColor}>{sourceLabel}{isOfficial && ' ✓'}</span>
                    {station.distance != null && (
                      <span>{station.distance < 1 ? `${Math.round(station.distance * 1000)}m` : `${station.distance.toFixed(1)}km`}</span>
                    )}
                    {obs?.temperature != null && (
                      <span className="text-cyber-text">{isNWS ? `${obs.temperature.toFixed(0)}°F` : `${obs.temperature.toFixed(0)}°C`}</span>
                    )}
                    {isUK && obs?.precipitation != null && (
                      <span className="text-weather-light flex items-center gap-0.5">
                        <CloudRain size={8} />
                        {obs.precipitation.toFixed(1)}mm
                      </span>
                    )}
                  </div>
                </div>
                <ArrowDown size={10} className={`text-cyber-text-dim transition-transform ${isExpanded ? 'rotate-180' : ''}`} />
              </button>

              {isExpanded && (
                <div className="px-3 pb-3 pt-1 animate-fade-in">
                  {isLoadingObs && (
                    <div className="text-xs text-cyber-text-dim py-2">
                      <RefreshCw size={12} className="animate-spin inline mr-1" />
                      Loading observation...
                    </div>
                  )}
                  {obs && !isLoadingObs && (
                    <div className="grid grid-cols-2 gap-1.5">
                      {isNWS ? (
                        <>
                          <ObsItem icon={Thermometer} label="Temp" value={obs.temperature != null ? `${obs.temperature.toFixed(1)}°F` : 'N/A'} />
                          <ObsItem icon={Droplets} label="Humidity" value={obs.humidity != null ? `${obs.humidity}%` : 'N/A'} />
                          <ObsItem icon={Wind} label="Wind" value={obs.windSpeed != null ? `${obs.windSpeed.toFixed(0)} mph` : 'N/A'} />
                          <ObsItem icon={ArrowDown} label="Wind Dir" value={obs.windDirection != null ? `${obs.windDirection.toFixed(0)}°` : 'N/A'} />
                          <ObsItem icon={Wind} label="Gusts" value={obs.windGust != null ? `${obs.windGust.toFixed(0)} mph` : 'N/A'} />
                          <ObsItem icon={Gauge} label="Pressure" value={obs.pressure != null ? `${obs.pressure.toFixed(0)} mb` : 'N/A'} />
                          <ObsItem icon={Droplets} label="Precip" value={obs.precipitation != null ? `${obs.precipitation.toFixed(2)} in` : 'N/A'} />
                          <ObsItem icon={Eye} label="Visibility" value={obs.visibility != null ? `${obs.visibility.toFixed(1)} mi` : 'N/A'} />
                        </>
                      ) : (
                        <>
                          <ObsItem icon={Thermometer} label="Temp" value={obs.temperature != null ? `${obs.temperature.toFixed(1)}°C` : 'N/A'} />
                          <ObsItem icon={Droplets} label="Humidity" value={obs.humidity != null ? `${obs.humidity}%` : 'N/A'} />
                          <ObsItem icon={Wind} label="Wind" value={obs.windSpeed != null ? `${obs.windSpeed.toFixed(0)} km/h` : 'N/A'} />
                          <ObsItem icon={ArrowDown} label="Wind Dir" value={obs.windDirection != null ? `${obs.windDirection.toFixed(0)}°` : 'N/A'} />
                          <ObsItem icon={Wind} label="Gusts" value={obs.windGust != null ? `${obs.windGust.toFixed(0)} km/h` : 'N/A'} />
                          <ObsItem icon={Gauge} label="Pressure" value={obs.pressure != null ? `${obs.pressure.toFixed(0)} mb` : 'N/A'} />
                          <ObsItem icon={CloudRain} label="Precip" value={obs.precipitation != null ? `${obs.precipitation.toFixed(2)} mm` : 'N/A'} accent={isUK} />
                          <ObsItem icon={Eye} label="Visibility" value={obs.visibility != null ? `${(obs.visibility / 1000).toFixed(1)} km` : 'N/A'} />
                        </>
                      )}
                    </div>
                  )}
                  {obs?.weatherDescription && (
                    <div className="mt-2 text-xs text-cyber-text bg-cyber-bg rounded px-2 py-1.5 border border-cyber-border">
                      {obs.weatherDescription}
                    </div>
                  )}
                  {!obs && !isLoadingObs && station.source === 'nws' && (
                    <div className="text-xs text-cyber-text-dim py-2">No recent observation available</div>
                  )}
                  <div className="mt-2 text-[10px] text-cyber-text-dim">
                    {obs?.timestamp && `Updated: ${new Date(obs.timestamp).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })}`}
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

function ObsItem({ icon: Icon, label, value, accent }: { icon: typeof Thermometer; label: string; value: string; accent?: boolean }) {
  return (
    <div className="flex items-center gap-1.5 bg-cyber-bg rounded px-2 py-1.5 border border-cyber-border">
      <Icon size={11} className={`flex-shrink-0 ${accent ? 'text-weather-light' : 'text-cyber-accent-dim'}`} />
      <div className="min-w-0">
        <div className="text-[9px] text-cyber-text-dim uppercase">{label}</div>
        <div className="text-xs text-cyber-text truncate">{value}</div>
      </div>
    </div>
  );
}
