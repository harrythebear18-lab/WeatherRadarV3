import { DataSourceInfo, DataSourceId, SourceReading, DataVerification, ConfidenceLevel } from '../types';
import { fetchUKMOReading } from './ukWeather';
import { findNearestClimateReading } from './climateBridge';

export const DATA_SOURCES: Record<DataSourceId, DataSourceInfo> = {
  openmeteo: {
    id: 'openmeteo',
    name: 'Open-Meteo (Best Match)',
    shortName: 'OM',
    url: 'https://api.open-meteo.com',
    description: 'Open-source weather API — auto-selects best model per location (UKMO UKV for UK, DWD ICON for Germany, etc.)',
    isOfficial: false,
    updateFrequency: '5-15 min',
    coverage: 'Global',
  },
  nws: {
    id: 'nws',
    name: 'NOAA / NWS',
    shortName: 'NWS',
    url: 'https://api.weather.gov',
    description: 'US National Weather Service — official US government weather observations',
    isOfficial: true,
    updateFrequency: '1 hour',
    coverage: 'United States',
  },
  metno: {
    id: 'metno',
    name: 'MET Norway',
    shortName: 'MET',
    url: 'https://api.met.no',
    description: 'Norwegian Meteorological Institute — official Nordic/European weather service, covers UK & Europe',
    isOfficial: true,
    updateFrequency: '1 hour',
    coverage: 'Europe / Global',
  },
  rainviewer: {
    id: 'rainviewer',
    name: 'RainViewer',
    shortName: 'RV',
    url: 'https://api.rainviewer.com',
    description: 'Global precipitation radar & satellite imagery aggregation',
    isOfficial: false,
    updateFrequency: '5-10 min',
    coverage: 'Global radar',
  },
  noaa: {
    id: 'noaa',
    name: 'NOAA NESDIS',
    shortName: 'NOAA',
    url: 'https://www.nesdis.noaa.gov',
    description: 'NOAA satellite & environmental data — US government source',
    isOfficial: true,
    updateFrequency: '15 min',
    coverage: 'Global satellite',
  },
  climate_tracker: {
    id: 'climate_tracker',
    name: 'ClimateOcean Tracker',
    shortName: 'OCEAN',
    url: 'ws://localhost:8123',
    description: 'Reinforcing ocean/climate sensor data from the ClimateOcean Tracker app',
    isOfficial: false,
    updateFrequency: 'live',
    coverage: 'Global buoys, Argo, carbon stations',
  },
};

const METNO_API = 'https://api.met.no/weatherapi/locationforecast/2.0/compact';

export async function fetchMetNorway(lat: number, lon: number): Promise<SourceReading | null> {
  try {
    const url = `${METNO_API}?lat=${lat.toFixed(4)}&lon=${lon.toFixed(4)}`;
    const res = await fetch(url, {
      headers: {
        'User-Agent': 'WeatherRadarTracker/1.0 (https://github.com/weather-radar)',
        'Accept': 'application/json',
      },
    });
    if (!res.ok) return null;
    const data = await res.json();

    const series = data.properties?.timeseries;
    if (!series || series.length === 0) return null;

    const now = series[0];
    const details = now.data?.instant?.details;
    const next1h = now.data?.next_1_hours;

    if (!details) return null;

    return {
      source: 'metno',
      timestamp: new Date(now.time).getTime(),
      temperature: details.air_temperature,
      windSpeed: details.wind_speed,
      windDirection: details.wind_from_direction,
      pressure: details.air_pressure_at_sea_level,
      humidity: details.relative_humidity,
      precipitation: next1h?.details?.precipitation_amount,
      cloudCover: details.cloud_area_fraction,
      weatherCode: mapMetNoSymbol(next1h?.summary?.symbol_code),
      visibility: details.visibility?.distance,
    };
  } catch {
    return null;
  }
}

function mapMetNoSymbol(symbol?: string): number | undefined {
  if (!symbol) return undefined;
  const base = symbol.split('_')[0];
  const map: Record<string, number> = {
    'clearsky': 0,
    'fair': 1,
    'partlycloudy': 2,
    'cloudy': 3,
    'fog': 45,
    'lightrain': 61,
    'rain': 63,
    'heavyrain': 65,
    'lightrainshowers': 80,
    'rainshowers': 81,
    'heavyrainshowers': 82,
    'lightsleet': 66,
    'sleet': 67,
    'lightsnow': 71,
    'snow': 73,
    'heavysnow': 75,
    'lightsnowshowers': 85,
    'snowshowers': 86,
    'rainandthunder': 95,
    'heavyrainandthunder': 99,
    'snowandthunder': 97,
  };
  return map[base] ?? 0;
}

