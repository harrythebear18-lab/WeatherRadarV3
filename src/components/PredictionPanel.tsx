import { useState } from 'react';
import { PredictionUpdate, StormTrackPrediction, ClimateAnomalyPrediction, SensorFailurePrediction, RiskLevel, PredictionConfidence, OceanAtmosphereCoupling, SevereWeatherAlert, PrecipitationForecast } from '../types/prediction';
import { Brain, TrendingUp, AlertTriangle, Activity, Zap, Cloud, Gauge, ChevronDown, ChevronRight, MapPin, Clock, Target, Thermometer, Waves, CloudRain, Globe, Siren } from 'lucide-react';

interface Props {
  prediction: PredictionUpdate | null;
}

function riskColor(risk: RiskLevel): string {
  switch (risk) {
    case 'critical': return 'text-red-400';
    case 'high': return 'text-orange-400';
    case 'moderate': return 'text-yellow-400';
    case 'low': return 'text-blue-400';
    default: return 'text-cyber-text-dim';
  }
}

function riskBg(risk: RiskLevel): string {
  switch (risk) {
    case 'critical': return 'bg-red-500/10 border-red-500/30';
    case 'high': return 'bg-orange-500/10 border-orange-500/30';
    case 'moderate': return 'bg-yellow-500/10 border-yellow-500/30';
    case 'low': return 'bg-blue-500/10 border-blue-500/30';
    default: return 'bg-cyber-bg/50 border-cyber-border';
  }
}

function confidenceBadge(conf: PredictionConfidence): { label: string; color: string } {
  switch (conf) {
    case 'high': return { label: 'HIGH', color: 'text-emerald-400' };
    case 'medium': return { label: 'MED', color: 'text-yellow-400' };
    case 'low': return { label: 'LOW', color: 'text-red-400' };
  }
}

function timeAgo(ts: number): string {
  const sec = Math.floor((Date.now() - ts) / 1000);
  if (sec < 60) return `${sec}s ago`;
  if (sec < 3600) return `${Math.floor(sec / 60)}m ago`;
  return `${Math.floor(sec / 3600)}h ago`;
}

