# WeatherRadar V3 — Unified Global Monitoring Platform

A real-time, multi-domain situational awareness desktop application built with Electron, React, TypeScript, and Leaflet. WeatherRadar V3 aggregates data from **7 monitoring domains** with **4 cross-domain influence paths** into a single "god's eye view" map interface.

## Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│                    Electron Main Process                         │
│  ┌──────────┐  ┌──────────┐  ┌──────────┐  ┌──────────┐        │
│  │ Climate  │  │   Grid   │  │ Network  │  │ Aircraft │        │
│  │ Monitor  │  │ Monitor  │  │ Monitor  │  │ Fetcher  │        │
│  └────┬─────┘  └────┬─────┘  └────┬─────┘  └────┬─────┘        │
│       │              │              │              │              │
│       │    ┌─────────┴──────────┐   │              │              │
│       │    │ Cross-Domain Hub   │   │              │              │
│       │    │ Weather→Grid       │   │              │              │
│       │    │ Seismic→Grid       │   │              │              │
│       │    │ SpaceWx→Grid       │   │              │              │
│       │    │ Weather→Aircraft   │   │              │              │
│       │    └────────────────────┘   │              │              │
│       │              │              │              │              │
│  ┌────┴──────────────┴──────────────┴──────────────┴─────┐       │
│  │              IPC Bridge (preload.ts)                   │       │
│  └───────────────────────┬───────────────────────────────┘       │
└──────────────────────────┼──────────────────────────────────────┘
                           │
