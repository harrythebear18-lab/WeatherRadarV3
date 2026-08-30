# WeatherRadar V3 — Full System Architecture & Pipeline

This document covers the complete external architecture: the build pipeline, deployment targets, external consumers, data sourcing ecosystem, and how WeatherRadar V3 fits into the broader operational environment.

For the internal application architecture (modules, IPC channels, rendering pipeline), see [ARCHITECTURE.md](./ARCHITECTURE.md).

---

## System Context

```
                    EXTERNAL WORLD
                         │
    ┌────────────────────┼────────────────────────┐
    │                    │                        │
    ▼                    ▼                        ▼
GOVERNMENT APIs     CROWDSOURCED APIs      EXTERNAL CONSUMERS
(NOAA, USGS,        (OpenSky, Blitzortung,  (HyperForge Engine,
 NASA, NWS)          Axiom Overwatch)        other apps via
    │                    │                   localhost:7777)
    │                    │                        │
    └────────┬───────────┘                        │
             │                                    │
             ▼                                    │
    ┌─────────────────────┐                       │
    │  WeatherRadar V3    │──── localhost:7777 ───┘
    │  (Electron Desktop) │
    │                     │
    │  7 Monitoring Domains│
    │  4 Cross-Domain Paths│
    │  7 Prediction Models │
    │                     │
    │  Output:             │
    │  • Map visualization │
    │  • Alert panels      │
    │  • Prediction feeds  │
    │  • HTTP API          │
    │  • Export (CSV/JSON) │
    └──────────┬──────────┘
               │
    ┌──────────┼──────────┐
    │          │          │
    ▼          ▼          ▼
  Windows    macOS     Linux
  (.exe)    (.dmg)   (.AppImage)
    │          │          │
    │     MacBook Pro M1  │
    │     (Gatekeeper     │
    │      bypass needed) │
    │                     │
    └──────────┬──────────┘
               │
               ▼
         USB PORTABLE
         (dist-portable/)
         No install needed
         (requires Node.js)
```

---

## Build Pipeline

### Development Workflow

```
npm run dev
  │
  ├── concurrently -k (runs in parallel)
  │   │
  │   ├── [0] vite                          → Vite dev server on :5173
  │   │       ├── Hot Module Replacement (HMR)
  │   │       ├── React Fast Refresh
  │   │       └── Source maps + error overlay
  │   │
  │   └── [1] wait-on tcp:5173 &&           → Wait for Vite to be ready
  │           npm run build:electron &&      → Compile TypeScript → CommonJS
  │           node electron/launch.cjs       → Spawn Electron pointing to :5173
  │
  └── Result: Electron window loads http://localhost:5173
              with DevTools open (detached mode)
```

### Build: Electron Main Process

```
npm run build:electron
  │
  ├── tsc -p electron/tsconfig.json
  │   ├── Input:  electron/**/*.ts (45 TypeScript files)
  │   ├── Output: dist-electron/electron/**/*.js
  │   ├── Target: ES2020
  │   ├── Module: CommonJS (required by Electron)
  │   └── SourceMap: true
  │
  └── node electron/post-build.cjs
      ├── Step 1: Recursively rename .js → .cjs
      │   (Electron needs .cjs because package.json has "type": "module")
      │
      ├── Step 2: Collect all local module names with paths
      │   (builds a map of moduleName → relative path)
      │
      └── Step 3: Patch require() paths in all .cjs files
          (replace require("./module") → require("./module.cjs"))
```

### Build: React Renderer

```
npm run build:renderer
  │
  └── vite build
      ├── Input:  src/main.tsx (entry point)
      ├── Output: dist-renderer/
      │   ├── index.html
      │   ├── assets/*.js (bundled + minified)
      │   ├── assets/*.css (Tailwind + custom)
      │   └── assets/*.{png,svg,ico} (icons)
      ├── Base path: ./ (relative, for file:// loading)
      └── Plugins: @vitejs/plugin-react
```

### Full Build

```
npm run build
  ├── npm run build:renderer  → dist-renderer/
  └── npm run build:electron  → dist-electron/
```

### Distribution Builds

