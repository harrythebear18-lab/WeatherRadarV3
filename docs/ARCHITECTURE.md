# WeatherRadar V3 — Internal Architecture

## High-Level Overview

```
┌─────────────────────────────────────────────────────────────────────┐
│                     ELECTRON MAIN PROCESS                           │
│                                                                     │
│  ClimateMonitor    GridMonitor    NetworkMonitor    PredictionEngine │
│       │                │               │                 │          │
│       └────────┬───────┘               │                 │          │
│                │       └───────────────┘                 │          │
│           Cross-Domain Hub                                │          │
│                │                                          │          │
│                ▼                                          │          │
│         IPC Bridge (preload.ts)                           │          │
│                │                                          │          │
└────────────────┼──────────────────────────────────────────┘          │
                 │                                                    │
┌────────────────┼────────────────────────────────────────────────────┘
│                ▼
│            REACT RENDERER (Vite)
│
│  useWeatherData    useGridData    useNetworkData
│       │                │               │
│       └──────┬─────────┘               │
│              ▼                          │
│         App.tsx                         │
│              │                          │
│     ┌────────┴────────┬────────────────┘
│     ▼                 ▼
│  WeatherMap       Right Panel (16 tabs)
│  (Leaflet)        Grid / Network / Weather
└─────────────────────────────────────────
```

---

## Layer 1: Electron Main Process (Backend)

### Entry Point: `electron/main.ts`

The main process is the orchestrator. It instantiates all monitors, wires their event callbacks to IPC channels, and manages the app lifecycle.

```
main.ts
  ├── ClimateMonitor     → climate:update, climate:integrity, climate:alert, climate:traffic
  ├── PredictionEngine   → prediction:update
  ├── GridMonitor        → grid:update, grid:integrity, grid:alert, grid:traffic, grid:settings
  ├── NetworkMonitor     → net:update, net:traffic, net:alert, net:health, net:outage, net:vpn
  ├── Cross-Domain Timer → aircraft:weather-alerts (every 60s)
  ├── WeatherHttpServer  → localhost:7777 (external API for HyperForge)
  └── IPC Handlers       → 40+ channels (whitelist, snooze, viewport, metadata, speedtest, etc.)
```

### Module 1: ClimateMonitor (`electron/climateMonitor.ts`)

The largest module. Fetches weather/climate data from 8+ sources, runs 4-layer verification, and feeds data to the PredictionEngine.

**Data Fetchers** (all in `electron/weatherFetcher.ts` + `electron/dataFetcher.ts` + `electron/vesselFetcher.ts`):

```
ClimateMonitor.fetchAll()
  │
  ├── Phase 1: Station Data (parallel Promise.all)
  │   ├── ErddapFetcher.fetchNDBC()        → NOAA NDBC buoys (700+ stations)
  │   ├── ErddapFetcher.fetchTAO()         → Tropical Pacific buoys
  │   ├── ErddapFetcher.fetchTAOCurrents() → TAO current data
  │   ├── ErddapFetcher.fetchTAOSalinity() → TAO salinity data
  │   ├── ErddapFetcher.fetchGTSPP()       → Global SST
  │   ├── ErddapFetcher.fetchArgo()        → Argo profiling floats (4000+)
  │   ├── ErddapFetcher.fetchCO2()         → PMEL CO2 moorings (16)
  │   └── WeatherFetcher.fetchNWS()        → METAR stations (250+)
  │
  ├── Phase 2: Verification Pipeline (4 layers)
  │   ├── SensorVerifier.verify()          → Layer 1: Per-sensor health checks
  │   ├── DataFlowMonitor.recordFetch()    → Layer 2: Latency, payload, staleness
  │   ├── ResultsVerifier.verify()         → Layer 3: Cross-source cross-verification
  │   └── HeuristicWatchdog.verify()       → Layer 4: Pattern anomaly detection
  │
  ├── Phase 3: Supplementary Data (parallel Promise.all)
  │   ├── StormFetcher.fetchActiveStorms()    → NHC + NWS storms
  │   ├── LightningFetcher.fetchRecent()      → Blitzortung WebSocket
  │   ├── VesselFetcher.fetchVessels()        → Axiom Overwatch AIS (10k+)
  │   ├── AircraftFetcher.fetchAircraft()     → OpenSky Network (12k+)
  │   ├── SeismicFetcher.fetchRecent()        → USGS earthquakes (48+)
  │   ├── SpaceWeatherFetcher.fetch()         → NOAA SWPC (Kp, flares, storms)
  │   └── WildfireFetcher.fetchRecent()       → NASA FIRMS
  │
  ├── Phase 4: Integrity Summary
  │   └── computeIntegritySummary() → overallScore, sensorsVerified, sensorsFlagged
  │
  └── Phase 5: Feed Prediction Engine
      └── predictionEngine.updateClimateData() + runPredictions()
```

