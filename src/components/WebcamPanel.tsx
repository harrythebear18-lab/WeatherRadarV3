import { useState, useEffect, useRef, useCallback } from 'react';
import { WebcamFeed, WebcamCategory } from '../types';
import {
  getNearbyWebcams, getWebcamsByCategory, addCustomWebcam, removeCustomWebcam,
  getAllWebcams, initDynamicWebcams, getNearbyWebcamsAsync, getWebcamsByCategoryAsync,
  hasWindyApiKey, setWindyApiKey, getWindyApiKey,
} from '../api/webcams';
import { Video, RefreshCw, Plus, X, MapPin, Radio, Trash2, Loader2, Key } from 'lucide-react';

interface WebcamPanelProps {
  lat: number | null;
  lon: number | null;
  onSelectWebcam: (cam: WebcamFeed) => void;
}

const CATEGORIES: { value: WebcamCategory; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'sky', label: 'Sky' },
  { value: 'airport', label: 'Airport' },
  { value: 'mountain', label: 'Mountain' },
  { value: 'coastal', label: 'Coastal' },
  { value: 'flood', label: 'Flood' },
  { value: 'city', label: 'City' },
  { value: 'storm', label: 'Storm' },
];

export default function WebcamPanel({ lat, lon, onSelectWebcam }: WebcamPanelProps) {
  const [allWebcams, setAllWebcams] = useState<WebcamFeed[]>([]);
  const [category, setCategory] = useState<WebcamCategory>('all');
  const [useNearby, setUseNearby] = useState(true);
  const [selectedCam, setSelectedCam] = useState<WebcamFeed | null>(null);
  const [deadCamIds, setDeadCamIds] = useState<Set<string>>(new Set());
  const [showAddForm, setShowAddForm] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);
  const [loading, setLoading] = useState(false);
  const [windyKey, setWindyKey] = useState(getWindyApiKey());
  const [showKeyInput, setShowKeyInput] = useState(false);
  const [keyInput, setKeyInput] = useState('');

  // Store the API key on mount — pre-seed with default if not set
  useEffect(() => {
    const stored = getWindyApiKey();
    if (!stored) {
      const defaultKey = 'sOYyuwtUURvnj4U3bvad3k0KnfPGZe6H';
      setWindyApiKey(defaultKey);
      setWindyKey(defaultKey);
    } else {
      setWindyKey(stored);
    }
  }, []);

  const loadWebcams = useCallback(async () => {
    setLoading(true);
    try {
      let cams: WebcamFeed[];
      if (useNearby && lat != null && lon != null) {
        cams = await getNearbyWebcamsAsync(lat, lon, 250);
        if (cams.length === 0) {
          cams = getAllWebcams();
        }
      } else {
        cams = await getWebcamsByCategoryAsync(category);
      }
      setAllWebcams(cams);
    } catch (err) {
      console.error('[webcams] load error:', err);
      setAllWebcams(getAllWebcams());
    } finally {
      setLoading(false);
    }
  }, [useNearby, lat, lon, category]);

  useEffect(() => {
    initDynamicWebcams().then(() => loadWebcams());
  }, []);

  useEffect(() => {
    loadWebcams();
  }, [loadWebcams]);

  const markDead = useCallback((id: string) => {
    setDeadCamIds((prev) => new Set(prev).add(id));
    if (selectedCam?.id === id) setSelectedCam(null);
  }, [selectedCam]);

  const webcams = allWebcams.filter((cam) => !deadCamIds.has(cam.id));

  const handleSaveKey = () => {
    setWindyApiKey(keyInput.trim());
    setWindyKey(keyInput.trim());
    setShowKeyInput(false);
    setKeyInput('');
    loadWebcams();
  };

  const handleSelectCam = (cam: WebcamFeed) => {
    setSelectedCam(cam);
    onSelectWebcam(cam);
  };

  const handleRefresh = () => {
    setRefreshKey((k) => k + 1);
    loadWebcams();
  };

  const handleAddWebcam = (cam: Omit<WebcamFeed, 'id'>) => {
    const added = addCustomWebcam(cam);
    loadWebcams();
    setShowAddForm(false);
  };

  const handleRemoveWebcam = (id: string) => {
    removeCustomWebcam(id);
    if (selectedCam?.id === id) setSelectedCam(null);
    loadWebcams();
  };

  return (
    <div className="flex flex-col h-full bg-cyber-panel">
      <div className="flex items-center justify-between px-3 py-2 border-b border-cyber-border">
        <div className="flex items-center gap-2">
          <Video size={14} className="text-cyber-accent" />
          <span className="text-xs font-bold text-cyber-text uppercase tracking-wider">Live Webcams</span>
        </div>
        <div className="flex items-center gap-1">
          {loading && <Loader2 size={12} className="text-cyber-accent animate-spin" />}
          <button
            onClick={() => setShowKeyInput(true)}
            className={`p-1 rounded transition-all ${windyKey ? 'text-cyber-accent hover:bg-cyber-border' : 'text-cyber-warning hover:bg-cyber-border'}`}
            title={windyKey ? 'Windy API key set' : 'Set Windy API key'}
          >
            <Key size={12} />
          </button>
          <button
            onClick={() => setShowAddForm(true)}
            className="p-1 rounded text-cyber-text-dim hover:text-cyber-accent hover:bg-cyber-border transition-all"
            title="Add custom webcam"
          >
            <Plus size={12} />
          </button>
          <button
            onClick={handleRefresh}
            className="p-1 rounded text-cyber-text-dim hover:text-cyber-accent hover:bg-cyber-border transition-all"
            title="Refresh webcams"
          >
            <RefreshCw size={12} />
          </button>
        </div>
      </div>

      {/* Toggle: Nearby vs Category */}
      <div className="flex items-center gap-1 px-3 py-1.5 border-b border-cyber-border">
        <button
          onClick={() => setUseNearby(true)}
          className={`px-2 py-0.5 rounded text-[10px] transition-all ${useNearby ? 'bg-cyber-accent/15 text-cyber-accent' : 'text-cyber-text-dim hover:text-cyber-text'}`}
        >
          Nearby
        </button>
        <button
          onClick={() => setUseNearby(false)}
          className={`px-2 py-0.5 rounded text-[10px] transition-all ${!useNearby ? 'bg-cyber-accent/15 text-cyber-accent' : 'text-cyber-text-dim hover:text-cyber-text'}`}
        >
          By Category
        </button>
      </div>

      {/* Category filter */}
      {!useNearby && (
        <div className="flex flex-wrap gap-1 px-3 py-1.5 border-b border-cyber-border">
          {CATEGORIES.map((cat) => (
            <button
              key={cat.value}
              onClick={() => setCategory(cat.value)}
              className={`px-1.5 py-0.5 rounded text-[10px] transition-all ${
                category === cat.value ? 'bg-cyber-accent/15 text-cyber-accent' : 'text-cyber-text-dim hover:text-cyber-text'
              }`}
            >
              {cat.label}
            </button>
          ))}
        </div>
      )}

      {/* Selected webcam viewer */}
      {selectedCam && (
        <div className="border-b border-cyber-border p-2 animate-fade-in">
          <div className="flex items-center justify-between mb-1.5">
            <span className="text-xs text-cyber-text truncate flex-1">{selectedCam.name}</span>
            <button onClick={() => setSelectedCam(null)} className="text-cyber-text-dim hover:text-cyber-danger ml-2">
              <X size={12} />
            </button>
          </div>
          <WebcamViewer cam={selectedCam} refreshKey={refreshKey} onDead={() => markDead(selectedCam.id)} />
          <div className="mt-1 flex items-center gap-2 text-[10px] text-cyber-text-dim">
            <Radio size={9} className="text-cyber-danger animate-pulse-glow" />
            <span>LIVE</span>
            {selectedCam.source && <span className="ml-auto">{selectedCam.source}</span>}
          </div>
          {selectedCam.description && (
            <div className="mt-1 text-[10px] text-cyber-text-dim">{selectedCam.description}</div>
          )}
        </div>
      )}

      {/* Webcam list */}
      <div className="flex-1 overflow-y-auto">
        {webcams.length === 0 && (
          <div className="p-4 text-center text-xs text-cyber-text-dim">
            No webcams found. Try adding a custom webcam URL.
          </div>
        )}
        {webcams.map((cam) => {
          const isCustom = cam.id.startsWith('custom-');
          const isSelected = selectedCam?.id === cam.id;
          return (
            <div
              key={cam.id}
              className={`border-b border-cyber-border transition-colors ${isSelected ? 'bg-cyber-accent/5' : 'hover:bg-cyber-border'}`}
            >
              <button
                onClick={() => handleSelectCam(cam)}
                className="w-full flex items-center gap-2 px-3 py-2 text-left"
              >
                <div className="w-1.5 h-1.5 rounded-full bg-cyber-danger status-pulse flex-shrink-0" />
                <div className="flex-1 min-w-0">
                  <div className="text-xs text-cyber-text truncate">{cam.name}</div>
                  <div className="flex items-center gap-2 text-[10px] text-cyber-text-dim">
                    <span className="text-cyber-accent-dim uppercase">{cam.category}</span>
                    <span>{cam.country}</span>
                    <MapPin size={8} />
                    <span>{cam.lat.toFixed(1)}, {cam.lon.toFixed(1)}</span>
                  </div>
                </div>
                {isCustom && (
                  <button
                    onClick={(e) => { e.stopPropagation(); handleRemoveWebcam(cam.id); }}
                    className="p-1 text-cyber-text-dim hover:text-cyber-danger"
                    title="Remove webcam"
                  >
                    <Trash2 size={10} />
                  </button>
                )}
              </button>
            </div>
          );
        })}
      </div>

      {/* Add custom webcam form */}
      {showAddForm && (
        <AddWebcamForm onAdd={handleAddWebcam} onCancel={() => setShowAddForm(false)} />
      )}

      {/* Windy API key input */}
      {showKeyInput && (
        <div className="absolute inset-0 bg-cyber-bg/95 flex flex-col p-3 z-10 animate-fade-in">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-bold text-cyber-text uppercase">Windy API Key</span>
            <button onClick={() => setShowKeyInput(false)} className="text-cyber-text-dim hover:text-cyber-text">
              <X size={14} />
            </button>
          </div>
          <div className="flex flex-col gap-2 flex-1">
            <p className="text-[10px] text-cyber-text-dim leading-relaxed">
              Get a free key from{' '}
              <a href="https://api.windy.com/keys" target="_blank" rel="noopener noreferrer" className="text-cyber-accent underline">
                api.windy.com/keys
              </a>
              . Select the Webcams product. Enables 75,000+ worldwide webcams.
            </p>
            <input
              type="text"
              value={keyInput}
              onChange={(e) => setKeyInput(e.target.value)}
              placeholder="Paste Windy API key..."
              className="bg-cyber-panel border border-cyber-border rounded px-2 py-1.5 text-xs text-cyber-text placeholder-cyber-text-dim outline-none focus:border-cyber-accent-dim"
            />
            {windyKey && (
              <p className="text-[10px] text-cyber-accent">Current key: {windyKey.slice(0, 8)}...{windyKey.slice(-4)}</p>
            )}
          </div>
          <button
            onClick={handleSaveKey}
            disabled={!keyInput.trim()}
            className="mt-2 px-3 py-1.5 bg-cyber-accent/15 text-cyber-accent rounded text-xs border border-cyber-accent/30 hover:bg-cyber-accent/25 transition-all disabled:opacity-30"
          >
            Save Key
          </button>
        </div>
      )}
    </div>
  );
}

