import { WebcamFeed } from '../types';

// === Windy Webcams API integration ===
// API docs: https://api.windy.com/webcams/docs
// Free tier: image tokens expire after 10 min, small image sizes only.

const WINDY_API_KEY_STORAGE = 'windy-api-key';
const WINDY_BASE = 'https://api.windy.com/webcams/api/v3';

export function getWindyApiKey(): string {
  try {
    return localStorage.getItem(WINDY_API_KEY_STORAGE) || '';
  } catch {
    return '';
  }
}

export function setWindyApiKey(key: string): void {
  localStorage.setItem(WINDY_API_KEY_STORAGE, key.trim());
}

export function hasWindyApiKey(): boolean {
  return getWindyApiKey().length > 0;
}

interface WindyWebcam {
  webcamId: string;
  title: string;
  status: string;
  categories?: Array<{ id: string; name: string }>;
  images?: {
    current?: {
      icon?: string;
      thumbnail?: string;
      preview?: string;
      toofull?: string;
      full?: string;
    };
    daylight?: {
      icon?: string;
      thumbnail?: string;
      preview?: string;
    };
  };
  location?: {
    city?: string;
    region?: string;
    country?: string;
    country_code?: string;
    latitude?: number;
    longitude?: number;
  };
  player?: {
    live?: { available: boolean; embed?: string };
    day?: { available: boolean; embed?: string };
  };
  url?: {
    current?: { desktop?: string; mobile?: string };
  };
}

interface WindyResponse {
  webcams?: WindyWebcam[];
  status?: string;
  message?: string;
}

function mapWindyCategory(categories: Array<{ id: string; name: string }> | undefined): WebcamFeed['category'] {
  if (!categories) return 'city';
  const ids = categories.map(c => c.id.toLowerCase());
  if (ids.some(id => id.includes('beach') || id.includes('coast') || id.includes('harbor') || id.includes('port'))) return 'coastal';
  if (ids.some(id => id.includes('mountain') || id.includes('peak') || id.includes('alpine'))) return 'mountain';
  if (ids.some(id => id.includes('airport') || id.includes('aviation'))) return 'airport';
  if (ids.some(id => id.includes('lake') || id.includes('river') || id.includes('flood'))) return 'flood';
  if (ids.some(id => id.includes('sky') || id.includes('cloud'))) return 'sky';
  if (ids.some(id => id.includes('city') || id.includes('urban') || id.includes('street'))) return 'city';
  return 'city';
}

let windyCamsCache: WebcamFeed[] | null = null;
let windyCacheTime = 0;
let windyCacheKey = '';
const WINDY_CACHE_TTL = 8 * 60 * 1000;

async function windyApiFetch(url: string, apiKey: string): Promise<WindyResponse | null> {
  // Use Electron IPC proxy to bypass CORS
  const electronAPI = (window as any).electronAPI;
  if (electronAPI?.windyFetch) {
    const result = await electronAPI.windyFetch(url, apiKey);
    if (!result.ok) {
      console.error('[windy] API error via proxy:', result.status, result.body?.slice(0, 200));
      return null;
    }
    return JSON.parse(result.body);
  }
  // Fallback: direct fetch (will fail with CORS in browser, but works in dev with CORS disabled)
  const res = await fetch(url, { headers: { 'x-windy-api-key': apiKey } });
  if (!res.ok) {
    console.error('[windy] API error:', res.status);
    return null;
  }
  return res.json();
}

async function fetchWindyWebcamsNearby(lat: number, lon: number, radiusKm: number): Promise<WebcamFeed[]> {
  const apiKey = getWindyApiKey();
  if (!apiKey) return [];

  const cacheKey = `${lat.toFixed(2)},${lon.toFixed(2)},${radiusKm}`;
  if (windyCamsCache && Date.now() - windyCacheTime < WINDY_CACHE_TTL && windyCacheKey === cacheKey) {
    return windyCamsCache;
  }

  try {
    const r = Math.min(radiusKm, 250);
    const params = new URLSearchParams({
      nearby: `${lat.toFixed(4)},${lon.toFixed(4)},${r}`,
      include: 'categories,images,location,player,urls',
      limit: '50',
      offset: '0',
    });

    const data = await windyApiFetch(`${WINDY_BASE}/webcams?${params}`, apiKey);
    if (!data) return windyCamsCache || [];

    const webcams = data.webcams || [];
    const cams = webcams
      .filter((w: WindyWebcam) => w.status === 'active' && (w.images?.current || w.player?.live?.embed))
      .map((w: WindyWebcam) => {
        const liveEmbed = w.player?.live?.available ? w.player?.live?.embed : undefined;
        const imgUrl = w.images?.current?.preview || w.images?.current?.thumbnail || w.images?.current?.icon || '';
        const loc = w.location;
        return {
          id: `windy-${w.webcamId}`,
          name: w.title || loc?.city || 'Unknown',
          lat: loc?.latitude || 0,
          lon: loc?.longitude || 0,
          country: loc?.country_code || loc?.country || 'Unknown',
          category: mapWindyCategory(w.categories),
          streamUrl: liveEmbed || imgUrl,
          streamType: liveEmbed ? 'iframe' as const : 'jpeg' as const,
          refreshInterval: liveEmbed ? undefined : 120,
          description: loc?.city ? `${loc.city}${loc.region ? ', ' + loc.region : ''}` : undefined,
          isLive: true,
          source: 'windy',
        };
      })
      .filter((c: WebcamFeed) => c.streamUrl && c.lat !== 0);

    windyCamsCache = cams;
    windyCacheTime = Date.now();
    windyCacheKey = cacheKey;
    return cams;
  } catch (err) {
    console.error('[windy] fetch error:', err);
    return windyCamsCache || [];
  }
}