**Verification System (4 layers):**

| Layer | File | Purpose |
|-------|------|---------|
| Sensor | `sensorVerifier.ts` | Per-station health: stale data, out-of-range values, stuck sensors |
| DataFlow | `dataFlowMonitor.ts` | Fetch latency, payload size, expected vs actual interval |
| Results | `resultsVerifier.ts` | Cross-source comparison (e.g. NDBC vs Argo in same region) |
| Heuristic | `heuristicWatchdog.ts` | Pattern detection: cluster outliers, regional anomalies |

**Viewport Culling:**
The renderer sends its current map bounds via `climate:set-viewport`. ClimateMonitor uses these bounds to cull vessels, aircraft, and wildfires before sending over IPC — only visible items are transmitted, dramatically reducing payload size.

### Module 2: PredictionEngine (`electron/predictionEngine.ts`)

Runs 7 interconnected prediction models on a 4-minute cycle:

```
PredictionEngine.runPredictions()
  ├── OceanAtmosphereCoupler    → SST anomalies, ENSO/PDO/NAO patterns
  ├── RadarNowcastPredictor     → Precipitation movement (30-60 min)
  ├── StormTrackPredictor       → Cyclone tracks (120h ahead)
  ├── ClimateAnomalyPredictor   → Per-station z-score trends (24h)
  ├── SensorFailurePredictor    → Station failure probability
  ├── SevereWeatherPredictor    → Lightning + pressure + wind fusion
  └── PrecipitationPredictor    → Moisture flux + radar fusion (1h/3h/6h)
      │
      └── → prediction:update (IPC)
```

### Module 3: GridMonitor (`electron/grid/gridMonitor.ts`)

Monitors power grid and infrastructure assets with its own 4-layer verification:

```
GridMonitor
  ├── gridData.ts            → Asset definitions (power plants, substations, etc.)
  ├── gridDataUtils.ts       → Asset generation and management
  ├── dataFetcher.ts         → Fetches real-time grid data
  ├── assetVerifier.ts       → Layer 1: Asset existence verification
  ├── dataFlowMonitor.ts     → Layer 2: Grid data flow monitoring
  ├── resultsVerifier.ts     → Layer 3: Cross-verification
  ├── heuristicWatchdog.ts   → Layer 4: Heuristic anomaly detection
  │
  └── Emits:
      ├── gridUpdate         → Asset measurements
      ├── integrityUpdate    → Asset health scores
      ├── alert              → Grid alerts (capacity, failure, thermal, etc.)
      ├── trafficUpdate      → Grid traffic stats
      └── settingsUpdate     → Monitor settings changes
```

### Module 4: NetworkMonitor (`electron/network/networkMonitor.ts`)

Monitors system network connections and health:

```
NetworkMonitor
  ├── geoip.ts              → GeoIP lookups (IP → country/city/lat/lon)
  ├── vpnDetector.ts        → VPN/proxy detection
  ├── bandwidthMonitor.ts   → Per-process bandwidth tracking
  ├── qualityMonitor.ts     → Connection quality (latency, packet loss)
  ├── faultDetector.ts      → Network fault detection
  ├── speedTest.ts          → Bandwidth speed testing
  ├── dnsTest.ts            → DNS resolution testing
  ├── notificationService.ts→ Email/SMS alert notifications
  │
  └── Emits:
      ├── net:update        → Connection list + stats
      ├── net:traffic       → Traffic data points
      ├── net:alert         → Connection alerts
      ├── net:health        → Network health summary
      ├── net:outage        → Outage events
      └── net:vpn           → VPN status
```

