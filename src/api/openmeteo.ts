import { WeatherData, SearchResult, CurrentWeather, HourlyWeather, DailyWeather } from '../types';

const OPEN_METEO_GEO = 'https://geocoding-api.open-meteo.com/v1/search';
const OPEN_METEO_FORECAST = 'https://api.open-meteo.com/v1/forecast';
const OPEN_METEO_ALERTS = 'https://api.open-meteo.com/v1/warning';

async function searchCountries(query: string): Promise<SearchResult[]> {
  try {
    const res = await fetch(`https://restcountries.com/v3.1/name/${encodeURIComponent(query)}`);
    if (!res.ok) return [];
    const data = await res.json();
    if (!Array.isArray(data)) return [];
    return data.slice(0, 3).map((c: any, i: number) => ({
      id: 9000000 + i,
      name: c.name?.common || query,
      latitude: c.latlng?.[0] ?? 0,
      longitude: c.latlng?.[1] ?? 0,
      country: c.name?.common || '',
      countryCode: c.cca2 || '',
    }));
  } catch {
    return [];
  }
}

export async function searchLocations(query: string): Promise<SearchResult[]> {
  if (!query.trim()) return [];
  const params = new URLSearchParams({
    name: query,
    count: '10',
    language: 'en',
    format: 'json',
  });

  const [placesRes, countries] = await Promise.all([
    fetch(`${OPEN_METEO_GEO}?${params}`),
    searchCountries(query),
  ]);

  let places: SearchResult[] = [];
  if (placesRes.ok) {
    const data = await placesRes.json();
    if (data.results) {
      places = data.results.map((r: any) => ({
        id: r.id,
        name: r.name,
        latitude: r.latitude,
        longitude: r.longitude,
        country: r.country || '',
        countryCode: r.country_code || '',
        admin1: r.admin1,
        population: r.population,
      }));
    }
  }

  return [...countries, ...places];
}

export async function fetchWeather(lat: number, lon: number): Promise<WeatherData> {
  const params = new URLSearchParams({
    latitude: String(lat),
    longitude: String(lon),
    current: [
      'temperature_2m',
      'apparent_temperature',
      'relative_humidity_2m',
      'wind_speed_10m',
      'wind_direction_10m',
      'wind_gusts_10m',
      'surface_pressure',
      'cloud_cover',
      'precipitation',
      'rain',
      'snowfall',
      'weather_code',
      'is_day',
      'visibility',
      'uv_index',
    ].join(','),
    hourly: [
      'temperature_2m',
      'precipitation',
      'precipitation_probability',
      'wind_speed_10m',
      'wind_direction_10m',
      'cloud_cover',
      'weather_code',
      'relative_humidity_2m',
      'surface_pressure',
    ].join(','),
    daily: [
      'weather_code',
      'temperature_2m_max',
      'temperature_2m_min',
      'precipitation_sum',
      'precipitation_probability_max',
      'wind_speed_10m_max',
      'wind_gusts_10m_max',
      'sunrise',
      'sunset',
      'uv_index_max',
    ].join(','),
    timezone: 'auto',
    forecast_days: '7',
  });

  const res = await fetch(`${OPEN_METEO_FORECAST}?${params}`);
  if (!res.ok) throw new Error(`Open-Meteo API error: ${res.status}`);
  const data = await res.json();

  const current: CurrentWeather = {
    time: data.current.time,
    temperature: data.current.temperature_2m,
    apparentTemperature: data.current.apparent_temperature,
    humidity: data.current.relative_humidity_2m,
    windSpeed: data.current.wind_speed_10m,
    windDirection: data.current.wind_direction_10m,
    windGusts: data.current.wind_gusts_10m,
    pressure: data.current.surface_pressure,
    cloudCover: data.current.cloud_cover,
    precipitation: data.current.precipitation,
    rain: data.current.rain,
    snowfall: data.current.snowfall,
    weatherCode: data.current.weather_code,
    isDay: data.current.is_day === 1,
    visibility: data.current.visibility,
    uvIndex: data.current.uv_index,
  };

  const hourly: HourlyWeather = {
    time: data.hourly.time,
    temperature: data.hourly.temperature_2m,
    precipitation: data.hourly.precipitation,
    precipitationProbability: data.hourly.precipitation_probability,
    windSpeed: data.hourly.wind_speed_10m,
    windDirection: data.hourly.wind_direction_10m,
    cloudCover: data.hourly.cloud_cover,
    weatherCode: data.hourly.weather_code,
    humidity: data.hourly.relative_humidity_2m,
    pressure: data.hourly.surface_pressure,
  };

  const daily: DailyWeather[] = data.daily.time.map((date: string, i: number) => ({
    date,
    weatherCode: data.daily.weather_code[i],
    tempMax: data.daily.temperature_2m_max[i],
    tempMin: data.daily.temperature_2m_min[i],
    precipitation: data.daily.precipitation_sum[i],
    precipitationProbability: data.daily.precipitation_probability_max[i],
    windSpeedMax: data.daily.wind_speed_10m_max[i],
    windGustsMax: data.daily.wind_gusts_10m_max[i],
    sunrise: data.daily.sunrise[i],
    sunset: data.daily.sunset[i],
    uvIndexMax: data.daily.uv_index_max[i],
  }));

  return {
    latitude: data.latitude,
    longitude: data.longitude,
    timezone: data.timezone,
    current,
    hourly,
    daily,
    alerts: [],
  };
}

