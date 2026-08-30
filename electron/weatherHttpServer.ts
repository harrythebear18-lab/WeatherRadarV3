// Weather HTTP server — exposes weather data to external consumers (e.g. HyperForge engine)
//
// Runs on localhost:7777. Read-only, no external access.
// Endpoints:
//   GET /weather       — global weather snapshot (JSON)
//   GET /weather/grid  — regional grid of station measurements
//   GET /storms        — active storm tracks
//   GET /lightning     — recent lightning strikes (last 5 min)
//   GET /wildfires     — active wildfires
//   GET /space_weather — aurora viewline, Kp index, solar wind
//   GET /seismic       — recent earthquakes
//   GET /health        — server health check

import * as http from 'http';
import { ClimateMonitor } from './climateMonitor';
import { ClimateStation, ClimateMeasurement, ClimateStats } from './climateTypes';

export class WeatherHttpServer {
  private server: http.Server | null = null;
  private climateMonitor: ClimateMonitor;

  constructor(climateMonitor: ClimateMonitor) {
    this.climateMonitor = climateMonitor;
  }

  start(port: number = 7777): Promise<void> {
    return new Promise((resolve, reject) => {
      this.server = http.createServer((req, res) => {
        // CORS headers for local development
        res.setHeader('Access-Control-Allow-Origin', '*');
        res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
        res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
        res.setHeader('Content-Type', 'application/json');

        if (req.method === 'OPTIONS') {
          res.writeHead(204);
          res.end();
          return;
        }

        if (req.method !== 'GET') {
          res.writeHead(405);
          res.end(JSON.stringify({ error: 'Method not allowed' }));
          return;
        }

        const url = new URL(req.url || '/', `http://localhost:${port}`);

        try {
          switch (url.pathname) {
            case '/weather':
              this.handleGlobalWeather(res);
              break;
            case '/weather/grid':
              this.handleWeatherGrid(res, url);
              break;
            case '/storms':
              this.handleStorms(res);
              break;
            case '/lightning':
              this.handleLightning(res);
              break;
            case '/wildfires':
              this.handleWildfires(res);
              break;
            case '/space_weather':
              this.handleSpaceWeather(res);
              break;
            case '/seismic':
              this.handleSeismic(res);
              break;
            case '/health':
              res.writeHead(200);
              res.end(JSON.stringify({ status: 'ok', timestamp: Date.now() }));
              break;
            default:
              res.writeHead(404);
              res.end(JSON.stringify({ error: 'Not found' }));
          }
        } catch (err) {
          res.writeHead(500);
          res.end(JSON.stringify({ error: 'Internal server error', detail: String(err) }));
        }
      });

      this.server.listen(port, '127.0.0.1', () => {
        console.log(`[WeatherHttpServer] Listening on http://127.0.0.1:${port}`);
        resolve();
      });

      this.server.on('error', (err) => {
        console.error(`[WeatherHttpServer] Failed to start: ${err.message}`);
        reject(err);
      });
    });
  }

  stop(): void {
    if (this.server) {
      this.server.close();
      this.server = null;
    }
  }

  private handleGlobalWeather(res: http.ServerResponse): void {
    const storms = this.climateMonitor.getStorms();
    const lightning = this.climateMonitor.getLightning();
    const spaceWx = this.climateMonitor.getSpaceWeather();

    // Aggregate global weather from available data
    // Use the most recent measurements to compute averages
    const stations = this.climateMonitor.getStations();
    const measurements = this.climateMonitor.getMeasurements();

    let avgAirTemp = 0, avgWaterTemp = 0, avgWindSpeed = 0, avgPressure = 0;
    let avgWaveHeight = 0, avgHumidity = 0;
    let tempCount = 0, waterCount = 0, windCount = 0, pressCount = 0, waveCount = 0;

    for (const [, m] of measurements) {
      if (m.airTemp !== undefined) { avgAirTemp += m.airTemp; tempCount++; }
      if (m.waterTemp !== undefined) { avgWaterTemp += m.waterTemp; waterCount++; }
      if (m.windSpeed !== undefined) { avgWindSpeed += m.windSpeed; windCount++; }
      if (m.pressure !== undefined) { avgPressure += m.pressure; pressCount++; }
      if (m.waveHeight !== undefined) { avgWaveHeight += m.waveHeight; waveCount++; }
    }

    if (tempCount > 0) avgAirTemp /= tempCount;
    if (waterCount > 0) avgWaterTemp /= waterCount;
    if (windCount > 0) avgWindSpeed /= windCount;
    if (pressCount > 0) avgPressure /= pressCount;
    if (waveCount > 0) avgWaveHeight /= waveCount;

    // Estimate humidity from pressure (rough approximation)
    avgHumidity = avgPressure > 1013 ? 0.7 : 0.5;

    // Cloud cover estimate from station count + pressure
    const cloudCover = Math.min(1.0, (1015 - avgPressure) / 10);

    // Precipitation estimate (0 if no storms nearby)
    const precipitation = storms.length > 0 ? 0.5 : 0.0;

    const snapshot = {
      timestamp: Date.now(),
      global: {
        airTemp: tempCount > 0 ? avgAirTemp : 20.0,
        waterTemp: waterCount > 0 ? avgWaterTemp : 15.0,
        windSpeed: windCount > 0 ? avgWindSpeed : 3.0,
        windDir: 180, // TODO: average from measurements
        pressure: pressCount > 0 ? avgPressure : 1013.0,
        humidity: avgHumidity,
        waveHeight: waveCount > 0 ? avgWaveHeight : 1.0,
        wavePeriod: 6.0,
        cloudCover: Math.max(0, Math.min(1, cloudCover)),
        precipitation,
        visibility: 10000,
        uvIndex: 3.0,
      },
      location: {
        lat: 40.7,
        lon: -74.0,
        elevation: 10,
      },
      stationCount: stations.length,
      activeStorms: storms.length,
      lightningCount: lightning.length,
      auroraViewline: spaceWx?.auroraViewline ?? null,
      kpIndex: spaceWx?.kpIndex ?? null,
    };

    res.writeHead(200);
    res.end(JSON.stringify(snapshot));
  }