function WebcamViewer({ cam, refreshKey, onDead }: { cam: WebcamFeed; refreshKey: number; onDead?: () => void }) {
  const [isLoading, setIsLoading] = useState(true);
  const [isDead, setIsDead] = useState(false);
  const [iframeError, setIframeError] = useState(false);
  const imgRef = useRef<HTMLImageElement | null>(null);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const deadReported = useRef(false);

  useEffect(() => {
    setIsLoading(true);
    setIframeError(false);
    setIsDead(false);
    deadReported.current = false;
  }, [cam.id, refreshKey]);

  // Detect iframe load timeout — many sites block embedding via X-Frame-Options
  useEffect(() => {
    if (cam.streamType !== 'iframe') return;
    const timer = setTimeout(() => {
      if (isLoading) {
        setIframeError(true);
        if (onDead && !deadReported.current) {
          deadReported.current = true;
          onDead();
        }
      }
    }, 8000);
    return () => clearTimeout(timer);
  }, [cam.streamType, isLoading, cam.id, onDead]);

  useEffect(() => {
    if (isDead || cam.streamType !== 'jpeg' || !cam.refreshInterval) return;
    const refresh = () => {
      if (imgRef.current) {
        const url = cam.streamUrl.includes('?')
          ? `${cam.streamUrl}&t=${Date.now()}`
          : `${cam.streamUrl}?t=${Date.now()}`;
        imgRef.current.src = url;
      }
    };
    intervalRef.current = setInterval(refresh, cam.refreshInterval * 1000);
    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
    };
  }, [cam, refreshKey, isDead]);

  if (cam.streamType === 'iframe') {
    if (iframeError) {
      return (
        <div className="relative w-full bg-black rounded overflow-hidden border border-cyber-border flex items-center justify-center" style={{ aspectRatio: '16/9' }}>
          <div className="text-center p-4">
            <div className="text-xs text-cyber-text-dim mb-2">Embedding blocked by source</div>
            <a
              href={cam.streamUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 px-3 py-1.5 bg-cyber-accent/15 text-cyber-accent rounded text-xs border border-cyber-accent/30 hover:bg-cyber-accent/25 transition-all"
            >
              <Video size={12} />
              Open Live Stream
            </a>
          </div>
        </div>
      );
    }
    return (
      <div className="relative w-full bg-black rounded overflow-hidden border border-cyber-border" style={{ aspectRatio: '16/9' }}>
        <iframe
          src={cam.streamUrl}
          className="w-full h-full"
          frameBorder="0"
          scrolling="no"
          allowFullScreen
          title={cam.name}
          onError={() => setIframeError(true)}
          onLoad={() => setIsLoading(false)}
        />
        <div className="absolute top-1 left-1 bg-cyber-danger/80 px-1.5 py-0.5 rounded text-[9px] text-white font-bold">
          LIVE
        </div>
      </div>
    );
  }

  if (cam.streamType === 'hls') {
    return (
      <div className="relative w-full bg-black rounded overflow-hidden border border-cyber-border" style={{ aspectRatio: '16/9' }}>
        <video className="w-full h-full" controls autoPlay muted>
          <source src={cam.streamUrl} type="application/vnd.apple.mpegurl" />
        </video>
      </div>
    );
  }

  // JPEG / MJPEG
  const imgUrl = cam.streamUrl.includes('?')
    ? `${cam.streamUrl}&t=${Date.now() + refreshKey}`
    : `${cam.streamUrl}?t=${Date.now() + refreshKey}`;

  if (isDead) {
    return (
      <div className="relative w-full bg-black rounded overflow-hidden border border-cyber-border flex items-center justify-center" style={{ aspectRatio: '16/9' }}>
        <div className="text-center p-4">
          <div className="text-xs text-cyber-text-dim mb-2">Stream offline</div>
          <a
            href={cam.streamUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 px-3 py-1.5 bg-cyber-accent/15 text-cyber-accent rounded text-xs border border-cyber-accent/30 hover:bg-cyber-accent/25 transition-all"
          >
            <Video size={12} />
            Open Source
          </a>
        </div>
      </div>
    );
  }

  return (
    <div className="relative w-full bg-black rounded overflow-hidden border border-cyber-border" style={{ aspectRatio: '16/9' }}>
      {isLoading && (
        <div className="absolute inset-0 flex items-center justify-center">
          <Loader2 size={20} className="text-cyber-accent animate-spin" />
        </div>
      )}
      <img
        ref={imgRef}
        src={imgUrl}
        alt={cam.name}
        className="w-full h-full object-cover"
        onLoad={() => setIsLoading(false)}
        onError={() => {
          setIsLoading(false);
          setIsDead(true);
          if (intervalRef.current) clearInterval(intervalRef.current);
          if (onDead && !deadReported.current) {
            deadReported.current = true;
            onDead();
          }
        }}
      />
      <div className="absolute top-1 left-1 bg-cyber-danger/80 px-1.5 py-0.5 rounded text-[9px] text-white font-bold">
        LIVE
      </div>
    </div>
  );
}

function AddWebcamForm({ onAdd, onCancel }: { onAdd: (cam: Omit<WebcamFeed, 'id'>) => void; onCancel: () => void }) {
  const [name, setName] = useState('');
  const [url, setUrl] = useState('');
  const [lat, setLat] = useState('');
  const [lon, setLon] = useState('');
  const [category, setCategory] = useState<WebcamFeed['category']>('sky');
  const [streamType, setStreamType] = useState<WebcamFeed['streamType']>('jpeg');

  const handleSubmit = () => {
    if (!name.trim() || !url.trim()) return;
    onAdd({
      name: name.trim(),
      streamUrl: url.trim(),
      lat: parseFloat(lat) || 0,
      lon: parseFloat(lon) || 0,
      country: 'Custom',
      category,
      streamType,
      refreshInterval: streamType === 'jpeg' ? 30 : undefined,
      isLive: true,
      source: 'custom',
    });
  };

  return (
    <div className="absolute inset-0 bg-cyber-bg/95 flex flex-col p-3 z-10 animate-fade-in">
      <div className="flex items-center justify-between mb-3">
        <span className="text-xs font-bold text-cyber-text uppercase">Add Webcam</span>
        <button onClick={onCancel} className="text-cyber-text-dim hover:text-cyber-text">
          <X size={14} />
        </button>
      </div>
      <div className="flex flex-col gap-2 flex-1 overflow-y-auto">
        <input
          type="text"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Name"
          className="bg-cyber-panel border border-cyber-border rounded px-2 py-1.5 text-xs text-cyber-text placeholder-cyber-text-dim outline-none focus:border-cyber-accent-dim"
        />
        <input
          type="text"
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          placeholder="Stream URL (JPEG image URL or embed URL)"
          className="bg-cyber-panel border border-cyber-border rounded px-2 py-1.5 text-xs text-cyber-text placeholder-cyber-text-dim outline-none focus:border-cyber-accent-dim"
        />
        <div className="flex gap-2">
          <input
            type="text"
            value={lat}
            onChange={(e) => setLat(e.target.value)}
            placeholder="Latitude"
            className="flex-1 bg-cyber-panel border border-cyber-border rounded px-2 py-1.5 text-xs text-cyber-text placeholder-cyber-text-dim outline-none focus:border-cyber-accent-dim"
          />
          <input
            type="text"
            value={lon}
            onChange={(e) => setLon(e.target.value)}
            placeholder="Longitude"
            className="flex-1 bg-cyber-panel border border-cyber-border rounded px-2 py-1.5 text-xs text-cyber-text placeholder-cyber-text-dim outline-none focus:border-cyber-accent-dim"
          />
        </div>
        <div className="flex gap-2">
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value as WebcamFeed['category'])}
            className="flex-1 bg-cyber-panel border border-cyber-border rounded px-2 py-1.5 text-xs text-cyber-text outline-none focus:border-cyber-accent-dim"
          >
            <option value="sky">Sky</option>
            <option value="airport">Airport</option>
            <option value="mountain">Mountain</option>
            <option value="coastal">Coastal</option>
            <option value="flood">Flood</option>
            <option value="city">City</option>
            <option value="storm">Storm</option>
          </select>
          <select
            value={streamType}
            onChange={(e) => setStreamType(e.target.value as WebcamFeed['streamType'])}
            className="flex-1 bg-cyber-panel border border-cyber-border rounded px-2 py-1.5 text-xs text-cyber-text outline-none focus:border-cyber-accent-dim"
          >
            <option value="jpeg">JPEG (refresh)</option>
            <option value="iframe">Iframe (embed)</option>
            <option value="mjpeg">MJPEG (stream)</option>
            <option value="hls">HLS (video)</option>
          </select>
        </div>
      </div>
      <button
        onClick={handleSubmit}
        disabled={!name.trim() || !url.trim()}
        className="mt-2 px-3 py-1.5 bg-cyber-accent/15 text-cyber-accent rounded text-xs border border-cyber-accent/30 hover:bg-cyber-accent/25 transition-all disabled:opacity-30"
      >
        Add Webcam
      </button>
    </div>
  );
}
