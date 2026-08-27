import { RadarData, RadarFrame } from '../types';

const RAINVIEWER_API = 'https://api.rainviewer.com/public/weather-maps.json';

export async function fetchRadarData(): Promise<RadarData> {
  const res = await fetch(RAINVIEWER_API);
  if (!res.ok) throw new Error(`RainViewer API error: ${res.status}`);
  const data = await res.json();

  const host = data.host;
  const radarPast: RadarFrame[] = (data.radar?.past || []).map((f: any) => ({
    time: f.time,
    path: f.path,
  }));
  const radarNowcast: RadarFrame[] = (data.radar?.nowcast || []).map((f: any) => ({
    time: f.time,
    path: f.path,
  }));
  const satellite: RadarFrame[] = (data.satellite?.infrared || []).map((f: any) => ({
    time: f.time,
    path: f.path,
  }));

  return {
    host,
    radarPast,
    radarNowcast,
    satellite,
    generated: Date.now(),
  };
}

export function buildRadarTileUrl(host: string, frame: RadarFrame, options: {
  size?: number;
  color?: number;
  smooth?: boolean;
  snow?: boolean;
} = {}): string {
  const { size = 512, color = 4, smooth = true, snow = true } = options;
  return `${host}${frame.path}/${size}/{z}/{x}/{y}/${color}/${smooth ? 1 : 0}_${snow ? 1 : 0}.png`;
}

export function buildSatelliteTileUrl(host: string, frame: RadarFrame, options: {
  size?: number;
  color?: number;
} = {}): string {
  const { size = 512, color = 0 } = options;
  return `${host}${frame.path}/${size}/{z}/{x}/{y}/${color}/0_0.png`;
}

export function formatFrameTime(timestamp: number): string {
  const d = new Date(timestamp * 1000);
  return d.toLocaleTimeString('en-US', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
}

export function formatFrameDate(timestamp: number): string {
  const d = new Date(timestamp * 1000);
  const now = new Date();
  const isToday = d.toDateString() === now.toDateString();
  if (isToday) return 'Today';
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}
