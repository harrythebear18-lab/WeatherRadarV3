# WeatherRadar Tracker

A real-time global weather and climate monitoring desktop application built with Electron, React, and Leaflet. Aggregates data from NDBC buoys, Argo floats, METAR stations, NHC storm tracks, Blitzortung lightning, RainViewer radar, and Windy webcams into a unified predictive analytics platform.

## Features

### Real-Time Data Sources
- **NDBC Buoys** — 730+ ocean weather stations (water temp, wave height, wind, pressure)
- **Argo Floats** — 4,000+ ocean profiling floats (temperature, salinity, depth profiles)
- **METAR Stations** — 250+ global land weather stations
- **NHC + NWS** — Active tropical cyclone tracks and storm cells
- **Blitzortung** — Live lightning detection via WebSocket
- **RainViewer** — Animated radar and satellite imagery
- **Windy Webcams** — Live webcam streams worldwide (API v3, IPC-proxied)

### Unified Global Prediction Network
Seven interconnected models running on a 4-minute cycle:

1. **Ocean-Atmosphere Coupling** — Computes regional SST anomalies, detects teleconnection patterns (ENSO/El Niño, PDO, NAO), and correlates ocean conditions to land weather with lag analysis
2. **Radar Nowcast** — Extrapolates precipitation movement using motion vector analysis from RainViewer nowcast frames (30-60 min horizon)
3. **Storm Track Prediction** — Predicts tropical cyclone tracks up to 120h ahead using inertial persistence blended with environmental steering flow and ocean heat content
4. **Climate Anomaly Detection** — Per-station z-score analysis against rolling baselines with linear trend extrapolation (24h ahead)
5. **Sensor Failure Prediction** — Predicts station failure probability from status history and data quality metrics
6. **Severe Weather Alerting** — Fuses lightning density, pressure gradients, wind data, storm cells, and SST anomalies into spatial alerts (thunderstorm, hurricane, flood, heatwave, cold spell, high wind)
7. **Precipitation Forecasting** — Atmospheric moisture flux + pressure tendencies + SST anomalies + radar nowcast fusion (1h, 3h, 6h ahead)

### Map Visualization
- Animated radar/satellite overlays with time controls
- Storm track prediction cones with confidence intervals
- SST anomaly heatmap (warm/cool ocean regions)
- Severe weather alert zones with severity color coding
- Precipitation forecast cells with probability shading
- Lightning strike markers (real-time)
- Climate station markers (buoys, Argo floats, weather stations, CO2 stations)
- Regional temperature labels for ocean basins and continents
- Weather grid layers (temperature, wind, pressure, humidity, visibility, dew point)

### Additional Features
- Climate integrity monitoring with cross-verification
- Live webcam panel with API key management
- Data flow health tracking
- Vessel tracking (AIS)
- Bathymetry grid overlay
- Multiple map styles (dark, satellite, streets, topo)

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Desktop Shell | Electron 31 |
| UI Framework | React 18 |
| Build Tool | Vite 5 |
| Map Rendering | Leaflet 1.9 |
| Styling | TailwindCSS 3.4 |
| Icons | Lucide React |
| Language | TypeScript 5.5 |
| WebSocket | ws (Blitzortung lightning) |
| Packaging | electron-builder |

## Getting Started

### Prerequisites