export default function PredictionPanel({ prediction }: Props) {
  const [expandedStorms, setExpandedStorms] = useState<Set<string>>(new Set());
  const [expandedAnomalies, setExpandedAnomalies] = useState<Set<string>>(new Set());
  const [expandedFailures, setExpandedFailures] = useState<Set<string>>(new Set());
  const [expandedAlerts, setExpandedAlerts] = useState<Set<string>>(new Set());
  const [expandedCoupling, setExpandedCoupling] = useState(false);
  const [expandedPrecip, setExpandedPrecip] = useState(false);

  const toggleSet = (set: Set<string>, id: string): Set<string> => {
    const next = new Set(set);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    return next;
  };

  if (!prediction) {
    return (
      <div className="h-full flex items-center justify-center text-cyber-text-dim text-sm">
        <div className="text-center space-y-2">
          <Brain size={32} className="mx-auto opacity-30" />
          <p>Waiting for prediction data...</p>
          <p className="text-[10px]">Engine starts ~5s after climate data loads</p>
        </div>
      </div>
    );
  }

  const { summary, radarNowcast, stormTracks, climateAnomalies, sensorFailures, oceanAtmosphereCoupling, severeWeather, precipitationForecast } = prediction;

  return (
    <div className="flex flex-col h-full overflow-hidden">
      {/* Header */}
      <div className="flex items-center justify-between px-3 py-2 border-b border-cyber-border flex-shrink-0">
        <div className="flex items-center gap-1.5">
          <Brain size={14} className="text-cyber-accent" />
          <span className="text-xs font-bold text-cyber-text uppercase tracking-wider">Predictions</span>
        </div>
        <span className="text-[10px] text-cyber-text-dim">{timeAgo(prediction.timestamp)}</span>
      </div>

      {/* Summary Stats */}
      <div className="px-3 py-2 border-b border-cyber-border grid grid-cols-4 gap-2 text-[10px]">
        <div className="text-center">
          <div className="text-lg font-bold text-cyber-text">{summary.totalPredictions}</div>
          <div className="text-cyber-text-dim">Total</div>
        </div>
        <div className="text-center">
          <div className="text-lg font-bold text-orange-400">{summary.highRiskCount}</div>
          <div className="text-cyber-text-dim">High Risk</div>
        </div>
        <div className="text-center">
          <div className="text-lg font-bold text-red-400">{summary.criticalRiskCount}</div>
          <div className="text-cyber-text-dim">Critical</div>
        </div>
        <div className="text-center">
          <div className="text-lg font-bold text-cyber-accent">{summary.avgConfidence.toFixed(0)}%</div>
          <div className="text-cyber-text-dim">Confidence</div>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto">
        {/* Radar Nowcast */}
        {radarNowcast && (
          <div className="border-b border-cyber-border p-3">
            <div className="flex items-center gap-2 mb-2">
              <Cloud size={14} className="text-cyber-accent" />
              <h3 className="text-xs font-bold text-cyber-text">Radar Nowcast</h3>
              <span className={`text-[9px] font-bold ${confidenceBadge(radarNowcast.confidence).color} ml-auto`}>
                {confidenceBadge(radarNowcast.confidence).label}
              </span>
            </div>
            <div className="space-y-1 text-[10px] text-cyber-text-dim">
              <div className="flex justify-between">
                <span>Method:</span>
                <span className="text-cyber-text text-right truncate ml-2">{radarNowcast.method}</span>
              </div>
              <div className="flex justify-between">
                <span>Frames used:</span>
                <span className="text-cyber-text">{radarNowcast.framesUsed}</span>
              </div>
              <div className="flex justify-between">
                <span>Valid until:</span>
                <span className="text-cyber-text">{new Date(radarNowcast.validUntil).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}</span>
              </div>
              <div className="flex justify-between">
                <span>Motion vector:</span>
                <span className="text-cyber-text">{radarNowcast.motionVector.latPerHour.toFixed(3)}°/h, {radarNowcast.motionVector.lonPerHour.toFixed(3)}°/h</span>
              </div>
            </div>
          </div>
        )}

        {/* Storm Track Predictions */}
        {stormTracks.length > 0 && (
          <div className="border-b border-cyber-border p-3">
            <div className="flex items-center gap-2 mb-2">
              <TrendingUp size={14} className="text-cyber-danger" />
              <h3 className="text-xs font-bold text-cyber-text">Storm Track Predictions ({stormTracks.length})</h3>
            </div>
            <div className="space-y-2">
              {stormTracks.map((storm) => (
                <StormTrackItem
                  key={storm.stormId}
                  storm={storm}
                  expanded={expandedStorms.has(storm.stormId)}
                  onToggle={() => setExpandedStorms(prev => toggleSet(prev, storm.stormId))}
                />
              ))}
            </div>
          </div>
        )}

        {/* Climate Anomaly Predictions */}
        {climateAnomalies.length > 0 && (
          <div className="border-b border-cyber-border p-3">
            <div className="flex items-center gap-2 mb-2">
              <Thermometer size={14} className="text-yellow-400" />
              <h3 className="text-xs font-bold text-cyber-text">Climate Anomalies ({climateAnomalies.length})</h3>
            </div>
            <div className="space-y-1.5 max-h-64 overflow-y-auto">
              {climateAnomalies.slice(0, 30).map((anomaly, i) => (
                <AnomalyItem
                  key={`${anomaly.stationId}-${anomaly.field}-${i}`}
                  anomaly={anomaly}
                  expanded={expandedAnomalies.has(`${anomaly.stationId}-${anomaly.field}-${i}`)}
                  onToggle={() => setExpandedAnomalies(prev => toggleSet(prev, `${anomaly.stationId}-${anomaly.field}-${i}`))}
                />
              ))}
            </div>
          </div>
        )}

        {/* Sensor Failure Predictions */}
        {sensorFailures.length > 0 && (
          <div className="border-b border-cyber-border p-3">
            <div className="flex items-center gap-2 mb-2">
              <AlertTriangle size={14} className="text-orange-400" />
              <h3 className="text-xs font-bold text-cyber-text">Sensor Failure Risk ({sensorFailures.length})</h3>
            </div>
            <div className="space-y-1.5 max-h-64 overflow-y-auto">
              {sensorFailures.slice(0, 30).map((failure, i) => (
                <FailureItem
                  key={`${failure.stationId}-${i}`}
                  failure={failure}
                  expanded={expandedFailures.has(`${failure.stationId}-${i}`)}
                  onToggle={() => setExpandedFailures(prev => toggleSet(prev, `${failure.stationId}-${i}`))}
                />
              ))}
            </div>
          </div>
        )}

        {/* Ocean-Atmosphere Coupling */}
        {oceanAtmosphereCoupling && (
          <div className="border-b border-cyber-border p-3">
            <div className="flex items-center gap-2 mb-2 cursor-pointer" onClick={() => setExpandedCoupling(!expandedCoupling)}>
              {expandedCoupling ? <ChevronDown size={12} className="text-cyber-text-dim" /> : <ChevronRight size={12} className="text-cyber-text-dim" />}
              <Globe size={14} className="text-cyber-accent" />
              <h3 className="text-xs font-bold text-cyber-text">Ocean-Atmosphere Coupling</h3>
              <span className={`text-[9px] font-bold ${confidenceBadge(oceanAtmosphereCoupling.confidence).color} ml-auto`}>
                {confidenceBadge(oceanAtmosphereCoupling.confidence).label}
              </span>
            </div>
            {!expandedCoupling && (
              <div className="space-y-1 text-[10px] text-cyber-text-dim">
                <div className="text-cyber-text">{oceanAtmosphereCoupling.coupledPattern}</div>
                <div className="flex gap-3">
                  <span>SST anomaly: <span className={oceanAtmosphereCoupling.globalMeanSSTAnomaly >= 0 ? 'text-orange-400' : 'text-blue-400'}>{oceanAtmosphereCoupling.globalMeanSSTAnomaly >= 0 ? '+' : ''}{oceanAtmosphereCoupling.globalMeanSSTAnomaly.toFixed(2)}°C</span></span>
                  <span>Air anomaly: <span className={oceanAtmosphereCoupling.globalMeanAirTempAnomaly >= 0 ? 'text-orange-400' : 'text-blue-400'}>{oceanAtmosphereCoupling.globalMeanAirTempAnomaly >= 0 ? '+' : ''}{oceanAtmosphereCoupling.globalMeanAirTempAnomaly.toFixed(2)}°C</span></span>
                </div>
                <div className="flex flex-wrap gap-1 mt-1">
                  {oceanAtmosphereCoupling.teleconnectionIndices.map((t) => (
                    <span key={t.name} className={`px-1.5 py-0.5 rounded text-[9px] ${t.value > 0.5 ? 'bg-orange-500/15 text-orange-400' : t.value < -0.5 ? 'bg-blue-500/15 text-blue-400' : 'bg-cyber-border text-cyber-text-dim'}`}>
                      {t.name}: {t.value.toFixed(2)} ({t.category})
                    </span>
                  ))}
                </div>
              </div>
            )}
            {expandedCoupling && (
              <div className="space-y-3 mt-2">
                {/* Teleconnection indices */}
                <div>
                  <div className="text-[9px] text-cyber-text-dim uppercase tracking-wider mb-1">Teleconnection Indices</div>
                  {oceanAtmosphereCoupling.teleconnectionIndices.map((t) => (
                    <div key={t.name} className="mb-1.5 p-1.5 rounded bg-cyber-bg/50">
                      <div className="flex items-center gap-2">
                        <span className="text-[10px] font-bold text-cyber-text">{t.name}</span>
                        <span className="text-[10px] text-cyber-text-dim">{t.fullName}</span>
                        <span className={`text-[10px] font-bold ml-auto ${t.value > 0.5 ? 'text-orange-400' : t.value < -0.5 ? 'text-blue-400' : 'text-cyber-text-dim'}`}>
                          {t.value.toFixed(2)}
                        </span>
                      </div>
                      <div className="text-[9px] text-cyber-accent mt-0.5">{t.category}</div>
                      <div className="text-[9px] text-cyber-text-dim mt-0.5">{t.description}</div>
                    </div>
                  ))}
                </div>

                {/* SST Anomalies by region */}
                <div>
                  <div className="text-[9px] text-cyber-text-dim uppercase tracking-wider mb-1">Regional SST Anomalies</div>
                  <div className="space-y-0.5">
                    {oceanAtmosphereCoupling.sstAnomalies.map((a) => (
                      <div key={`${a.regionId}-${a.field}`} className="flex items-center gap-2 text-[10px]">
                        <span className="text-cyber-text-dim w-24 truncate">{a.regionName}</span>
                        <span className={`font-bold ${a.avgAnomaly >= 0.5 ? 'text-orange-400' : a.avgAnomaly <= -0.5 ? 'text-blue-400' : 'text-cyber-text'}`}>
                          {a.avgAnomaly >= 0 ? '+' : ''}{a.avgAnomaly.toFixed(2)}°C
                        </span>
                        <span className="text-cyber-text-dim text-[8px]">({a.stationCount} stns)</span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Ocean→Land Correlations */}
                {oceanAtmosphereCoupling.correlations.length > 0 && (
                  <div>
                    <div className="text-[9px] text-cyber-text-dim uppercase tracking-wider mb-1">Ocean → Land Correlations</div>
                    <div className="space-y-0.5">
                      {oceanAtmosphereCoupling.correlations.map((c, i) => (
                        <div key={i} className="text-[10px]">
                          <div className="flex items-center gap-2">
                            <span className="text-cyber-text-dim">{c.oceanRegion} → {c.landRegion}</span>
                            <span className={`font-bold ${Math.abs(c.correlation) > 0.5 ? 'text-cyber-accent' : 'text-cyber-text-dim'}`}>
                              r={c.correlation.toFixed(2)}
                            </span>
                            <span className="text-cyber-text-dim text-[8px]">lag {c.lagHours}h</span>
                          </div>
                          <div className="text-[8px] text-cyber-text-dim">{c.description}</div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Notes */}
                <div className="space-y-0.5">
                  {oceanAtmosphereCoupling.notes.map((note, i) => (
                    <div key={i} className="text-[9px] text-cyber-text-dim">• {note}</div>
                  ))}
                </div>
                <div className="text-[9px] text-cyber-text-dim italic">{oceanAtmosphereCoupling.method}</div>
              </div>
            )}
          </div>
        )}

        {/* Severe Weather Alerts */}
        {severeWeather && severeWeather.alerts.length > 0 && (
          <div className="border-b border-cyber-border p-3">
            <div className="flex items-center gap-2 mb-2">
              <Siren size={14} className="text-red-400" />
              <h3 className="text-xs font-bold text-cyber-text">Severe Weather Alerts ({severeWeather.alerts.length})</h3>
              <span className="text-[9px] text-cyber-text-dim ml-auto">Risk: {(severeWeather.globalRiskIndex * 100).toFixed(0)}%</span>
            </div>
            <div className="space-y-1.5 max-h-64 overflow-y-auto">
              {severeWeather.alerts.slice(0, 20).map((alert) => (
                <SevereAlertItem
                  key={alert.id}
                  alert={alert}
                  expanded={expandedAlerts.has(alert.id)}
                  onToggle={() => setExpandedAlerts(prev => toggleSet(prev, alert.id))}
                />
              ))}
            </div>
          </div>
        )}

        {/* Precipitation Forecast */}
        {precipitationForecast && precipitationForecast.cells.length > 0 && (
          <div className="border-b border-cyber-border p-3">
            <div className="flex items-center gap-2 mb-2 cursor-pointer" onClick={() => setExpandedPrecip(!expandedPrecip)}>
              {expandedPrecip ? <ChevronDown size={12} className="text-cyber-text-dim" /> : <ChevronRight size={12} className="text-cyber-text-dim" />}
              <CloudRain size={14} className="text-cyber-accent" />
              <h3 className="text-xs font-bold text-cyber-text">Precipitation Forecast</h3>
              <span className={`text-[9px] font-bold ${confidenceBadge(precipitationForecast.confidence).color} ml-auto`}>
                {confidenceBadge(precipitationForecast.confidence).label}
              </span>
            </div>
            {!expandedPrecip && (
              <div className="space-y-1 text-[10px] text-cyber-text-dim">
                <div className="flex gap-3">
                  <span>Max: <span className="text-cyber-accent">{precipitationForecast.maxIntensityMm.toFixed(1)} mm/h</span></span>
                  <span>Coverage: <span className="text-cyber-text">{precipitationForecast.coveragePercent}%</span></span>
                  <span>Cells: <span className="text-cyber-text">{precipitationForecast.cells.length}</span></span>
                </div>
                <div className="text-[9px]">{precipitationForecast.method}</div>
              </div>
            )}
            {expandedPrecip && (
              <div className="space-y-2 mt-2">
                <div className="text-[9px] text-cyber-text-dim uppercase tracking-wider mb-1">Forecast Cells (top by intensity)</div>
                <div className="space-y-0.5 max-h-48 overflow-y-auto">
                  {precipitationForecast.cells
                    .slice()
                    .sort((a, b) => b.intensityMm - a.intensityMm)
                    .slice(0, 20)
                    .map((c, i) => (
                      <div key={i} className="flex items-center gap-2 text-[10px]">
                        <span className="text-cyber-text-dim w-8">{`+${c.hoursFromNow}h`}</span>
                        <span className="text-cyber-text">{c.lat.toFixed(1)}°, {c.lon.toFixed(1)}°</span>
                        <span className="text-cyber-accent">{c.intensityMm.toFixed(1)} mm/h</span>
                        <span className="text-cyber-text-dim">{(c.probability * 100).toFixed(0)}%</span>
                        <span className="text-cyber-text-dim text-[8px] ml-auto">±{c.confidenceRadiusKm}km</span>
                      </div>
                    ))}
                </div>
                <div className="space-y-0.5">
                  {precipitationForecast.notes.map((note, i) => (
                    <div key={i} className="text-[9px] text-cyber-text-dim">• {note}</div>
                  ))}
                </div>
                <div className="text-[9px] text-cyber-text-dim italic">{precipitationForecast.method}</div>
              </div>
            )}
          </div>
        )}

        {/* No predictions */}
        {summary.totalPredictions === 0 && (
          <div className="p-4 text-center text-xs text-cyber-text-dim">
            <Activity size={24} className="mx-auto mb-2 opacity-30" />
            <p>No active predictions yet.</p>
            <p className="text-[10px] mt-1">Predictions generate after enough data accumulates.</p>
          </div>
        )}
      </div>
    </div>
  );
}

function StormTrackItem({ storm, expanded, onToggle }: { storm: StormTrackPrediction; expanded: boolean; onToggle: () => void }) {
  const conf = confidenceBadge(storm.confidence);
  return (
    <div className={`rounded border ${riskBg(storm.predictedTrack.some(p => p.intensity.includes('cat_4') || p.intensity.includes('cat_5')) ? 'critical' : 'high')} p-2`}>
      <div className="flex items-center gap-2 cursor-pointer" onClick={onToggle}>
        {expanded ? <ChevronDown size={12} className="text-cyber-text-dim" /> : <ChevronRight size={12} className="text-cyber-text-dim" />}
        <MapPin size={12} className="text-cyber-danger" />
        <span className="text-xs text-cyber-text font-medium flex-1 truncate">{storm.stormName}</span>
        <span className="text-[9px] text-cyber-text-dim uppercase">{storm.currentIntensity.replace(/_/g, ' ')}</span>
        <span className={`text-[9px] font-bold ${conf.color}`}>{conf.label}</span>
      </div>

      {expanded && (
        <div className="mt-2 space-y-1.5">
          {/* Track points */}
          <div className="text-[9px] text-cyber-text-dim uppercase tracking-wider mb-1">Predicted Track (120h)</div>
          <div className="space-y-0.5">
            {storm.predictedTrack.map((pt, i) => (
              <div key={i} className="flex items-center gap-2 text-[10px]">
                <span className="text-cyber-text-dim w-10">{`+${pt.hoursFromNow}h`}</span>
                <span className="text-cyber-text">{pt.lat.toFixed(1)}°, {pt.lon.toFixed(1)}°</span>
                {pt.windSpeedKt !== undefined && (
                  <span className="text-cyber-warning">{pt.windSpeedKt}kt</span>
                )}
                {pt.pressureMB !== undefined && (
                  <span className="text-cyber-accent">{pt.pressureMB}mb</span>
                )}
                <span className="text-cyber-text-dim text-[8px] ml-auto">±{pt.confidenceRadiusKm}km</span>
              </div>
            ))}
          </div>

          {/* Notes */}
          <div className="mt-2 space-y-0.5">
            {storm.notes.map((note, i) => (
              <div key={i} className="text-[9px] text-cyber-text-dim">• {note}</div>
            ))}
          </div>

          {/* Method */}
          <div className="text-[9px] text-cyber-text-dim italic mt-1">{storm.method}</div>
        </div>
      )}
    </div>
  );
}

function AnomalyItem({ anomaly, expanded, onToggle }: { anomaly: ClimateAnomalyPrediction; expanded: boolean; onToggle: () => void }) {
  const conf = confidenceBadge(anomaly.confidence);
  return (
    <div className={`rounded border ${riskBg(anomaly.riskLevel)} p-2`}>
      <div className="flex items-center gap-2 cursor-pointer" onClick={onToggle}>
        {expanded ? <ChevronDown size={10} className="text-cyber-text-dim" /> : <ChevronRight size={10} className="text-cyber-text-dim" />}
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-1.5">
            <span className="text-[10px] text-cyber-text font-medium truncate">{anomaly.stationName}</span>
            <span className="text-[9px] text-cyber-text-dim">{anomaly.field}</span>
          </div>
          <div className="text-[9px] text-cyber-text-dim truncate">{anomaly.message}</div>
        </div>
        <div className="flex flex-col items-end flex-shrink-0">
          <span className={`text-[10px] font-bold ${riskColor(anomaly.riskLevel)} uppercase`}>{anomaly.riskLevel}</span>
          <span className={`text-[8px] ${conf.color}`}>{conf.label}</span>
        </div>
      </div>

      {expanded && (
        <div className="mt-2 grid grid-cols-2 gap-1 text-[9px] text-cyber-text-dim">
          <div>Current: <span className="text-cyber-text">{anomaly.currentValue.toFixed(2)}</span></div>
          <div>Z-score: <span className={riskColor(anomaly.riskLevel)}>{anomaly.currentZScore.toFixed(2)}</span></div>
          <div>Baseline: <span className="text-cyber-text">{anomaly.baselineMean.toFixed(2)} ± {anomaly.baselineStdDev.toFixed(2)}</span></div>
          <div>Trend: <span className="text-cyber-text">{anomaly.trendPerDay > 0 ? '+' : ''}{anomaly.trendPerDay.toFixed(3)}/day</span></div>
          <div>Predicted ({anomaly.hoursAhead}h): <span className="text-cyber-text">{anomaly.predictedValue.toFixed(2)}</span></div>
          <div>Pred. z-score: <span className={riskColor(anomaly.riskLevel)}>{anomaly.predictedZScore.toFixed(2)}</span></div>
          <div className="col-span-2 italic mt-1">{anomaly.method}</div>
        </div>
      )}
    </div>
  );
}

function FailureItem({ failure, expanded, onToggle }: { failure: SensorFailurePrediction; expanded: boolean; onToggle: () => void }) {
  const conf = confidenceBadge(failure.confidence);
  const pct = (failure.failureProbability * 100).toFixed(0);
  return (
    <div className={`rounded border ${riskBg(failure.riskLevel)} p-2`}>
      <div className="flex items-center gap-2 cursor-pointer" onClick={onToggle}>
        {expanded ? <ChevronDown size={10} className="text-cyber-text-dim" /> : <ChevronRight size={10} className="text-cyber-text-dim" />}
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-1.5">
            <span className="text-[10px] text-cyber-text font-medium truncate">{failure.stationName}</span>
            <span className="text-[9px] text-cyber-text-dim uppercase">{failure.stationType.replace(/_/g, ' ')}</span>
          </div>
          <div className="text-[9px] text-cyber-text-dim truncate">{failure.estimatedTimeToFailure}</div>
        </div>
        <div className="flex flex-col items-end flex-shrink-0">
          <span className={`text-[10px] font-bold ${riskColor(failure.riskLevel)}`}>{pct}%</span>
          <span className={`text-[8px] ${conf.color}`}>{conf.label}</span>
        </div>
      </div>

      {expanded && (
        <div className="mt-2 space-y-1.5">
          {/* Probability bar */}
          <div className="h-1.5 bg-cyber-border rounded-full overflow-hidden">
            <div
              className={`h-full ${failure.failureProbability >= 0.6 ? 'bg-red-500' : failure.failureProbability >= 0.3 ? 'bg-orange-500' : 'bg-yellow-500'}`}
              style={{ width: `${pct}%` }}
            />
          </div>

          {/* Contributing factors */}
          <div className="text-[9px] text-cyber-text-dim uppercase tracking-wider">Contributing Factors</div>
          {failure.contributingFactors.map((f, i) => (
            <div key={i} className="text-[9px]">
              <div className="flex justify-between">
                <span className="text-cyber-text">{f.factor}</span>
                <span className="text-cyber-text-dim">w={f.weight.toFixed(2)}</span>
              </div>
              <div className="text-cyber-text-dim">{f.detail}</div>
            </div>
          ))}

          {/* Recommendation */}
          <div className="text-[9px] text-cyber-accent mt-1">→ {failure.recommendation}</div>

          {/* Method */}
          <div className="text-[9px] text-cyber-text-dim italic">{failure.method}</div>
        </div>
      )}
    </div>
  );
}

function SevereAlertItem({ alert, expanded, onToggle }: { alert: SevereWeatherAlert; expanded: boolean; onToggle: () => void }) {
  const conf = confidenceBadge(alert.confidence);
  const alertIcon = alert.alertType === 'hurricane_risk' ? Waves : alert.alertType === 'flood_risk' ? Waves : alert.alertType === 'heatwave_risk' ? Thermometer : alert.alertType === 'cold_spell_risk' ? Thermometer : Siren;
  const Icon = alertIcon;
  return (
    <div className={`rounded border ${riskBg(alert.severity)} p-2`}>
      <div className="flex items-center gap-2 cursor-pointer" onClick={onToggle}>
        {expanded ? <ChevronDown size={10} className="text-cyber-text-dim" /> : <ChevronRight size={10} className="text-cyber-text-dim" />}
        <Icon size={12} className={riskColor(alert.severity)} />
        <div className="flex-1 min-w-0">
          <div className="text-[10px] text-cyber-text font-medium truncate">{alert.title}</div>
          <div className="text-[9px] text-cyber-text-dim truncate">{alert.alertType.replace(/_/g, ' ')} • {alert.radiusKm}km radius</div>
        </div>
        <div className="flex flex-col items-end flex-shrink-0">
          <span className={`text-[10px] font-bold ${riskColor(alert.severity)} uppercase`}>{alert.severity}</span>
          <span className={`text-[8px] ${conf.color}`}>{conf.label}</span>
        </div>
      </div>
      {expanded && (
        <div className="mt-2 space-y-1.5">
          <div className="text-[10px] text-cyber-text-dim">{alert.description}</div>
          <div className="text-[9px] text-cyber-text-dim">
            Valid: {new Date(alert.validFrom).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })} - {new Date(alert.validUntil).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}
          </div>
          <div className="text-[9px] text-cyber-text-dim">
            Location: {alert.centerLat.toFixed(1)}°, {alert.centerLon.toFixed(1)}° • Regions: {alert.affectedRegions.join(', ')}
          </div>
          <div className="text-[9px] text-cyber-text-dim uppercase tracking-wider mt-1">Contributing Factors</div>
          {alert.contributingFactors.map((f, i) => (
            <div key={i} className="text-[9px] flex justify-between">
              <span className="text-cyber-text">{f.factor}</span>
              <span className="text-cyber-text-dim">{f.value} (w={f.weight.toFixed(2)})</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
