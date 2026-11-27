import { WeatherStation, StationObservation } from '../types';
import { fetchUKWeatherStations, fetchUKRainGaugeReading } from './ukWeather';

const NWS_API = 'https://api.weather.gov';
const OPEN_METEO_FORECAST = 'https://api.open-meteo.com/v1/forecast';
const METNO_API = 'https://api.met.no/weatherapi/locationforecast/2.0/compact';

/**
 * Check if a lat/lon is within US territory where NWS has station coverage.
 * Uses tight per-region bounding boxes to avoid 400 errors over open ocean.
 */
function isUSLocation(lat: number, lon: number): boolean {
  // CONUS (contiguous US)
  if (lat >= 24 && lat <= 50 && lon >= -125 && lon <= -66) return true;
  // Alaska
  if (lat >= 51 && lat <= 72 && lon >= -180 && lon <= -130) return true;
  // Hawaii (rough box)
  if (lat >= 18 && lat <= 23 && lon >= -161 && lon <= -154) return true;
  // Puerto Rico / USVI
  if (lat >= 17 && lat <= 19 && lon >= -68 && lon <= -64) return true;
  // Guam / Pacific territories
  if (lat >= 13 && lat <= 21 && lon >= 144 && lon <= 146) return true;
  return false;
}

interface NWSStation {
  properties: {
    stationIdentifier: string;
    name: string;
    elevation?: { value: number };
    geometry?: { coordinates: [number, number] };
  };
}

export async function fetchNearbyStations(lat: number, lon: number, radius: number = 50): Promise<WeatherStation[]> {
  const stations: WeatherStation[] = [];

  // Try NWS API (US stations) — NWS only covers US territory
  // Tight bounding boxes per US region to avoid 400s over open ocean
  const isUS = isUSLocation(lat, lon);
  if (isUS) {
    try {
      const params = new URLSearchParams({
        lat: lat.toFixed(4),
        lon: lon.toFixed(4),
        limit: '10',
      });
      const res = await fetch(`${NWS_API}/points/${lat.toFixed(4)},${lon.toFixed(4)}/stations?${params}`, {
        headers: { 'Accept': 'application/geo+json' },
      });
      if (res.ok) {
        const data = await res.json();
        const nwsStations: NWSStation[] = data.features || [];
        for (const s of nwsStations) {
          const coords = s.properties.geometry?.coordinates;
          if (!coords) continue;
          stations.push({
            id: `nws-${s.properties.stationIdentifier}`,
            name: s.properties.name,
            lat: coords[1],
            lon: coords[0],
            elevation: s.properties.elevation?.value,
            source: 'nws',
          });
        }
      }
    } catch {
      // NWS only works for US locations
    }
  }

  // Try MET Norway (Europe/UK/global coverage)
  try {
    const metObs = await fetchMetNorwayObservation(lat, lon);
    if (metObs) {
      stations.push({
        id: `metno-${lat.toFixed(2)}-${lon.toFixed(2)}`,
        name: 'MET Norway Station',
        lat,
        lon,
        source: 'openmeteo', // reuse the type since we don't have a 'metno' station source
        observation: metObs,
      });
    }
  } catch {
    // silent fail
  }

  // Try UK Environment Agency stations (rain gauges + flood monitoring)
  // Only attempt for UK/Europe locations to avoid unnecessary API calls
  if (lat >= 49 && lat <= 61 && lon >= -11 && lon <= 2) {
    try {
      const ukStations = await fetchUKWeatherStations(lat, lon, 50);
      stations.push(...ukStations);
    } catch {
      // silent fail
    }
  }

  // Always add Open-Meteo virtual station for the exact location
  try {
    const obs = await fetchOpenMeteoCurrent(lat, lon);
    stations.unshift({
      id: `om-${lat.toFixed(2)}-${lon.toFixed(2)}`,
      name: stations.length > 0 ? 'Virtual Station (Open-Meteo)' : 'Weather Station (Open-Meteo)',
      lat,
      lon,
      source: 'openmeteo',
      observation: obs,
    });
  } catch {
    // silent fail
  }

  // Compute distances
  for (const s of stations) {
    s.distance = haversine(lat, lon, s.lat, s.lon);
  }

  return stations.sort((a, b) => (a.distance || 0) - (b.distance || 0));
}