### Module 5: Cross-Domain Influence Hub

Runs every 60 seconds in `main.ts`. Correlates events across domains:

```
crossDomainTimer (every 60s)
  │
  ├── Weather → Grid
  │   ├── stormsToWeatherEvents(storms)        → Convert storms to weather events
  │   ├── lightningToWeatherEvents(lightning)  → Cluster lightning into events
  │   └── gridMonitor.setWeatherEvents(events) → Grid generates alerts for nearby assets
  │
  ├── Seismic → Grid
  │   ├── climateMonitor.getEarthquakes()
  │   └── generateSeismicGridAlerts(earthquakes, assets)
  │       → Earthquake damage risk, tsunami warnings for nearby infrastructure
  │
  ├── Space Weather → Grid
  │   ├── climateMonitor.getSpaceWeather()
  │   └── generateSpaceWeatherGridAlerts(spaceWx, assets)
  │       → GIC transformer damage (Kp≥5), GPS degradation from solar flares
  │
  └── Weather → Aircraft
      ├── events (storms + lightning)
      ├── climateMonitor.getAircraft()
      └── generateWeatherAircraftAlerts(events, aircraft)
          → Turbulence, convective risk, icing warnings
          → aircraft:weather-alerts (IPC)
```

**Influence files:**

| File | Path | Trigger → Target |
|------|------|-------------------|
| `weatherGridInfluence.ts` | `electron/grid/` | Storm/lightning → Grid assets |
| `seismicGridInfluence.ts` | `electron/grid/` | Earthquake → Grid infrastructure |
| `spaceWeatherGridInfluence.ts` | `electron/grid/` | Geomagnetic storm/solar flare → Grid |
| `weatherAircraftInfluence.ts` | `electron/grid/` | Storm/lightning → Aircraft |

### Module 6: WeatherHttpServer (`electron/weatherHttpServer.ts`)

Exposes climate data to external consumers via localhost:7777. Used by the HyperForge engine via `weather_bridge.exe`.

---

## Layer 2: IPC Bridge (`electron/preload.ts`)

The preload script bridges the main process and renderer using `contextBridge.exposeInMainWorld`. It exposes `window.electronAPI` with:

**Subscription channels (main → renderer, via `ipcRenderer.on`):**

| Channel | Payload | Source |
|---------|---------|--------|
| `climate:update` | Stations, measurements, stats | ClimateMonitor |
| `climate:integrity` | Sensor health, data flow, cross-verification, storms, lightning, vessels, aircraft, earthquakes, spaceWx, wildfires | ClimateMonitor |
| `climate:alert` | Alert object | ClimateMonitor |
| `climate:traffic` | Traffic data point | ClimateMonitor |
| `prediction:update` | 7-model prediction results | PredictionEngine |
| `aircraft:weather-alerts` | Aircraft weather risk alerts | Cross-Domain Hub |
| `grid:update` | Asset measurements | GridMonitor |
| `grid:integrity` | Asset health | GridMonitor |
| `grid:alert` | Grid alert | GridMonitor |
| `grid:traffic` | Grid traffic | GridMonitor |
| `grid:settings` | Monitor settings | GridMonitor |
| `net:update` | Connections + stats | NetworkMonitor |
| `net:traffic` | Traffic data point | NetworkMonitor |
| `net:alert` | Connection alert | NetworkMonitor |
| `net:health` | Network health | NetworkMonitor |
| `net:outage` | Outage event | NetworkMonitor |
| `net:vpn` | VPN status | VPNDetector |
| `net:userLocation` | GeoIP of public IP | VPNDetector |
| `speedtest:progress` | Speed test progress | SpeedTestService |

**Request channels (renderer → main, via `ipcRenderer.invoke/send`):**