┌──────────────────────────┴──────────────────────────────────────┐
│                    React Renderer (Vite)                         │
│  ┌──────────┐  ┌──────────┐  ┌──────────┐  ┌──────────┐        │
│  │  Weather │  │   Grid   │  │  Network │  │ Aircraft │        │
│  │   Map    │  │  Panels  │  │  Panels  │  │  Layer   │        │
│  └──────────┘  └──────────┘  └──────────┘  └──────────┘        │
│  ┌──────────┐  ┌──────────┐  ┌──────────┐  ┌──────────┐        │
│  │ Seismic  │  │ Wildfire │  │ Space Wx │  │ Predict  │        │
│  │  Layer   │  │  Layer   │  │  Layer   │  │  Engine  │        │
│  └──────────┘  └──────────┘  └──────────┘  └──────────┘        │
└─────────────────────────────────────────────────────────────────┘
```

## Monitoring Domains

### 1. Weather & Climate (Original)
- **NDBC Buoys** — 700+ ocean weather stations (water temp, wave height, wind, pressure)
- **Argo Floats** — 4,000+ ocean profiling floats (temperature, salinity, depth profiles)
- **METAR Stations** — 250+ global land weather stations
- **NHC + NWS** — Active tropical cyclone tracks and severe weather alerts
- **Blitzortung** — Live lightning detection via WebSocket
- **RainViewer** — Animated radar and satellite imagery
- **Windy Webcams** — Live webcam streams worldwide
- **AIS Vessels** — 10,000+ real-time vessel positions from Axiom Overwatch
- **CO2 Moorings** — 16 ocean carbon monitoring stations

### 2. Power Grid (Grid Monitor)
- Power plants, substations, transformers, data centers, AI centers
- Renewable farms (solar/wind), battery storage facilities
- Grid interconnect visualization with power flow
- 4-layer verification system (asset/dataFlow/results/heuristic)
- Energy mix analysis, carbon impact, compute spotlight

### 3. Network (Network Monitor)
- Active TCP/UDP connection monitoring with GeoIP lookups
- Network connection arcs on the map (toggle "Net Connections")
- VPN detection and verification
- Network health, outage history, fault detection
- Speed test, DNS test, bandwidth/traffic monitoring
- Quality monitoring with traceroute

### 4. Aircraft (ADS-B via OpenSky Network)
- 12,000+ real-time aircraft state vectors
- Color-coded by altitude (blue >30k ft, cyan 15-30k, yellow 5-15k, orange <5k, green ground)
- Hybrid rendering: canvas dots when zoomed out, SVG plane icons rotated to heading when zoomed in
- On-demand aircraft metadata (manufacturer, model, registration, operator) — cached in backend
- On-demand flight tracks (trajectory polylines)
- Altitude filtering UI (filter by altitude bands)
- Airspace density heatmap (congestion visualization)
- Viewport-aware bounding box API queries (reduces payload + API credits)

### 5. Seismic (USGS Earthquake API)
- Real-time earthquakes M≥2.5 from past 24 hours
- Color-coded by magnitude with dashed rings for M≥5
- Tsunami warning flags
- USGS detail page links
- Modified Mercalli Intensity (MMI) and alert levels

### 6. Space Weather (NOAA SWPC)
- Planetary K-index (Kp) — geomagnetic activity
- Solar flares (M/X class) from GOES X-ray flux
- Geomagnetic storm alerts (G1-G5 scale)
- Solar wind speed and density (ACE/DSCOVR)

### 7. Wildfire (NASA FIRMS)
- Active fire detections from VIIRS satellite
- Color-coded by brightness temperature
- Fire Radiative Power (FRP) in megawatts
- Confidence levels and day/night acquisition
- Flame icons when zoomed in, dots when zoomed out

## Cross-Domain Influence

The platform's unique capability — correlating events across domains to generate predictive alerts:

| Source | Target | Trigger | Alert |
|--------|--------|---------|-------|
| Weather | Grid | Storm/lightning near assets | Generation disruption, infrastructure damage, power outage risk |
| Weather | Aircraft | Storm/lightning near flight path | Turbulence, convective risk, icing warnings |
| Seismic | Grid | Earthquake near infrastructure | Transformer damage, turbine damage, tsunami risk, cooling failure |
| Space Wx | Grid | Geomagnetic storm (Kp≥5) | GIC-induced transformer damage, voltage instability, GPS timing errors |
| Space Wx | Grid | Solar flare (M/X class) | HF radio blackout, GPS degradation for data centers |

## Unified Global Prediction Network

Seven interconnected models running on a 4-minute cycle:

1. **Ocean-Atmosphere Coupling** — Regional SST anomalies, teleconnection patterns (ENSO, PDO, NAO)
2. **Radar Nowcast** — Precipitation movement extrapolation (30-60 min)
3. **Storm Track Prediction** — Tropical cyclone tracks up to 120h ahead
4. **Climate Anomaly Detection** — Per-station z-score analysis with trend extrapolation
5. **Sensor Failure Prediction** — Station failure probability from data quality metrics
6. **Severe Weather Alerting** — Fuses lightning, pressure, wind, storm, SST data into spatial alerts
7. **Precipitation Forecasting** — Moisture flux + pressure + SST + radar fusion (1h, 3h, 6h)

## Map Visualization

- Animated radar/satellite overlays with time controls
- Storm track prediction cones with confidence intervals
- SST anomaly heatmap
- Bathymetry grid overlay
- Pictographic SVG markers for all asset types (buoys, ships, planes, power plants, etc.)
- Hybrid rendering (canvas dots when zoomed out, SVG icons when zoomed in) for performance
- Network connection arcs with GeoIP routing
- Aircraft flight tracks (on-demand polylines)
- Earthquake markers with magnitude-scaled circles
- Wildfire flame icons with brightness color-coding
- Airspace density heatmap
- Finer zoom steps (0.25 snap, 0.5 delta) for smooth navigation
- Viewport-aware backend culling (only sends visible data over IPC)

## Right Panel — 16 Tabs (2 rows of 8)

**Row 1 (Weather/Climate):** Weather, Stations, Cams, Verify, Ocean, Integ, Predict, Grid
**Row 2 (Grid/Network):** Grid Ver, Energy, Net, Health, VPN, Speed, DNS, Traffic

## Performance Optimizations

- **Viewport culling**: Backend filters vessels/aircraft to current map bounds before IPC transfer
- **Bounding box API**: OpenSky queries use viewport bounds to reduce fetch payload
- **Hybrid rendering**: Canvas markers for 10k+ items when zoomed out, SVG icons when zoomed in
- **Metadata caching**: Aircraft metadata cached permanently per session in backend
- **Rate limiting**: OpenSky 15s minimum interval, FIRMS 60s minimum interval
- **Debounced viewport reporting**: 500ms debounce on map pan/zoom before sending bounds to backend

## Tech Stack

- **Electron** — Desktop app framework, main process runs all monitors
- **React + TypeScript** — Renderer UI with Vite hot reload
- **Leaflet** — Interactive map with custom SVG markers
- **Tailwind CSS** — Cyber-themed dark UI
- **Node.js** — Backend data fetching, WebSocket connections, IPC

## Data Source APIs

| Source | API | Auth | Rate Limit |
|--------|-----|------|------------|
| NDBC Buoys | NOAA ERDDAP | None | None |
| Argo Floats | NOAA AOML ERDDAP | None | None |
| METAR | AviationWeather.gov | None | None |
| NHC Storms | NHC RSS | None | None |
| NWS Alerts | api.weather.gov | None | None |
| Lightning | Blitzortung WebSocket | None | None |
| Radar/Satellite | RainViewer | None | None |
| Webcams | Windy API v3 | API Key | Fair use |
| Vessels | Axiom Overwatch | None | None |
| Aircraft | OpenSky Network REST | Optional | 400/day anon, 4000/day registered |
| Earthquakes | USGS GeoJSON | None | None |
| Space Weather | NOAA SWPC | None | None |
| Wildfires | NASA FIRMS | MAP_KEY | Fair use |

## Getting Started

```bash
# Install dependencies
npm install

