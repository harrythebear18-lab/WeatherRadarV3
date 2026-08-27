import { useState, useRef, useEffect } from 'react';
import { SearchResult } from '../types';
import { Search, MapPin, X, Loader2 } from 'lucide-react';

interface LocationSearchProps {
  onSearch: (query: string) => Promise<SearchResult[]>;
  onSelect: (location: SearchResult) => void;
  selectedLocation: SearchResult | null;
}

export default function LocationSearch({ onSearch, onSelect, selectedLocation }: LocationSearchProps) {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<SearchResult[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [showResults, setShowResults] = useState(false);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    if (query.trim().length < 2) {
      setResults([]);
      return;
    }
    debounceRef.current = setTimeout(async () => {
      setIsSearching(true);
      try {
        const res = await onSearch(query);
        setResults(res);
        setShowResults(true);
      } catch {
        setResults([]);
      } finally {
        setIsSearching(false);
      }
    }, 400);
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, [query, onSearch]);

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setShowResults(false);
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  const handleSelect = (loc: SearchResult) => {
    onSelect(loc);
    setQuery('');
    setResults([]);
    setShowResults(false);
  };

  return (
    <div ref={containerRef} className="relative">
      <div className="flex items-center gap-2 bg-cyber-panel border border-cyber-border rounded px-3 py-2 focus-within:border-cyber-accent-dim transition-colors">
        <Search size={14} className="text-cyber-text-dim flex-shrink-0" />
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onFocus={() => results.length > 0 && setShowResults(true)}
          placeholder="Search location..."
          className="bg-transparent text-cyber-text text-sm placeholder-cyber-text-dim outline-none flex-1 w-full"
        />
        {isSearching && <Loader2 size={14} className="text-cyber-accent animate-spin flex-shrink-0" />}
        {query && !isSearching && (
          <button onClick={() => { setQuery(''); setResults([]); }} className="text-cyber-text-dim hover:text-cyber-text">
            <X size={14} />
          </button>
        )}
      </div>

      {showResults && results.length > 0 && (
        <div className="absolute top-full left-0 right-0 mt-1 bg-cyber-panel border border-cyber-border rounded shadow-lg z-[1000] max-h-64 overflow-y-auto animate-fade-in">
          {results.map((loc) => (
            <button
              key={loc.id}
              onClick={() => handleSelect(loc)}
              className="w-full flex items-center gap-2 px-3 py-2 hover:bg-cyber-border transition-colors text-left"
            >
              <MapPin size={12} className="text-cyber-accent-dim flex-shrink-0" />
              <div className="flex-1 min-w-0">
                <div className="text-sm text-cyber-text truncate">{loc.name}</div>
                <div className="text-xs text-cyber-text-dim truncate">
                  {loc.admin1 ? `${loc.admin1}, ` : ''}{loc.country}
                </div>
              </div>
            </button>
          ))}
        </div>
      )}

      {selectedLocation && !query && (
        <div className="mt-1 flex items-center gap-1.5 text-xs text-cyber-text-dim">
          <MapPin size={10} className="text-cyber-accent" />
          <span className="truncate">{selectedLocation.name}, {selectedLocation.country}</span>
        </div>
      )}
    </div>
  );
}