  private handleWeatherGrid(res: http.ServerResponse, url: URL): void {
    const n = parseFloat(url.searchParams.get('n') || '90');
    const s = parseFloat(url.searchParams.get('s') || '-90');
    const e = parseFloat(url.searchParams.get('e') || '180');
    const w = parseFloat(url.searchParams.get('w') || '-180');

    const stations = this.climateMonitor.getStations();
    const measurements = this.climateMonitor.getMeasurements();

    const grid: any[] = [];
    for (const station of stations) {
      if (station.lat > n || station.lat < s || station.lon > e || station.lon < w) continue;
      const m = measurements.get(station.id);
      if (!m) continue;
      grid.push({
        stationId: station.id,
        lat: station.lat,
        lon: station.lon,
        airTemp: m.airTemp,
        waterTemp: m.waterTemp,
        windSpeed: m.windSpeed,
        windDir: m.windDir,
        pressure: m.pressure,
        waveHeight: m.waveHeight,
        humidity: m.pressure ? (m.pressure > 1013 ? 0.7 : 0.5) : undefined,
      });
    }

    res.writeHead(200);
    res.end(JSON.stringify({ timestamp: Date.now(), stations: grid }));
  }

  private handleStorms(res: http.ServerResponse): void {
    const storms = this.climateMonitor.getStorms();
    const data = storms.map(s => ({
      id: s.id,
      name: s.name,
      lat: s.lat,
      lon: s.lon,
      windSpeedKt: s.windSpeedKt,
      pressureMB: s.pressureMB,
      type: s.type,
      classification: s.classification,
      intensity: s.intensity,
      lastUpdate: s.lastUpdate,
      track: s.track.map(t => ({
        lat: t.lat, lon: t.lon, timestamp: t.timestamp,
        windSpeedKt: t.windSpeedKt, pressureMB: t.pressureMB,
      })),
    }));
    res.writeHead(200);
    res.end(JSON.stringify({ timestamp: Date.now(), storms: data }));
  }

  private handleLightning(res: http.ServerResponse): void {
    const lightning = this.climateMonitor.getLightning();
    const fiveMinAgo = Date.now() - 5 * 60 * 1000;
    const recent = lightning
      .filter(l => l.timestamp > fiveMinAgo)
      .map(l => ({
        id: l.id,
        lat: l.lat,
        lon: l.lon,
        timestamp: l.timestamp,
        amplitude: l.amplitude,
        polarity: l.polarity,
      }));
    res.writeHead(200);
    res.end(JSON.stringify({ timestamp: Date.now(), lightning: recent }));
  }

  private handleWildfires(res: http.ServerResponse): void {
    const wildfires = this.climateMonitor.getWildfires();
    const data = wildfires.map(w => ({
      id: w.id,
      lat: w.lat,
      lon: w.lon,
      brightness: w.brightness,
      frp: w.frp,
      confidence: w.confidence,
      satellite: w.satellite,
      acqDate: w.acqDate,
    }));
    res.writeHead(200);
    res.end(JSON.stringify({ timestamp: Date.now(), wildfires: data }));
  }

  private handleSpaceWeather(res: http.ServerResponse): void {
    const spaceWx = this.climateMonitor.getSpaceWeather();
    if (!spaceWx) {
      res.writeHead(200);
      res.end(JSON.stringify({ timestamp: Date.now(), spaceWeather: null }));
      return;
    }
    res.writeHead(200);
    res.end(JSON.stringify({
      timestamp: Date.now(),
      spaceWeather: {
        kpIndex: spaceWx.kpIndex,
        auroraViewline: spaceWx.auroraViewline,
        solarWindSpeed: spaceWx.solarWindSpeed,
        solarWindDensity: spaceWx.solarWindDensity,
        solarFlares: spaceWx.solarFlares.map(f => ({
          classType: f.classType,
          peakTime: f.peakTime,
          intensity: f.intensity,
        })),
        geomagneticStorms: spaceWx.geomagneticStorms.map(g => ({
          scale: g.scale,
          kpIndex: g.kpIndex,
          startTime: g.startTime,
          description: g.description,
        })),
      },
    }));
  }

  private handleSeismic(res: http.ServerResponse): void {
    const earthquakes = this.climateMonitor.getEarthquakes();
    const data = earthquakes.map(eq => ({
      id: eq.id,
      mag: eq.mag,
      lat: eq.lat,
      lon: eq.lon,
      depth: eq.depth,
      time: eq.time,
      place: eq.place,
      alertLevel: eq.alertLevel,
    }));
    res.writeHead(200);
    res.end(JSON.stringify({ timestamp: Date.now(), earthquakes: data }));
  }
}
