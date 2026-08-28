export interface RadarFrame {
  time: number;
  path: string;
}

export interface RadarData {
  host: string;
  radarPast: RadarFrame[];
  radarNowcast: RadarFrame[];
  satellite: RadarFrame[];
  generated: number;
}

export type LayerType = 'radar' | 'satellite' | 'temperature' | 'wind' | 'clouds' | 'pressure' | 'none';

export type MapStyle = 'dark' | 'satellite' | 'streets' | 'topo';

export interface WeatherData {
  latitude: number;
  longitude: number;
  timezone: string;
  current: CurrentWeather;
  hourly: HourlyWeather;
  daily: DailyWeather[];
  alerts?: WeatherAlert[];
}

export interface CurrentWeather {
  time: string;
  temperature: number;
  apparentTemperature: number;
  humidity: number;
  windSpeed: number;
  windDirection: number;
  windGusts: number;
  pressure: number;
  cloudCover: number;
  precipitation: number;
  rain: number;
  snowfall: number;
  weatherCode: number;
  isDay: boolean;
  visibility: number;
  uvIndex: number;
}

export interface HourlyWeather {
  time: string[];
  temperature: number[];
  precipitation: number[];
  precipitationProbability: number[];
  windSpeed: number[];
  windDirection: number[];
  cloudCover: number[];
  weatherCode: number[];
  humidity: number[];
  pressure: number[];
}

export interface DailyWeather {
  date: string;
  weatherCode: number;
  tempMax: number;
  tempMin: number;
  precipitation: number;
  precipitationProbability: number;
  windSpeedMax: number;
  windGustsMax: number;
  sunrise: string;
  sunset: string;
  uvIndexMax: number;
}

export interface WeatherAlert {
  id: string;
  event: string;
  description: string;
  severity: 'minor' | 'moderate' | 'severe' | 'extreme' | 'unknown';
  onset: string;
  expires: string;
  area: string;
  sender: string;
}

export interface SearchResult {
  id: number;
  name: string;
  latitude: number;
  longitude: number;
  country: string;
  countryCode: string;
  admin1?: string;
  population?: number;
}

export interface StormCell {
  id: string;
  lat: number;
  lon: number;
  intensity: 'light' | 'moderate' | 'heavy' | 'extreme';
  direction: number;
  speed: number;
  topHeight: number;
  detectedAt: number;
}

export interface LayerState {
  radar: boolean;
  satellite: boolean;
  temperature: boolean;
  precipitation: boolean;
  wind: boolean;
  clouds: boolean;
  humidity: boolean;
  visibility: boolean;
  pressure: boolean;
  dewpoint: boolean;
  stormCells: boolean;
  lightning: boolean;
  tropicalCyclone: boolean;
  winterWeather: boolean;
  severeWeather: boolean;
  pollen: boolean;
  climateStations: boolean;
  oceanBuoys: boolean;
  argoFloats: boolean;
  weatherStations: boolean;
  carbonStations: boolean;
  vessels: boolean;
  aircraft: boolean;
  earthquakes: boolean;
  wildfires: boolean;
  spaceWeather: boolean;
  regionTemps: boolean;
  // Grid / power infrastructure layers
  powerPlants: boolean;
  substations: boolean;
  dataCenters: boolean;
  aiCenters: boolean;
  renewableFarms: boolean;
  batteryStorage: boolean;
  gridInterconnects: boolean;
  // Network monitoring layers
  networkConnections: boolean;
}

export type PlayState = 'paused' | 'playing';

export interface TimeControlState {
  frames: RadarFrame[];
  currentFrameIndex: number;
  playState: PlayState;
  speed: number;
  frameType: 'radar' | 'satellite';
}

// Weather Station types
export interface WeatherStation {
  id: string;
  name: string;
  lat: number;
  lon: number;
  elevation?: number;
  source: 'nws' | 'openmeteo' | 'custom';
  distance?: number;
  observation?: StationObservation;
}

export interface StationObservation {
  timestamp: string;
  temperature?: number;
  dewpoint?: number;
  windSpeed?: number;
  windDirection?: number;
  windGust?: number;
  pressure?: number;
  humidity?: number;
  precipitation?: number;
  visibility?: number;
  weatherDescription?: string;
  cloudCover?: number;
  heatIndex?: number;
  windChill?: number;
}

// Webcam types
export interface WebcamFeed {
  id: string;
  name: string;
  lat: number;
  lon: number;
  country: string;
  category: 'sky' | 'airport' | 'mountain' | 'coastal' | 'flood' | 'city' | 'storm';
  streamUrl: string;
  streamType: 'mjpeg' | 'jpeg' | 'iframe' | 'hls';
  refreshInterval?: number;
  description?: string;
  isLive: boolean;
  source?: string;
}

export type WebcamCategory = WebcamFeed['category'] | 'all';

// Data verification & source attribution types
export type DataSourceId = 'openmeteo' | 'nws' | 'metno' | 'rainviewer' | 'noaa' | 'climate_tracker';