```
npm run dist          → Build + electron-builder (all platforms)
npm run dist:win      → Build + electron-builder --win
npm run dist:mac      → Build + electron-builder --mac
npm run dist:linux    → Build + electron-builder --linux
```

**electron-builder configuration** (from package.json):

```
electron-builder
  ├── App ID: com.weatherradar.tracker
  ├── Product Name: WeatherRadar Tracker
  ├── Output: dist-app/
  ├── Files included:
  │   ├── dist-electron/**/*   (compiled backend)
  │   ├── dist-renderer/**/*   (compiled frontend)
  │   └── package.json         (app metadata)
  │
  ├── Windows:
  │   ├── Target: NSIS installer (.exe)
  │   ├── Icon: build/icon.ico
  │   ├── One-click: false
  │   └── Allow custom install directory
  │
  ├── macOS:
  │   ├── Target: DMG
  │   ├── Icon: build/icon.icns
  │   ├── Sign: "-" (ad-hoc, no Apple Developer ID)
  │   ├── Hardened Runtime: true
  │   ├── Gatekeeper Assess: false
  │   ├── Entitlements: build/entitlements.mac.plist
  │   ├── Extend Info: build/Info.plist (ATS exceptions)
  │   └── Extra Resources: build/mac-post-install.sh
  │
  └── Linux:
      ├── Target: AppImage
      └── Icon: build/icon.png
```

### Portable / USB Deployment

```
npm run stage
  │
  ├── scripts/stage-portable.cjs
  │
  ├── Step 1: Build renderer (vite build)
  ├── Step 2: Build electron (tsc + post-build)
  ├── Step 3: Copy dist-renderer/ → dist-portable/
  ├── Step 4: Copy dist-electron/ → dist-portable/
  ├── Step 5: Copy package.json → dist-portable/
  ├── Step 6: Copy node_modules/ → dist-portable/
  │   (includes electron binary + all deps)
  ├── Step 7: Create launch.bat (Windows) / launch.sh (Mac/Linux)
  ├── Step 8: Write VERSION.json (version, platform, timestamp)
  └── Step 9: Write README.txt (quick start instructions)
      │
      └── Result: dist-portable/ — self-contained folder
          Copy to USB → run launch.bat/launch.sh on any machine
          (requires Node.js installed on target)
```

---

## Runtime Process Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                    ELECTRON APP PROCESS                     │
│                                                             │
│  ┌───────────────────────────────────────────────────────┐  │
│  │                  MAIN PROCESS (Node.js)                │  │
│  │                                                       │  │
│  │  • ClimateMonitor (fetches + verifies + predicts)     │  │
│  │  • GridMonitor (fetches + verifies grid assets)       │  │
│  │  • NetworkMonitor (system network monitoring)         │  │
│  │  • PredictionEngine (7-model prediction cycle)        │  │
│  │  • Cross-Domain Hub (60s correlation timer)           │  │
│  │  • WeatherHttpServer (localhost:7777)                 │  │
│  │  • IPC Handlers (40+ channels)                        │  │
│  │                                                       │  │
│  │  Network Access:                                      │  │
│  │  ├── HTTPS to NOAA, USGS, NASA, NWS, OpenSky...      │  │
│  │  ├── WSS to Blitzortung lightning (real-time)        │  │
│  │  ├── HTTP to localhost:7777 (WeatherHttpServer)      │  │
│  │  └── HTTP to Windy API (webcam proxy)                │  │
│  │                                                       │  │
│  │  File System:                                         │  │
│  │  └── Reads .env (FIRMS_MAP_KEY, etc.)                │  │
│  └──────────────────────────┬────────────────────────────┘  │
│                             │                               │
│                    contextBridge (preload.ts)                │
│                    contextIsolation: true                    │
│                    nodeIntegration: false                    │
│                             │                               │
│  ┌──────────────────────────┴────────────────────────────┐  │
│  │              RENDERER PROCESS (Chromium)               │  │
│  │                                                       │  │
│  │  • React 18 + TypeScript                              │  │
│  │  • Leaflet map (WebGL canvas + SVG + DOM)             │  │
│  │  • Tailwind CSS (cyber dark theme)                    │  │
│  │  • Lucide icons                                       │  │
│  │                                                       │  │
│  │  Network Access (renderer-side):                      │  │
│  │  ├── RainViewer radar tiles (direct HTTPS)           │  │
│  │  ├── Windy webcams (via IPC proxy to main)           │  │
│  │  └── All other data via IPC from main process         │  │
│  │                                                       │  │
│  │  CSP Policy:                                          │  │
│  │  ├── script-src: 'self' 'unsafe-inline' 'unsafe-eval' │  │
│  │  ├── style-src: 'self' 'unsafe-inline' https:         │  │
│  │  ├── img-src: 'self' data: https:                     │  │
│  │  ├── connect-src: 'self' https: wss://*.blitzortung   │  │
│  │  └── frame-src: https:                                │  │
│  └───────────────────────────────────────────────────────┘  │
└─────────────────────────────────────────────────────────────┘
```

---

## External API Ecosystem

### Government / Scientific APIs (Free, No Auth)

```
NOAA (National Oceanic and Atmospheric Administration)
  ├── ERDDAP (coastwatch.pfeg.noaa.gov)
  │   ├── NDBC Buoys — 700+ ocean weather stations
  │   ├── TAO/Pirata — Tropical Pacific buoy array
  │   ├── GTSPP — Global SST
  │   └── Argo — 4000+ profiling floats
  │
  ├── PMEL — CO2 mooring network (16 stations)
  │
  ├── SWPC (services.swpc.noaa.gov)
  │   ├── Planetary K-index (geomagnetic activity)
  │   ├── GOES X-ray flux (solar flare classification)
  │   ├── Alerts feed (geomagnetic storms, flare summaries)
  │   └── Geospace propagated solar wind (speed, density)
  │
  └── NWS (api.weather.gov)
      └── Active alerts (severe weather warnings)