| Channel | Purpose |
|---------|---------|
| `climate:whitelist` / `climate:unwhitelist` | Station whitelist management |
| `climate:snooze` / `climate:get-snooze` | Alert snooze control |
| `climate:set-viewport` | Send map bounds for backend culling |
| `aircraft:metadata` | On-demand aircraft metadata (cached) |
| `aircraft:track` | On-demand flight track polyline |
| `windy:fetch` | Windy webcam API proxy (CORS bypass) |
| `grid:whitelist` / `grid:unwhitelist` | Asset whitelist management |
| `grid:snooze` / `grid:get-snooze` | Grid alert snooze |
| `grid:get-settings` / `grid:update-settings` | Grid monitor settings |
| `grid:set-cross-domain` / `grid:get-cross-domain` | Cross-domain toggle |
| `net:vpn:refresh` | Refresh VPN detection |
| `net:geoip:lookup` | GeoIP lookup for specific IP |
| `net:speedtest:run` | Run bandwidth speed test |
| `net:dnstest:run` / `net:dnstest:custom` | DNS resolution test |
| `net:bandwidth:*` | Bandwidth snapshots and history |
| `net:quality:*` | Connection quality data |
| `net:traceroute:runDetailed` | Run traceroute |
| `net:export:*` | Export outage/connection logs |
| `net:config:save` / `net:config:load` | Network config persistence |

---

## Layer 3: React Renderer (Vite)

### Data Hooks

Three hooks subscribe to IPC channels and expose data to components:

```
useWeatherData.ts
  ├── Subscribes: climate:update, climate:integrity, climate:alert, climate:traffic,
  │               prediction:update, aircraft:weather-alerts
  ├── State: stations, measurements, storms, lightning, vessels, aircraft,
  │          earthquakes, spaceWeather, wildfires, predictionUpdate, alerts,
  │          aircraftWeatherAlerts, radar frames, integrity data
  ├── Manages: radar time control (play/pause/seek), layer toggles
  └── Returns: all climate/weather/aircraft/seismic/spacewx/wildfire data + layer state

useGridData.ts
  ├── Subscribes: grid:update, grid:integrity, grid:alert, grid:traffic, grid:settings
  ├── State: assets, measurements, alerts, integrity, traffic, settings
  └── Returns: grid data + control functions (whitelist, snooze, settings)

useNetworkData.ts
  ├── Subscribes: net:update, net:traffic, net:alert, net:health, net:outage,
  │               net:vpn, net:userLocation, speedtest:progress
  ├── State: connections, stats, traffic, alerts, health, outages, vpnStatus
  └── Returns: network data + control functions (speedtest, dnstest, export, etc.)
```

### App.tsx (Main Layout)

```
App.tsx
  ├── Left Sidebar
  │   ├── LayerPanel.tsx          → Layer toggles + aircraft altitude filter
  │   ├── WebcamPanel.tsx         → Selected webcam preview
  │   ├── WeatherStationPanel.tsx → Selected station details
  │   └── AssetDetailPanel.tsx    → Selected grid asset details
  │
  ├── Center: WeatherMap.tsx
  │   ├── Leaflet map with all layers
  │   ├── Map style switching (dark/satellite/streets/topo)
  │   └── Viewport reporting (sends bounds to backend)
  │
  └── Right Sidebar (16 tabs, 2 rows of 8)
      ├── Row 1: Weather | Stations | Cams | Verify | Ocean | Integ | Predict | Grid
      └── Row 2: GridVer | Energy | Net | Health | VPN | Speed | DNS | Traffic
```

### WeatherMap.tsx (Map Layers)

The map renders all data as Leaflet layers. Each layer has a ref (LayerGroup) and is toggled via `LayerState`:

```
WeatherMap.tsx
  │
  ├── Base tile layer (dark/satellite/streets/topo)
  │
  ├── Layer Groups (each is an L.layerGroup):
  │   ├── stationLayerRef         → NDBC/Argo/METAR buoys and stations
  │   ├── stormLayerRef           → NHC storm tracks + prediction cones
  │   ├── lightningLayerRef       → Blitzortung lightning (bolt SVG icons)
  │   ├── radarLayerRef           → RainViewer radar/satellite tiles
  │   ├── vesselLayerRef          → AIS vessels (hybrid: dots/icons)
  │   ├── powerGridLayerRef       → Grid assets (power plants, substations, etc.)
  │   ├── networkLayerRef         → Network connection arcs
  │   ├── aircraftLayerRef        → ADS-B aircraft (hybrid: dots/icons + heatmap)
  │   ├── seismicLayerRef         → Earthquake markers
  │   └── wildfireLayerRef        → Wildfire flame icons
  │
  ├── Rendering Effects (useEffect per layer):
  │   ├── Stations     → Pictographic SVG markers (buoy, ship, station icons)
  │   ├── Storms       → Track polylines + prediction cones + center markers
  │   ├── Lightning    → Bolt-shaped SVG with flash animation + glow
  │   ├── Vessels      → Hybrid: canvas dots (zoomed out) / SVG ship icons (zoomed in)
  │   ├── Aircraft     → Hybrid: canvas dots / SVG plane icons rotated to heading
  │   │                  + altitude color coding + density heatmap
  │   ├── Earthquakes  → Circle markers scaled by magnitude + dashed rings for M≥5
  │   ├── Wildfires    → Flame SVG icons (zoomed in) / dots (zoomed out)
  │   ├── Grid assets  → Pictographic SVG (power plant, server, battery icons)
  │   └── Network arcs → Curved polylines from user location to connection endpoints
  │
  └── Interaction:
      ├── Click → onMapClick(lat, lon) → selects nearest station/asset
      ├── Aircraft popup → "Info" button → fetchMetadata(icao24) → shows manufacturer/model
      ├── Aircraft popup → "Track" button → fetchTrack(icao24) → draws flight polyline
      └── Viewport change → debounced sendViewport() → backend culls data
```

### Right Panel Components

**Weather/Climate tabs:**

| Tab | Component | Data Source |
|-----|-----------|-------------|
| Weather | `WeatherPanel.tsx` | useWeatherData (stations, measurements) |
| Stations | `WeatherStationPanel.tsx` | useWeatherData (selected station) |
| Cams | `WebcamPanel.tsx` | Windy API (via IPC proxy) |
| Verify | `DataVerificationPanel.tsx` | useWeatherData (integrity) |
| Ocean | `ClimatePanel.tsx` | useWeatherData (ocean data, SST) |
| Integ | `ClimateIntegrityPanel.tsx` | useWeatherData (4-layer verification) |
| Predict | `PredictionPanel.tsx` | useWeatherData (7-model predictions) |

**Grid tabs:**

| Tab | Component | Data Source |
|-----|-----------|-------------|
| Grid | `AssetList.tsx` | useGridData (assets) |
| Grid Ver | `CrossVerificationPanel.tsx` | useGridData (verification) |
| Energy | `EnergyMixPanel.tsx` | useGridData (energy mix, carbon) |

**Network tabs:**

| Tab | Component | Data Source |
|-----|-----------|-------------|
| Net | `ConnectionList.tsx` | useNetworkData (connections) |
| Health | `NetworkHealth.tsx` | useNetworkData (health, outages) |
| VPN | `VPNPanel.tsx` | useNetworkData (vpn status) |
| Speed | `SpeedTestPanel.tsx` | useNetworkData (speed test) |
| DNS | `DNSTestPanel.tsx` | useNetworkData (dns test) |
| Traffic | `TrafficGraph.tsx` | useNetworkData (traffic graph) |

---

## Data Flow Diagram