export async function reverseGeocode(lat: number, lon: number): Promise<SearchResult | null> {
  // Open-Meteo's geocoding API has no reverse endpoint, so use BigDataCloud (free, no key)
  try {
    const res = await fetch(
      `https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${lat.toFixed(4)}&longitude=${lon.toFixed(4)}&localityLanguage=en`
    );
    if (!res.ok) throw new Error('Reverse geocode failed');
    const data = await res.json();
    const city = data.city || data.locality || data.localityName || '';
    const name = city || `${lat.toFixed(2)}, ${lon.toFixed(2)}`;
    return {
      id: 0,
      name,
      latitude: lat,
      longitude: lon,
      country: data.countryName || '',
      countryCode: data.countryCode || '',
    };
  } catch {
    return {
      id: 0,
      name: `${lat.toFixed(2)}, ${lon.toFixed(2)}`,
      latitude: lat,
      longitude: lon,
      country: '',
      countryCode: '',
    };
  }
}

export function weatherCodeToText(code: number): string {
  const map: Record<number, string> = {
    0: 'Clear sky',
    1: 'Mainly clear',
    2: 'Partly cloudy',
    3: 'Overcast',
    45: 'Fog',
    48: 'Depositing rime fog',
    51: 'Light drizzle',
    53: 'Moderate drizzle',
    55: 'Dense drizzle',
    56: 'Light freezing drizzle',
    57: 'Dense freezing drizzle',
    61: 'Slight rain',
    63: 'Moderate rain',
    65: 'Heavy rain',
    66: 'Light freezing rain',
    67: 'Heavy freezing rain',
    71: 'Slight snow',
    73: 'Moderate snow',
    75: 'Heavy snow',
    77: 'Snow grains',
    80: 'Slight rain showers',
    81: 'Moderate rain showers',
    82: 'Violent rain showers',
    85: 'Slight snow showers',
    86: 'Heavy snow showers',
    95: 'Thunderstorm',
    96: 'Thunderstorm with slight hail',
    99: 'Thunderstorm with heavy hail',
  };
  return map[code] || 'Unknown';
}

export function weatherCodeToIcon(code: number, isDay: boolean = true): string {
  if (code === 0) return isDay ? '☀' : '🌙';
  if (code <= 2) return isDay ? '🌤' : '☁';
  if (code === 3) return '☁';
  if (code === 45 || code === 48) return '🌫';
  if (code >= 51 && code <= 57) return '🌦';
  if (code >= 61 && code <= 67) return '🌧';
  if (code >= 71 && code <= 77) return '🌨';
  if (code >= 80 && code <= 82) return '🌧';
  if (code >= 85 && code <= 86) return '🌨';
  if (code >= 95) return '⛈';
  return '🌡';
}

export function windDirectionToText(deg: number): string {
  const dirs = ['N', 'NNE', 'NE', 'ENE', 'E', 'ESE', 'SE', 'SSE', 'S', 'SSW', 'SW', 'WSW', 'W', 'WNW', 'NW', 'NNW'];
  return dirs[Math.round(deg / 22.5) % 16];
}
