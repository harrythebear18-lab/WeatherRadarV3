import { useState, useEffect, useCallback, useRef } from 'react';
import { RadarData, WeatherData, VerifiedWeatherData, SearchResult, StormCell, LayerState, TimeControlState, PlayState, DataVerification, WeatherStation, ClimateStats, TrafficDataPoint, Aircraft, Earthquake, SpaceWeatherData, Wildfire } from '../types';
import { PredictionUpdate } from '../types/prediction';
import { fetchRadarData } from '../api/rainviewer';
import { fetchWeather, searchLocations, reverseGeocode } from '../api/openmeteo';
import { crossValidateWeather } from '../api/verification';
import { getLightningFeed, LightningStrike } from '../api/lightning';
import { fetchNearbyStations } from '../api/weatherStations';
// Climate data now comes via direct Electron IPC — no WebSocket bridge needed

const RADAR_REFRESH_INTERVAL = 2 * 60 * 1000;
const WEATHER_REFRESH_INTERVAL = 5 * 60 * 1000;

export function useWeatherData() {
  const [radarData, setRadarData] = useState<RadarData | null>(null);
  const [weatherData, setWeatherData] = useState<VerifiedWeatherData | null>(null);
  const [verification, setVerification] = useState<DataVerification | null>(null);
  const [isVerifying, setIsVerifying] = useState(false);
  const [selectedLocation, setSelectedLocation] = useState<SearchResult | null>(null);
  const [weatherStations, setWeatherStations] = useState<WeatherStation[]>([]);
  const [isLoadingStations, setIsLoadingStations] = useState(false);
  const [stormCells, setStormCells] = useState<StormCell[]>([]);
  const [climateStations, setClimateStations] = useState<any[]>([]);
  const [climateMeasurements, setClimateMeasurements] = useState<any[]>([]);
  const [climateStorms, setClimateStorms] = useState<StormCell[]>([]);
  const [climateLightning, setClimateLightning] = useState<LightningStrike[]>([]);
  const [isClimateConnected, setIsClimateConnected] = useState(false);
  const [lastClimateUpdate, setLastClimateUpdate] = useState<number | null>(null);
  const [climateVessels, setClimateVessels] = useState<any[]>([]);
  const [aircraft, setAircraft] = useState<Aircraft[]>([]);
  const [earthquakes, setEarthquakes] = useState<Earthquake[]>([]);
  const [spaceWeather, setSpaceWeather] = useState<SpaceWeatherData | null>(null);
  const [wildfires, setWildfires] = useState<Wildfire[]>([]);
  const [aircraftWeatherAlerts, setAircraftWeatherAlerts] = useState<any[]>([]);
  const [climateIntegrity, setClimateIntegrity] = useState<any>(null);
  const [climateAlerts, setClimateAlerts] = useState<any[]>([]);
  const [climateStats, setClimateStats] = useState<ClimateStats | null>(null);
  const [climateTraffic, setClimateTraffic] = useState<TrafficDataPoint[]>([]);
  const [predictionUpdate, setPredictionUpdate] = useState<PredictionUpdate | null>(null);
  const [isLoadingRadar, setIsLoadingRadar] = useState(true);
  const [isLoadingWeather, setIsLoadingWeather] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [layers, setLayers] = useState<LayerState>({
    radar: true,
    satellite: false,
    temperature: false,
    precipitation: false,
    wind: false,
    clouds: false,
    humidity: false,
    visibility: false,
    pressure: false,
    dewpoint: false,
    stormCells: true,
    lightning: true,
    tropicalCyclone: false,
    winterWeather: false,
    severeWeather: false,
    pollen: false,
    climateStations: true,
    oceanBuoys: true,
    argoFloats: true,
    weatherStations: true,
    carbonStations: true,
    vessels: false,
    aircraft: false,
    earthquakes: false,
    wildfires: false,
    spaceWeather: false,
    regionTemps: true,
    // Grid layers — off by default, user toggles them on
    powerPlants: false,
    substations: false,
    dataCenters: false,
    aiCenters: false,
    renewableFarms: false,
    batteryStorage: false,
    gridInterconnects: false,
    networkConnections: false,
  });

  const [timeControl, setTimeControl] = useState<TimeControlState>({
    frames: [],
    currentFrameIndex: 0,
    playState: 'paused', // No auto-play — stay on latest frame
    speed: 500,
    frameType: 'radar',
  });
  const [isLive, setIsLive] = useState(true); // Track if we're showing the latest frame
  const [lightningStrikes, setLightningStrikes] = useState<LightningStrike[]>([]);

  const radarIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const weatherIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const playIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // Ref to current layers so IPC callbacks can check layer state without stale closures
  const layersRef = useRef(layers);
  layersRef.current = layers;
  // Ref to track last crossValidateWeather time to throttle calls
  const lastCrossValidateRef = useRef(0);

  const loadRadarData = useCallback(async () => {
    try {
      const data = await fetchRadarData();
      setRadarData(data);
      setError(null);
    } catch (e) {
      setError(`Failed to load radar data: ${(e as Error).message}`);
    } finally {
      setIsLoadingRadar(false);
    }
  }, []);

  const loadWeather = useCallback(async (lat: number, lon: number) => {
    setIsLoadingWeather(true);
    try {
      const data = await fetchWeather(lat, lon);
      setWeatherData(data);
      setError(null);
      // Cross-validate in background (don't block UI)
      setIsVerifying(true);
      crossValidateWeather(lat, lon)
        .then(({ verification: ver }) => {
          setVerification(ver);
          setWeatherData((prev) => prev ? { ...prev, verification: ver } : prev);
        })
        .catch(() => {})
        .finally(() => setIsVerifying(false));
    } catch (e) {
      setError(`Failed to load weather: ${(e as Error).message}`);
    } finally {
      setIsLoadingWeather(false);
    }
  }, []);

  const selectLocation = useCallback((location: SearchResult) => {
    setSelectedLocation(location);
    loadWeather(location.latitude, location.longitude);
    // Load nearby real stations (NWS, UK EA, MET Norway)
    setIsLoadingStations(true);
    fetchNearbyStations(location.latitude, location.longitude)
      .then(setWeatherStations)
      .catch(() => setWeatherStations([]))
      .finally(() => setIsLoadingStations(false));
  }, [loadWeather]);

  const search = useCallback(async (query: string): Promise<SearchResult[]> => {
    return searchLocations(query);
  }, []);

  const setMapLocation = useCallback((lat: number, lon: number) => {
    reverseGeocode(lat, lon).then((loc) => {
      if (loc) selectLocation(loc);
    });
  }, [selectLocation]);

  const GRID_LAYER_KEYS: (keyof LayerState)[] = ['temperature', 'precipitation', 'wind', 'clouds', 'humidity', 'visibility', 'pressure', 'dewpoint'];

  const toggleLayer = useCallback((key: keyof LayerState) => {
    setLayers((prev) => {
      // Weather grid layers are mutually exclusive — only one can be active at a time
      if (GRID_LAYER_KEYS.includes(key)) {
        const turningOn = !prev[key];
        const next = { ...prev, [key]: turningOn };
        if (turningOn) {
          // Turn off all other grid layers
          for (const k of GRID_LAYER_KEYS) {
            if (k !== key) next[k] = false;
          }
        }
        return next;
      }
      const next = { ...prev, [key]: !prev[key] };
      // Switch frame type when radar/satellite layers are toggled
      if (key === 'satellite' && next.satellite) {
        setTimeControl((tc) => ({ ...tc, frameType: 'satellite', currentFrameIndex: 0 }));
      } else if (key === 'radar' && next.radar) {
        setTimeControl((tc) => ({ ...tc, frameType: 'radar', currentFrameIndex: 0 }));
      }
      return next;
    });
  }, []);

  const setPlayState = useCallback((state: PlayState) => {
    setTimeControl((prev) => ({ ...prev, playState: state }));
  }, []);

  const setFrameIndex = useCallback((index: number) => {
    setIsLive(false); // User scrubbed away from live — exit live mode
    setTimeControl((prev) => ({ ...prev, currentFrameIndex: index }));
  }, []);

  const goLive = useCallback(() => {
    setIsLive(true);
    setPlayState('paused');
    setTimeControl((prev) => {
      if (!radarData) return prev;
      const latestIndex = prev.frameType === 'radar'
        ? Math.max(0, radarData.radarPast.length - 1)
        : Math.max(0, prev.frames.length - 1);
      return { ...prev, currentFrameIndex: latestIndex, playState: 'paused' };
    });
  }, [radarData]);

  const setPlaySpeed = useCallback((speed: number) => {
    setTimeControl((prev) => ({ ...prev, speed }));
  }, []);

  const setFrameType = useCallback((type: 'radar' | 'satellite') => {
    setTimeControl((prev) => ({ ...prev, frameType: type, currentFrameIndex: 0 }));
  }, []);

  // Start lightning feed on mount
  useEffect(() => {
    const feed = getLightningFeed();
    feed.start();
    const unsub = feed.onStrikes((strikes) => {
      setLightningStrikes([...strikes]);
    });
    return () => {
      unsub();
      // Don't stop the feed — it's a singleton that survives Strict Mode remounts
    };
  }, []);

  // Subscribe to climate data via direct Electron IPC (no WebSocket bridge)
  useEffect(() => {
    const api = (window as any).electronAPI;
    if (!api) return;

    setIsClimateConnected(true); // IPC is always connected once the main process starts

    const unsubUpdate = api.onClimateUpdate((data: any) => {
      setLastClimateUpdate(data.timestamp ?? Date.now());
      setClimateStations(data.stations ?? []);
      setClimateMeasurements(data.measurements ?? []);
      setClimateStats(data.stats ?? null);

      // Throttle crossValidateWeather to at most once per 5 minutes
      // (it makes multiple API calls and runs on every 4-min climate cycle)
      if (selectedLocation) {
        const now = Date.now();
        if (now - lastCrossValidateRef.current < 5 * 60 * 1000) return;
        lastCrossValidateRef.current = now;
        setIsVerifying(true);
        crossValidateWeather(selectedLocation.latitude, selectedLocation.longitude)
          .then(({ verification: ver }) => {
            setVerification(ver);
            setWeatherData((prev) => (prev ? { ...prev, verification: ver } : prev));
          })
          .catch(() => {})
          .finally(() => setIsVerifying(false));
      }
    });

    const unsubIntegrity = api.onClimateIntegrity((data: any) => {
      setLastClimateUpdate(data.timestamp ?? Date.now());
      setClimateIntegrity(data);

      const ll = layersRef.current;

      // Merge climate tracker storms into the weather radar
      const storms = (data.storms ?? []).map((s: any) => ({
        id: `climate-${s.id}`,
        lat: s.lat,
        lon: s.lon,
        intensity: s.windSpeedKt >= 80 ? 'extreme' : s.windSpeedKt >= 50 ? 'heavy' : s.windSpeedKt >= 30 ? 'moderate' : 'light',
        direction: s.movementDir ? parseInt(s.movementDir, 10) || 0 : 0,
        speed: s.movementSpeedKt ? parseFloat(s.movementSpeedKt) || 0 : 0,
        topHeight: 12000,
        detectedAt: s.lastUpdate ?? Date.now(),
      }));
      setClimateStorms(storms);

      // Only map lightning if the lightning layer is enabled
      if (ll.lightning) {
        const lightning = (data.lightningStrikes ?? []).map((l: any) => ({
          lat: l.lat,
          lon: l.lon,
          time: l.timestamp ?? Date.now(),
        }));
        setClimateLightning(lightning);
      }

      // Skip vessel mapping entirely if layer is off (saves 12k+ object allocations)
      if (ll.vessels) {
        const vessels = (data.vessels ?? []).map((v: any) => ({
          imo: v.imo ?? '',
          name: v.name ?? 'Unknown',
          lat: v.lat,
          lon: v.lon,
          speed: v.speed,
          course: v.course,
          vesselType: v.vesselType,
          flag: v.flag,
          destination: v.destination,
          timestamp: v.timestamp ?? Date.now(),
        }));
        setClimateVessels(vessels);
      }

      // Skip aircraft mapping entirely if layer is off (saves 13k+ object allocations)
      if (ll.aircraft) {
        const aircraftList = (data.aircraft ?? []).map((a: any) => ({
          icao24: a.icao24 ?? '',
          callsign: a.callsign ?? 'Unknown',
          lat: a.lat,
          lon: a.lon,
          altitudeM: a.altitudeM,
          altitudeFt: a.altitudeFt,
          velocityMs: a.velocityMs,
          heading: a.heading,
          verticalRate: a.verticalRate,
          onGround: a.onGround ?? false,
          originCountry: a.originCountry ?? '',
          lastContact: a.lastContact ?? Date.now(),
          firstSeen: a.firstSeen ?? Date.now(),
        }));
        setAircraft(aircraftList);
      }

      if (ll.earthquakes && data.earthquakes) {
        setEarthquakes(data.earthquakes.map((e: any) => ({
          id: e.id,
          mag: e.mag,
          place: e.place,
          lat: e.lat,
          lon: e.lon,
          depth: e.depth,
          time: e.time,
          url: e.url,
          tsunami: e.tsunami,
          sig: e.sig,
          mmi: e.mmi,
          alertLevel: e.alertLevel,
        })));
      }

      if (data.spaceWeather) {
        setSpaceWeather(data.spaceWeather);
      }

      if (ll.wildfires && data.wildfires) {
        setWildfires(data.wildfires.map((w: any) => ({
          id: w.id,
          lat: w.lat,
          lon: w.lon,
          brightness: w.brightness,
          scan: w.scan,
          track: w.track,
          acqDate: w.acqDate,
          confidence: w.confidence,
          frp: w.frp,
          satellite: w.satellite,
          daynight: w.daynight,
        })));
      }
    });

    const unsubAlert = api.onClimateAlert((alert: any) => {
      setClimateAlerts((prev) => [alert, ...prev].slice(0, 100));
    });

    const unsubTraffic = api.onClimateTraffic?.((data: any) => {
      setClimateTraffic((prev) => [...prev, data].slice(-60));
    });

    const unsubPrediction = api.onPredictionUpdate?.((data: any) => {
      setPredictionUpdate(data);
    });

    const unsubAircraftWx = api.onAircraftWeatherAlerts?.((data: any) => {
      setAircraftWeatherAlerts(data);
    });

    return () => {
      unsubUpdate?.();
      unsubIntegrity?.();
      unsubAlert?.();
      unsubTraffic?.();
      unsubPrediction?.();
      unsubAircraftWx?.();
    };
  }, [selectedLocation]);

  // Initial load + periodic radar refresh
  useEffect(() => {
    loadRadarData();
    radarIntervalRef.current = setInterval(loadRadarData, RADAR_REFRESH_INTERVAL);
    return () => {
      if (radarIntervalRef.current) clearInterval(radarIntervalRef.current);
    };
  }, [loadRadarData]);

  // Update frames when radar data or frame type changes
  useEffect(() => {
    if (!radarData) return;
    const frames = timeControl.frameType === 'radar'
      ? [...radarData.radarPast, ...radarData.radarNowcast]
      : radarData.satellite;
    // Always jump to the latest past frame when new data arrives (if in live mode)
    const latestIndex = timeControl.frameType === 'radar'
      ? Math.max(0, radarData.radarPast.length - 1)
      : Math.max(0, frames.length - 1);
    setTimeControl((prev) => ({
      ...prev,
      frames,
      currentFrameIndex: isLive ? latestIndex : Math.min(prev.currentFrameIndex, frames.length - 1),
    }));
  }, [radarData, timeControl.frameType, isLive]);

  // Playback animation
  useEffect(() => {
    if (playIntervalRef.current) {
      clearInterval(playIntervalRef.current);
      playIntervalRef.current = null;
    }
    if (timeControl.playState === 'playing' && timeControl.frames.length > 0) {
      playIntervalRef.current = setInterval(() => {
        setTimeControl((prev) => {
          const next = (prev.currentFrameIndex + 1) % prev.frames.length;
          return { ...prev, currentFrameIndex: next };
        });
      }, timeControl.speed);
    }
    return () => {
      if (playIntervalRef.current) clearInterval(playIntervalRef.current);
    };
  }, [timeControl.playState, timeControl.speed, timeControl.frames.length]);

  // When radar data refreshes and we're in live mode, snap to latest
  useEffect(() => {
    if (!radarData || !isLive) return;
    const latestPast = radarData.radarPast.length - 1;
    if (timeControl.frameType === 'radar') {
      setTimeControl((prev) => ({ ...prev, currentFrameIndex: latestPast }));
    } else {
      setTimeControl((prev) => ({ ...prev, currentFrameIndex: prev.frames.length - 1 }));
    }
  }, [radarData, isLive, timeControl.frameType]);

  // Periodic weather refresh
  useEffect(() => {
    if (!selectedLocation) return;
    weatherIntervalRef.current = setInterval(() => {
      loadWeather(selectedLocation.latitude, selectedLocation.longitude);
    }, WEATHER_REFRESH_INTERVAL);
    return () => {
      if (weatherIntervalRef.current) clearInterval(weatherIntervalRef.current);
    };
  }, [selectedLocation, loadWeather]);

  // Weather data is now used internally — no WebSocket broadcast needed

  // Detect storm cells from radar data (simulated based on precipitation intensity)
  useEffect(() => {
    if (!weatherData) {
      setStormCells([]);
      return;
    }
    const cells: StormCell[] = [];
    const precip = weatherData.current.precipitation;
    const windSpeed = weatherData.current.windSpeed;
    const weatherCode = weatherData.current.weatherCode;

    if (precip > 5 || weatherCode >= 95) {
      cells.push({
        id: 'local-storm',
        lat: weatherData.latitude,
        lon: weatherData.longitude,
        intensity: precip > 20 ? 'extreme' : precip > 10 ? 'heavy' : 'moderate',
        direction: weatherData.current.windDirection,
        speed: windSpeed,
        topHeight: weatherCode >= 95 ? 12000 : 8000,
        detectedAt: Date.now(),
      });
    }

    // Check hourly data for nearby storm activity
    const now = new Date();
    const currentHour = now.getHours()
    for (let i = 0; i < weatherData.hourly.precipitation.length; i++) {
      const hourPrecip = weatherData.hourly.precipitation[i];
      if (hourPrecip > 10) {
        const hourTime = new Date(weatherData.hourly.time[i]);
        if (Math.abs(hourTime.getTime() - now.getTime()) < 3 * 3600 * 1000) {
          const offset = (i - currentHour) * 0.5;
          cells.push({
            id: `storm-${i}`,
            lat: weatherData.latitude + offset * 0.1,
            lon: weatherData.longitude + offset * 0.15,
            intensity: hourPrecip > 20 ? 'extreme' : hourPrecip > 15 ? 'heavy' : 'moderate',
            direction: weatherData.hourly.windDirection[i],
            speed: weatherData.hourly.windSpeed[i],
            topHeight: weatherData.hourly.weatherCode[i] >= 95 ? 12000 : 6000,
            detectedAt: hourTime.getTime(),
          });
        }
      }
    }

    setStormCells(cells);
  }, [weatherData]);

  return {
    radarData,
    weatherData,
    verification,
    isVerifying,
    selectedLocation,
    weatherStations,
    isLoadingStations,
    stormCells: [...stormCells, ...climateStorms],
    lightningStrikes: [...lightningStrikes, ...climateLightning],
    isLoadingRadar,
    isLoadingWeather,
    error,
    isClimateConnected,
    lastClimateUpdate,
    climateStations,
    climateMeasurements,
    climateVessels,
    aircraft,
    earthquakes,
    spaceWeather,
    wildfires,
    aircraftWeatherAlerts,
    climateIntegrity,
    climateAlerts,
    climateStats,
    climateTraffic,
    predictionUpdate,
    layers,
    toggleLayer,
    timeControl,
    isLive,
    setPlayState,
    setFrameIndex,
    setPlaySpeed,
    setFrameType,
    goLive,
    selectLocation,
    search,
    setMapLocation,
    refreshRadar: loadRadarData,
  };
}