USGS (earthquake.usgs.gov)
  └── GeoJSON Feed — earthquakes M≥2.5, past 24h

NASA (firms.modaps.eosdis.nasa.gov)
  └── FIRMS API — active fire detections (VIIRS/MODIS)
      └── Requires free MAP_KEY (DEMO_KEY is rate-limited)

AviationWeather.gov
  └── METAR — 250+ global aviation weather stations
```

### Crowdsourced / Community APIs

```
OpenSky Network (opensky-network.org)
  ├── State Vectors API — real-time aircraft positions (12k+)
  ├── Metadata API — aircraft manufacturer, model, registration
  ├── Track API — flight trajectory waypoints
  └── Rate limits: 400/day anonymous, 4000/day registered

Blitzortung.org
  └── WebSocket (ws1/ws7/ws8.blitzortung.org)
      └── Real-time lightning strikes (global coverage)

Axiom Overwatch
  └── AIS vessel positions — 60k+ raw, 10k+ filtered (stationary excluded)

NHC (nhc.noaa.gov)
  └── RSS feed — active tropical cyclones (Atlantic/East Pacific)

RainViewer (api.rainviewer.com)
  └── Radar/satellite tile tiles — global precipitation, IR satellite
      └── Accessed directly from renderer (no backend proxy needed)

Windy (windy.com)
  └── Webcam API v3 — live webcam streams worldwide
      └── Proxied through main process (CORS bypass + API key)
```

### Data Flow from External APIs

```
                    ┌─────────────────┐
                    │  GOVERNMENT     │
                    │  APIs           │
                    │  (NOAA, USGS,   │
                    │   NASA, NWS)    │
                    └────────┬────────┘
                             │
                             │ HTTPS / WSS
                             │
                    ┌────────▼────────┐
                    │  CROWDSOURCED   │
                    │  APIs           │
                    │  (OpenSky,      │
                    │   Blitzortung,  │
                    │   Axiom, NHC)   │
                    └────────┬────────┘
                             │
                             │ Rate Limited:
                             │ • OpenSky: 15s min
                             │ • FIRMS: 60s min
                             │ • ClimateMonitor: 4 min cycle
                             │ • Blitzortung: real-time WSS
                             │
                    ┌────────▼────────┐
                    │  WeatherRadar   │
                    │  Main Process   │
                    │                 │
                    │  Fetch → Cache  │
                    │  → Verify →     │
                    │  Cull → IPC     │
                    └────────┬────────┘
                             │
                             │ IPC (contextBridge)
                             │ Viewport-culled payload
                             │
                    ┌────────▼────────┐
                    │  React Renderer │
                    │                 │
                    │  State → Render │
                    │  → User sees    │
                    └─────────────────┘
