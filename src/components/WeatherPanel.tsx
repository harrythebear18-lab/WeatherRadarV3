import { WeatherData, StormCell, VerifiedWeatherData, DataVerification } from '../types';
import { weatherCodeToText, weatherCodeToIcon, windDirectionToText } from '../api/openmeteo';
import { confidenceColor, confidenceLabel, getSourceBadge } from '../api/verification';
import { Thermometer, Wind, Droplets, Gauge, Eye, Sun, CloudRain, Zap, Navigation, RefreshCw, Sunrise, Sunset, ShieldCheck } from 'lucide-react';

interface WeatherPanelProps {
  weatherData: VerifiedWeatherData | null;
  stormCells: StormCell[];
  isLoading: boolean;
  locationName: string;
}

export default function WeatherPanel({ weatherData, stormCells, isLoading, locationName }: WeatherPanelProps) {
  if (isLoading && !weatherData) {
    return (
      <div className="flex flex-col h-full bg-cyber-panel">
        <div className="px-3 py-2 border-b border-cyber-border">
          <span className="text-xs font-bold text-cyber-text uppercase tracking-wider">Current Weather</span>
        </div>
        <div className="flex-1 flex items-center justify-center">
          <RefreshCw size={20} className="text-cyber-accent animate-spin" />
        </div>
      </div>
    );
  }

  if (!weatherData) {
    return (
      <div className="flex flex-col h-full bg-cyber-panel">
        <div className="px-3 py-2 border-b border-cyber-border">
          <span className="text-xs font-bold text-cyber-text uppercase tracking-wider">Current Weather</span>
        </div>
        <div className="flex-1 flex items-center justify-center p-4 text-center">
          <span className="text-xs text-cyber-text-dim">Select a location on the map or search to view weather data</span>
        </div>
      </div>
    );
  }

  const c = weatherData.current;
  const icon = weatherCodeToIcon(c.weatherCode, c.isDay);
  const desc = weatherCodeToText(c.weatherCode);
  const windDir = windDirectionToText(c.windDirection);
  const activeStorms = stormCells.filter(s => s.intensity === 'heavy' || s.intensity === 'extreme');
  const verification: DataVerification | undefined = weatherData.verification;

  return (
    <div className="flex flex-col h-full bg-cyber-panel overflow-y-auto">
      {/* Header */}
      <div className="px-3 py-2 border-b border-cyber-border">
        <div className="flex items-center justify-between">
          <span className="text-xs font-bold text-cyber-text uppercase tracking-wider">Current Weather</span>
          <div className="flex items-center gap-1.5">
            {verification && (
              <div className={`flex items-center gap-0.5 px-1 py-0.5 rounded text-[8px] border ${
                verification.confidence === 'verified' ? 'border-cyber-accent/40 bg-cyber-accent/5' :
                verification.confidence === 'high' ? 'border-cyber-accent-dim/40 bg-cyber-accent-dim/5' :
                verification.confidence === 'moderate' ? 'border-cyber-warning/40 bg-cyber-warning/5' :
                'border-cyber-danger/40 bg-cyber-danger/5'
              }`} title={confidenceLabel(verification.confidence)}>
                <ShieldCheck size={8} className={confidenceColor(verification.confidence)} />
                <span className={confidenceColor(verification.confidence)}>{verification.sources.length}src</span>
              </div>
            )}
            {isLoading && <RefreshCw size={10} className="text-cyber-accent animate-spin" />}
          </div>
        </div>
        <div className="text-[10px] text-cyber-text-dim mt-0.5 truncate">{locationName}</div>
      </div>

      {/* Main temp display */}
      <div className="px-3 py-3 border-b border-cyber-border">
        <div className="flex items-center gap-3">
          <div className="text-4xl">{icon}</div>
          <div className="flex-1">
            <div className="flex items-baseline gap-1">
              <span className="text-3xl font-bold text-cyber-text">{c.temperature.toFixed(0)}</span>
              <span className="text-lg text-cyber-text-dim">°C</span>
              {verification?.agreements?.temperature && (
                <span className={`text-[9px] ml-1 ${verification.agreements.temperature.agreed ? 'text-cyber-accent' : 'text-cyber-warning'}`}>
                  {verification.agreements.temperature.agreed ? '✓' : `Δ${verification.agreements.temperature.spread}°`}
                </span>
              )}
            </div>
            <div className="text-xs text-cyber-text-dim">{desc}</div>
            <div className="text-[10px] text-cyber-text-dim">Feels like {c.apparentTemperature.toFixed(0)}°C</div>
            {verification && (
              <div className="flex items-center gap-1 mt-0.5">
                {verification.sources.map((r, idx) => {
                  const badge = getSourceBadge(r.source);
                  return (
                    <span key={`${r.source}-${idx}`} className={`text-[7px] ${badge.color}`} title={badge.label}>
                      {badge.label}{badge.official ? '✓' : ''}
                    </span>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Metrics grid */}
      <div className="grid grid-cols-2 gap-1.5 p-2">
        <Metric icon={Wind} label="Wind" value={`${c.windSpeed.toFixed(0)} km/h`} sub={`${windDir} ${c.windDirection.toFixed(0)}°`} accent />
        <Metric icon={Zap} label="Gusts" value={`${c.windGusts.toFixed(0)} km/h`} />
        <Metric icon={Droplets} label="Humidity" value={`${c.humidity}%`} />
        <Metric icon={Gauge} label="Pressure" value={`${c.pressure.toFixed(0)} mb`} />
        <Metric icon={CloudRain} label="Precip" value={`${c.precipitation.toFixed(1)} mm`} />
        <Metric icon={Eye} label="Visibility" value={`${(c.visibility / 1000).toFixed(1)} km`} />
        <Metric icon={Sun} label="UV Index" value={c.uvIndex.toFixed(1)} danger={c.uvIndex > 7} />
        <Metric icon={Thermometer} label="Cloud" value={`${c.cloudCover}%`} />
      </div>

      {/* Storm warning */}
      {activeStorms.length > 0 && (
        <div className="mx-2 mb-2 p-2 rounded border border-cyber-danger/40 bg-cyber-danger/10 animate-pulse-glow">
          <div className="flex items-center gap-1.5 text-xs text-cyber-danger font-bold">
            <Zap size={12} />
            <span>STORM ACTIVITY DETECTED</span>
          </div>
          <div className="text-[10px] text-cyber-text-dim mt-1">
            {activeStorms.length} active storm cell{activeStorms.length > 1 ? 's' : ''} in area
          </div>
        </div>
      )}

      {/* Hourly forecast */}
      <div className="px-2 py-2 border-t border-cyber-border">
        <div className="text-[10px] text-cyber-text-dim uppercase mb-1.5 px-1">Next 12 Hours</div>
        <div className="flex gap-1 overflow-x-auto pb-1">
          {weatherData.hourly.time.slice(0, 12).map((time, i) => {
            const h = new Date(time);
            const isNow = i === 0;
            return (
              <div
                key={time}
                className={`flex-shrink-0 flex flex-col items-center gap-0.5 px-2 py-1.5 rounded border ${
                  isNow ? 'border-cyber-accent/40 bg-cyber-accent/5' : 'border-cyber-border bg-cyber-bg'
                }`}
              >
                <span className="text-[9px] text-cyber-text-dim">
                  {h.toLocaleTimeString('en-US', { hour: '2-digit', hour12: false })}
                </span>
                <span className="text-sm">{weatherCodeToIcon(weatherData.hourly.weatherCode[i], true)}</span>
                <span className="text-[10px] text-cyber-text">{weatherData.hourly.temperature[i].toFixed(0)}°</span>
                {weatherData.hourly.precipitationProbability[i] > 0 && (
                  <span className="text-[8px] text-weather-light">{weatherData.hourly.precipitationProbability[i]}%</span>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Daily forecast */}
      <div className="px-2 py-2 border-t border-cyber-border">
        <div className="text-[10px] text-cyber-text-dim uppercase mb-1.5 px-1">7-Day Forecast</div>
        <div className="flex flex-col gap-1">
          {weatherData.daily.map((day, i) => {
            const d = new Date(day.date);
            const isToday = i === 0;
            return (
              <div
                key={day.date}
                className={`flex items-center gap-2 px-2 py-1.5 rounded ${
                  isToday ? 'bg-cyber-accent/5 border border-cyber-accent/20' : 'bg-cyber-bg'
                }`}
              >
                <span className="text-[10px] text-cyber-text-dim w-8">
                  {isToday ? 'NOW' : d.toLocaleDateString('en-US', { weekday: 'short' }).toUpperCase()}
                </span>
                <span className="text-sm flex-shrink-0">{weatherCodeToIcon(day.weatherCode, true)}</span>
                <div className="flex-1 flex items-center gap-2">
                  <span className="text-xs text-cyber-text">{day.tempMax.toFixed(0)}°</span>
                  <span className="text-xs text-cyber-text-dim">{day.tempMin.toFixed(0)}°</span>
                </div>
                {day.precipitationProbability > 0 && (
                  <span className="text-[9px] text-weather-light flex items-center gap-0.5">
                    <CloudRain size={8} />
                    {day.precipitationProbability}%
                  </span>
                )}
                <span className="text-[9px] text-cyber-text-dim flex items-center gap-0.5">
                  <Wind size={8} />
                  {day.windSpeedMax.toFixed(0)}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Sun times */}
      {weatherData.daily[0] && (
        <div className="px-3 py-2 border-t border-cyber-border flex items-center justify-between">
          <div className="flex items-center gap-1.5 text-[10px] text-cyber-text-dim">
            <Sunrise size={12} className="text-cyber-warning" />
            <span>{new Date(weatherData.daily[0].sunrise).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })}</span>
          </div>
          <div className="flex items-center gap-1.5 text-[10px] text-cyber-text-dim">
            <Sunset size={12} className="text-cyber-accent-dim" />
            <span>{new Date(weatherData.daily[0].sunset).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })}</span>
          </div>
        </div>
      )}
    </div>
  );
}

function Metric({
  icon: Icon,
  label,
  value,
  sub,
  accent,
  danger,
}: {
  icon: typeof Thermometer;
  label: string;
  value: string;
  sub?: string;
  accent?: boolean;
  danger?: boolean;
}) {
  return (
    <div className="flex items-center gap-1.5 bg-cyber-bg rounded px-2 py-1.5 border border-cyber-border">
      <Icon size={11} className={`flex-shrink-0 ${danger ? 'text-cyber-danger' : accent ? 'text-cyber-accent' : 'text-cyber-accent-dim'}`} />
      <div className="min-w-0 flex-1">
        <div className="text-[9px] text-cyber-text-dim uppercase">{label}</div>
        <div className="text-xs text-cyber-text truncate">{value}</div>
        {sub && <div className="text-[8px] text-cyber-text-dim truncate">{sub}</div>}
      </div>
    </div>
  );
}
