import { LayerState } from '../types';

// Open-Meteo API — free, no key, global coverage from 30+ national weather services
// We fetch a grid of points and render as a canvas overlay on Leaflet
const OPEN_METEO_FORECAST = 'https://api.open-meteo.com/v1/forecast';

export interface WeatherGridLayer {
  key: keyof LayerState;
  label: string;
  variable: string;
  unit: string;
  opacity: number;
  colorScale: [number, number, number, number, number][];
}

// Color scales inspired by MSN Weather / Weather Channel
const TEMP_SCALE: [number, number, number, number, number][] = [
  [-40, 180, 0, 80, 255],
  [-20, 100, 0, 180, 255],
  [-10, 0, 100, 255, 255],
  [0, 0, 200, 200, 255],
  [10, 0, 255, 150, 100],
  [20, 100, 255, 50, 50],
  [30, 255, 200, 0, 50],
  [35, 255, 100, 0, 100],
  [40, 255, 0, 0, 200],
  [50, 180, 0, 0, 255],
];

const PRECIP_SCALE: [number, number, number, number, number][] = [
  [0, 0, 0, 0, 0],
  [0.1, 100, 180, 255, 100],
  [1, 50, 150, 255, 150],
  [2, 0, 100, 255, 180],
  [5, 0, 200, 200, 200],
  [10, 255, 200, 0, 200],
  [20, 255, 100, 0, 220],
  [50, 255, 0, 0, 240],
];

const WIND_SCALE: [number, number, number, number, number][] = [
  [0, 0, 0, 0, 0],
  [5, 100, 200, 255, 80],
  [15, 50, 150, 255, 120],
  [30, 0, 200, 200, 160],
  [50, 255, 200, 0, 180],
  [75, 255, 100, 0, 200],
  [100, 255, 0, 0, 220],
];

const CLOUD_SCALE: [number, number, number, number, number][] = [
  [0, 0, 0, 0, 0],
  [20, 200, 200, 200, 60],
  [40, 180, 180, 180, 100],
  [60, 160, 160, 160, 140],
  [80, 140, 140, 140, 170],
  [100, 120, 120, 120, 200],
];

const HUMIDITY_SCALE: [number, number, number, number, number][] = [
  [0, 255, 200, 100, 0],
  [30, 255, 180, 50, 60],
  [50, 200, 150, 0, 100],
  [70, 100, 150, 50, 140],
  [90, 50, 100, 200, 170],
  [100, 0, 50, 255, 200],
];

const VISIBILITY_SCALE: [number, number, number, number, number][] = [
  [0, 255, 0, 0, 220],
  [1000, 255, 100, 0, 180],
  [5000, 255, 200, 0, 120],
  [10000, 100, 255, 100, 80],
  [20000, 0, 200, 100, 40],
  [50000, 0, 150, 200, 0],
];

const PRESSURE_SCALE: [number, number, number, number, number][] = [
  [970, 150, 0, 200, 200],
  [990, 100, 100, 255, 180],
  [1010, 100, 255, 100, 100],
  [1013, 255, 255, 100, 80],
  [1020, 255, 150, 50, 120],
  [1040, 255, 50, 50, 180],
  [1060, 200, 0, 0, 220],
];

const DEWPOINT_SCALE: [number, number, number, number, number][] = [
  [-40, 180, 0, 80, 255],
  [-20, 100, 0, 180, 255],
  [-10, 0, 100, 255, 200],
  [0, 0, 200, 200, 160],
  [10, 0, 255, 150, 120],
  [15, 100, 255, 50, 140],
  [20, 200, 200, 0, 160],
  [25, 255, 100, 0, 180],
  [30, 255, 0, 0, 200],
];

export const WEATHER_GRID_LAYERS: WeatherGridLayer[] = [
  { key: 'temperature', label: 'Temperature', variable: 'temperature_2m', unit: '°C', opacity: 0.6, colorScale: TEMP_SCALE },
  { key: 'precipitation', label: 'Precipitation', variable: 'precipitation', unit: 'mm', opacity: 0.7, colorScale: PRECIP_SCALE },
  { key: 'wind', label: 'Wind Speed', variable: 'wind_speed_10m', unit: 'km/h', opacity: 0.5, colorScale: WIND_SCALE },
  { key: 'clouds', label: 'Cloud Cover', variable: 'cloud_cover', unit: '%', opacity: 0.5, colorScale: CLOUD_SCALE },
  { key: 'humidity', label: 'Humidity', variable: 'relative_humidity_2m', unit: '%', opacity: 0.5, colorScale: HUMIDITY_SCALE },
  { key: 'visibility', label: 'Visibility', variable: 'visibility', unit: 'm', opacity: 0.5, colorScale: VISIBILITY_SCALE },
  { key: 'pressure', label: 'Sea Level Pressure', variable: 'pressure_msl', unit: 'hPa', opacity: 0.4, colorScale: PRESSURE_SCALE },
  { key: 'dewpoint', label: 'Dew Point', variable: 'dew_point_2m', unit: '°C', opacity: 0.5, colorScale: DEWPOINT_SCALE },
];

export function getGridLayer(key: keyof LayerState): WeatherGridLayer | undefined {
  return WEATHER_GRID_LAYERS.find(l => l.key === key);
}