```

---

## External Consumer API (localhost:7777)

WeatherRadar V3 exposes its data to other local applications via a read-only HTTP server:

```
WeatherHttpServer (localhost:7777)
  │
  ├── GET /weather         → Global weather snapshot
  │   ├── All stations + measurements + stats
  │   ├── Storms, lightning, vessels, aircraft
  │   ├── Earthquakes, space weather, wildfires
  │   └── JSON response
  │
  ├── GET /weather/grid    → Regional grid of measurements
  │   └── Query param: ?lat=X&lon=Y&radius=Z
  │
  ├── GET /storms          → Active storm tracks
  ├── GET /lightning       → Recent strikes (last 5 min)
  ├── GET /wildfires       → Active fire detections
  ├── GET /space_weather   → Kp index, solar wind, flares
  ├── GET /seismic         → Recent earthquakes
  │
  ├── GET /health          → { status: "ok", timestamp: ... }
  │
  └── Security:
      ├── Bound to 127.0.0.1 only (no external access)
      ├── GET requests only (no POST/PUT/DELETE)
      ├── CORS: Access-Control-Allow-Origin: *
      └── No authentication (localhost trust model)
```

**Known consumer: HyperForge Engine**
- Connects via `weather_bridge.exe`
- Polls `/weather` endpoint for real-time data
- Uses weather data for AI/ML pipeline correlation

---

## Cross-Domain Influence Pipeline

This is the unique value of WeatherRadar V3 — correlating events across 7 independent monitoring domains:

```
    DOMAIN A (Source)              DOMAIN B (Target)           OUTPUT
    ─────────────────              ─────────────────           ──────

    Weather/Climate  ──────────►   Power Grid Assets    →   Grid alerts
    (storms, lightning)            (plants, substations)     "Storm near plant:
                                                            generation disruption risk"

    Weather/Climate  ──────────►   Aircraft              →   Aircraft alerts
    (storms, lightning)            (12k+ ADS-B tracks)       "Turbulence risk
                                                            near flight path"

    Seismic          ──────────►   Power Grid Assets    →   Grid alerts
    (earthquakes M≥4)              (plants, substations)     "M6.2 quake near
                                                            transformer: damage risk"

    Space Weather    ──────────►   Power Grid Assets    →   Grid alerts
    (Kp≥5, solar flares)           (transformers, DCs)       "G2 geomagnetic storm:
                                                            GIC transformer damage"
```

**Pipeline timing:**
```
Every 60 seconds:
  1. Pull latest data from ClimateMonitor (storms, lightning, earthquakes, spaceWx, aircraft)
  2. Pull latest assets from GridMonitor (power plants, substations, data centers)
  3. Run 4 influence generators in parallel
  4. Emit alerts to GridMonitor (→ grid:alert IPC) and renderer (→ aircraft:weather-alerts IPC)