async function fetchWindyWebcamsByCategory(category: string): Promise<WebcamFeed[]> {
  const apiKey = getWindyApiKey();
  if (!apiKey) return [];

  const cacheKey = `cat:${category}`;
  if (windyCamsCache && Date.now() - windyCacheTime < WINDY_CACHE_TTL && windyCacheKey === cacheKey) {
    return windyCamsCache;
  }

  try {
    const params = new URLSearchParams({
      categories: category === 'all' ? 'city' : category,
      include: 'categories,images,location,player,urls',
      limit: '50',
      offset: '0',
    });

    const data = await windyApiFetch(`${WINDY_BASE}/webcams?${params}`, apiKey);
    if (!data) return windyCamsCache || [];

    const webcams = data.webcams || [];
    const cams = webcams
      .filter((w: WindyWebcam) => w.status === 'active' && (w.images?.current || w.player?.live?.embed))
      .map((w: WindyWebcam) => {
        const liveEmbed = w.player?.live?.available ? w.player?.live?.embed : undefined;
        const imgUrl = w.images?.current?.preview || w.images?.current?.thumbnail || w.images?.current?.icon || '';
        const loc = w.location;
        return {
          id: `windy-${w.webcamId}`,
          name: w.title || loc?.city || 'Unknown',
          lat: loc?.latitude || 0,
          lon: loc?.longitude || 0,
          country: loc?.country_code || loc?.country || 'Unknown',
          category: mapWindyCategory(w.categories),
          streamUrl: liveEmbed || imgUrl,
          streamType: liveEmbed ? 'iframe' as const : 'jpeg' as const,
          refreshInterval: liveEmbed ? undefined : 120,
          description: loc?.city ? `${loc.city}${loc.region ? ', ' + loc.region : ''}` : undefined,
          isLive: true,
          source: 'windy',
        };
      })
      .filter((c: WebcamFeed) => c.streamUrl && c.lat !== 0);

    windyCamsCache = cams;
    windyCacheTime = Date.now();
    windyCacheKey = cacheKey;
    return cams;
  } catch (err) {
    console.error('[windy] fetch error:', err);
    return windyCamsCache || [];
  }
}

// === Static fallback webcams ===
const STATIC_WEBCAMS: WebcamFeed[] = [
  {
    id: 'yellowstone-old-faithful',
    name: 'Yellowstone Old Faithful',
    lat: 44.4605,
    lon: -110.8281,
    country: 'US',
    category: 'mountain',
    streamUrl: 'https://www.nps.gov/webcams-yell/oldfaithful.jpg',
    streamType: 'jpeg',
    refreshInterval: 300,
    description: 'Old Faithful geyser webcam - Yellowstone NP',
    isLive: true,
    source: 'nps.gov',
  },
  {
    id: 'kilauea-volcano',
    name: 'Kilauea Volcano',
    lat: 19.4213,
    lon: -155.2870,
    country: 'US',
    category: 'mountain',
    streamUrl: 'https://volcanoes.usgs.gov/observatories/hvo/cams/KVcam2/capture.jpg',
    streamType: 'jpeg',
    refreshInterval: 300,
    description: 'Kilauea volcano summit cam - Hawaii',
    isLive: true,
    source: 'usgs.gov',
  },
];

// === Caltrans fallback ===
let caltransCamsCache: WebcamFeed[] | null = null;

