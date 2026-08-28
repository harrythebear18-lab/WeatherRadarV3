import { VPNStatus } from '../../types/network';
import {
  Shield,
  ShieldCheck,
  ShieldAlert,
  RefreshCw,
  Globe,
  Server,
  Lock,
  Unlock,
  CheckCircle,
  XCircle,
  AlertCircle,
  HelpCircle,
} from 'lucide-react';

interface VPNPanelProps {
  vpnStatus: VPNStatus | null;
  onRefresh: () => void;
}

export default function VPNPanel({ vpnStatus, onRefresh }: VPNPanelProps) {
  if (!vpnStatus) {
    return (
      <div className="flex flex-col h-full bg-cyber-panel border-l border-cyber-border p-4">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-xs font-bold text-cyber-accent uppercase tracking-wider">
            VPN Status
          </h2>
        </div>
        <div className="flex-1 flex items-center justify-center">
          <div className="text-xs text-cyber-text-dim">Analyzing VPN status...</div>
        </div>
      </div>
    );
  }

  const status = vpnStatus;
  const statusColor = status.isActive
    ? 'text-green-400'
    : 'text-cyber-text-dim';

  const StatusIcon = status.isActive ? ShieldCheck : Shield;

  return (
    <div className="flex flex-col h-full bg-cyber-panel border-l border-cyber-border overflow-y-auto">
      {/* Header */}
      <div className="p-3 border-b border-cyber-border sticky top-0 bg-cyber-panel z-10">
        <div className="flex items-center justify-between mb-2">
          <h2 className="text-xs font-bold text-cyber-accent uppercase tracking-wider">
            VPN Status
          </h2>
          <button
            onClick={onRefresh}
            className="text-cyber-text-dim hover:text-cyber-accent transition-colors"
            title="Refresh VPN status"
          >
            <RefreshCw size={12} />
          </button>
        </div>

        {/* Main VPN status badge */}
        <div
          className={`flex items-center gap-2 p-3 rounded border ${
            status.isActive
              ? 'border-green-400/30 bg-green-400/5'
              : 'border-cyber-border bg-cyber-bg/50'
          }`}
        >
          <StatusIcon size={24} className={statusColor} />
          <div className="flex-1">
            <div className={`text-sm font-bold ${statusColor}`}>
              {status.isActive ? 'Connected' : 'Disconnected'}
            </div>
            <div className="text-[10px] text-cyber-text-dim">
              {status.vpnProvider
                ? `Provider: ${status.vpnProvider}`
                : status.adapterName
                ? `Adapter: ${status.adapterName}`
                : 'No VPN adapter found'}
            </div>
          </div>
        </div>
      </div>

      {/* Public IP Info */}
      <div className="p-3 border-b border-cyber-border">
        <div className="flex items-center gap-1.5 mb-2">
          <Globe size={12} className="text-cyber-accent" />
          <span className="text-[10px] uppercase tracking-wider text-cyber-text-dim">
            Public IP
          </span>
        </div>
        <div className="text-sm font-mono text-cyber-text mb-1">
          {status.publicIP || 'Unknown'}
        </div>
        {status.publicIPGeo && (
          <div className="text-[10px] text-cyber-text-dim space-y-0.5">
            <div>
              {status.publicIPGeo.city}, {status.publicIPGeo.country}
            </div>
            <div>ISP: {status.publicIPGeo.isp}</div>
            {status.publicIPGeo.as && (
              <div>AS: {status.publicIPGeo.as}</div>
            )}
          </div>
        )}
      </div>

      {/* VPN Adapter Info */}
      {status.adapterName && (
        <div className="p-3 border-b border-cyber-border">
          <div className="flex items-center gap-1.5 mb-2">
            <Lock size={12} className="text-cyber-accent" />
            <span className="text-[10px] uppercase tracking-wider text-cyber-text-dim">
              VPN Adapter
            </span>
          </div>
          <div className="text-xs text-cyber-text space-y-1">
            <div>
              <span className="text-cyber-text-dim">Name:</span>{' '}
              {status.adapterName}
            </div>
            <div>
              <span className="text-cyber-text-dim">Type:</span>{' '}
              {status.adapterType}
            </div>
            {status.encryptedInterfaces.length > 1 && (
              <div>
                <span className="text-cyber-text-dim">All interfaces:</span>{' '}
                {status.encryptedInterfaces.join(', ')}
              </div>
            )}
          </div>
        </div>
      )}

      {/* DNS Servers */}
      <div className="p-3 border-b border-cyber-border">
        <div className="flex items-center gap-1.5 mb-2">
          <Server size={12} className="text-cyber-accent" />
          <span className="text-[10px] uppercase tracking-wider text-cyber-text-dim">
            DNS Servers
          </span>
          {status.dnsLeakDetected ? (
            <Unlock size={10} className="text-cyber-warning" />
          ) : (
            <Lock size={10} className="text-green-400" />
          )}
        </div>
        {status.dnsServers.length > 0 ? (
          <div className="space-y-1">
            {status.dnsServers.map((dns, i) => (
              <div key={i} className="text-[10px] font-mono text-cyber-text">
                {dns}
              </div>
            ))}
          </div>
        ) : (
          <div className="text-[10px] text-cyber-text-dim">
            Could not determine DNS servers
          </div>
        )}
      </div>

      {/* Verification Details */}
      <div className="p-3 flex-1">
        <div className="flex items-center gap-1.5 mb-2">
          <Shield size={12} className="text-cyber-accent" />
          <span className="text-[10px] uppercase tracking-wider text-cyber-text-dim">
            Verification Checks
          </span>
        </div>
        <div className="space-y-2">
          {status.verificationDetails.map((detail, i) => {
            const Icon =
              detail.status === 'pass'
                ? CheckCircle
                : detail.status === 'fail'
                ? XCircle
                : detail.status === 'warning'
                ? AlertCircle
                : HelpCircle;

            const color =
              detail.status === 'pass'
                ? 'text-green-400'
                : detail.status === 'fail'
                ? 'text-cyber-danger'
                : detail.status === 'warning'
                ? 'text-cyber-warning'
                : 'text-cyber-text-dim';

            return (
              <div key={i} className="flex items-start gap-2">
                <Icon size={14} className={`${color} flex-shrink-0 mt-0.5`} />
                <div className="flex-1 min-w-0">
                  <div className="text-[10px] font-medium text-cyber-text">
                    {detail.check}
                  </div>
                  <div className="text-[9px] text-cyber-text-dim leading-tight">
                    {detail.message}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
