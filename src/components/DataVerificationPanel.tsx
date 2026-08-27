import { DataVerification, DataSourceId } from '../types';
import { DATA_SOURCES, confidenceColor, confidenceLabel, freshnessLabel, getSourceBadge } from '../api/verification';
import { ShieldCheck, ShieldAlert, ShieldX, Clock, CheckCircle2, XCircle, AlertTriangle } from 'lucide-react';

interface DataVerificationPanelProps {
  verification: DataVerification | null;
}

export default function DataVerificationPanel({ verification }: DataVerificationPanelProps) {
  if (!verification) {
    return (
      <div className="px-3 py-2 border-t border-cyber-border">
        <div className="flex items-center gap-2 text-xs text-cyber-text-dim">
          <ShieldX size={12} />
          <span>No verification data</span>
        </div>
      </div>
    );
  }

  const { confidence, freshnessSeconds, sources, agreements, crossChecked, primarySource } = verification;
  const colorClass = confidenceColor(confidence);
  const label = confidenceLabel(confidence);

  const ShieldIcon = confidence === 'verified' || confidence === 'high'
    ? ShieldCheck
    : confidence === 'moderate'
    ? ShieldAlert
    : ShieldX;

  return (
    <div className="px-3 py-2 border-t border-cyber-border">
      {/* Header */}
      <div className="flex items-center gap-2 mb-2">
        <ShieldIcon size={14} className={colorClass} />
        <span className="text-xs font-bold text-cyber-text uppercase tracking-wider">Data Verification</span>
      </div>

      {/* Confidence badge */}
      <div className={`flex items-center gap-1.5 px-2 py-1 rounded border bg-cyber-bg mb-2 ${
        confidence === 'verified' ? 'border-cyber-accent/40' :
        confidence === 'high' ? 'border-cyber-accent-dim/40' :
        confidence === 'moderate' ? 'border-cyber-warning/40' :
        'border-cyber-danger/40'
      }`}>
        <div className={`w-1.5 h-1.5 rounded-full ${
          confidence === 'verified' || confidence === 'high' ? 'bg-cyber-accent status-pulse' :
          confidence === 'moderate' ? 'bg-cyber-warning' :
          'bg-cyber-danger'
        }`} />
        <span className={`text-[10px] font-bold ${colorClass}`}>{label}</span>
      </div>

      {/* Freshness */}
      <div className="flex items-center gap-1.5 text-[10px] text-cyber-text-dim mb-2">
        <Clock size={10} className="text-cyber-accent-dim" />
        <span>Last update: {freshnessLabel(freshnessSeconds)}</span>
      </div>

      {/* Source count */}
      <div className="text-[10px] text-cyber-text-dim mb-1">
        {sources.length} source{sources.length !== 1 ? 's' : ''} · {crossChecked ? 'Cross-checked' : 'Single source'}
      </div>

      {/* Source badges */}
      <div className="flex flex-wrap gap-1 mb-2">
        {sources.map((reading, idx) => {
          const badge = getSourceBadge(reading.source);
          const isPrimary = reading.source === primarySource;
          return (
            <div
              key={`${reading.source}-${idx}`}
              className={`flex items-center gap-1 px-1.5 py-0.5 rounded text-[9px] border ${
                isPrimary
                  ? 'border-cyber-accent/40 bg-cyber-accent/5'
                  : 'border-cyber-border bg-cyber-bg'
              }`}
              title={DATA_SOURCES[reading.source]?.description}
            >
              <span className={badge.color}>{badge.label}</span>
              {badge.official && (
                <CheckCircle2 size={8} className="text-cyber-accent" />
              )}
              {isPrimary && <span className="text-cyber-accent">★</span>}
            </div>
          );
        })}
      </div>

      {/* Cross-check results */}
      {crossChecked && (
        <div className="space-y-1">
          <div className="text-[9px] text-cyber-text-dim uppercase mb-1">Cross-Check Results</div>
          {agreements.temperature && (
            <AgreementRow label="Temp" agreement={agreements.temperature} unit="°C" tolerance={2.0} />
          )}
          {agreements.windSpeed && (
            <AgreementRow label="Wind" agreement={agreements.windSpeed} unit="km/h" tolerance={3.0} />
          )}
          {agreements.pressure && (
            <AgreementRow label="Pressure" agreement={agreements.pressure} unit="mb" tolerance={3.0} />
          )}
          {agreements.humidity && (
            <AgreementRow label="Humidity" agreement={agreements.humidity} unit="%" tolerance={10.0} />
          )}
        </div>
      )}

      {/* Source details */}
      <div className="mt-2 pt-2 border-t border-cyber-border">
        <div className="text-[9px] text-cyber-text-dim uppercase mb-1">Active Sources</div>
        {sources.map((reading, idx) => {
          const info = DATA_SOURCES[reading.source as DataSourceId];
          if (!info) return null;
          return (
            <div key={`${reading.source}-${idx}`} className="flex items-start gap-1.5 py-0.5">
              <div className={`w-1 h-1 rounded-full mt-1 flex-shrink-0 ${
                info.isOfficial ? 'bg-cyber-accent' : 'bg-cyber-warning'
              }`} />
              <div className="flex-1 min-w-0">
                <div className="text-[10px] text-cyber-text truncate">
                  {info.name}
                  {info.isOfficial && <span className="text-cyber-accent ml-1">✓ Official</span>}
                </div>
                <div className="text-[9px] text-cyber-text-dim truncate">
                  {info.coverage} · {info.updateFrequency}
                </div>
              </div>
              <span className="text-[9px] text-cyber-text-dim flex-shrink-0">
                {freshnessLabel(Math.round((Date.now() - reading.timestamp) / 1000))}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function AgreementRow({
  label,
  agreement,
  unit,
  tolerance,
}: {
  label: string;
  agreement: { sources: DataSourceId[]; spread: number; agreed: boolean };
  unit: string;
  tolerance: number;
}) {
  const Icon = agreement.agreed ? CheckCircle2 : AlertTriangle;
  const color = agreement.agreed ? 'text-cyber-accent' : 'text-cyber-warning';

  return (
    <div className="flex items-center gap-1.5 text-[10px]">
      <Icon size={9} className={color} />
      <span className="text-cyber-text-dim w-12">{label}</span>
      <span className={color}>
        {agreement.agreed ? 'Agree' : `Δ ${agreement.spread}${unit}`}
      </span>
      <span className="text-cyber-text-dim ml-auto">
        {agreement.sources.length} src
      </span>
    </div>
  );
}