export async function fetchOpenMeteoReading(lat: number, lon: number): Promise<SourceReading | null> {
  try {
    const params = new URLSearchParams({
      latitude: String(lat),
      longitude: String(lon),
      current: [
        'temperature_2m',
        'relative_humidity_2m',
        'wind_speed_10m',
        'wind_direction_10m',
        'surface_pressure',
        'precipitation',
        'weather_code',
        'cloud_cover',
        'visibility',
      ].join(','),
      timezone: 'auto',
    });
    const res = await fetch(`https://api.open-meteo.com/v1/forecast?${params}`);
    if (!res.ok) return null;
    const data = await res.json();
    const c = data.current;
    return {
      source: 'openmeteo',
      timestamp: new Date(c.time).getTime(),
      temperature: c.temperature_2m,
      windSpeed: c.wind_speed_10m,
      windDirection: c.wind_direction_10m,
      pressure: c.surface_pressure,
      humidity: c.relative_humidity_2m,
      precipitation: c.precipitation,
      cloudCover: c.cloud_cover,
      weatherCode: c.weather_code,
      visibility: c.visibility,
    };
  } catch {
    return null;
  }
}

export async function fetchNWSReading(lat: number, lon: number): Promise<SourceReading | null> {
  try {
    const pointRes = await fetch(`https://api.weather.gov/points/${lat.toFixed(4)},${lon.toFixed(4)}`, {
      headers: { 'Accept': 'application/geo+json' },
    });
    if (!pointRes.ok) return null;
    const pointData = await pointRes.json();
    const stationUrl = pointData.properties?.observationStations;
    if (!stationUrl) return null;

    const stationsRes = await fetch(`${stationUrl}?limit=3`, {
      headers: { 'Accept': 'application/geo+json' },
    });
    if (!stationsRes.ok) return null;
    const stationsData = await stationsRes.json();
    const stationId = stationsData.features?.[0]?.properties?.stationIdentifier;
    if (!stationId) return null;

    const obsRes = await fetch(`https://api.weather.gov/stations/${stationId}/observations/latest`, {
      headers: { 'Accept': 'application/geo+json' },
    });
    if (!obsRes.ok) return null;
    const obsData = await obsRes.json();
    const p = obsData.properties;

    return {
      source: 'nws',
      timestamp: new Date(p.timestamp).getTime(),
      temperature: p.temperature?.value != null ? p.temperature.value : undefined,
      windSpeed: p.windSpeed?.value != null ? p.windSpeed.value : undefined,
      windDirection: p.windDirection?.value,
      pressure: p.barometricPressure?.value != null ? p.barometricPressure.value / 100 : undefined,
      humidity: p.relativeHumidity?.value,
      precipitation: p.precipitationLastHour?.value,
      visibility: p.visibility?.value,
      cloudCover: p.cloudLayer?.value,
    };
  } catch {
    return null;
  }
}

function buildClimateReading(lat: number, lon: number): SourceReading | null {
  const m = findNearestClimateReading(lat, lon);
  if (!m) return null;
  return {
    source: 'climate_tracker',
    timestamp: m.timestamp ?? Date.now(),
    temperature: m.airTemp,
    windSpeed: m.windSpeed,
    pressure: m.pressure,
  };
}

export async function crossValidateWeather(
  lat: number,
  lon: number,
): Promise<{ readings: SourceReading[]; verification: DataVerification }> {
  // Always fetch Open-Meteo (global) and MET Norway (global)
  const sources: Promise<SourceReading | null>[] = [
    fetchOpenMeteoReading(lat, lon),
    fetchMetNorway(lat, lon),
  ];

  // Add NWS for US locations
  if (lat >= 24 && lat <= 50 && lon >= -125 && lon <= -66) {
    sources.push(fetchNWSReading(lat, lon));
  }

  // Add UKMO (UK Met Office model via Open-Meteo) for UK/Europe locations
  if (lat >= 49 && lat <= 61 && lon >= -11 && lon <= 2) {
    sources.push(fetchUKMOReading(lat, lon));
  }

  const promises = await Promise.allSettled(sources);

  const readings: SourceReading[] = [];
  for (const result of promises) {
    if (result.status === 'fulfilled' && result.value) {
      readings.push(result.value);
    }
  }

  // Add live data from the ClimateOcean Tracker bridge if available
  const climate = buildClimateReading(lat, lon);
  if (climate) readings.push(climate);

  const verification = computeVerification(readings, lat, lon);
  return { readings, verification };
}

