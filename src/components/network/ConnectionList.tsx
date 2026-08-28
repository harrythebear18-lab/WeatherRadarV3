import { useState, useMemo } from 'react';
import { NetworkConnection } from '../../types/network';
import { Search, ArrowUpRight, ArrowDownRight, Clock } from 'lucide-react';

interface ConnectionListProps {
  connections: NetworkConnection[];
  selectedConnection: NetworkConnection | null;
  onSelectConnection: (conn: NetworkConnection | null) => void;
}

export default function ConnectionList({
  connections,
  selectedConnection,
  onSelectConnection,
}: ConnectionListProps) {
  const [search, setSearch] = useState('');
  const [sortBy, setSortBy] = useState<'recent' | 'process' | 'country'>('recent');

  const filtered = useMemo(() => {
    let result = connections.filter((conn) => {
      if (!search) return true;
      const q = search.toLowerCase();
      return (
        conn.remoteAddress.includes(q) ||
        conn.processName.toLowerCase().includes(q) ||
        conn.geo?.country.toLowerCase().includes(q) ||
        conn.geo?.city.toLowerCase().includes(q) ||
        conn.geo?.isp.toLowerCase().includes(q)
      );
    });

    result = [...result].sort((a, b) => {
      switch (sortBy) {
        case 'process':
          return a.processName.localeCompare(b.processName);
        case 'country':
          return (a.geo?.country || 'ZZ').localeCompare(b.geo?.country || 'ZZ');
        case 'recent':
        default:
          return b.lastSeen - a.lastSeen;
      }
    });

    return result;
  }, [connections, search, sortBy]);

  return (
    <div className="flex flex-col h-full bg-cyber-panel border-r border-cyber-border">
      <div className="p-3 border-b border-cyber-border">
        <div className="flex items-center justify-between mb-2">
          <h2 className="text-xs font-bold text-cyber-accent uppercase tracking-wider">
            Connections
          </h2>
          <span className="text-xs text-cyber-text-dim">
            {filtered.length}
          </span>
        </div>

        <div className="relative mb-2">
          <Search
            size={12}
            className="absolute left-2 top-1/2 -translate-y-1/2 text-cyber-text-dim"
          />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search IP, process, country..."
            className="w-full bg-cyber-bg border border-cyber-border rounded pl-7 pr-2 py-1.5 text-xs text-cyber-text placeholder:text-cyber-text-dim focus:outline-none focus:border-cyber-accent-dim"
          />
        </div>

        <div className="flex gap-1">
          {(['recent', 'process', 'country'] as const).map((s) => (
            <button
              key={s}
              onClick={() => setSortBy(s)}
              className={`px-2 py-1 text-[10px] rounded uppercase tracking-wider transition-colors ${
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

      <div className="flex-1 overflow-y-auto">
        {filtered.length === 0 ? (
          <div className="p-4 text-center text-xs text-cyber-text-dim">
            No connections found
          </div>
        ) : (
          filtered.map((conn) => {
            const isSelected =
              selectedConnection?.remoteAddress === conn.remoteAddress;
            const hasGeo = !!conn.geo;
            const color = conn.protocol === 'TCP' ? '#00ffcc' : '#ffaa00';

            return (
              <div
                key={conn.id}
                onClick={() => onSelectConnection(conn)}
                className={`px-3 py-2 border-b border-cyber-border/50 cursor-pointer transition-colors ${
                  isSelected
                    ? 'bg-cyber-accent/10 border-l-2 border-l-cyber-accent'
                    : 'hover:bg-cyber-border/30 border-l-2 border-l-transparent'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-1.5 mb-0.5">
                      <span
                        className="w-1.5 h-1.5 rounded-full flex-shrink-0"
                        style={{ backgroundColor: color }}
                      />
                      <span className="text-xs font-medium text-cyber-text truncate">
                        {conn.processName}
                      </span>
                    </div>

                    <div className="text-[10px] text-cyber-text-dim ml-3 truncate">
                      {conn.remoteAddress}:{conn.remotePort}
                    </div>

                    {hasGeo && conn.geo && (
                      <div className="text-[10px] text-cyber-text-dim ml-3 mt-0.5 truncate">
                        {conn.geo.city}, {conn.geo.country}
                        <span className="text-cyber-text-dim/50"> - {conn.geo.isp}</span>
                      </div>
                    )}
                  </div>

                  <div className="flex flex-col items-end gap-0.5 flex-shrink-0">
                    <span
                      className="text-[9px] px-1.5 py-0.5 rounded uppercase font-bold"
                      style={{
                        color,
                        border: `1px solid ${color}30`,
                      }}
                    >
                      {conn.protocol}
                    </span>
                    {conn.state === 'Established' && (
                      <span className="text-[9px] text-green-400 flex items-center gap-0.5">
                        <ArrowUpRight size={8} />
                        <ArrowDownRight size={8} />
                      </span>
                    )}
                    <span className="text-[9px] text-cyber-text-dim flex items-center gap-0.5">
                      <Clock size={8} />
                      {timeAgo(conn.lastSeen)}
                    </span>
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}

function timeAgo(timestamp: number): string {
  const seconds = Math.floor((Date.now() - timestamp) / 1000);
  if (seconds < 60) return `${seconds}s`;
  if (seconds < 3600) return `${Math.floor(seconds / 60)}m`;
  return `${Math.floor(seconds / 3600)}h`;
}