export async function fetchStationObservation(stationId: string, lat?: number, lon?: number): Promise<StationObservation | null> {
  if (stationId.startsWith('nws-')) {
    const id = stationId.replace('nws-', '');
    try {
      const res = await fetch(`${NWS_API}/stations/${id}/observations/latest`, {
        headers: { 'Accept': 'application/geo+json' },
      });
      if (!res.ok) return null;
      const data = await res.json();
      const p = data.properties;
      return {
        timestamp: p.timestamp,
        temperature: p.temperature?.value != null ? cToF(p.temperature.value) : undefined,
        dewpoint: p.dewpoint?.value != null ? cToF(p.dewpoint.value) : undefined,
        windSpeed: p.windSpeed?.value != null ? kmhToMph(p.windSpeed.value) : undefined,
        windDirection: p.windDirection?.value,
        windGust: p.windGust?.value != null ? kmhToMph(p.windGust.value) : undefined,
        pressure: p.barometricPressure?.value != null ? paToMbar(p.barometricPressure.value) : undefined,
        humidity: p.relativeHumidity?.value != null ? Math.round(p.relativeHumidity.value) : undefined,
        precipitation: p.precipitationLastHour?.value != null ? mmToIn(p.precipitationLastHour.value) : undefined,
        visibility: p.visibility?.value != null ? mToMi(p.visibility.value) : undefined,
        weatherDescription: p.textDescription,
        heatIndex: p.heatIndex?.value != null ? cToF(p.heatIndex.value) : undefined,
        windChill: p.windChill?.value != null ? cToF(p.windChill.value) : undefined,
      };
    } catch {
      return null;
    }
  }

  if (stationId.startsWith('ea-')) {
    const id = stationId.replace('ea-rain-', '');
    const reading = await fetchUKRainGaugeReading(id);
    if (!reading) return null;
    return {
      timestamp: reading.time,
      precipitation: reading.value,
      weatherDescription: 'UK Environment Agency rain gauge',
    };
  }

  if (stationId.startsWith('om-') && lat != null && lon != null) {
    try {
      return await fetchOpenMeteoCurrent(lat, lon);
    } catch {
      return null;
    }
  }

  if (stationId.startsWith('metno-') && lat != null && lon != null) {
    return fetchMetNorwayObservation(lat, lon);
  }

  return null;
}

async function fetchOpenMeteoCurrent(lat: number, lon: number): Promise<StationObservation> {
  const params = new URLSearchParams({
    latitude: String(lat),
    longitude: String(lon),
    current: [
      'temperature_2m',
      'relative_humidity_2m',
      'wind_speed_10m',
      'wind_direction_10m',
      'wind_gusts_10m',
      'surface_pressure',
      'precipitation',
      'weather_code',
      'cloud_cover',
      'dew_point_2m',
      'visibility',
    ].join(','),
    timezone: 'auto',
  });
  const res = await fetch(`${OPEN_METEO_FORECAST}?${params}`);
  if (!res.ok) throw new Error('Open-Meteo fetch failed');
  const data = await res.json();
  const c = data.current;
  return {
    timestamp: c.time,
    temperature: c.temperature_2m,
    dewpoint: c.dew_point_2m,
    windSpeed: c.wind_speed_10m,
    windDirection: c.wind_direction_10m,
    windGust: c.wind_gusts_10m,
    pressure: c.surface_pressure,
    humidity: c.relative_humidity_2m,
    precipitation: c.precipitation,
    cloudCover: c.cloud_cover,
    visibility: c.visibility,
    weatherDescription: weatherCodeToText(c.weather_code),
  };
}

function weatherCodeToText(code: number): string {
  const map: Record<number, string> = {
    0: 'Clear sky', 1: 'Mainly clear', 2: 'Partly cloudy', 3: 'Overcast',
    45: 'Fog', 48: 'Rime fog', 51: 'Light drizzle', 53: 'Moderate drizzle',
    55: 'Dense drizzle', 61: 'Slight rain', 63: 'Moderate rain', 65: 'Heavy rain',
    71: 'Slight snow', 73: 'Moderate snow', 75: 'Heavy snow', 77: 'Snow grains',
    80: 'Rain showers', 81: 'Moderate showers', 82: 'Violent showers',
    85: 'Snow showers', 86: 'Heavy snow showers', 95: 'Thunderstorm',
    96: 'Thunderstorm + hail', 99: 'Thunderstorm + heavy hail',
  };
  return map[code] || 'Unknown';
}

function cToF(c: number): number {
  return c * 9 / 5 + 32;
}
function kmhToMph(kmh: number): number {
  return kmh * 0.621371;
}
function paToMbar(pa: number): number {
  return pa / 100;
}
function mmToIn(mm: number): number {
  return mm * 0.0393701;
}
function mToMi(m: number): number {
  return m * 0.000621371;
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

async function fetchMetNorwayObservation(lat: number, lon: number): Promise<StationObservation | null> {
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
      timestamp: now.time,
      temperature: details.air_temperature,
      dewpoint: details.dew_point_temperature,
      windSpeed: details.wind_speed,
      windDirection: details.wind_from_direction,
      pressure: details.air_pressure_at_sea_level,
      humidity: details.relative_humidity,
      cloudCover: details.cloud_area_fraction,
      visibility: details.visibility?.distance,
      precipitation: next1h?.details?.precipitation_amount,
      weatherDescription: next1h?.summary?.symbol_code?.replace(/_/g, ' ') || undefined,
    };
  } catch {
    return null;
  }
}
