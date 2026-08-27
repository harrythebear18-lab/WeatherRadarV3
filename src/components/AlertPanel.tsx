import { StormCell, WeatherAlert, LayerState } from '../types';
import { Zap, X, ChevronUp, ChevronDown, CloudRain, Snowflake, AlertTriangle } from 'lucide-react';
import { useState } from 'react';

interface AlertPanelProps {
  stormCells: StormCell[];
  weatherAlerts?: WeatherAlert[];
  layers?: LayerState;
}

interface UnifiedAlert {
  id: string;
  type: 'storm_cell' | 'tropical_cyclone' | 'winter_weather' | 'severe_weather';
  title: string;
  severity: 'light' | 'moderate' | 'heavy' | 'extreme' | 'minor' | 'severe' | 'unknown';
  lat?: number;
  lon?: number;
  detail: string;
  timestamp: number;
}

function isTropicalCycloneAlert(a: WeatherAlert): boolean {
  const t = (a.event || '').toLowerCase();
  return /tropical|cyclone|hurricane|typhoon|storm surge|tornado/i.test(t);
}

function isWinterWeatherAlert(a: WeatherAlert): boolean {
  const t = (a.event || '').toLowerCase();
  return /winter|snow|ice|frost|freeze|blizzard|wind chill/i.test(t);
}

function isSevereWeatherAlert(a: WeatherAlert): boolean {
  const t = (a.event || '').toLowerCase();
  return /severe|thunderstorm|flood|flash flood|heat|fire|wind|dense fog|marine/i.test(t);
}