- **Node.js 18+** — [Download](https://nodejs.org)
- **Git** — [Download](https://git-scm.com)

### Installation

```bash
git clone https://github.com/harrythebear18-lab/WeatherRadar.git
cd WeatherRadar
npm install
```

### Development

```bash
npm run dev
```

This starts the Vite dev server on port 5173 and launches the Electron app.

### Production Build

```bash
npm run build
npm start
```

## Building Distributables

### Windows
```bash
npm run dist:win
```
Output: `dist-app/WeatherRadar Tracker Setup 1.0.0.exe`

### macOS
```bash
npm run dist:mac
```
Output: `dist-app/WeatherRadar Tracker-1.0.0.dmg`

See [docs/mac-build.md](docs/mac-build.md) for detailed macOS build instructions.

### Linux
```bash
npm run dist:linux
```
Output: `dist-app/WeatherRadar Tracker-1.0.0.AppImage`

## Portable / USB Deployment

Stage a self-contained portable build:

```bash
npm run stage
```

Copies the built app + all dependencies to `dist-portable/`. Copy this folder to a USB drive and run `launch.bat` (Windows) or `./launch.sh` (macOS/Linux).

See [.windsurf/workflows/usb-deploy.md](.windsurf/workflows/usb-deploy.md) for the full workflow.

## Project Structure

```
weather-radar/
├── electron/                    # Electron main process
│   ├── main.ts                  # App window creation, IPC handlers
│   ├── preload.ts               # Context bridge to renderer
│   ├── climateMonitor.ts        # Data aggregation orchestrator
│   ├── weatherFetcher.ts        # NDBC, Argo, METAR, NHC, lightning fetchers
│   ├── predictionEngine.ts      # 7-model prediction orchestrator
│   ├── oceanAtmosphereCoupler.ts # SST anomaly + teleconnection model
│   ├── severeWeatherPredictor.ts # Severe weather + precipitation forecasting
│   ├── stormTrackPredictor.ts   # Tropical cyclone track prediction
│   ├── radarNowcastPredictor.ts # Short-term precipitation nowcasting
│   ├── climateAnomalyPredictor.ts # Statistical anomaly detection
│   ├── sensorFailurePredictor.ts # Station health prediction
│   ├── climateTypes.ts          # Climate data type definitions
│   ├── predictionTypes.ts       # Prediction model type definitions
│   ├── regionClassification.ts  # Ocean basin / continent classification
│   └── tsconfig.json
├── src/                         # React renderer
│   ├── components/
│   │   ├── WeatherMap.tsx       # Main Leaflet map with all overlays
│   │   ├── PredictionPanel.tsx  # Prediction model results display
│   │   ├── WebcamPanel.tsx      # Windy webcam integration
│   │   ├── LayerPanel.tsx       # Map layer toggles
│   │   ├── AlertPanel.tsx       # Weather alerts display
│   │   ├── TimeControl.tsx      # Radar/satellite animation controls
│   │   ├── ClimateIntegrityPanel.tsx
│   │   └── ...
│   ├── hooks/
│   │   └── useWeatherData.ts    # Main data management hook
│   ├── api/
│   │   ├── webcams.ts           # Windy API integration
│   │   ├── rainviewer.ts        # RainViewer radar API
│   │   ├── lightning.ts         # Blitzortung lightning API
│   │   └── weatherTiles.ts      # Weather grid tile fetching
│   ├── types/
│   │   ├── prediction.ts        # Renderer-side prediction types
│   │   └── index.ts             # Shared app types
│   └── App.tsx                  # Root component
├── scripts/
│   └── stage-portable.cjs       # Portable build staging script
├── docs/
│   └── mac-build.md             # macOS build guide
├── package.json
├── vite.config.ts
├── tailwind.config.js
└── tsconfig.json
```

## Configuration

### Windy Webcam API Key

The app uses the Windy Webcams API v3 for live webcam streams. On first launch, enter your API key in the webcam panel (key icon). Get a free key at [windy.com/webcams](https://www.windy.com/webcams).

The key is stored in localStorage and proxied through Electron's main process to bypass CORS restrictions.

### Data Refresh Intervals

| Source | Interval |
|--------|----------|
| NDBC buoys | 10 min |
| Argo floats | 60 min |
| METAR stations | 5 min |
| NHC storms | 10 min |
| Lightning | Real-time (WebSocket) |
| Radar (RainViewer) | 5 min |
| Predictions | 4 min |

## Architecture

### Data Flow

```
External APIs → WeatherFetcher → ClimateMonitor → PredictionEngine
                                                      ↓
                                                 PredictionUpdate
                                                      ↓
                                              useWeatherData hook
                                                      ↓
                                         WeatherMap + PredictionPanel
```

### Prediction Pipeline

The prediction engine runs models in dependency order — earlier model outputs feed into later models:

```
1. Ocean-Atmosphere Coupling (SST anomalies, ENSO/PDO/NAO)
       ↓ feeds into
2. Severe Weather Alerting (uses coupling for ENSO influence)
3. Precipitation Forecast (uses coupling + radar nowcast)
4. Storm Track Prediction (uses SST for intensity)
5. Radar Nowcast (independent)
6. Climate Anomaly Detection (independent)
7. Sensor Failure Prediction (independent)
```

This cross-pollination ensures the system models the real-world interconnectedness of global climate — ocean temperatures influence land weather, ENSO patterns modulate storm activity, and atmospheric conditions drive precipitation.

## License

This project is for personal/educational use.

## Credits

- [NDBC](https://www.ndbc.noaa.gov/) — Ocean buoy data
- [Argo](https://argo.ucsd.edu/) — Ocean profiling float data
- [NOAA NHC](https://www.nhc.noaa.gov/) — Tropical cyclone tracks
- [RainViewer](https://rainviewer.com/) — Radar and satellite tiles
- [Blitzortung](https://www.blitzortung.org/) — Lightning detection
- [Windy](https://www.windy.com/) — Webcam API
- [METAR](https://aviationweather.gov/) — Aviation weather stations