```
                    EXTERNAL APIs
                         │
          ┌──────────────┼──────────────────────────────┐
          │              │                              │
          ▼              ▼                              ▼
   NOAA ERDDAP     NOAA SWPC           OpenSky Network    NASA FIRMS
   NDBC/Argo/CO2   Kp/Flares/Storms    Aircraft ADS-B     Wildfires
   METAR/NHC       USGS Earthquakes    AIS Vessels        Blitzortung
          │              │                              │
          └──────────────┼──────────────────────────────┘
                         │
                         ▼
              ┌─────────────────────┐
              │   ClimateMonitor    │
              │                     │
              │  4-Layer Verify:    │
              │  Sensor → DataFlow  │
              │  → Results → Heur   │
              │                     │
              │  Viewport Culling:  │
              │  Only send visible  │
              │  vessels/aircraft   │
              └──────────┬──────────┘
                         │
          ┌──────────────┼──────────────┐
          │              │              │
          ▼              ▼              ▼
   PredictionEngine  GridMonitor   Cross-Domain Hub
   7 models          4-layer verify Weather→Grid
   4-min cycle       10s cycle      Seismic→Grid
                                    SpaceWx→Grid
                                    Weather→Aircraft
          │              │              │
          └──────────────┼──────────────┘
                         │
                         ▼
              ┌─────────────────────┐
              │   IPC Bridge        │
              │   (preload.ts)      │
              │                     │
              │  20+ subscription   │
              │  channels           │
              │  40+ request        │
              │  channels           │
              └──────────┬──────────┘
                         │
          ┌──────────────┼──────────────┐
          │              │              │
          ▼              ▼              ▼
   useWeatherData   useGridData   useNetworkData
   (React hook)     (React hook)  (React hook)
          │              │              │
          └──────────────┼──────────────┘
                         │
                         ▼
                    App.tsx
                         │
          ┌──────────────┼──────────────┐
          │              │              │
          ▼              ▼              ▼
   WeatherMap.tsx   Left Sidebar   Right Panel
   (Leaflet)        (Layers,       (16 tabs:
    10 layers       Stations,      Weather/Grid/
    Hybrid render   Assets)        Network)
```

---

## Performance Architecture

### Viewport-Aware IPC Culling

```
Renderer                          Main Process
   │                                  │
   ├── map.on('moveend') ──────────►  climate:set-viewport
   ├── map.on('zoomend') ──────────►  { n, s, e, w }
   │                                  │
   │                          ClimateMonitor.setViewportBounds()
   │                          ClimateMonitor.cullToViewport()
   │                          ├── vessels: filter to bounds
   │                          ├── aircraft: filter to bounds
   │                          └── wildfires: filter to bounds
   │                                  │
   ◄── climate:integrity ──────────  (only visible items sent)
   │  culled vessels/aircraft
```

### Hybrid Rendering (Canvas + SVG)

```
WeatherMap.tsx rendering decision:
  │
  ├── zoom > 5 (zoomed in)
  │   ├── Vessels: SVG ship icons (max 2000)
  │   ├── Aircraft: SVG plane icons rotated to heading (max 2000)
  │   └── Wildfires: SVG flame icons
  │
  └── zoom ≤ 5 (zoomed out)
      ├── Vessels: Canvas circle markers (max 10000)
      ├── Aircraft: Canvas circle markers (max 10000)
      ├── Wildfires: Canvas circle markers
      └── Aircraft density heatmap (2° grid, count ≥ 10)
```

### Rate Limiting

| Fetcher | Min Interval | Notes |
|---------|-------------|-------|
| AircraftFetcher | 15s | OpenSky: 400/day anon, 4000/day registered |
| WildfireFetcher | 60s | FIRMS: 5000 transactions / 10 min |
| ClimateMonitor | 4 min | Full fetch cycle |
| GridMonitor | 10s | Asset data refresh |
| PredictionEngine | 4 min | Prediction cycle |
| Cross-Domain | 60s | Influence correlation |
| VPN Detection | 30s | VPN status refresh |

---

## File Structure