# Run in development mode
npm run dev

# Build for production
npm run build

# Build Electron app
npm run build:electron
```

## Project Structure

```
weather-radar/
├── electron/                    # Main process (backend)
│   ├── climateMonitor.ts        # Weather/climate data orchestration
│   ├── climateTypes.ts          # Shared types (stations, storms, aircraft, etc.)
│   ├── weatherFetcher.ts        # All weather/aircraft/seismic/spacewx/wildfire fetchers
│   ├── predictionEngine.ts      # 7-model prediction network
│   ├── main.ts                  # Electron main entry, IPC handlers
│   ├── preload.ts               # IPC bridge to renderer
│   ├── grid/                    # Grid monitor + cross-domain influence
│   │   ├── gridMonitor.ts
│   │   ├── gridTypes.ts
│   │   ├── weatherGridInfluence.ts    # Weather → Grid alerts
│   │   ├── seismicGridInfluence.ts    # Seismic → Grid alerts
│   │   ├── spaceWeatherGridInfluence.ts # Space Wx → Grid alerts
│   │   └── weatherAircraftInfluence.ts  # Weather → Aircraft alerts
│   └── network/                 # Network monitor
│       ├── networkMonitor.ts
│       ├── networkTypes.ts
│       ├── bandwidthMonitor.ts
│       ├── dnsTest.ts
│       ├── faultDetector.ts
│       ├── geoip.ts
│       ├── qualityMonitor.ts
│       ├── speedTest.ts
│       └── vpnDetector.ts
├── src/                         # Renderer (React frontend)
│   ├── App.tsx                  # Main app, tab management, layout
│   ├── components/
│   │   ├── WeatherMap.tsx       # Leaflet map with all layers
│   │   ├── LayerPanel.tsx       # Layer toggles + altitude filter
│   │   ├── mapIcons.ts          # SVG icon builders for map markers
│   │   ├── grid/                # Grid UI panels
│   │   └── network/             # Network UI panels
│   ├── hooks/
│   │   ├── useWeatherData.ts    # Weather/aircraft/seismic/spacewx/wildfire data
│   │   ├── useGridData.ts       # Grid data
│   │   └── useNetworkData.ts    # Network data
│   └── types.ts                 # Renderer-side types
└── package.json
```

## macOS Installation (Gatekeeper Bypass)

macOS Tahoe 26.3+ has stricter Gatekeeper policies that flag unsigned Electron apps as "damaged" or malware. This app uses **ad-hoc signing** (no Apple Developer ID required) with proper entitlements. Here's how to install it:

### Method 1: One-liner (recommended)
After mounting the DMG, drag WeatherRadar to Applications, then run in Terminal:
```bash
xattr -cr /Applications/WeatherRadar.app
```
This clears the quarantine attribute that triggers Gatekeeper. The app will then open normally.

### Method 2: Right-click open
1. Drag WeatherRadar to Applications
2. Right-click (or Control-click) the app icon
3. Select "Open" from the context menu
4. Click "Open" in the security dialog
5. The app will be trusted permanently after this

### Method 3: System Settings
1. Try to open the app (it will show a security warning)
2. Go to System Settings > Privacy & Security
3. Scroll down to the "Security" section
4. Click "Open Anyway" next to the WeatherRadar warning

### Why this happens
Electron apps load unsigned native libraries (V8, Chromium frameworks) which macOS Gatekeeper flags. The app includes:
- **`entitlements.mac.plist`** — Proper entitlements for JIT, unsigned memory, library validation bypass, network access
- **`Info.plist`** — App Transport Security exceptions for HTTP weather APIs (NOAA, NASA, etc.)
- **`mac-post-install.sh`** — Post-install script that clears quarantine and re-signs ad-hoc

The app is **not malware** — it's an open-source weather monitoring tool. The Gatekeeper warning is a false positive caused by the lack of a paid Apple Developer ID ($99/year). All source code is available for inspection.

### Building for macOS from source
```bash
npm run build
npm run dist:mac
```
This produces a DMG in `dist/` with ad-hoc signing and proper entitlements. Users still need to run `xattr -cr` after installing.

## License

This project is for research and educational purposes. Data sources are used under their respective terms of service.