export default function AlertPanel({ stormCells, weatherAlerts = [], layers }: AlertPanelProps) {
  const [isExpanded, setIsExpanded] = useState(true);
  const [dismissed, setDismissed] = useState<Set<string>>(new Set());

  const showTropical = layers?.tropicalCyclone ?? true;
  const showWinter = layers?.winterWeather ?? true;
  const showSevere = layers?.severeWeather ?? true;

  // Build unified alert list
  const unified: UnifiedAlert[] = [];

  for (const cell of stormCells) {
    if (dismissed.has(cell.id)) continue;
    unified.push({
      id: cell.id,
      type: 'storm_cell',
      title: `${cell.intensity} Storm Cell`,
      severity: cell.intensity,
      lat: cell.lat,
      lon: cell.lon,
      detail: `Wind: ${cell.speed.toFixed(0)} km/h · Top: ${(cell.topHeight / 1000).toFixed(1)}km`,
      timestamp: cell.detectedAt,
    });
  }

  for (const wa of weatherAlerts) {
    if (dismissed.has(wa.id)) continue;
    const isTropical = isTropicalCycloneAlert(wa);
    const isWinter = isWinterWeatherAlert(wa);
    const isSevere = isSevereWeatherAlert(wa);

    if (isTropical && !showTropical) continue;
    if (isWinter && !showWinter) continue;
    if (isSevere && !showSevere) continue;
    if (!isTropical && !isWinter && !isSevere) continue; // only show categorized alerts

    const type = isTropical ? 'tropical_cyclone' : isWinter ? 'winter_weather' : 'severe_weather';
    unified.push({
      id: wa.id,
      type,
      title: wa.event,
      severity: wa.severity === 'extreme' ? 'extreme' : wa.severity === 'severe' ? 'heavy' : 'moderate',
      detail: wa.area || wa.description?.slice(0, 80) || '',
      timestamp: new Date(wa.onset).getTime(),
    });
  }

  const activeAlerts = unified.sort((a, b) => {
    const sevOrder: Record<string, number> = { extreme: 0, heavy: 1, severe: 1 };
    return (sevOrder[a.severity] ?? 3) - (sevOrder[b.severity] ?? 3);
  });

  const extremeCount = activeAlerts.filter(s => s.severity === 'extreme').length;
  const heavyCount = activeAlerts.filter(s => s.severity === 'heavy' || s.severity === 'severe').length;

  if (activeAlerts.length === 0) return null;

  const handleDismiss = (id: string) => {
    setDismissed((prev) => new Set(prev).add(id));
  };

  return (
    <div className="absolute top-3 right-3 z-[500] w-72 animate-slide-in">
      <div className="bg-cyber-panel/95 backdrop-blur border border-cyber-danger/30 rounded shadow-lg overflow-hidden">
        {/* Header */}
        <button
          onClick={() => setIsExpanded(!isExpanded)}
          className="w-full flex items-center justify-between px-3 py-2 bg-cyber-danger/10 hover:bg-cyber-danger/15 transition-colors"
        >
          <div className="flex items-center gap-2">
            <Zap size={14} className="text-cyber-danger animate-pulse-glow" />
            <span className="text-xs font-bold text-cyber-danger uppercase tracking-wider">
              {activeAlerts.length} Active Alert{activeAlerts.length > 1 ? 's' : ''}
            </span>
          </div>
          {isExpanded ? <ChevronUp size={12} className="text-cyber-text-dim" /> : <ChevronDown size={12} className="text-cyber-text-dim" />}
        </button>

        {/* Alert list */}
        {isExpanded && (
          <div className="max-h-64 overflow-y-auto">
            {activeAlerts.map((alert) => {
              const isExtreme = alert.severity === 'extreme';
              const isHeavy = alert.severity === 'heavy' || alert.severity === 'severe';
              const color = isExtreme ? 'text-cyber-danger' : isHeavy ? 'text-weather-heavy' : 'text-cyber-warning';
              const bgColor = isExtreme ? 'bg-cyber-danger/5' : isHeavy ? 'bg-weather-heavy/5' : 'bg-cyber-warning/5';
              const borderColor = isExtreme ? 'border-cyber-danger/20' : isHeavy ? 'border-weather-heavy/20' : 'border-cyber-warning/20';

              const typeIcon = alert.type === 'tropical_cyclone' ? CloudRain : alert.type === 'winter_weather' ? Snowflake : alert.type === 'severe_weather' ? AlertTriangle : Zap;
              const Icon = typeIcon;

              return (
                <div key={alert.id} className={`flex items-start gap-2 px-3 py-2 border-b border-cyber-border ${bgColor} ${borderColor}`}>
                  <div className={`w-1.5 h-1.5 rounded-full mt-1 flex-shrink-0 ${
                    isExtreme ? 'bg-cyber-danger' : isHeavy ? 'bg-weather-heavy' : 'bg-cyber-warning'
                  } status-pulse`} />
                  <div className="flex-1 min-w-0">
                    <div className={`text-xs font-bold ${color} uppercase flex items-center gap-1`}>
                      <Icon size={10} />
                      {alert.title}
                    </div>
                    {alert.lat !== undefined && (
                      <div className="text-[10px] text-cyber-text-dim mt-0.5">
                        {alert.lat.toFixed(2)}, {alert.lon!.toFixed(2)}
                      </div>
                    )}
                    {alert.detail && (
                      <div className="text-[10px] text-cyber-text-dim mt-0.5">{alert.detail}</div>
                    )}
                    <div className="text-[9px] text-cyber-text-dim mt-0.5">
                      {new Date(alert.timestamp).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })}
                    </div>
                  </div>
                  <button
                    onClick={() => handleDismiss(alert.id)}
                    className="text-cyber-text-dim hover:text-cyber-text flex-shrink-0"
                  >
                    <X size={10} />
                  </button>
                </div>
              );
            })}
          </div>
        )}

        {/* Summary footer */}
        {!isExpanded && (extremeCount > 0 || heavyCount > 0) && (
          <div className="px-3 py-1.5 text-[10px] text-cyber-text-dim">
            {extremeCount > 0 && <span className="text-cyber-danger">{extremeCount} extreme</span>}
            {extremeCount > 0 && heavyCount > 0 && <span> · </span>}
            {heavyCount > 0 && <span className="text-weather-heavy">{heavyCount} heavy</span>}
          </div>
        )}
      </div>
    </div>
  );
}