```
weather-radar/
├── electron/                          # MAIN PROCESS (backend)
│   ├── main.ts                        # Entry point, orchestration, IPC handlers
│   ├── preload.ts                     # IPC bridge (contextBridge)
│   ├── climateMonitor.ts              # Weather/climate orchestrator
│   ├── climateTypes.ts                # Shared types (stations, storms, aircraft, etc.)
│   ├── weatherFetcher.ts              # All fetchers: Weather, Storm, Lightning,
│   │                                  #   Aircraft, Seismic, SpaceWeather, Wildfire
│   ├── dataFetcher.ts                 # ERDDAP fetchers: NDBC, TAO, GTSPP, Argo, CO2
│   ├── vesselFetcher.ts              # AIS vessel fetcher (Axiom Overwatch)
│   ├── httpUtil.ts                    # HTTP utility with timeout handling
│   ├── bathymetryCache.ts            # Ocean depth grid cache
│   ├── regionClassification.ts       # Ocean region classification (ENSO/PDO/NAO)
│   ├── weatherHttpServer.ts          # localhost:7777 API server
│   │
│   ├── predictionEngine.ts           # 7-model prediction orchestrator
│   ├── predictionTypes.ts            # Prediction types
│   ├── oceanAtmosphereCoupler.ts     # Model 1: SST anomalies, teleconnections
│   ├── radarNowcastPredictor.ts      # Model 2: Precipitation nowcast
│   ├── stormTrackPredictor.ts        # Model 3: Cyclone track prediction
│   ├── climateAnomalyPredictor.ts    # Model 4: Climate anomaly detection
│   ├── sensorFailurePredictor.ts     # Model 5: Sensor failure prediction
│   ├── severeWeatherPredictor.ts     # Model 6: Severe weather alerting
│   │
│   ├── sensorVerifier.ts             # Verification Layer 1: Sensor health
│   ├── dataFlowMonitor.ts            # Verification Layer 2: Data flow
│   ├── resultsVerifier.ts            # Verification Layer 3: Cross-verification
│   ├── heuristicWatchdog.ts          # Verification Layer 4: Heuristics
│   │
│   ├── grid/                         # GRID MONITOR
│   │   ├── gridMonitor.ts            # Grid orchestrator
│   │   ├── gridTypes.ts              # Grid types
│   │   ├── gridData.ts               # Asset definitions
│   │   ├── gridDataUtils.ts          # Asset utilities
│   │   ├── dataFetcher.ts            # Grid data fetcher
│   │   ├── assetVerifier.ts          # Grid Layer 1: Asset verification
│   │   ├── dataFlowMonitor.ts        # Grid Layer 2: Data flow
│   │   ├── resultsVerifier.ts        # Grid Layer 3: Cross-verification
│   │   ├── heuristicWatchdog.ts      # Grid Layer 4: Heuristics
│   │   ├── weatherGridInfluence.ts   # Cross-domain: Weather → Grid
│   │   ├── seismicGridInfluence.ts   # Cross-domain: Seismic → Grid
│   │   ├── spaceWeatherGridInfluence.ts # Cross-domain: SpaceWx → Grid
│   │   └── weatherAircraftInfluence.ts   # Cross-domain: Weather → Aircraft
│   │
│   └── network/                      # NETWORK MONITOR
│       ├── networkMonitor.ts         # Network orchestrator
│       ├── networkTypes.ts           # Network types
│       ├── geoip.ts                  # GeoIP service
│       ├── vpnDetector.ts            # VPN detection
│       ├── bandwidthMonitor.ts       # Bandwidth tracking
│       ├── qualityMonitor.ts         # Connection quality
│       ├── faultDetector.ts          # Fault detection
│       ├── speedTest.ts              # Speed testing
│       ├── dnsTest.ts                # DNS testing
│       └── notificationService.ts    # Email/SMS notifications
│
├── src/                              # RENDERER (React frontend)
│   ├── main.tsx                      # React entry point
│   ├── App.tsx                       # Main layout, tab management
│   ├── types.ts                      # Renderer types
│   ├── types/grid.ts                 # Grid renderer types
│   ├── types/network.ts              # Network renderer types
│   ├── types/prediction.ts           # Prediction renderer types
│   │
│   ├── hooks/
│   │   ├── useWeatherData.ts         # Weather/climate/aircraft/seismic/spacewx/wildfire
│   │   ├── useGridData.ts            # Grid data hook
│   │   └── useNetworkData.ts         # Network data hook
│   │
│   ├── api/                          # Direct API calls (renderer-side)
│   │   ├── rainviewer.ts             # Radar tile API
│   │   ├── lightning.ts              # Lightning data
│   │   ├── openmeteo.ts              # OpenMeteo weather
│   │   ├── weatherStations.ts        # Weather station data
│   │   ├── weatherTiles.ts           # Weather tile layers
│   │   ├── webcams.ts                # Webcam data
│   │   ├── climateBridge.ts          # Climate data bridge
│   │   ├── ukWeather.ts              # UK weather API
│   │   └── verification.ts           # Verification API
│   │
│   └── components/
│       ├── WeatherMap.tsx            # Leaflet map (all 10 layers)
│       ├── LayerPanel.tsx            # Layer toggles + altitude filter
│       ├── mapIcons.ts               # SVG icon builders
│       ├── WeatherPanel.tsx          # Weather data panel
│       ├── WeatherStationPanel.tsx   # Station details
│       ├── WebcamPanel.tsx           # Webcam viewer
│       ├── ClimatePanel.tsx          # Ocean/climate data
│       ├── ClimateGraph.tsx          # Climate graphs
│       ├── ClimateIntegrityPanel.tsx # 4-layer integrity
│       ├── DataVerificationPanel.tsx # Data verification
│       ├── PredictionPanel.tsx       # 7-model predictions
│       ├── AlertPanel.tsx            # Climate alerts
│       ├── StatsBar.tsx              # Stats bar
│       ├── TimeControl.tsx           # Radar time controls
│       ├── LocationSearch.tsx        # Location search
│       ├── AssetDetailPanel.tsx      # Grid asset details
│       │
│       ├── grid/                     # Grid UI panels
│       │   ├── AssetList.tsx
│       │   ├── AlertPanel.tsx
│       │   ├── CrossVerificationPanel.tsx
│       │   ├── DataFlowPanel.tsx
│       │   ├── EnergyMixPanel.tsx
│       │   ├── IntegrityDashboard.tsx
│       │   └── SensorHealthPanel.tsx
│       │
│       └── network/                  # Network UI panels
│           ├── ConnectionList.tsx
│           ├── NetworkHealth.tsx
│           ├── VPNPanel.tsx
│           ├── SpeedTestPanel.tsx
│           ├── DNSTestPanel.tsx
│           ├── BandwidthPanel.tsx
│           ├── TrafficGraph.tsx
│           ├── OutageHistory.tsx
│           ├── AlertPanel.tsx
│           ├── StatsBar.tsx
│           ├── SettingsPanel.tsx
│           └── ExportPanel.tsx
│
├── build/                            # Build assets
│   ├── entitlements.mac.plist        # macOS entitlements
│   ├── Info.plist                    # macOS Info.plist
│   └── mac-post-install.sh           # macOS Gatekeeper bypass script
│
└── package.json                      # App config + electron-builder
```

