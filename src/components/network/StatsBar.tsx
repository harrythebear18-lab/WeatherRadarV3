import { NetworkConnection } from '../../types/network';
import { Activity, Globe, Network, Server, Zap, Loader } from 'lucide-react';

interface StatsBarProps {
  stats: {
    totalConnections: number;
    activeConnections: number;
    uniqueCountries: number;
    uniqueIPs: number;
  } | null;
  isConnected: boolean;
  pendingGeoLookups?: number;
}

export default function StatsBar({ stats, isConnected, pendingGeoLookups }: StatsBarProps) {
  const items = [
    {
      icon: Network,
      label: 'Total Connections',
      value: stats?.totalConnections ?? 0,
      color: 'text-cyber-accent',
    },
    {
      icon: Activity,
      label: 'Active',
      value: stats?.activeConnections ?? 0,
      color: 'text-green-400',
    },
    {
      icon: Globe,
      label: 'Countries',
      value: stats?.uniqueCountries ?? 0,
      color: 'text-blue-400',
    },
    {
      icon: Server,
      label: 'Unique IPs',
      value: stats?.uniqueIPs ?? 0,
      color: 'text-purple-400',
    },
    {
      icon: Zap,
      label: 'Status',
      value: isConnected ? 'LIVE' : 'CONNECTING',
      color: isConnected ? 'text-green-400' : 'text-cyber-warning',
    },
  ];

  return (
    <div className="flex items-center justify-between bg-cyber-panel border-b border-cyber-border px-4 py-2 h-14">
      <div className="flex items-center gap-2">
        <div className="flex items-center gap-2">
          <div className="w-3 h-3 rounded-full bg-cyber-accent status-pulse text-cyber-accent" />
          <span className="text-cyber-accent font-bold text-sm tracking-wider">
            NETWORLD
          </span>
          <span className="text-cyber-text-dim text-xs">MONITOR</span>
        </div>
      </div>

      <div className="flex items-center gap-6">
        {items.map((item, i) => {
          const Icon = item.icon;
          return (
            <div key={i} className="flex items-center gap-2">
              <Icon size={14} className={item.color} />
              <div className="flex flex-col">
                <span className="text-[10px] text-cyber-text-dim uppercase tracking-wider">
                  {item.label}
                </span>
                <span className={`text-sm font-bold ${item.color}`}>
                  {item.value}
                </span>
              </div>
            </div>
          );
        })}
        {pendingGeoLookups !== undefined && pendingGeoLookups > 0 && (
          <div className="flex items-center gap-2">
            <Loader size={14} className="text-cyber-warning animate-spin" />
            <div className="flex flex-col">
              <span className="text-[10px] text-cyber-text-dim uppercase tracking-wider">
                GeoIP Lookup
              </span>
              <span className="text-sm font-bold text-cyber-warning">
                {pendingGeoLookups}
              </span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