function computeVerification(readings: SourceReading[], lat: number, lon: number): DataVerification {
  const now = Date.now();
  const sourceCount = readings.length;

  // Determine freshness of the most recent reading
  const timestamps = readings.map((r) => r.timestamp);
  const newest = Math.max(...timestamps);
  const freshnessSeconds = Math.round((now - newest) / 1000);

  // Cross-check agreements
  const agreements: DataVerification['agreements'] = {};

  const checkAgreement = (field: keyof SourceReading, tolerance: number) => {
    const values = readings
      .filter((r) => r[field] != null)
      .map((r) => ({ source: r.source, value: r[field] as number }));
    if (values.length < 2) return undefined;
    const nums = values.map((v) => v.value);
    const min = Math.min(...nums);
    const max = Math.max(...nums);
    const spread = max - min;
    return {
      sources: values.map((v) => v.source),
      spread: Math.round(spread * 10) / 10,
      agreed: spread <= tolerance,
    };
  };

  agreements.temperature = checkAgreement('temperature', 2.0);
  agreements.windSpeed = checkAgreement('windSpeed', 3.0);
  agreements.pressure = checkAgreement('pressure', 3.0);
  agreements.humidity = checkAgreement('humidity', 10.0);

  const anyDisagreement = Object.values(agreements).some((a) => a && !a.agreed);

  // Determine confidence level
  let confidence: ConfidenceLevel;
  if (sourceCount >= 3 && freshnessSeconds < 1800 && !anyDisagreement) {
    confidence = 'verified';
  } else if (sourceCount >= 2 && freshnessSeconds < 3600 && !anyDisagreement) {
    confidence = 'high';
  } else if (sourceCount >= 2 && freshnessSeconds < 7200) {
    confidence = 'moderate';
  } else if (sourceCount >= 1 && freshnessSeconds < 10800) {
    confidence = 'low';
  } else {
    confidence = 'stale';
  }

  // Primary source = most recent official source, or most recent overall
  const officialSources = readings.filter((r) =>
    DATA_SOURCES[r.source]?.isOfficial
  );
  const primaryPool = officialSources.length > 0 ? officialSources : readings;
  const primarySource = primaryPool.reduce((newest, r) =>
    r.timestamp > newest.timestamp ? r : newest
  ).source;

  return {
    sources: readings,
    confidence,
    freshnessSeconds,
    crossChecked: sourceCount >= 2,
    agreements,
    primarySource,
    lastUpdated: now,
  };
}

export function confidenceColor(level: ConfidenceLevel): string {
  switch (level) {
    case 'verified': return 'text-cyber-accent';
    case 'high': return 'text-cyber-accent-dim';
    case 'moderate': return 'text-cyber-warning';
    case 'low': return 'text-weather-heavy';
    case 'stale': return 'text-cyber-danger';
  }
}

export function confidenceLabel(level: ConfidenceLevel): string {
  switch (level) {
    case 'verified': return 'VERIFIED (3+ sources agree)';
    case 'high': return 'HIGH (2+ sources agree)';
    case 'moderate': return 'MODERATE (minor variance)';
    case 'low': return 'LOW (single source / stale)';
    case 'stale': return 'STALE (data outdated)';
  }
}

export function freshnessLabel(seconds: number): string {
  if (seconds < 60) return `${seconds}s ago`;
  if (seconds < 3600) return `${Math.floor(seconds / 60)}m ago`;
  if (seconds < 86400) return `${Math.floor(seconds / 3600)}h ago`;
  return `${Math.floor(seconds / 86400)}d ago`;
}

export function getSourceBadge(source: DataSourceId): { label: string; color: string; official: boolean } {
  const info = DATA_SOURCES[source];
  return {
    label: info.shortName,
    color: info.isOfficial ? 'text-cyber-accent' : 'text-cyber-warning',
    official: info.isOfficial,
  };
}