---

## External Data Sources

| Source | API | Fetcher | Auth | Interval |
|--------|-----|---------|------|----------|
| NDBC Buoys | NOAA ERDDAP | ErddapFetcher.fetchNDBC | None | 4 min |
| Argo Floats | NOAA AOML ERDDAP | ErddapFetcher.fetchArgo | None | 4 min |
| METAR | AviationWeather.gov | WeatherFetcher.fetchNWS | None | 4 min |
| TAO/Pirata | NOAA ERDDAP | ErddapFetcher.fetchTAO | None | 4 min |
| GTSPP | NOAA ERDDAP | ErddapFetcher.fetchGTSPP | None | 4 min |
| CO2 Moorings | PMEL ERDDAP | ErddapFetcher.fetchCO2 | None | 4 min |
| NHC Storms | NHC RSS | StormFetcher.fetchActiveStorms | None | 4 min |
| NWS Alerts | api.weather.gov | StormFetcher (NWS) | None | 4 min |
| Lightning | Blitzortung WebSocket | LightningFetcher | None | Real-time |
| Radar/Sat | RainViewer | Renderer (direct) | None | On-demand |
| Webcams | Windy API v3 | IPC proxy | API Key | On-demand |
| Vessels | Axiom Overwatch | VesselFetcher | None | 4 min |
| Aircraft | OpenSky REST | AircraftFetcher | Optional | 15s min |
| Earthquakes | USGS GeoJSON | SeismicFetcher | None | 4 min |
| Space Wx | NOAA SWPC | SpaceWeatherFetcher | None | 4 min |
| Wildfires | NASA FIRMS | WildfireFetcher | MAP_KEY | 60s min |