```

---

## Prediction Pipeline

7 models running on a 4-minute cycle, fed by ClimateMonitor data:

```
ClimateMonitor.fetchAll()
  │
  ├── Station data (NDBC, Argo, METAR, CO2, TAO, GTSPP)
  ├── Supplementary data (storms, lightning, vessels, aircraft, seismic, spaceWx, wildfires)
  ├── 4-layer verification results (sensor, dataFlow, results, heuristic)
  │
  └── predictionEngine.updateClimateData()
      │
      └── predictionEngine.runPredictions()
          │
          ├── 1. OceanAtmosphereCoupler
          │   ├── Input: SST measurements, station locations
          │   ├── Process: Regional SST anomaly computation
          │   ├── Output: Teleconnection patterns (ENSO, PDO, NAO)
          │   └── Result: "PDO positive phase — North Pacific SST anomalies"
          │
          ├── 2. RadarNowcastPredictor
          │   ├── Input: RainViewer radar frames
          │   ├── Process: Motion vector analysis between frames
          │   ├── Output: Precipitation movement (30-60 min)
          │   └── Result: "Rain cell moving NE at 25 km/h"
          │
          ├── 3. StormTrackPredictor
          │   ├── Input: Active storm positions, environmental steering
          │   ├── Process: Inertial persistence + steering flow + ocean heat
          │   ├── Output: Track prediction up to 120h
          │   └── Result: "Tropical Storm X: 120h track cone"
          │
          ├── 4. ClimateAnomalyPredictor
          │   ├── Input: Per-station measurements, rolling baselines
          │   ├── Process: Z-score analysis + linear trend extrapolation
          │   ├── Output: Anomaly detection (24h ahead)
          │   └── Result: "Station Y: 3.2σ SST anomaly detected"
          │
          ├── 5. SensorFailurePredictor
          │   ├── Input: Station status history, data quality metrics
          │   ├── Process: Failure probability modeling
          │   ├── Output: At-risk station list
          │   └── Result: "4634 stations at risk of failure"
          │
          ├── 6. SevereWeatherPredictor
          │   ├── Input: Lightning density, pressure gradients, wind, storms, SST
          │   ├── Process: Multi-factor fusion + spatial alerting
          │   ├── Output: Severe weather alerts + global risk %
          │   └── Result: "7 alerts, global risk: 21%"
          │
          └── 7. PrecipitationPredictor
              ├── Input: Moisture flux, pressure tendencies, SST, radar nowcast
              ├── Process: Multi-source fusion
              ├── Output: Precipitation forecast (1h, 3h, 6h)
              └── Result: "141 cells, max 5.7 mm/h"
              │
              └── → prediction:update (IPC → renderer)
```

---

## Verification Pipeline (4-Layer)

Both ClimateMonitor and GridMonitor run independent 4-layer verification:

```
Raw Data
  │
  ├── Layer 1: SENSOR / ASSET VERIFICATION
  │   ├── Per-station / per-asset health check
  │   ├── Stale data detection (configurable threshold per source)
  │   ├── Out-of-range value detection
  │   ├── Stuck sensor detection (no variation over time)
  │   └── Output: SensorHealth map (stationId → health status)
  │
  ├── Layer 2: DATA FLOW MONITOR
  │   ├── Fetch latency tracking
  │   ├── Payload size monitoring
  │   ├── Expected vs actual interval comparison
  │   ├── Source availability tracking
  │   └── Output: DataFlowHealth[] (per source)
  │
  ├── Layer 3: RESULTS CROSS-VERIFICATION
  │   ├── Cross-source comparison (e.g. NDBC vs Argo in same region)
  │   ├── Regional consistency check
  │   ├── Statistical outlier detection
  │   ├── Cross-domain correlation
  │   └── Output: CrossVerification[] (per station pair)
  │
  ├── Layer 4: HEURISTIC WATCHDOG
  │   ├── Pattern anomaly detection
  │   ├── Cluster outlier detection
  │   ├── Regional anomaly detection
  │   ├── Temporal pattern analysis
  │   └── Output: Alerts for anomalous patterns
  │
  └── INTEGRITY SUMMARY
      ├── Overall integrity score (0-100)
      ├── Sensors verified / warning / failed counts
      ├── Data flow health summary
      └── → climate:integrity / grid:integrity (IPC → renderer)
