import { WeatherData, StormCell, RadarData, VerifiedWeatherData } from '../types';
import { formatFrameTime } from '../api/rainviewer';
import { confidenceColor } from '../api/verification';
import { Activity, CloudRain, Zap, Radar, Satellite, Thermometer, Wind, ShieldCheck, Clock, Waves } from 'lucide-react';
import { useState, useEffect } from 'react';
import { LightningStrike } from '../api/lightning';

interface StatsBarProps {
  weatherData: VerifiedWeatherData | null;
  stormCells: StormCell[];
  radarData: RadarData | null;
  lightningStrikes: LightningStrike[];
  isLoadingRadar: boolean;
  error: string | null;
  isClimateConnected: boolean;
  lastClimateUpdate: number | null;
  climateStationCount: number;
}

export default function StatsBar({ weatherData, stormCells, radarData, lightningStrikes, isLoadingRadar, error, isClimateConnected, lastClimateUpdate, climateStationCount }: StatsBarProps) {
  const [now, setNow] = useState(new Date());

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  const radarFrames = radarData ? radarData.radarPast.length + radarData.radarNowcast.length : 0;
  const satFrames = radarData ? radarData.satellite.length : 0;
  const latestRadar = radarData?.radarPast[radarData.radarPast.length - 1];
  const activeStorms = stormCells.filter(s => s.intensity === 'heavy' || s.intensity === 'extreme').length;

  return (
    <div className="flex items-center gap-4 px-4 py-2 bg-cyber-panel border-b border-cyber-border text-xs">
      {/* Logo / Title */}
      <div className="flex items-center gap-2 flex-shrink-0">
        <div className="w-6 h-6 rounded border border-cyber-accent/40 bg-cyber-accent/10 flex items-center justify-center">
          <Radar size={14} className="text-cyber-accent animate-radar-sweep" />
        </div>
        <span className="font-bold text-cyber-text uppercase tracking-wider hidden sm:inline">WeatherRadar</span>
      </div>

      <div className="h-4 w-px bg-cyber-border" />

      {/* Radar status */}
      <div className="flex items-center gap-1.5 flex-shrink-0">
        <div className={`w-1.5 h-1.5 rounded-full ${isLoadingRadar ? 'bg-cyber-warning animate-pulse' : 'bg-cyber-accent status-pulse'}`} />
        <span className="text-cyber-text-dim">Radar:</span>
        <span className="text-cyber-text">{radarFrames} frames</span>
        {latestRadar && (
          <span className="text-cyber-text-dim hidden md:inline">
            (last: {formatFrameTime(latestRadar.time)})
          </span>
        )}
      </div>

      {/* Satellite status */}
      <div className="flex items-center gap-1.5 flex-shrink-0 hidden md:flex">
        <Satellite size={11} className="text-cyber-accent-dim" />
        <span className="text-cyber-text-dim">Sat:</span>
        <span className="text-cyber-text">{satFrames} frames</span>
      </div>

      <div className="h-4 w-px bg-cyber-border hidden md:block" />

      {/* Storm cells */}
      <div className="flex items-center gap-1.5 flex-shrink-0">
        <Zap size={11} className={activeStorms > 0 ? 'text-cyber-danger animate-pulse-glow' : 'text-cyber-text-dim'} />
        <span className="text-cyber-text-dim">Storms:</span>
        <span className={activeStorms > 0 ? 'text-cyber-danger font-bold' : 'text-cyber-text'}>
          {stormCells.length}
        </span>
      </div>

      {/* Lightning strikes */}
      <div className="flex items-center gap-1.5 flex-shrink-0">
        <Zap size={11} className={lightningStrikes.length > 0 ? 'text-cyber-warning animate-pulse' : 'text-cyber-text-dim'} />
        <span className="text-cyber-text-dim">Lightning:</span>
        <span className={lightningStrikes.length > 0 ? 'text-cyber-warning font-bold' : 'text-cyber-text'}>
          {lightningStrikes.length}
        </span>
      </div>

      {/* Current weather summary */}
      {weatherData && (
        <>
          <div className="h-4 w-px bg-cyber-border hidden lg:block" />
          <div className="flex items-center gap-1.5 flex-shrink-0 hidden lg:flex">
            <Thermometer size={11} className="text-weather-light" />
            <span className="text-cyber-text">{weatherData.current.temperature.toFixed(0)}°C</span>
          </div>
          <div className="flex items-center gap-1.5 flex-shrink-0 hidden lg:flex">
            <Wind size={11} className="text-cyber-accent-dim" />
            <span className="text-cyber-text">{weatherData.current.windSpeed.toFixed(0)} km/h</span>
          </div>
          {weatherData.current.precipitation > 0 && (
            <div className="flex items-center gap-1.5 flex-shrink-0 hidden lg:flex">
              <CloudRain size={11} className="text-weather-light" />
              <span className="text-weather-light">{weatherData.current.precipitation.toFixed(1)}mm</span>
            </div>
          )}
        </>
      )}

      {/* Verification status */}
      {weatherData?.verification && (
        <>
          <div className="h-4 w-px bg-cyber-border hidden lg:block" />
          <div className="flex items-center gap-1.5 flex-shrink-0 hidden lg:flex">
            <ShieldCheck size={11} className={confidenceColor(weatherData.verification.confidence)} />
            <span className={`text-[10px] ${confidenceColor(weatherData.verification.confidence)}`}>
              {weatherData.verification.sources.length} sources
            </span>
          </div>
        </>
      )}

      {/* Error */}
      {error && (
        <div className="ml-auto text-cyber-danger text-[10px] flex items-center gap-1">
          <Activity size={10} />
          <span>{error}</span>
        </div>
      )}

      {/* Launch ocean tracker */}
      <button
        onClick={() => (window as any).electronAPI?.launchOceanTracker?.()}
        className="ml-auto mr-2 flex items-center gap-1.5 px-2 py-1 rounded border border-cyber-border text-cyber-text-dim hover:text-cyber-accent hover:border-cyber-accent transition-colors text-[10px] flex-shrink-0"
        title="Open ClimateOcean Tracker"
      >
        <Waves size={10} />
        <span>Ocean</span>
      </button>

      {/* Ocean bridge status */}
      <div className="mr-2 flex items-center gap-1.5 flex-shrink-0" title={isClimateConnected ? 'ClimateOcean bridge connected' : 'ClimateOcean bridge disconnected'}>
        <div className={`w-1.5 h-1.5 rounded-full ${isClimateConnected ? 'bg-cyber-accent status-pulse' : 'bg-cyber-danger'}`} />
        <span className={`text-[10px] ${isClimateConnected ? 'text-cyber-accent' : 'text-cyber-danger'}`}>
          {isClimateConnected ? 'Ocean live' : 'Ocean offline'}
        </span>
        {climateStationCount > 0 && (
          <span className="text-[10px] text-cyber-text-dim">
            {climateStationCount} stations
          </span>
        )}
        {lastClimateUpdate && (
          <span className="text-[10px] text-cyber-text-dim hidden md:inline">
            {new Date(lastClimateUpdate).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}
          </span>
        )}
      </div>

      {/* Live indicator + clock */}
      {!error && (
        <div className="flex items-center gap-3 text-[10px] text-cyber-text-dim flex-shrink-0">
          <div className="flex items-center gap-1.5">
            <Clock size={10} className="text-cyber-accent" />
            <span className="text-cyber-text tabular-nums">{now.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', second: '2-digit' })}</span>
          </div>
          <div className="flex items-center gap-1.5">
            <div className="w-1.5 h-1.5 rounded-full bg-cyber-danger animate-pulse-glow" />
            <span>LIVE</span>
          </div>
        </div>
      )}
    </div>
  );
}
