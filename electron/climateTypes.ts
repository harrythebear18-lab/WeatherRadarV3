// Climate / Ocean types — ported from climate-tracker for standalone unified dashboard

export type DataSource = 'NOAA_NDBC' | 'ARGO' | 'BGC_ARGO' | 'NOAA_ERDDAP' | 'GTSPP' | 'TAO_PIRATA' | 'PMEL_CO2' | 'NWS_WEATHER' | 'NHC_STORM' | 'BLITZORTUNG_LIGHTNING';

export type OceanBasin = 'north_pacific' | 'south_pacific' | 'north_atlantic' | 'south_atlantic' | 'indian' | 'arctic' | 'southern_ocean';

export type Continent = 'north_america' | 'south_america' | 'europe' | 'africa' | 'asia' | 'oceania' | 'antarctica';

export type RegionType = 'ocean' | 'land';

export type RegionId = OceanBasin | Continent;

export interface RegionalAverage {
  regionId: RegionId;
  regionType: RegionType;
  name: string;
  avgTemp: number;
  stationCount: number;
  minTemp: number;
  maxTemp: number;
  centerLat: number;
  centerLon: number;
}

export type StationType = 'buoy' | 'argo_float' | 'bgc_argo_float' | 'carbon_station' | 'weather_station' | 'storm' | 'lightning';

export type IntegrityStatus = 'verified' | 'warning' | 'failed' | 'stale' | 'unknown' | 'invalidated';

export interface ClimateStation {
  id: string;
  name: string;
  type: StationType;
  source: DataSource;
  lat: number;
  lon: number;
  elevation?: number;
  depth?: number;
  country?: string;
  region?: string;
  owner?: string;
  lastUpdate: number;
  active: boolean;
  invalidated?: boolean;
  invalidationReason?: string;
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
  chl?: number;
  currentSpeed?: number;
  currentDir?: number;
  depth?: number;
  oxygen?: number;
  nitrate?: number;
  ph?: number;
}

export interface StormTrackPoint {
  lat: number;
  lon: number;
  timestamp: number;
  windSpeedKt?: number;
  pressureMB?: number;
  category?: string;
  forecastHour?: number;
}

export interface Storm {
  id: string;
  name: string;
  basin: string;
  type: string;
  classification: string;
  intensity: string;
  lat: number;
  lon: number;
  windSpeedKt?: number;
  pressureMB?: number;
  movementDir?: string;
  movementSpeedKt?: number;
  lastUpdate: number;
  track: StormTrackPoint[];
  forecastTrack: StormTrackPoint[];
}

export interface LightningStrike {
  id: string;
  lat: number;
  lon: number;
  timestamp: number;
  amplitude?: number;
  polarity?: 'positive' | 'negative';
}

export interface Vessel {
  imo: string;
  name: string;
  lat: number;
  lon: number;
  speed?: number;
  course?: number;
  draft?: number;
  vesselType?: string;
  flag?: string;
  navStatus?: string;
  destination?: string;
  timestamp: number;
}

// ─── Sensor Verification Layer ───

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

// ─── Data Flow Verification Layer ───

export interface DataFlowHealth {
  source: DataSource;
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

// ─── Results Verification Layer ───

export interface CrossVerification {
  stationId: string;
  stationName: string;
  source: DataSource;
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
  source: DataSource;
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
  type: 'sensor_drift' | 'data_gap' | 'statistical_outlier' | 'physical_implausible' | 'cross_source_mismatch' | 'temporal_jump' | 'pipeline_error' | 'calibration_issue' | 'stuck_sensor' | 'field_correlation' | 'regional_anomaly' | 'cluster_outlier' | 'data_uniformity' | 'argo_reference_mismatch' | 'bathymetry_mismatch' | 'density_anomaly' | 'missing_data';
  severity: 'info' | 'warning' | 'critical';
  message: string;
  field?: string;
}

// ─── Aggregate Integrity ───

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

// ─── Stats & Updates ───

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

export interface IntegrityUpdate {
  sensorHealth: [string, SensorHealth][];
  dataFlowHealth: DataFlowHealth[];
  crossVerifications: CrossVerification[];
  summary: IntegritySummary;
  timestamp: number;
  storms?: Storm[];
  lightningStrikes?: LightningStrike[];
  vessels?: Vessel[];
  newStations?: ClimateStation[];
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

export interface ClimateAlert {
  id: string;
  timestamp: number;
  type: 'sensor_drift' | 'data_gap' | 'statistical_outlier' | 'physical_implausible' | 'cross_source_mismatch' | 'temporal_jump' | 'pipeline_error' | 'calibration_issue' | 'new_sensor' | 'sensor_offline' | 'stuck_sensor' | 'field_correlation' | 'regional_anomaly' | 'cluster_outlier' | 'data_uniformity';
  stationId: string;
  stationName: string;
  source: DataSource;
  lat: number;
  lon: number;
  message: string;
  severity: 'info' | 'warning' | 'critical';
  field?: string;
}