export function colorFromScale(
  value: number,
  scale: [number, number, number, number, number][]
): [number, number, number, number] {
  if (value <= scale[0][0]) {
    const [, r, g, b, a] = scale[0];
    return [r, g, b, a];
  }
  if (value >= scale[scale.length - 1][0]) {
    const [, r, g, b, a] = scale[scale.length - 1];
    return [r, g, b, a];
  }
  for (let i = 0; i < scale.length - 1; i++) {
    const [v1, r1, g1, b1, a1] = scale[i];
    const [v2, r2, g2, b2, a2] = scale[i + 1];
    if (value >= v1 && value <= v2) {
      const t = (value - v1) / (v2 - v1);
      return [
        Math.round(r1 + (r2 - r1) * t),
        Math.round(g1 + (g2 - g1) * t),
        Math.round(b1 + (b2 - b1) * t),
        Math.round(a1 + (a2 - a1) * t),
      ];
    }
  }
  return [0, 0, 0, 0];
}

export interface GridPoint {
  lat: number;
  lon: number;
  value: number;
}

// Fetch a grid of weather data from Open-Meteo
// Open-Meteo snaps coords to model grid cells, so we use the returned lat/lon
// We generate a full grid of lat×lon combinations and dedupe by snapped position
export async function fetchWeatherGrid(
  bounds: { north: number; south: number; east: number; west: number },
  variable: string,
  gridSize: number = 10
): Promise<GridPoint[]> {
  // Generate grid latitudes and longitudes
  const lats: number[] = [];
  const lons: number[] = [];
  for (let i = 0; i < gridSize; i++) {
    const lat = bounds.north - (bounds.north - bounds.south) * (i / (gridSize - 1));
    lats.push(parseFloat(lat.toFixed(2)));
  }
  for (let j = 0; j < gridSize; j++) {
    const lon = bounds.west + (bounds.east - bounds.west) * (j / (gridSize - 1));
    lons.push(parseFloat(lon.toFixed(2)));
  }

  // Build full grid: every lat×lon combination
  // Open-Meteo accepts comma-separated coords — but they match positionally
  // So we need to send all gridSize*gridSize coordinate pairs
  const allLats: string[] = [];
  const allLons: string[] = [];
  for (let i = 0; i < gridSize; i++) {
    for (let j = 0; j < gridSize; j++) {
      allLats.push(lats[i].toFixed(2));
      allLons.push(lons[j].toFixed(2));
    }
  }

  // Split into batches — Open-Meteo allows up to 20 coords per request for non-commercial use
  const batchSize = 20;
  const results: GridPoint[] = [];
  const seen = new Set<string>();

  // Use the UK Met Office model for UK/Europe lat/lon for better local accuracy
  const isUKOrEurope = bounds.north <= 61 && bounds.south >= 49 && bounds.east <= 25 && bounds.west >= -11;
  const modelParam = isUKOrEurope ? '&models=ukmo_seamless' : '';

  for (let start = 0; start < allLats.length; start += batchSize) {
    const batchLats = allLats.slice(start, start + batchSize).join(',');
    const batchLons = allLons.slice(start, start + batchSize).join(',');
    const url = `${OPEN_METEO_FORECAST}?latitude=${batchLats}&longitude=${batchLons}&current=${variable}&timezone=auto${modelParam}`;

    let success = false;
    for (let attempt = 0; attempt < 3 && !success; attempt++) {
      try {
        const res = await fetch(url);
        if (res.status === 429) {
          const wait = 1000 * (attempt + 1); // 1s, 2s, 3s backoff
          console.warn(`[grid] Open-Meteo rate limited, retrying in ${wait}ms (attempt ${attempt + 1}/3)...`);
          await new Promise(r => setTimeout(r, wait));
          continue;
        }
        if (!res.ok) {
          console.warn(`[grid] Open-Meteo returned ${res.status} for ${variable}`);
          success = true; // Don't retry on non-429 errors, move to next batch
          break;
        }
        success = true;
        const data = await res.json();
        const items = Array.isArray(data) ? data : [data];

        for (const item of items) {
          const value = item.current?.[variable];
          if (typeof value !== 'number') continue;
          const lat = item.latitude;
          const lon = item.longitude;
          const key = `${lat.toFixed(3)},${lon.toFixed(3)}`;
          if (seen.has(key)) continue;
          seen.add(key);
          results.push({ lat, lon, value });
        }
      } catch (e) {
        console.error('Weather grid batch failed:', e);
        break;
      }
    }

    // Pause between batches to stay under Open-Meteo rate limits
    if (start + batchSize < allLats.length) {
      await new Promise(r => setTimeout(r, 200));
    }
  }

  return results;
}

// RainViewer color schemes
export const RAINVIEWER_COLORS = {
  BLACK_WHITE: 0,
  ORIGINAL: 1,
  UNIVERSAL_BLUE: 2,
  TITAN: 3,
  TWC: 4,          // The Weather Channel — matches MSN Weather
  METERED: 5,
  NEXRAD: 6,
  RAINBOW: 7,
  DARK_SKY: 8,
};

// Layers that are data-only (shown in side panel, not on map)
export const DATA_ONLY_LAYERS: (keyof LayerState)[] = [
  'tropicalCyclone',
  'winterWeather',
  'severeWeather',
  'pollen',
];