export interface DataSourceInfo {
  id: DataSourceId;
  name: string;
  shortName: string;
  url: string;
  description: string;
  isOfficial: boolean;
  updateFrequency: string;
  coverage: string;
}

export interface SourceReading {
  source: DataSourceId;
  timestamp: number;
  temperature?: number;
  windSpeed?: number;
  windDirection?: number;
  pressure?: number;
  humidity?: number;
  precipitation?: number;
  weatherCode?: number;
  cloudCover?: number;
  visibility?: number;
}

export type ConfidenceLevel = 'verified' | 'high' | 'moderate' | 'low' | 'stale';

export interface DataVerification {
  sources: SourceReading[];
  confidence: ConfidenceLevel;
  freshnessSeconds: number;
  crossChecked: boolean;
  agreements: {
    temperature?: { sources: DataSourceId[]; spread: number; agreed: boolean };
    windSpeed?: { sources: DataSourceId[]; spread: number; agreed: boolean };
    pressure?: { sources: DataSourceId[]; spread: number; agreed: boolean };
    humidity?: { sources: DataSourceId[]; spread: number; agreed: boolean };
  };
  primarySource: DataSourceId;
  lastUpdated: number;
}

export interface VerifiedWeatherData extends WeatherData {
  verification?: DataVerification;
}

// ─── Climate / Ocean types (from ClimateOcean Tracker bridge) ───

export type ClimateStationType = 'buoy' | 'argo_float' | 'bgc_argo_float' | 'carbon_station' | 'weather_station' | 'storm' | 'lightning';
export type ClimateDataSource = 'NOAA_NDBC' | 'ARGO' | 'BGC_ARGO' | 'NOAA_ERDDAP' | 'GTSPP' | 'TAO_PIRATA' | 'PMEL_CO2' | 'NWS_WEATHER' | 'NHC_STORM' | 'BLITZORTUNG_LIGHTNING';

export interface ClimateStation {
  id: string;
  name: string;
  type: ClimateStationType;
  source: ClimateDataSource;
  lat: number;
  lon: number;
  depth?: number;
  elevation?: number;
  lastUpdate: number;
  active: boolean;
  invalidated?: boolean;
}

export interface ClimateMeasurement {
  stationId: string;
  timestamp: number;
  waterTemp?: number;
  airTemp?: number;
  windSpeed?: number;
  windDir?: number;
  waveHeight?: number;
  wavePeriod?: number;
  pressure?: number;
  salinity?: number;
  co2?: number;
  currentSpeed?: number;
  currentDir?: number;
  depth?: number;
}

export interface ClimateVessel {
  imo: string;
  name: string;
  lat: number;
  lon: number;
  speed?: number;
  course?: number;
  vesselType?: string;
  flag?: string;
  destination?: string;
  timestamp: number;
}

export interface Aircraft {
  icao24: string;
  callsign: string;
  lat: number;
  lon: number;
  altitudeM?: number;
  altitudeFt?: number;
  velocityMs?: number;
  heading?: number;
  verticalRate?: number;
  onGround: boolean;
  originCountry: string;
  lastContact: number;
  firstSeen: number;
  category?: string;
}

export interface AircraftMetadata {
  icao24: string;
  registration: string;
  manufacturerName: string;
  model: string;
  typecode: string;
  icaoAircraftClass: string;
  operator: string;
  operatorCallsign: string;
  owner: string;
  categoryDescription: string;
}

export interface FlightTrackPoint {
  time: number;
  lat: number;
  lon: number;
  altitudeM?: number;
  heading?: number;
  onGround: boolean;
}

export interface Earthquake {
  id: string;
  mag: number;
  place: string;
  lat: number;
  lon: number;
  depth: number;
  time: number;
  url: string;
  tsunami: boolean;
  sig: number;
  mmi?: number;
  alertLevel?: 'green' | 'yellow' | 'orange' | 'red';
}

export interface SolarFlare {
  id: string;
  classType: string;
  peakTime: number;
  location?: string;
  intensity: number;
}

export interface GeomagneticStorm {
  id: string;
  startTime: number;
  endTime?: number;
  kpIndex: number;
  scale: string;
  description: string;
}

export interface SpaceWeatherData {
  solarFlares: SolarFlare[];
  geomagneticStorms: GeomagneticStorm[];
  kpIndex?: number;
  auroraViewline?: number;
  solarWindSpeed?: number;
  solarWindDensity?: number;
  timestamp: number;
}

export interface Wildfire {
  id: string;
  lat: number;
  lon: number;
  brightness: number;
  scan: number;
  track: number;
  acqDate: number;
  confidence: string;
  frp: number;
  satellite: string;
  daynight: 'D' | 'N';
}

// ─── Climate Verification / Integrity types ───

export type IntegrityStatus = 'verified' | 'warning' | 'failed' | 'stale' | 'unknown' | 'invalidated';