```

---

## Deployment Targets

### 1. Development (npm run dev)

```
Developer Machine
  ├── Vite Dev Server (:5173) — HMR, React Fast Refresh
  ├── Electron (loads http://localhost:5173)
  ├── DevTools open (detached)
  ├── Backend compiles on save (tsc + post-build)
  └── Live data from all APIs
```

### 2. Platform Installer (npm run dist:{win,mac,linux})

```
Target Machine (no Node.js needed)
  │
  ├── Windows: NSIS installer (.exe)
  │   ├── One-click: false (custom install path)
  │   ├── Creates desktop shortcut
  │   └── Output: dist-app/WeatherRadar Setup x.x.x.exe
  │
  ├── macOS: DMG disk image
  │   ├── Ad-hoc signed (no Apple Developer ID)
  │   ├── Hardened Runtime enabled
  │   ├── Entitlements: JIT, unsigned memory, library validation bypass
  │   ├── ATS exceptions for HTTP weather APIs
  │   ├── Post-install: xattr -cr (Gatekeeper bypass)
  │   ├── Works on MacBook Pro M1 (Apple Silicon)
  │   └── Output: dist-app/WeatherRadar-x.x.x.dmg
  │
  └── Linux: AppImage
      └── Output: dist-app/WeatherRadar-x.x.x.AppImage
```

### 3. USB Portable (npm run stage)

```
USB Drive (requires Node.js on target)
  │
  ├── dist-portable/
  │   ├── dist-renderer/     (compiled React app)
  │   ├── dist-electron/     (compiled Electron backend)
  │   ├── node_modules/      (electron binary + all deps)
  │   ├── package.json       (app metadata)
  │   ├── launch.bat         (Windows launcher)
  │   ├── launch.sh          (Mac/Linux launcher)
  │   ├── VERSION.json       (build metadata)
  │   └── README.txt         (quick start)
  │
  └── Run: launch.bat / ./launch.sh
      └── Spawns: npx electron .
```

---

## macOS Tahoe 26.3 Gatekeeper Pipeline

```
Build (npm run dist:mac)
  │
  ├── electron-builder
  │   ├── sign: "-" (ad-hoc signing, no Developer ID)
  │   ├── hardenedRuntime: true
  │   ├── entitlements: build/entitlements.mac.plist
  │   │   ├── allow-jit (V8 needs this)
  │   │   ├── allow-unsigned-executable-memory (Electron)
  │   │   ├── disable-library-validation (Electron frameworks)
  │   │   ├── allow-dyld-environment-variables (debugging)
  │   │   ├── network.client + network.server
  │   │   ├── app-sandbox: false (system-level access)
  │   │   ├── get-task-allow (DevTools)
  │   │   └── files.user-selected.read-write
  │   │
  │   └── extendInfo: build/Info.plist
  │       ├── NSAppTransportSecurity (allow HTTP for weather APIs)
  │       ├── NSAllowsArbitraryLoads: true
  │       └── LSMinimumSystemVersion: 10.15.0
  │
  ├── Output: .dmg file
  │
  └── User installs DMG
      │
      ├── macOS Gatekeeper flags app as "unidentified developer"
      │   (because no Apple Developer ID — $99/year)
      │
      └── User bypasses Gatekeeper (3 methods):
          │
          ├── Method 1 (Terminal):
          │   xattr -cr /Applications/WeatherRadar.app
          │   → Clears quarantine attribute
          │   → App opens normally after this
          │
          ├── Method 2 (Right-click):
          │   Right-click app → Open → Open
          │   → Permanently trusts the app
          │
          └── Method 3 (System Settings):
              System Settings → Privacy & Security → Open Anyway
              → Trusts the app for this session
```

---

## Environment Configuration

```
.env file (optional, read by main process)
  │
  ├── FIRMS_MAP_KEY=your_key_here
  │   → NASA FIRMS wildfire API key
  │   → Register free at: firms.modaps.eosdis.nasa.gov/api/map_key
  │   → Without this, wildfire data will not load
  │
  ├── OPENSKY_USERNAME=your_username  (optional)
  ├── OPENSKY_PASSWORD=your_password  (optional)
  │   → OpenSky Network credentials
  │   → Increases rate limit from 400/day to 4000/day
  │
  └── WINDY_API_KEY=your_key_here     (optional)
      → Windy webcam API key
      → Register free at: windy.com/api
```

---

## Technology Stack

```
RUNTIME
  ├── Electron 30+        — Desktop app framework (Chromium + Node.js)
  ├── Node.js 20+         — Backend JavaScript runtime
  └── Chromium            — Frontend rendering engine

BACKEND (Main Process)
  ├── TypeScript 5+       — Type-safe JavaScript
  ├── Node.js http        — WeatherHttpServer (localhost:7777)
  ├── Node.js https       — All external API fetching
  ├── WebSocket           — Blitzortung lightning (real-time)
  ├── EventEmitter        — GridMonitor event system
  └── CommonJS (.cjs)     — Module system (required by Electron)

FRONTEND (Renderer Process)
  ├── React 18            — UI framework
  ├── TypeScript 5+       — Type-safe
  ├── Vite 5              — Build tool + dev server
  ├── Leaflet 1.9         — Interactive map (canvas + SVG + DOM)
  ├── Tailwind CSS 3      — Utility-first CSS (cyber dark theme)
  └── Lucide React        — Icon library

BUILD
  ├── electron-builder    — Cross-platform packaging
  ├── tsc                 — TypeScript compiler (backend)
  ├── vite build          — Bundler + minifier (frontend)
  ├── post-build.cjs      — .js → .cjs rename + require patching
  └── concurrently        — Parallel dev server + electron

SECURITY
  ├── contextIsolation: true      — Main and renderer isolated
  ├── nodeIntegration: false      — Renderer can't access Node.js
  ├── Content Security Policy     — Restricts script/style/img sources
  ├── contextBridge               — Controlled API exposure
  └── Ad-hoc signing (macOS)      — No paid Apple Developer ID needed
```

---

## Process Lifecycle

```
app.whenReady()
  │
  ├── Create BrowserWindow
  │   ├── Dev: load http://localhost:5173
  │   └── Prod: load dist-renderer/index.html
  │
  ├── Start ClimateMonitor
  │   ├── Fetch cycle (4 min interval)
  │   ├── 4-layer verification
  │   ├── Viewport culling
  │   └── Feed PredictionEngine
  │
  ├── Start WeatherHttpServer (:7777)
  │
  ├── Start PredictionEngine
  │   ├── 4 min prediction cycle
  │   └── 7 models per cycle
  │
  ├── Start GridMonitor
  │   ├── 10s fetch interval
  │   └── 4-layer verification
  │
  ├── Start Cross-Domain Timer (60s)
  │   ├── Weather → Grid
  │   ├── Seismic → Grid
  │   ├── SpaceWx → Grid
  │   └── Weather → Aircraft
  │
  ├── Start NetworkMonitor
  │   ├── Connection monitoring
  │   ├── GeoIP, VPN, bandwidth, quality
  │   └── Fault + outage detection
  │
  ├── Start VPN Detection (30s interval)
  │
  └── Register IPC Handlers (40+ channels)

app.on('window-all-closed')
  │
  ├── Stop ClimateMonitor
  ├── Stop PredictionEngine
  ├── Stop GridMonitor
  ├── Stop NetworkMonitor
  ├── Stop WeatherHttpServer
  └── app.quit() (except macOS — stays in dock)
```

---

## Data Volume at Runtime

```
PER FETCH CYCLE (every 4 minutes):
  ├── 700+ NDBC buoy measurements
  ├── 4000+ Argo float profiles
  ├── 250+ METAR station readings
  ├── 16 CO2 mooring readings
  ├── 10-15 active storm tracks
  ├── ~500 lightning strikes (real-time WSS)
  ├── 10000+ AIS vessel positions (culled to viewport)
  ├── 12000+ aircraft positions (culled to viewport)
  ├── 48+ earthquake events
  ├── Space weather: Kp, flares, geomagnetic storms
  ├── Wildfire detections (if MAP_KEY configured)
  ├── 7 prediction model outputs
  └── 4 cross-domain alert sets

IPC PAYLOAD (per cycle, after viewport culling):
  ├── climate:update: ~50KB (stations + measurements)
  ├── climate:integrity: ~200KB-2MB (all data, culled)
  ├── prediction:update: ~20KB
  ├── grid:update: ~30KB
  ├── net:update: ~100KB (connection list)
  └── Total: ~500KB-3MB per cycle (depends on viewport zoom)

EXTERNAL API CALLS (per 4-min cycle):
  ├── 8 ERDDAP/METAR fetches (parallel)
  ├── 7 supplementary fetches (parallel)
  ├── 1 Blitzortung WSS (persistent connection)
  ├── RainViewer tiles (renderer, on-demand)
  └── ~15 HTTP requests per cycle
```