async function fetchCaltransCameras(): Promise<WebcamFeed[]> {
  if (caltransCamsCache) return caltransCamsCache;

  const districts = [4, 7, 8, 11];
  const cams: WebcamFeed[] = [];

  for (const district of districts) {
    try {
      const url = `https://cwwp2.dot.ca.gov/data/d${district}/cctv/cctvStatusD${String(district).padStart(2, '0')}.json`;
      const res = await fetch(url);
      if (!res.ok) continue;
      const data = await res.json();
      const items = Array.isArray(data?.data) ? data.data : Array.isArray(data) ? data : [];
      const step = Math.max(1, Math.floor(items.length / 8));
      for (let i = 0; i < items.length && cams.length < 16; i += step) {
        const entry = items[i];
        const cctv = entry?.cctv || entry;
        if (!cctv) continue;
        const loc = cctv.location || {};
        const imgStatic = cctv.imageData?.static || {};
        const imageUrl = imgStatic.currentImageURL;
        if (!imageUrl || !loc.latitude || !loc.longitude) continue;
        if (cctv.inService === 'false') continue;
        const name = loc.locationName || `Caltrans D${district}`;
        const route = loc.route || '';
        cams.push({
          id: `caltrans-d${district}-${cctv.index || i}`,
          name: `${route} ${name}`.trim().slice(0, 60),
          lat: parseFloat(loc.latitude),
          lon: parseFloat(loc.longitude),
          country: 'US',
          category: 'city',
          streamUrl: imageUrl,
          streamType: 'jpeg',
          refreshInterval: 300,
          description: `Caltrans traffic cam - ${name} (${loc.nearbyPlace || loc.county || ''})`,
          isLive: true,
          source: 'caltrans',
        });
      }
    } catch {
      // skip
    }
  }

  caltransCamsCache = cams;
  return cams;
}

const STORAGE_KEY = 'weather-radar-custom-webcams';

export function getCuratedWebcams(): WebcamFeed[] {
  return STATIC_WEBCAMS;
}

export function getCustomWebcams(): WebcamFeed[] {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (!stored) return [];
    return JSON.parse(stored);
  } catch {
    return [];
  }
}

export function addCustomWebcam(cam: Omit<WebcamFeed, 'id'>): WebcamFeed {
  const id = `custom-${Date.now()}`;
  const full: WebcamFeed = { ...cam, id };
  const custom = getCustomWebcams();
  custom.push(full);
  localStorage.setItem(STORAGE_KEY, JSON.stringify(custom));
  return full;
}

export function removeCustomWebcam(id: string): void {
  const custom = getCustomWebcams().filter((c) => c.id !== id);
  localStorage.setItem(STORAGE_KEY, JSON.stringify(custom));
}

export async function initDynamicWebcams(): Promise<void> {
  if (hasWindyApiKey()) return; // Windy is primary, no need to pre-fetch Caltrans
  await fetchCaltransCameras();
}

export async function getNearbyWebcamsAsync(lat: number, lon: number, maxDistance: number = 500): Promise<WebcamFeed[]> {
  const custom = getCustomWebcams();
  if (hasWindyApiKey()) {
    const windyCams = await fetchWindyWebcamsNearby(lat, lon, maxDistance);
    const all = [...windyCams, ...STATIC_WEBCAMS, ...custom];
    return all
      .map((cam) => ({ ...cam, distance: haversine(lat, lon, cam.lat, cam.lon) }))
      .filter((cam) => (cam as any).distance <= maxDistance)
      .sort((a, b) => (a as any).distance - (b as any).distance);
  }
  // Fallback: Caltrans + static
  const caltrans = await fetchCaltransCameras();
  const all = [...STATIC_WEBCAMS, ...caltrans, ...custom];
  return all
    .map((cam) => ({ ...cam, distance: haversine(lat, lon, cam.lat, cam.lon) }))
    .filter((cam) => (cam as any).distance <= maxDistance)
    .sort((a, b) => (a as any).distance - (b as any).distance);
}

export async function getWebcamsByCategoryAsync(category: string): Promise<WebcamFeed[]> {
  const custom = getCustomWebcams();
  if (hasWindyApiKey()) {
    const windyCams = await fetchWindyWebcamsByCategory(category);
    return [...windyCams, ...STATIC_WEBCAMS, ...custom];
  }
  const caltrans = await fetchCaltransCameras();
  const all = [...STATIC_WEBCAMS, ...caltrans, ...custom];
  if (category === 'all') return all;
  return all.filter((c) => c.category === category);
}

// Sync versions for backwards compat
export function getAllWebcams(): WebcamFeed[] {
  return [...STATIC_WEBCAMS, ...(caltransCamsCache || []), ...getCustomWebcams()];
}

export function getNearbyWebcams(lat: number, lon: number, maxDistance: number = 500): WebcamFeed[] {
  const all = getAllWebcams();
  return all
    .map((cam) => ({ ...cam, distance: haversine(lat, lon, cam.lat, cam.lon) }))
    .filter((cam) => (cam as any).distance <= maxDistance)
    .sort((a, b) => (a as any).distance - (b as any).distance);
}

export function getWebcamsByCategory(category: string): WebcamFeed[] {
  if (category === 'all') return getAllWebcams();
  return getAllWebcams().filter((c) => c.category === category);
}

function haversine(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) * Math.cos((lat2 * Math.PI) / 180) * Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}