export interface SensorHealth {
  stationId: string;
  status: IntegrityStatus;
  integrityScore: number;
  lastTransmission: number;
  expectedIntervalMs: number;
  actualIntervalMs: number;
  transmissionCount: number;
  missedTransmissions: number;
  transmissionRegularity: number;
  fieldsExpected: string[];
  fieldsReceived: string[];
  fieldsMissing: string[];
  driftDetected: boolean;
  driftDetails: string[];
  calibrationStatus: 'ok' | 'drift' | 'unknown';
  consecutiveFailures: number;
  uptimePercent: number;
  checks: SensorCheck[];
}

export interface SensorCheck {
  check: string;
  status: IntegrityStatus;
  message: string;
  value?: string;
}

export interface DataFlowHealth {
  source: ClimateDataSource;
  sourceName: string;
  status: IntegrityStatus;
  pipelineScore: number;
  lastFetchTime: number;
  fetchLatencyMs: number;
  avgLatencyMs: number;
  payloadSizeBytes: number;
  stationsExpected: number;
  stationsReceived: number;
  completenessPercent: number;
  duplicateCount: number;
  outOfOrderCount: number;
  missingFieldCount: number;
  totalPackets: number;
  droppedPackets: number;
  pipelineChecks: PipelineCheck[];
  latencyHistory: number[];
}

export interface PipelineCheck {
  check: string;
  status: IntegrityStatus;
  message: string;
}

export interface CrossVerification {
  stationId: string;
  stationName: string;
  source: ClimateDataSource;
  lat: number;
  lon: number;
  status: IntegrityStatus;
  verificationScore: number;
  measurement: ClimateMeasurement;
  nearbyComparisons: NearbyComparison[];
  physicalPlausibility: PhysicalCheck[];
  statisticalOutlier: StatisticalCheck;
  temporalConsistency: TemporalCheck;
  crossSourceAgreement: CrossSourceCheck[];
  flags: VerificationFlag[];
}

export interface NearbyComparison {
  stationId: string;
  stationName: string;
  source: ClimateDataSource;
  distanceKm: number;
  field: string;
  theirValue: number;
  ourValue: number;
  delta: number;
  withinTolerance: boolean;
}

export interface PhysicalCheck {
  field: string;
  value: number;
  min: number;
  max: number;
  passed: boolean;
  message: string;
}

export interface StatisticalCheck {
  status: IntegrityStatus;
  zScore: number;
  mean: number;
  stdDev: number;
  sampleSize: number;
  message: string;
}

export interface TemporalCheck {
  status: IntegrityStatus;
  previousValue?: number;
  currentValue: number;
  rateOfChange: number;
  maxExpectedRate: number;
  message: string;
}

export interface CrossSourceCheck {
  field: string;
  sources: string[];
  values: number[];
  spread: number;
  agreement: boolean;
  message: string;
}

export interface VerificationFlag {
  type: string;
  severity: 'info' | 'warning' | 'critical';
  message: string;
  field?: string;
}

export interface IntegritySummary {
  overallScore: number;
  sensorLayerScore: number;
  dataFlowLayerScore: number;
  resultsLayerScore: number;
  totalSensorsMonitored: number;
  sensorsVerified: number;
  sensorsWarning: number;
  sensorsFailed: number;
  pipelinesActive: number;
  pipelinesDegraded: number;
  resultsValidated: number;
  resultsFlagged: number;
  totalFlags: number;
  criticalFlags: number;
  warningFlags: number;
  dataPointsVerified: number;
  crossSourceMatches: number;
  crossSourceMismatches: number;
}

export interface IntegrityUpdate {
  sensorHealth: [string, SensorHealth][];
  dataFlowHealth: DataFlowHealth[];
  crossVerifications: CrossVerification[];
  summary: IntegritySummary;
  timestamp: number;
  newStations?: ClimateStation[];
}

export interface ClimateAlert {
  id: string;
  timestamp: number;
  type: string;
  stationId: string;
  stationName: string;
  source: ClimateDataSource;
  lat: number;
  lon: number;
  message: string;
  severity: 'info' | 'warning' | 'critical';
  field?: string;
}

export interface RegionalAverage {
  regionId: string;
  regionType: 'ocean' | 'land';
  name: string;
  avgTemp: number;
  stationCount: number;
  minTemp: number;
  maxTemp: number;
  centerLat: number;
  centerLon: number;
}

export interface ClimateStats {
  totalStations: number;
  activeStations: number;
  buoys: number;
  argoFloats: number;
  bgcArgoFloats: number;
  carbonStations: number;
  weatherStations: number;
  avgWaterTemp: number;
  avgAirTemp: number;
  maxWaterTemp: number;
  minWaterTemp: number;
  avgCO2: number;
  avgWaveHeight: number;
  anomalies: number;
  dataFreshness: number;
  regionalAverages: RegionalAverage[];
}

export interface TrafficDataPoint {
  timestamp: number;
  totalStations: number;
  activeStations: number;
  newMeasurements: number;
  avgWaterTemp: number;
  avgCO2: number;
  integrityScore: number;
  sensorsVerified: number;
  sensorsFlagged: number;
}
