import { WeatherStation, StationObservation, SourceReading, DataSourceId } from '../types';

const UKMO_API = 'https://api.open-meteo.com/v1/forecast';
const EA_FLOOD_API = 'https://environment.data.gov.uk/flood-monitoring';

export async function fetchUKMOReading(lat: number, lon: number): Promise<SourceReading | null> {
  try {
    const params = new URLSearchParams({
      latitude: String(lat),
      longitude: String(lon),
      models: 'ukmo_seamless',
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
        'wind_gusts_10m',
      ].join(','),
      timezone: 'auto',
    });
    const res = await fetch(`${UKMO_API}?${params}`);
    if (!res.ok) return null;
    const data = await res.json();
    const c = data.current;
    if (!c) return null;

    return {
      source: 'openmeteo' as DataSourceId,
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

export interface UKRainGaugeStation {
  id: string;
  name: string;
  lat: number;
  lon: number;
  town?: string;
  riverName?: string;
  latestReading?: number;
  latestReadingTime?: string;
  unit?: string;
}

export async function fetchUKRainGauges(lat: number, lon: number, distKm: number = 50): Promise<UKRainGaugeStation[]> {
  try {
    const url = `${EA_FLOOD_API}/id/stations?parameter=rainfall&lat=${lat.toFixed(4)}&long=${lon.toFixed(4)}&dist=${distKm}`;
    const res = await fetch(url, {
      headers: { 'Accept': 'application/json' },
    });
    if (!res.ok) return [];
    const data = await res.json();
    const stations: UKRainGaugeStation[] = [];

    for (const item of data.items || []) {
      const coords = item.geometry?.coordinates;
      if (!coords || coords.length < 2) continue;

      const station: UKRainGaugeStation = {
        id: item.stationReference || item['@id'],
        name: item.label || 'UK Rain Gauge',
        lat: coords[1],
        lon: coords[0],
        town: item.town,
        riverName: item.riverName,
      };

      const measures = item.measures || [];
      if (measures.length > 0) {
        station.unit = measures[0]?.unitName;
      }

      stations.push(station);
    }

    return stations;
  } catch {
    return [];
  }
}

export async function fetchUKRainGaugeReading(stationId: string): Promise<{ value: number; time: string } | null> {
  try {
    const url = `${EA_FLOOD_API}/id/stations/${stationId}/readings?latest`;
    const res = await fetch(url, {
      headers: { 'Accept': 'application/json' },
    });
    if (!res.ok) return null;
    const data = await res.json();
    const reading = data.items?.[0];
    if (!reading) return null;
    return {
      value: reading.value,
      time: reading.dateTime,
    };
  } catch {
    return null;
  }
}

export async function fetchUKRainGaugesWithReadings(
  lat: number,
  lon: number,
  distKm: number = 50,
  maxStations: number = 10,
): Promise<UKRainGaugeStation[]> {
  const stations = await fetchUKRainGauges(lat, lon, distKm);
  const limited = stations.slice(0, maxStations);

  const readings = await Promise.allSettled(
    limited.map((s) => fetchUKRainGaugeReading(s.id)),
  );

  for (let i = 0; i < limited.length; i++) {
    const result = readings[i];
    if (result.status === 'fulfilled' && result.value) {
      limited[i].latestReading = result.value.value;
      limited[i].latestReadingTime = result.value.time;
    }
  }

  return limited;
}

export async function fetchUKFloodStations(lat: number, lon: number, distKm: number = 50): Promise<WeatherStation[]> {
  try {
    const url = `${EA_FLOOD_API}/id/stations?type=MultiTraceLevel&lat=${lat.toFixed(4)}&long=${lon.toFixed(4)}&dist=${distKm}&status=Active`;
    const res = await fetch(url, {
      headers: { 'Accept': 'application/json' },
    });
    if (!res.ok) return [];
    const data = await res.json();
    const stations: WeatherStation[] = [];

    for (const item of data.items || []) {
      const coords = item.geometry?.coordinates;
      if (!coords || coords.length < 2) continue;

      const obs: StationObservation = {
        timestamp: new Date().toISOString(),
        weatherDescription: item.label || 'Flood monitoring station',
      };

      stations.push({
        id: `ea-${item.stationReference || item['@id']}`,
        name: item.label || 'EA Station',
        lat: coords[1],
        lon: coords[0],
        source: 'custom',
        observation: obs,
      });
    }

    return stations;
  } catch {
    return [];
  }
}

export async function fetchUKWeatherStations(lat: number, lon: number, distKm: number = 50): Promise<WeatherStation[]> {
  const stations: WeatherStation[] = [];

  const [rainGauges, floodStations] = await Promise.allSettled([
    fetchUKRainGaugesWithReadings(lat, lon, distKm, 10),
    fetchUKFloodStations(lat, lon, distKm),
  ]);

  if (rainGauges.status === 'fulfilled') {
    for (const gauge of rainGauges.value) {
      stations.push({
        id: `ea-rain-${gauge.id}`,
        name: gauge.town ? `Rain: ${gauge.town}` : gauge.name,
        lat: gauge.lat,
        lon: gauge.lon,
        source: 'custom',
        observation: {
          timestamp: gauge.latestReadingTime || new Date().toISOString(),
          precipitation: gauge.latestReading,
          weatherDescription: `Rain gauge${gauge.riverName ? ` - ${gauge.riverName}` : ''}`,
        },
      });
    }
  }

  if (floodStations.status === 'fulfilled') {
    stations.push(...floodStations.value);
  }

  return stations;
}
