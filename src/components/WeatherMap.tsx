import { useEffect, useRef, useCallback, useState } from 'react';
import L from 'leaflet';
import { RadarData, LayerState, StormCell, SearchResult, TimeControlState, MapStyle, WeatherStation, ClimateStation, ClimateMeasurement, ClimateVessel, ClimateStats, RegionalAverage } from '../types';
import { buildRadarTileUrl, buildSatelliteTileUrl, formatFrameTime } from '../api/rainviewer';
import { LightningStrike } from '../api/lightning';
import { WEATHER_GRID_LAYERS, WeatherGridLayer, fetchWeatherGrid, colorFromScale, GridPoint } from '../api/weatherTiles';
import { PredictionUpdate, StormTrackPrediction, SevereWeatherAlert, PrecipitationForecastCell, SSTRegionAnomaly } from '../types/prediction';
import { GridAsset, AssetMeasurement, Interconnect, AssetHealth, GridIntegrityStatus, AssetType, ASSET_TYPE_COLORS, GRID_STATUS_COLORS, ASSET_TYPE_LABELS } from '../types/grid';
import { buildGridAssetIcon, buildClimateStationIcon, buildVesselIcon, buildLightningIcon } from './mapIcons';

interface WeatherMapProps {
  radarData: RadarData | null;
  layers: LayerState;
  stormCells: StormCell[];
  lightningStrikes: LightningStrike[];
  weatherStations: WeatherStation[];
  climateStations: any[];
  climateMeasurements: any[];
  climateVessels: any[];
  aircraft?: any[];
  earthquakes?: any[];
  wildfires?: any[];
  spaceWeather?: any;
  aircraftAltitudeFilter?: { min: number; max: number };
  climateStats: ClimateStats | null;
  selectedLocation: SearchResult | null;
  timeControl: TimeControlState;
  mapStyle: MapStyle;
  predictionUpdate: PredictionUpdate | null;
  onMapClick: (lat: number, lon: number) => void;
  // Power grid layer
  gridAssets?: GridAsset[];
  gridMeasurements?: Map<string, AssetMeasurement>;
  gridInterconnects?: Interconnect[];
  gridAssetHealth?: Map<string, AssetHealth>;
  selectedGridAsset?: GridAsset | null;
  onSelectGridAsset?: (asset: GridAsset | null) => void;
  // Network monitoring layer
  netConnections?: any[];
  netUserLocation?: { lat: number; lon: number } | null;
}

const TILE_URLS: Record<MapStyle, { url: string; attribution: string; maxZoom: number }> = {
  dark: {
    url: 'https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}',
    attribution: '&copy; Esri',
    maxZoom: 16,
  },
  satellite: {
    url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
    attribution: '&copy; Esri',
    maxZoom: 19,
  },
  streets: {
    url: 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',
    attribution: '&copy; OpenStreetMap',
    maxZoom: 19,
  },
  topo: {
    url: 'https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png',
    attribution: '&copy; OpenTopoMap',
    maxZoom: 17,
  },
};

// Grid overlay layers are rendered on canvas — no tile URLs needed
const OVERLAY_URLS = {
  temperature: null as string | null,
  wind: null as string | null,
  clouds: null as string | null,
  pressure: null as string | null,
};

// Helper: check if a grid asset type's layer is visible
function isAssetTypeVisible(type: AssetType, layers: LayerState): boolean {
  switch (type) {
    case 'power_plant':       return layers.powerPlants;
    case 'substation':        return layers.substations;
    case 'transformer':       return layers.substations; // transformers share substation layer
    case 'data_center':       return layers.dataCenters;
    case 'ai_center':         return layers.aiCenters;
    case 'renewable_farm':    return layers.renewableFarms;
    case 'battery_storage':   return layers.batteryStorage;
    case 'edge_node':         return layers.dataCenters; // edge nodes share data center layer
    case 'transmission_line': return layers.gridInterconnects;
    default:                  return false;
  }
}

export default function WeatherMap({
  radarData,
  layers,
  stormCells,
  lightningStrikes,
  weatherStations,
  climateStations,
  climateMeasurements,
  climateVessels,
  aircraft,
  earthquakes,
  wildfires,
  aircraftAltitudeFilter,
  climateStats,
  selectedLocation,
  timeControl,
  mapStyle,
  predictionUpdate,
  onMapClick,
  gridAssets,
  gridMeasurements,
  gridInterconnects,
  gridAssetHealth,
  selectedGridAsset,
  onSelectGridAsset,
  netConnections,
  netUserLocation,
}: WeatherMapProps) {
  const mapRef = useRef<L.Map | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const baseLayerRef = useRef<L.TileLayer | null>(null);
  const radarLayerRef = useRef<L.TileLayer | null>(null);
  const overlayLayersRef = useRef<Record<string, L.TileLayer | null>>({});
  const stormLayerRef = useRef<L.LayerGroup | null>(null);
  const lightningLayerRef = useRef<L.LayerGroup | null>(null);
  const locationMarkerRef = useRef<L.Marker | null>(null);
  const stationLayerRef = useRef<L.LayerGroup | null>(null);
  const climateLayerRef = useRef<L.LayerGroup | null>(null);
  const vesselLayerRef = useRef<L.LayerGroup | null>(null);
  const gridLayerRef = useRef<L.LayerGroup | null>(null);
  const regionLayerRef = useRef<L.LayerGroup | null>(null);
  const predictionLayerRef = useRef<L.LayerGroup | null>(null);
  const powerGridLayerRef = useRef<L.LayerGroup | null>(null);
  const networkLayerRef = useRef<L.LayerGroup | null>(null);
  const aircraftLayerRef = useRef<L.LayerGroup | null>(null);
  const seismicLayerRef = useRef<L.LayerGroup | null>(null);
  const wildfireLayerRef = useRef<L.LayerGroup | null>(null);
  const gridInterconnectLayerRef = useRef<L.LayerGroup | null>(null);
  const cloudOverlayRef = useRef<L.ImageOverlay | null>(null);
  const gridDataRef = useRef<Record<string, GridPoint[]>>({});
  const activeGridLayerRef = useRef<keyof LayerState | null>(null);
  const gridFetchTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isFetchingRef = useRef(false);
  const lastFetchBoundsRef = useRef<string>('');
  const fetchGridDataRef = useRef<() => void>(() => {});
  const drawGridOverlayRef = useRef<() => void>(() => {});
  const [mapZoom, setMapZoom] = useState(3);

  // Initialize map
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;
    const canvasRenderer = L.canvas({ padding: 0.5 });
    const map = L.map(containerRef.current, {
      center: [20, 0],
      zoom: 3,
      minZoom: 2,
      maxZoom: 18,
      zoomControl: true,
      zoomSnap: 0.25,
      zoomDelta: 0.5,
      wheelPxPerZoomLevel: 80,
      attributionControl: true,
      worldCopyJump: true,
      renderer: canvasRenderer,
      preferCanvas: true,
    });
    mapRef.current = map;
    stormLayerRef.current = L.layerGroup().addTo(map);
    lightningLayerRef.current = L.layerGroup().addTo(map);
    stationLayerRef.current = L.layerGroup().addTo(map);
    climateLayerRef.current = L.layerGroup().addTo(map);
    vesselLayerRef.current = L.layerGroup().addTo(map);
    gridLayerRef.current = L.layerGroup().addTo(map);
    regionLayerRef.current = L.layerGroup().addTo(map);
    predictionLayerRef.current = L.layerGroup().addTo(map);
    gridInterconnectLayerRef.current = L.layerGroup().addTo(map);
    powerGridLayerRef.current = L.layerGroup().addTo(map);
    networkLayerRef.current = L.layerGroup().addTo(map);
    aircraftLayerRef.current = L.layerGroup().addTo(map);
    seismicLayerRef.current = L.layerGroup().addTo(map);
    wildfireLayerRef.current = L.layerGroup().addTo(map);

    map.on('click', (e: L.LeafletMouseEvent) => {
      onMapClick(e.latlng.lat, e.latlng.lng);
    });
    map.on('zoomend', () => {
      setMapZoom(map.getZoom());
    });

    // Report viewport bounds to backend for vessel/aircraft culling (debounced)
    let viewportTimer: ReturnType<typeof setTimeout> | null = null;
    const sendViewport = () => {
      if (viewportTimer) clearTimeout(viewportTimer);
      viewportTimer = setTimeout(() => {
        try {
          if (!mapRef.current) return;
          const b = mapRef.current.getBounds();
          (window as any).electronAPI?.setViewport?.({
            n: b.getNorth(),
            s: b.getSouth(),
            e: b.getEast(),
            w: b.getWest(),
          });
        } catch { /* map not ready yet */ }
      }, 500);
    };
    map.on('moveend', sendViewport);
    map.on('zoomend', sendViewport);
    // Send initial viewport after map is fully loaded
    map.on('load', sendViewport);
    setTimeout(sendViewport, 2000);

    // Global functions for aircraft popup buttons (metadata + track loading)
    (window as any)._loadAircraftMeta = async (icao24: string) => {
      const el = document.getElementById(`ac-meta-${icao24}`);
      if (!el) return;
      el.textContent = 'Fetching...';
      try {
        const meta = await (window as any).electronAPI?.getAircraftMetadata?.(icao24);
        if (!meta || !meta.registration) {
          el.textContent = 'No metadata available';
          return;
        }
        el.innerHTML = `<b>${meta.manufacturerName} ${meta.model}</b>` +
          (meta.registration ? `<br/>Reg: ${meta.registration}` : '') +
          (meta.operator ? `<br/>Operator: ${meta.operator}` : '') +
          (meta.owner ? `<br/>Owner: ${meta.owner}` : '') +
          (meta.typecode ? `<br/>Type: ${meta.typecode}` : '');
      } catch {
        el.textContent = 'Failed to load';
      }
    };

    (window as any)._loadAircraftTrack = async (icao24: string) => {
      const el = document.getElementById(`ac-meta-${icao24}`);
      if (!el) return;
      el.textContent = 'Fetching track...';
      try {
        const track = await (window as any).electronAPI?.getAircraftTrack?.(icao24);
        if (!track || track.length < 2) {
          el.textContent = 'No track data available';
          return;
        }
        // Draw track polyline on the map
        const latlngs = track.map((p: any) => [p.lat, p.lon] as [number, number]);
        const trackLine = L.polyline(latlngs, {
          color: '#fbbf24',
          weight: 2,
          opacity: 0.7,
          dashArray: '5,5',
        }).addTo(map);
        el.textContent = `Track: ${track.length} waypoints (${track[0].lat.toFixed(2)},${track[0].lon.toFixed(2)} → ${track[track.length-1].lat.toFixed(2)},${track[track.length-1].lon.toFixed(2)})`;
        // Remove track after 30 seconds
        setTimeout(() => trackLine.remove(), 30000);
      } catch {
        el.textContent = 'Failed to load track';
      }
    };

    return () => {
      map.remove();
      mapRef.current = null;
      delete (window as any)._loadAircraftMeta;
      delete (window as any)._loadAircraftTrack;
    };
  }, []);

  // Update base layer when style changes
  useEffect(() => {
    if (!mapRef.current) return;
    if (baseLayerRef.current) {
      mapRef.current.removeLayer(baseLayerRef.current);
    }
    const config = TILE_URLS[mapStyle];
    baseLayerRef.current = L.tileLayer(config.url, {
      attribution: config.attribution,
      maxZoom: config.maxZoom,
    }).addTo(mapRef.current);
    baseLayerRef.current.bringToBack();
  }, [mapStyle]);

  // Update radar/satellite overlay
  useEffect(() => {
    if (!mapRef.current || !radarData) return;
    if (radarLayerRef.current) {
      mapRef.current.removeLayer(radarLayerRef.current);
      radarLayerRef.current = null;
    }

    const shouldShow = timeControl.frameType === 'radar' ? layers.radar : layers.satellite;
    if (!shouldShow) return;

    const frames = timeControl.frames;
    if (frames.length === 0) return;
    const frame = frames[timeControl.currentFrameIndex];
    if (!frame) return;

    const url = timeControl.frameType === 'radar'
      ? buildRadarTileUrl(radarData.host, frame, { color: 6, smooth: true, snow: true })
      : buildSatelliteTileUrl(radarData.host, frame, { color: 0 });

    radarLayerRef.current = L.tileLayer(url, {
      opacity: 0.85,
      zIndex: 200,
      tileSize: 512,
      zoomOffset: -1,
      maxZoom: 18,
    }).addTo(mapRef.current);
  }, [radarData, layers.radar, layers.satellite, timeControl.currentFrameIndex, timeControl.frames, timeControl.frameType]);

  // Global cloud overlay — fallback when RainViewer satellite frames are unavailable
  useEffect(() => {
    if (!mapRef.current) return;
    const map = mapRef.current;

    // Show cloud overlay when satellite layer is on but no satellite frames from RainViewer
    const hasSatelliteFrames = (radarData?.satellite?.length ?? 0) > 0;
    const shouldShowClouds = layers.satellite && !hasSatelliteFrames && timeControl.frameType === 'satellite';

    if (shouldShowClouds) {
      if (cloudOverlayRef.current) {
        map.removeLayer(cloudOverlayRef.current);
      }
      // Use EUMETSAT cloud image from clouds.matteason.co.uk (updated every 3h)
      const cloudUrl = 'https://clouds.matteason.co.uk/images/4096x2048/clouds-alpha.png';
      const bounds: L.LatLngBoundsExpression = [[-85, -180], [85, 180]];
      cloudOverlayRef.current = L.imageOverlay(cloudUrl, bounds, {
        opacity: 0.7,
        zIndex: 200,
        interactive: false,
        crossOrigin: true,
      }).addTo(map);
    } else {
      if (cloudOverlayRef.current) {
        map.removeLayer(cloudOverlayRef.current);
        cloudOverlayRef.current = null;
      }
    }

    return () => {
      if (cloudOverlayRef.current) {
        map.removeLayer(cloudOverlayRef.current);
        cloudOverlayRef.current = null;
      }
    };
  }, [layers.satellite, radarData, timeControl.frameType]);

  // Grid overlay — renders weather data as Leaflet circle markers (heat map)
  const drawGridOverlay = useCallback(() => {
    const map = mapRef.current;
    if (!map || !gridLayerRef.current) return;

    gridLayerRef.current.clearLayers();

    const activeLayer = activeGridLayerRef.current;
    if (!activeLayer) return;

    const gridLayer = WEATHER_GRID_LAYERS.find(l => l.key === activeLayer);
    if (!gridLayer) return;

    const points = gridDataRef.current[activeLayer];
    if (!points || points.length === 0) return;

    // Compute pixel spacing between first two points to set overlapping radius
    let radius = 80; // fallback
    if (points.length >= 2) {
      const p1 = map.latLngToContainerPoint([points[0].lat, points[0].lon]);
      const p2 = map.latLngToContainerPoint([points[1].lat, points[1].lon]);
      const dist = Math.sqrt((p2.x - p1.x) ** 2 + (p2.y - p1.y) ** 2);
      if (dist > 0) radius = Math.max(dist * 0.75, 40);
    }

    console.log('[grid] drawGridOverlay: drawing', points.length, 'points for', activeLayer, 'radius:', radius);

    for (const point of points) {
      const [r, g, b, a] = colorFromScale(point.value, gridLayer.colorScale);
      const alpha = (a / 255) * gridLayer.opacity;
      const colorStr = `rgb(${r},${g},${b})`;

      L.circleMarker([point.lat, point.lon], {
        radius,
        color: colorStr,
        fillColor: colorStr,
        fillOpacity: alpha,
        weight: 0,
        interactive: false,
      }).addTo(gridLayerRef.current);
    }
  }, []);

  // Debounced grid fetch — called on layer toggle and map moveend
  const fetchGridData = useCallback(() => {
    const map = mapRef.current;
    if (!map) return;

    const activeLayer = WEATHER_GRID_LAYERS.find(l => layers[l.key]);
    activeGridLayerRef.current = activeLayer ? activeLayer.key : null;

    if (!activeLayer) {
      drawGridOverlay();
      return;
    }

    // Cancel any in-flight fetch by resetting the flag
    isFetchingRef.current = false;

    // Debounce — wait after last move before fetching
    if (gridFetchTimerRef.current) clearTimeout(gridFetchTimerRef.current);

    gridFetchTimerRef.current = setTimeout(async () => {
      if (isFetchingRef.current) return;
      const bounds = map.getBounds();
      const b = {
        north: bounds.getNorth(),
        south: bounds.getSouth(),
        east: bounds.getEast(),
        west: bounds.getWest(),
      };

      // Skip if bounds too large (whole world view) — use coarser grid for wide views
      const latSpan = b.north - b.south;
      if (latSpan > 120) {
        drawGridOverlay();
        return;
      }

      // Use fewer grid points for wide views, more for zoomed in
      const gridSize = latSpan > 60 ? 5 : latSpan > 30 ? 6 : 8;

      // Cache check — skip refetch if bounds barely changed (rounded to ~50km)
      const boundsKey = `${activeLayer.key}:${b.north.toFixed(0)},${b.south.toFixed(0)},${b.east.toFixed(0)},${b.west.toFixed(0)}`;
      if (boundsKey === lastFetchBoundsRef.current && gridDataRef.current[activeLayer.key]?.length > 0) {
        drawGridOverlay();
        return;
      }
      lastFetchBoundsRef.current = boundsKey;

      // Fetch fresh data
      isFetchingRef.current = true;
      const points = await fetchWeatherGrid(b, activeLayer.variable, gridSize);
      isFetchingRef.current = false;
      console.log('[grid] fetchGridData: got', points.length, 'points for', activeLayer.variable);
      if (points.length > 0) {
        gridDataRef.current[activeLayer.key] = points;
        drawGridOverlay();
      }
    }, 500);
  }, [layers, drawGridOverlay]);

  // Redraw grid overlay on map move/zoom
  useEffect(() => {
    if (!mapRef.current) return;
    const map = mapRef.current;

    const onMoveEnd = () => {
      fetchGridDataRef.current();
    };
    map.on('moveend', onMoveEnd);
    map.on('zoomend', onMoveEnd);

    return () => {
      map.off('moveend', onMoveEnd);
      map.off('zoomend', onMoveEnd);
      if (gridFetchTimerRef.current) clearTimeout(gridFetchTimerRef.current);
    };
  }, []);

  // Update refs and fetch when layers change
  useEffect(() => {
    drawGridOverlayRef.current = drawGridOverlay;
    fetchGridDataRef.current = fetchGridData;
    fetchGridData();
  }, [drawGridOverlay, fetchGridData]);

  // Update storm cells
  useEffect(() => {
    if (!mapRef.current || !stormLayerRef.current) return;

    if (!layers.stormCells || stormCells.length === 0) {
      stormLayerRef.current.clearLayers();
      return;
    }

    console.log('[storm] rendering', stormCells.length, 'storm cells');

    const intensityColors: Record<string, string> = {
      light: '#4fc3f7',
      moderate: '#ffaa00',
      heavy: '#ff6600',
      extreme: '#ff3366',
    };

    for (const cell of stormCells) {
      const color = intensityColors[cell.intensity] || '#ffaa00';
      const markerRadius = cell.intensity === 'extreme' ? 18 : cell.intensity === 'heavy' ? 14 : cell.intensity === 'moderate' ? 11 : 8;

      // Outer glow ring (pixel-based, always visible)
      L.circleMarker([cell.lat, cell.lon], {
        radius: markerRadius + 8,
        color,
        fillColor: color,
        fillOpacity: 0.08,
        weight: 1,
        className: 'storm-cell-marker',
      }).addTo(stormLayerRef.current);

      // Main storm circle (pixel-based)
      L.circleMarker([cell.lat, cell.lon], {
        radius: markerRadius,
        color,
        fillColor: color,
        fillOpacity: 0.25,
        weight: 2,
      }).addTo(stormLayerRef.current);

      // Direction arrow
      const arrowEnd = computeDestinationPoint(cell.lat, cell.lon, cell.direction, cell.speed * 1000);
      L.polyline([[cell.lat, cell.lon], arrowEnd], {
        color,
        weight: 2,
        opacity: 0.6,
        dashArray: '5,5',
        className: 'arc-flow',
      }).addTo(stormLayerRef.current);

      // Label
      L.marker([cell.lat, cell.lon], {
        icon: L.divIcon({
          className: 'storm-label-icon',
          html: `<div style="color:${color};font-size:10px;font-family:'JetBrains Mono',monospace;text-shadow:0 0 4px ${color};">${cell.intensity.toUpperCase()}</div>`,
          iconSize: [60, 14],
          iconAnchor: [30, 7],
        }),
      }).addTo(stormLayerRef.current);
    }
  }, [stormCells, layers.stormCells]);

  // Prediction overlays — storm track cones, severe weather circles, SST anomaly markers, precipitation cells
  useEffect(() => {
    if (!mapRef.current || !predictionLayerRef.current) return;
    predictionLayerRef.current.clearLayers();

    if (!predictionUpdate) return;

    // 1. Storm track prediction cones
    if (predictionUpdate.stormTracks && layers.stormCells) {
      for (const storm of predictionUpdate.stormTracks) {
        // Draw predicted track line
        const trackPoints: [number, number][] = [
          [storm.currentLat, storm.currentLon],
          ...storm.predictedTrack.map(pt => [pt.lat, pt.lon] as [number, number]),
        ];
        L.polyline(trackPoints, {
          color: '#ff6600',
          weight: 2,
          opacity: 0.7,
          dashArray: '8,4',
        }).addTo(predictionLayerRef.current);

        // Draw confidence cone (circles at each track point with growing radius)
        for (const pt of storm.predictedTrack) {
          const radiusM = pt.confidenceRadiusKm * 1000;
          L.circle([pt.lat, pt.lon], {
            radius: radiusM,
            color: '#ff6600',
            fillColor: '#ff6600',
            fillOpacity: 0.04,
            weight: 0.5,
            opacity: 0.2,
            interactive: false,
          }).addTo(predictionLayerRef.current);
        }

        // Storm name label
        L.marker([storm.currentLat, storm.currentLon], {
          icon: L.divIcon({
            className: 'storm-track-label',
            html: `<div style="color:#ff6600;font-size:11px;font-weight:bold;font-family:'JetBrains Mono',monospace;text-shadow:0 0 6px #ff6600;">${storm.stormName}</div>`,
            iconSize: [80, 16],
            iconAnchor: [40, 8],
          }),
        }).addTo(predictionLayerRef.current);
      }
    }

    // 2. Severe weather alert circles
    if (predictionUpdate.severeWeather && predictionUpdate.severeWeather.alerts.length > 0) {
      const severityColors: Record<string, string> = {
        critical: '#ff0044',
        high: '#ff6600',
        moderate: '#ffaa00',
        low: '#4fc3f7',
      };
      for (const alert of predictionUpdate.severeWeather.alerts) {
        const color = severityColors[alert.severity] || '#ffaa00';
        L.circle([alert.centerLat, alert.centerLon], {
          radius: alert.radiusKm * 1000,
          color,
          fillColor: color,
          fillOpacity: 0.06,
          weight: 1.5,
          opacity: 0.5,
        }).addTo(predictionLayerRef.current);

        // Alert type label
        L.marker([alert.centerLat, alert.centerLon], {
          icon: L.divIcon({
            className: 'alert-label',
            html: `<div style="color:${color};font-size:9px;font-family:'JetBrains Mono',monospace;text-shadow:0 0 4px ${color};">${alert.alertType.replace(/_risk/g, '').replace(/_/g, ' ').toUpperCase()}</div>`,
            iconSize: [100, 14],
            iconAnchor: [50, 7],
          }),
        }).addTo(predictionLayerRef.current);
      }
    }

    // 3. SST anomaly markers (ocean-atmosphere coupling)
    if (predictionUpdate.oceanAtmosphereCoupling && layers.climateStations) {
      for (const anomaly of predictionUpdate.oceanAtmosphereCoupling.sstAnomalies) {
        const absAnom = Math.abs(anomaly.avgAnomaly);
        if (absAnom < 0.3) continue;
        const color = anomaly.avgAnomaly > 0 ? '#ff6600' : '#0099ff';
        const radius = Math.min(absAnom * 200000, 800000); // scale circle size with anomaly strength
        L.circle([anomaly.centerLat, anomaly.centerLon], {
          radius,
          color,
          fillColor: color,
          fillOpacity: 0.08,
          weight: 1,
          opacity: 0.4,
          interactive: false,
        }).addTo(predictionLayerRef.current);

        // Anomaly label
        L.marker([anomaly.centerLat, anomaly.centerLon], {
          icon: L.divIcon({
            className: 'sst-anomaly-label',
            html: `<div style="color:${color};font-size:9px;font-family:'JetBrains Mono',monospace;text-shadow:0 0 4px ${color};">${anomaly.regionName.slice(0, 12)} ${anomaly.avgAnomaly >= 0 ? '+' : ''}${anomaly.avgAnomaly.toFixed(1)}°C</div>`,
            iconSize: [120, 14],
            iconAnchor: [60, 7],
          }),
        }).addTo(predictionLayerRef.current);
      }
    }

    // 4. Precipitation forecast cells
    if (predictionUpdate.precipitationForecast && layers.precipitation) {
      const precipCells = predictionUpdate.precipitationForecast.cells.filter(c => c.hoursFromNow === 1);
      for (const cell of precipCells) {
        if (cell.probability < 0.3) continue;
        const intensity = Math.min(cell.intensityMm / 20, 1);
        const color = intensity > 0.5 ? '#0099ff' : '#4fc3f7';
        const radius = Math.max(cell.probability * 150000, 30000);
        L.circle([cell.lat, cell.lon], {
          radius,
          color,
          fillColor: color,
          fillOpacity: 0.1 + intensity * 0.15,
          weight: 0.5,
          opacity: 0.3,
          interactive: false,
        }).addTo(predictionLayerRef.current);
      }
    }
  }, [predictionUpdate, layers.stormCells, layers.climateStations, layers.precipitation]);

  // Regional temperature labels (ocean basins + continents)
  useEffect(() => {
    if (!mapRef.current || !regionLayerRef.current) return;
    regionLayerRef.current.clearLayers();

    if (!layers.regionTemps || !climateStats?.regionalAverages) return;

    for (const region of climateStats.regionalAverages) {
    if (region.stationCount === 0) continue;

    const isOcean = region.regionType === 'ocean';
    const tempColor = isOcean
      ? (region.avgTemp > 25 ? '#ff6600' : region.avgTemp > 15 ? '#ffaa00' : region.avgTemp > 5 ? '#4fc3f7' : '#4488ff')
      : (region.avgTemp > 30 ? '#ff3366' : region.avgTemp > 20 ? '#ffaa00' : region.avgTemp > 10 ? '#88dd44' : region.avgTemp > 0 ? '#4fc3f7' : '#4488ff');

    const label = L.marker([region.centerLat, region.centerLon], {
      icon: L.divIcon({
        className: 'region-temp-label',
        html: `<div style="
          background: rgba(10,14,23,0.85);
          border: 1px solid ${tempColor}40;
          border-radius: 6px;
          padding: 4px 8px;
          text-align: center;
          font-family: 'JetBrains Mono', monospace;
          backdrop-filter: blur(4px);
        ">
          <div style="color: ${tempColor}; font-size: 11px; font-weight: bold; white-space: nowrap;">${region.name}</div>
          <div style="color: #c0c8d8; font-size: 14px; font-weight: bold;">${region.avgTemp.toFixed(1)}°C</div>
          <div style="color: #6a7a90; font-size: 8px;">${region.stationCount} stations · ${region.minTemp.toFixed(0)}–${region.maxTemp.toFixed(0)}°</div>
        </div>`,
        iconSize: [120, 50],
        iconAnchor: [60, 25],
      }),
      interactive: false,
    }).addTo(regionLayerRef.current);
    }
  }, [climateStats, layers.regionTemps]);

  // Update lightning strikes
  useEffect(() => {
    if (!mapRef.current || !lightningLayerRef.current) return;
    lightningLayerRef.current.clearLayers();

    if (!layers.lightning) return;

    const now = Date.now();
    for (const strike of lightningStrikes) {
      const ageSec = (now - strike.time) / 1000;
      // Color by age: white (0-30s), yellow (30-60s), orange (1-5min), red (5-20min)
      let color: string;
      if (ageSec < 30) { color = '#ffffff'; }
      else if (ageSec < 60) { color = '#ffeb3b'; }
      else if (ageSec < 300) { color = '#ff9800'; }
      else { color = '#f44336'; }

      const isFresh = ageSec < 30;

      const icon = buildLightningIcon(color, isFresh);
      L.marker([strike.lat, strike.lon], { icon, interactive: false })
        .addTo(lightningLayerRef.current);
    }
  }, [lightningStrikes, layers.lightning]);

  // Update weather station markers (UK/Europe/NWS)
  useEffect(() => {
    if (!mapRef.current || !stationLayerRef.current) return;
    stationLayerRef.current.clearLayers();

    if (!weatherStations.length) return;

    for (const s of weatherStations) {
      const isUK = s.id.startsWith('ea-');
      const isNWS = s.id.startsWith('nws-');
      const isMET = s.id.startsWith('metno-') || s.id.startsWith('om-');
      const color = isUK ? '#00ffcc' : isNWS ? '#4fc3f7' : isMET ? '#ffaa00' : '#c0c8d8';

      L.circleMarker([s.lat, s.lon], {
        radius: 5,
        color,
        fillColor: color,
        fillOpacity: 0.7,
        weight: 1.5,
      })
        .bindPopup(`<div class="custom-tooltip"><b>${s.name}</b><br/><span style="color:${color}">${s.source.toUpperCase()}</span></div>`)
        .addTo(stationLayerRef.current);
    }
  }, [weatherStations]);

  // Update climate / ocean station markers
  useEffect(() => {
    if (!mapRef.current || !climateLayerRef.current) return;
    climateLayerRef.current.clearLayers();

    if (!layers.climateStations || !climateStations.length) return;

    // Safety limit — cap markers to prevent renderer memory crash
    const MAX_CLIMATE_MARKERS = 5000;
    const stationsToRender = climateStations.length > MAX_CLIMATE_MARKERS
      ? climateStations.slice(0, MAX_CLIMATE_MARKERS)
      : climateStations;

    const measurementMap = new Map<string, any>();
    for (const [id, m] of climateMeasurements) {
      measurementMap.set(id, m);
    }

    const typeColors: Record<string, string> = {
      buoy: '#00ffcc',
      argo_float: '#4fc3f7',
      bgc_argo_float: '#ffaa00',
      carbon_station: '#ff6600',
      weather_station: '#00aa88',
      storm: '#ff3366',
      lightning: '#ffeb3b',
    };

    for (const s of stationsToRender) {
      const isBuoy = s.type === 'buoy';
      const isArgo = s.type === 'argo_float' || s.type === 'bgc_argo_float';
      const isWeather = s.type === 'weather_station';
      const isCarbon = s.type === 'carbon_station';

      if (isBuoy && !layers.oceanBuoys) continue;
      if (isArgo && !layers.argoFloats) continue;
      if (isWeather && !layers.weatherStations) continue;
      if (isCarbon && !layers.carbonStations) continue;

      const color = typeColors[s.type] || '#c0c8d8';
      const m = measurementMap.get(s.id);

      let popupHtml = `<div class="custom-tooltip"><b>${s.name}</b><br/><span style="color:${color}">${s.source}</span> · ${s.type}`;
      if (s.lat !== undefined && s.lon !== undefined) {
        popupHtml += `<br/><span style="color:#5a6478">${s.lat.toFixed(2)}, ${s.lon.toFixed(2)}</span>`;
      }
      if (m) {
        const fields: string[] = [];
        if (m.waterTemp !== undefined) fields.push(`Water: ${m.waterTemp.toFixed(1)}°C`);
        if (m.airTemp !== undefined) fields.push(`Air: ${m.airTemp.toFixed(1)}°C`);
        if (m.salinity !== undefined) fields.push(`Sal: ${m.salinity.toFixed(1)}`);
        if (m.pressure !== undefined) fields.push(`Pres: ${m.pressure.toFixed(0)}hPa`);
        if (m.windSpeed !== undefined) fields.push(`Wind: ${m.windSpeed.toFixed(1)}`);
        if (m.waveHeight !== undefined) fields.push(`Wave: ${m.waveHeight.toFixed(1)}m`);
        if (m.co2 !== undefined) fields.push(`CO2: ${m.co2.toFixed(1)}ppm`);
        if (fields.length) popupHtml += `<br/><span style="color:#c0c8d8">${fields.join(' · ')}</span>`;
      }
      popupHtml += '</div>';

      const radius = s.type === 'storm' ? 8 : s.type === 'lightning' ? 6 : 5;

      // Storms and lightning stay as circle markers (transient events)
      if (s.type === 'storm' || s.type === 'lightning') {
        L.circleMarker([s.lat, s.lon], {
          radius,
          color,
          fillColor: color,
          fillOpacity: s.invalidated ? 0.2 : 0.7,
          weight: 1.5,
          className: s.invalidated ? 'opacity-40' : '',
        })
          .bindPopup(popupHtml)
          .addTo(climateLayerRef.current);
        continue;
      }

      // Pictographic icons for buoys, argo floats, carbon stations, weather stations
      const statusColor = s.invalidated ? '#dc2626' : '#10b981';
      const icon = buildClimateStationIcon(s.type, color, statusColor, !!s.invalidated);
      L.marker([s.lat, s.lon], { icon })
        .bindPopup(popupHtml)
        .addTo(climateLayerRef.current);
    }
  }, [climateStations, climateMeasurements, layers.climateStations, layers.oceanBuoys, layers.argoFloats, layers.weatherStations, layers.carbonStations]);

  // Update vessel markers — hybrid rendering:
  // Zoomed out (<=7): canvas circle markers (handles 10k+ vessels efficiently)
  // Zoomed in (>7): pictographic ship icons rotated to heading
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !vesselLayerRef.current) return;
    vesselLayerRef.current.clearLayers();

    if (!layers.vessels || !climateVessels.length) return;

    const zoom = map.getZoom();
    const useIcons = zoom > 5;

    // Safety net only — backend already filters stationary/in-port vessels
    // When using DOM icons (zoomed in), cap lower for performance
    const MAX_VESSEL_MARKERS = useIcons ? 2000 : 10000;
    const vesselsToRender = climateVessels.length > MAX_VESSEL_MARKERS
      ? climateVessels.slice(0, MAX_VESSEL_MARKERS)
      : climateVessels;

    for (const v of vesselsToRender) {
      const color = '#00aa88';
      let popupHtml = `<div class="custom-tooltip"><b>${v.name}</b><br/><span style="color:${color}">AIS Vessel</span>`;
      if (v.vesselType) popupHtml += `<br/>Type: ${v.vesselType}`;
      if (v.flag) popupHtml += `<br/>Flag: ${v.flag}`;
      if (v.speed !== undefined) popupHtml += `<br/>Speed: ${v.speed} kn`;
      if (v.destination) popupHtml += `<br/>Dest: ${v.destination}`;
      popupHtml += '</div>';

      if (useIcons) {
        // Ship icon rotated to vessel heading (DOM-based, only when zoomed in)
        const icon = buildVesselIcon(color, v.course, false);
        L.marker([v.lat, v.lon], { icon })
          .bindPopup(popupHtml)
          .addTo(vesselLayerRef.current);
      } else {
        // Canvas circle marker (efficient for thousands of vessels)
        L.circleMarker([v.lat, v.lon], {
          radius: 4,
          color,
          fillColor: color,
          fillOpacity: 0.6,
          weight: 1,
        })
          .bindPopup(popupHtml)
          .addTo(vesselLayerRef.current);
      }
    }
  }, [climateVessels, layers.vessels, mapZoom]);

  // Update aircraft markers (ADS-B from OpenSky Network)
  // Features: altitude color-coding, altitude filtering, on-demand metadata + flight tracks
  useEffect(() => {
    if (!mapRef.current || !aircraftLayerRef.current) return;
    aircraftLayerRef.current.clearLayers();

    if (!layers.aircraft) return;
    if (!aircraft || aircraft.length === 0) return;

    const zoom = mapRef.current.getZoom();
    const useIcons = zoom > 5;

    // Altitude filtering (from aircraftAltitudeFilter prop)
    const minAlt = aircraftAltitudeFilter?.min ?? -Infinity;
    const maxAlt = aircraftAltitudeFilter?.max ?? Infinity;
    const filtered = aircraft.filter((a: any) => {
      const altFt = a.altitudeFt ?? (a.onGround ? 0 : undefined);
      if (altFt === undefined) return true; // Show unknown altitude
      return altFt >= minAlt && altFt <= maxAlt;
    });

    // Cap for performance
    const MAX_AIRCRAFT = useIcons ? 2000 : 10000;
    const aircraftToRender = filtered.length > MAX_AIRCRAFT
      ? filtered.slice(0, MAX_AIRCRAFT)
      : filtered;

    for (const a of aircraftToRender) {
      // Color by altitude: high = blue, medium = cyan, low = yellow, ground = green
      let color = '#00aaff';
      const altFt = a.altitudeFt;
      if (a.onGround) color = '#10b981';
      else if (altFt === undefined) color = '#6b7280';
      else if (altFt > 30000) color = '#3b82f6';
      else if (altFt > 15000) color = '#06b6d4';
      else if (altFt > 5000) color = '#fbbf24';
      else color = '#f97316';

      const speedKt = a.velocityMs ? Math.round(a.velocityMs * 1.94384) : undefined;
      const icaoUpper = a.icao24.toUpperCase();

      // Popup with on-demand metadata loading button
      let popupHtml = `<div class="custom-tooltip" id="ac-popup-${a.icao24}">
        <b>${a.callsign}</b><br/>
        <span style="color:${color}">✈ ${icaoUpper}</span>`;
      if (a.originCountry) popupHtml += `<br/>Origin: ${a.originCountry}`;
      if (altFt !== undefined) popupHtml += `<br/>Alt: ${Math.round(altFt).toLocaleString()} ft`;
      if (speedKt !== undefined) popupHtml += `<br/>Speed: ${speedKt} kt`;
      if (a.heading !== undefined) popupHtml += `<br/>Heading: ${Math.round(a.heading)}°`;
      if (a.onGround) popupHtml += `<br/>Status: On ground`;
      popupHtml += `<br/><div id="ac-meta-${a.icao24}" style="margin-top:4px;font-size:10px;color:#888">Loading details...</div>`;
      popupHtml += `<div style="margin-top:4px;display:flex;gap:4px">`;
      popupHtml += `<button onclick="window._loadAircraftMeta('${a.icao24}')" style="font-size:9px;padding:2px 6px;cursor:pointer;background:#1a2030;color:#06b6d4;border:1px solid #06b6d4;border-radius:3px">Info</button>`;
      popupHtml += `<button onclick="window._loadAircraftTrack('${a.icao24}')" style="font-size:9px;padding:2px 6px;cursor:pointer;background:#1a2030;color:#fbbf24;border:1px solid #fbbf24;border-radius:3px">Track</button>`;
      popupHtml += `</div></div>`;

      if (useIcons) {
        // Plane icon rotated to heading
        const size = 18;
        const rotation = a.heading ?? 0;
        const svg = `<svg width="${size}" height="${size}" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg" style="transform:rotate(${rotation}deg);filter:drop-shadow(0 0 3px ${color})">
          <path d="M12 2 L13 9 L22 13 L22 15 L13 13 L13 18 L16 20 L16 22 L12 21 L8 22 L8 20 L11 18 L11 13 L2 15 L2 13 L11 9 Z" fill="${color}" stroke="${color}" stroke-width="0.5" stroke-linejoin="round"/>
        </svg>`;
        const icon = L.divIcon({
          className: 'pictographic-marker',
          html: svg,
          iconSize: [size, size],
          iconAnchor: [size / 2, size / 2],
          popupAnchor: [0, -size / 2],
        });
        L.marker([a.lat, a.lon], { icon })
          .bindPopup(popupHtml)
          .addTo(aircraftLayerRef.current);
      } else {
        // Canvas circle marker (efficient for thousands)
        L.circleMarker([a.lat, a.lon], {
          radius: 3,
          color,
          fillColor: color,
          fillOpacity: 0.7,
          weight: 1,
        })
          .bindPopup(popupHtml)
          .addTo(aircraftLayerRef.current);
      }
    }
  }, [aircraft, layers.aircraft, mapZoom, aircraftAltitudeFilter]);

  // Aircraft density heatmap — grid-based congestion visualization
  useEffect(() => {
    if (!mapRef.current || !aircraftLayerRef.current) return;
    if (!layers.aircraft || !aircraft || aircraft.length === 0) return;

    // Only show heatmap when zoomed out (dots mode) and aircraft count is high
    const zoom = mapRef.current.getZoom();
    if (zoom > 5) return;

    // Build a density grid (2-degree cells)
    const grid = new Map<string, { lat: number; lon: number; count: number }>();
    for (const a of aircraft) {
      const key = `${Math.floor(a.lat / 2) * 2},${Math.floor(a.lon / 2) * 2}`;
      const existing = grid.get(key);
      if (existing) {
        existing.count++;
      } else {
        grid.set(key, { lat: Math.floor(a.lat / 2) * 2 + 1, lon: Math.floor(a.lon / 2) * 2 + 1, count: 1 });
      }
    }

    // Draw density circles for high-congestion cells
    for (const cell of grid.values()) {
      if (cell.count < 10) continue; // Only show congested cells
      const opacity = Math.min(0.15, cell.count / 500);
      const radius = Math.min(30, 5 + cell.count / 10);
      L.circleMarker([cell.lat, cell.lon], {
        radius,
        color: '#f97316',
        fillColor: '#f97316',
        fillOpacity: opacity,
        weight: 0,
        interactive: false,
      }).addTo(aircraftLayerRef.current!);
    }
  }, [aircraft, layers.aircraft, mapZoom]);

  // Update earthquake markers (USGS)
  useEffect(() => {
    if (!mapRef.current || !seismicLayerRef.current) return;
    seismicLayerRef.current.clearLayers();
    if (!layers.earthquakes || !earthquakes || earthquakes.length === 0) return;

    for (const eq of earthquakes) {
      // Color by magnitude: red >=6, orange >=4.5, yellow >=3, green <3
      let color = '#10b981';
      if (eq.mag >= 6) color = '#ef4444';
      else if (eq.mag >= 4.5) color = '#f97316';
      else if (eq.mag >= 3) color = '#fbbf24';

      // Radius scales with magnitude
      const radius = Math.max(4, eq.mag * 3);

      let popupHtml = `<div class="custom-tooltip"><b>M${eq.mag.toFixed(1)} Earthquake</b><br/><span style="color:${color}">${eq.place}</span>`;
      popupHtml += `<br/>Depth: ${eq.depth.toFixed(1)} km`;
      popupHtml += `<br/>Time: ${new Date(eq.time).toLocaleString()}`;
      if (eq.tsunami) popupHtml += `<br/><span style="color:#ef4444">⚠ TSUNAMI WARNING</span>`;
      if (eq.alertLevel) popupHtml += `<br/>Alert: ${eq.alertLevel.toUpperCase()}`;
      popupHtml += `<br/><a href="${eq.url}" target="_blank">USGS Details</a></div>`;

      // Circle with pulsing animation for significant events
      L.circleMarker([eq.lat, eq.lon], {
        radius,
        color,
        fillColor: color,
        fillOpacity: 0.3,
        weight: 2,
      })
        .bindPopup(popupHtml)
        .addTo(seismicLayerRef.current);

      // Outer ring for M>=5
      if (eq.mag >= 5) {
        L.circleMarker([eq.lat, eq.lon], {
          radius: radius + 8,
          color,
          fillColor: 'transparent',
          fillOpacity: 0,
          weight: 1,
          opacity: 0.4,
          dashArray: '4,4',
        })
          .addTo(seismicLayerRef.current);
      }
    }
  }, [earthquakes, layers.earthquakes]);

  // Update wildfire markers (NASA FIRMS)
  useEffect(() => {
    if (!mapRef.current || !wildfireLayerRef.current) return;
    wildfireLayerRef.current.clearLayers();
    if (!layers.wildfires || !wildfires || wildfires.length === 0) return;

    const zoom = mapRef.current.getZoom();
    const useIcons = zoom > 5;

    // Cap for performance
    const MAX_FIRES = useIcons ? 3000 : 8000;
    const firesToRender = wildfires.length > MAX_FIRES
      ? wildfires.slice(0, MAX_FIRES)
      : wildfires;

    for (const fire of firesToRender) {
      // Color by brightness temperature
      let color = '#f97316';
      if (fire.brightness > 350) color = '#ef4444';
      else if (fire.brightness > 330) color = '#f97316';
      else color = '#fbbf24';

      let popupHtml = `<div class="custom-tooltip"><b>🔥 Active Fire</b><br/><span style="color:${color}">${fire.satellite} detection</span>`;
      popupHtml += `<br/>Brightness: ${fire.brightness}K`;
      popupHtml += `<br/>FRP: ${fire.frp.toFixed(1)} MW`;
      popupHtml += `<br/>Confidence: ${fire.confidence}`;
      popupHtml += `<br/>Acquired: ${new Date(fire.acqDate).toLocaleString()}`;
      popupHtml += `<br/>Day/Night: ${fire.daynight === 'D' ? 'Day' : 'Night'}</div>`;

      if (useIcons) {
        // Flame icon
        const size = 16;
        const svg = `<svg width="${size}" height="${size}" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg" style="filter:drop-shadow(0 0 3px ${color})">
          <path d="M12 2 C10 6 8 8 8 12 C8 16 10 18 12 18 C14 18 16 16 16 12 C16 8 14 6 12 2 Z M12 8 C11 10 10 11 10 13 C10 15 11 16 12 16 C13 16 14 15 14 13 C14 11 13 10 12 8 Z" fill="${color}" stroke="${color}" stroke-width="0.5"/>
        </svg>`;
        const icon = L.divIcon({
          className: 'pictographic-marker',
          html: svg,
          iconSize: [size, size],
          iconAnchor: [size / 2, size / 2],
          popupAnchor: [0, -size / 2],
        });
        L.marker([fire.lat, fire.lon], { icon })
          .bindPopup(popupHtml)
          .addTo(wildfireLayerRef.current);
      } else {
        L.circleMarker([fire.lat, fire.lon], {
          radius: 3,
          color,
          fillColor: color,
          fillOpacity: 0.7,
          weight: 1,
        })
          .bindPopup(popupHtml)
          .addTo(wildfireLayerRef.current);
      }
    }
  }, [wildfires, layers.wildfires, mapZoom]);

  // Update power grid interconnects — glowing network lines
  useEffect(() => {
    if (!mapRef.current || !gridInterconnectLayerRef.current) return;
    gridInterconnectLayerRef.current.clearLayers();

    if (!layers.gridInterconnects || !gridInterconnects?.length) return;

    const assetMap = new Map<string, GridAsset>();
    for (const a of gridAssets ?? []) assetMap.set(a.id, a);

    for (const link of gridInterconnects) {
      const src = assetMap.get(link.sourceAssetId);
      const tgt = assetMap.get(link.targetAssetId);
      if (!src || !tgt) continue;

      // Only show interconnects between visible asset types
      const srcVisible = isAssetTypeVisible(src.type, layers);
      const tgtVisible = isAssetTypeVisible(tgt.type, layers);
      if (!srcVisible && !tgtVisible) continue;

      const lineColor = link.type === 'fiber' ? '#ec4899' : link.type === 'dc_line' ? '#8b5cf6' : '#00ffcc';
      const dashArray = link.type === 'fiber' ? '2,3' : link.type === 'dc_line' ? '8,4' : undefined;
      const weight = link.type === 'fiber' ? 1 : 1.5;

      L.polyline([[src.lat, src.lon], [tgt.lat, tgt.lon]], {
        color: lineColor,
        weight,
        opacity: 0.5,
        dashArray,
        className: 'grid-interconnect-flow',
        interactive: false,
      }).addTo(gridInterconnectLayerRef.current);
    }
  }, [gridInterconnects, gridAssets, layers.gridInterconnects, layers.powerPlants, layers.substations, layers.dataCenters, layers.aiCenters, layers.renewableFarms, layers.batteryStorage]);

  // Update power grid asset markers — pictographic icons
  useEffect(() => {
    if (!mapRef.current || !powerGridLayerRef.current) return;
    powerGridLayerRef.current.clearLayers();

    if (!gridAssets?.length) return;

    for (const asset of gridAssets) {
      // Check if this asset type's layer is enabled
      if (!isAssetTypeVisible(asset.type, layers)) continue;

      const color = ASSET_TYPE_COLORS[asset.type] ?? '#6b7280';
      const health = gridAssetHealth?.get(asset.id);
      const status: GridIntegrityStatus = asset.invalidated ? 'invalidated' : health?.status ?? 'unknown';
      const statusColor = GRID_STATUS_COLORS[status];
      const isSelected = selectedGridAsset?.id === asset.id;

      const icon = buildGridAssetIcon(asset.type, color, statusColor, isSelected);

      const m = gridMeasurements?.get(asset.id);
      let popupHtml = `<div class="custom-tooltip"><b>${asset.name}</b><br/>`;
      popupHtml += `<span style="color:${color}">${ASSET_TYPE_LABELS[asset.type]}</span>`;
      if (asset.owner) popupHtml += `<br/><span style="color:#5a6478">${asset.owner}</span>`;
      if (asset.capacityMw) popupHtml += `<br/>Capacity: ${asset.capacityMw} MW`;
      if (asset.energyType) popupHtml += `<br/>Energy: ${asset.energyType}`;
      if (asset.voltageKv) popupHtml += `<br/>Voltage: ${asset.voltageKv} kV`;
      if (m) {
        const fields: string[] = [];
        if (m.generationMw !== undefined) fields.push(`Gen: ${m.generationMw.toFixed(0)} MW`);
        if (m.loadMw !== undefined) fields.push(`Load: ${m.loadMw.toFixed(0)} MW`);
        if (m.utilizationPercent !== undefined) fields.push(`Util: ${m.utilizationPercent.toFixed(0)}%`);
        if (m.pue !== undefined) fields.push(`PUE: ${m.pue.toFixed(2)}`);
        if (m.temperatureC !== undefined) fields.push(`Temp: ${m.temperatureC.toFixed(1)}°C`);
        if (m.frequencyHz !== undefined) fields.push(`Freq: ${m.frequencyHz.toFixed(2)} Hz`);
        if (m.storedMwh !== undefined) fields.push(`Stored: ${m.storedMwh.toFixed(0)} MWh`);
        if (fields.length) popupHtml += `<br/><span style="color:#c0c8d8">${fields.join(' · ')}</span>`;
      }
      if (health) {
        popupHtml += `<br/><span style="color:${statusColor}">Health: ${health.integrityScore.toFixed(0)}% (${status})</span>`;
      }
      popupHtml += '</div>';

      L.marker([asset.lat, asset.lon], { icon })
        .bindPopup(popupHtml)
        .on('click', () => {
          // Close the leaflet popup so the detail panel is the primary view
          mapRef.current?.closePopup();
          onSelectGridAsset?.(asset);
        })
        .addTo(powerGridLayerRef.current);
    }
  }, [gridAssets, gridMeasurements, gridAssetHealth, layers.powerPlants, layers.substations, layers.dataCenters, layers.aiCenters, layers.renewableFarms, layers.batteryStorage, selectedGridAsset, onSelectGridAsset]);

  // Update network connection arcs
  useEffect(() => {
    if (!mapRef.current || !networkLayerRef.current) return;
    networkLayerRef.current.clearLayers();

    if (!layers.networkConnections) return;
    if (!netConnections || netConnections.length === 0) return;
    if (!netUserLocation) return;

    const userLat = netUserLocation.lat;
    const userLon = netUserLocation.lon;

    // Limit to avoid overwhelming the map
    const MAX_ARCS = 500;
    const connsToRender = netConnections.length > MAX_ARCS
      ? netConnections.slice(0, MAX_ARCS)
      : netConnections;

    // Group by remote IP to avoid drawing duplicate arcs to same location
    const drawnIPs = new Set<string>();

    for (const conn of connsToRender) {
      if (!conn.geo) continue;
      const ipKey = conn.geo.ip;
      if (drawnIPs.has(ipKey)) continue;
      drawnIPs.add(ipKey);

      const remoteLat = conn.geo.lat;
      const remoteLon = conn.geo.lon;

      // Draw arc from user location to remote endpoint
      const latlngs: [number, number][] = [
        [userLat, userLon],
        [remoteLat, remoteLon],
      ];

      // Color by protocol
      const color = conn.protocol === 'UDP' ? '#f59e0b' : '#00aaff';

      // Curved arc using spline interpolation
      const midLat = (userLat + remoteLat) / 2;
      const midLon = (userLon + remoteLon) / 2;
      const dist = Math.sqrt((remoteLat - userLat) ** 2 + (remoteLon - userLon) ** 2);
      const offsetLat = midLat + dist * 0.15 * Math.sign(remoteLon - userLon || 1);
      const arcPoints: [number, number][] = [
        [userLat, userLon],
        [offsetLat, midLon],
        [remoteLat, remoteLon],
      ];

      L.polyline(arcPoints, {
        color,
        weight: 1,
        opacity: 0.4,
        className: 'network-arc',
      }).addTo(networkLayerRef.current);

      // Remote endpoint marker
      L.circleMarker([remoteLat, remoteLon], {
        radius: 3,
        color,
        fillColor: color,
        fillOpacity: 0.6,
        weight: 1,
      })
        .bindPopup(`<div class="custom-tooltip"><b>${conn.geo.ip}</b><br/>${conn.geo.city}, ${conn.geo.country}<br/>${conn.geo.isp}<br/>Process: ${conn.processName}</div>`)
        .addTo(networkLayerRef.current);
    }

    // User location marker with pulse
    L.circleMarker([userLat, userLon], {
      radius: 6,
      color: '#00ff88',
      fillColor: '#00ff88',
      fillOpacity: 0.8,
      weight: 2,
      className: 'network-user-marker',
    })
      .bindPopup('<div class="custom-tooltip"><b>Your Location</b><br/>Network monitoring active</div>')
      .addTo(networkLayerRef.current);
  }, [netConnections, netUserLocation, layers.networkConnections]);

  // Update selected location marker
  const lastLocationKey = useRef<string>('');
  useEffect(() => {
    if (!mapRef.current) return;
    if (locationMarkerRef.current) {
      mapRef.current.removeLayer(locationMarkerRef.current);
      locationMarkerRef.current = null;
    }
    if (selectedLocation) {
      const icon = L.divIcon({
        className: 'location-marker-icon',
        html: `<div class="location-marker-dot"></div>`,
        iconSize: [16, 16],
        iconAnchor: [8, 8],
      });
      locationMarkerRef.current = L.marker([selectedLocation.latitude, selectedLocation.longitude], { icon })
        .addTo(mapRef.current)
        .bindPopup(`<div class="custom-tooltip"><b>${selectedLocation.name}</b><br/>${selectedLocation.country}</div>`);
      // Only pan/fly when the actual coordinates change
      const key = `${selectedLocation.latitude.toFixed(3)},${selectedLocation.longitude.toFixed(3)}`;
      if (key !== lastLocationKey.current) {
        lastLocationKey.current = key;
        mapRef.current.flyTo([selectedLocation.latitude, selectedLocation.longitude], 8, { duration: 1.5 });
      }
    }
  }, [selectedLocation]);

  return (
    <div className="w-full h-full relative">
      <div ref={containerRef} className="w-full h-full" />
      {/* Radar status overlay */}
      {radarData && timeControl.frames.length > 0 && (
        <div className="absolute top-2 right-2 z-[1000] bg-cyber-panel/90 border border-cyber-border rounded px-2 py-1 text-[10px] text-cyber-text-dim pointer-events-none">
          <div className="flex items-center gap-1.5">
            <div className={`w-1.5 h-1.5 rounded-full ${layers.radar || layers.satellite ? 'bg-cyber-accent status-pulse' : 'bg-cyber-text-dim'}`} />
            <span>{timeControl.frameType === 'radar' ? 'RADAR' : 'SATELLITE'}: </span>
            <span className="text-cyber-text">
              {formatFrameTime(timeControl.frames[timeControl.currentFrameIndex]?.time || 0)}
            </span>
            <span className="text-cyber-text-dim">({timeControl.frames.length} frames)</span>
          </div>
          {timeControl.frameType === 'radar' && (
            <div className="text-[8px] text-cyber-text-dim mt-0.5">
              Precipitation radar — transparent when dry
            </div>
          )}
        </div>
      )}
      {/* No data warning */}
      {radarData && timeControl.frameType === 'satellite' && timeControl.frames.length === 0 && (
        <div className="absolute top-2 right-2 z-[1000] bg-cyber-warning/10 border border-cyber-warning/30 rounded px-2 py-1 text-[10px] text-cyber-warning pointer-events-none">
          Satellite data temporarily unavailable
        </div>
      )}
      {/* Regional Temperatures Panel */}
      {climateStats?.regionalAverages && climateStats.regionalAverages.length > 0 && (
        <RegionalTempPanel regions={climateStats.regionalAverages} />
      )}
      {/* Weather grid layer legend */}
      {(() => {
        const activeGrid = WEATHER_GRID_LAYERS.find(l => layers[l.key]);
        if (!activeGrid) return null;
        const scale = activeGrid.colorScale;
        const minVal = scale[0][0];
        const maxVal = scale[scale.length - 1][0];
        return (
          <div className="absolute bottom-2 left-2 z-[1000] bg-cyber-panel/90 border border-cyber-border rounded px-2 py-1.5 text-[10px] pointer-events-none">
            <div className="text-cyber-text font-bold mb-1">{activeGrid.label} ({activeGrid.unit})</div>
            <div className="flex items-center gap-1">
              <span className="text-cyber-text-dim">{minVal}</span>
              <div className="h-2 w-32 rounded" style={{
                background: `linear-gradient(to right, ${scale.map(([v, r, g, b, a]) => `rgba(${r},${g},${b},${a / 255})`).join(',')})`,
              }} />
              <span className="text-cyber-text-dim">{maxVal}</span>
            </div>
            <div className="text-[8px] text-cyber-text-dim mt-0.5">Open-Meteo · auto model</div>
          </div>
        );
      })()}
    </div>
  );
}

function RegionalTempPanel({ regions }: { regions: RegionalAverage[] }) {
  const [expanded, setExpanded] = useState(true);

  const oceanRegions = regions.filter(r => r.regionType === 'ocean' && r.stationCount > 0);
  const landRegions = regions.filter(r => r.regionType === 'land' && r.stationCount > 0);

  if (oceanRegions.length === 0 && landRegions.length === 0) return null;

  const tempColor = (temp: number, isOcean: boolean) => {
    if (isOcean) {
      if (temp > 25) return '#ff6600';
      if (temp > 15) return '#ffaa00';
      if (temp > 5) return '#4fc3f7';
      return '#4488ff';
    }
    if (temp > 30) return '#ff3366';
    if (temp > 20) return '#ffaa00';
    if (temp > 10) return '#88dd44';
    if (temp > 0) return '#4fc3f7';
    return '#4488ff';
  };

  const allTemps = regions.map(r => r.avgTemp);
  const globalAvg = allTemps.length > 0 ? allTemps.reduce((a, b) => a + b, 0) / allTemps.length : 0;

  return (
    <div className="absolute top-2 left-2 z-[1000] w-56 bg-cyber-panel/95 backdrop-blur border border-cyber-border rounded shadow-lg overflow-hidden">
      <button
        onClick={() => setExpanded(!expanded)}
        className="w-full flex items-center justify-between px-2.5 py-2 bg-cyber-accent/5 hover:bg-cyber-accent/10 transition-colors"
      >
        <div className="flex items-center gap-1.5">
          <span className="text-cyber-accent text-xs font-bold uppercase tracking-wider">Region Temps</span>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="text-[10px] text-cyber-text-dim">{regions.length} regions</span>
          <span className="text-cyber-text-dim text-[10px]">{expanded ? '▾' : '▸'}</span>
        </div>
      </button>
      {expanded && (
        <div className="max-h-72 overflow-y-auto">
          {/* Global average */}
          <div className="px-2.5 py-1.5 border-b border-cyber-border bg-cyber-bg/30">
            <div className="flex items-center justify-between">
              <span className="text-[10px] text-cyber-text-dim uppercase tracking-wider">Global Avg</span>
              <span className="text-sm font-bold" style={{ color: tempColor(globalAvg, false) }}>
                {globalAvg.toFixed(1)}°C
              </span>
            </div>
          </div>

          {/* Ocean Basins */}
          {oceanRegions.length > 0 && (
            <div className="px-2.5 py-1.5">
              <div className="text-[9px] uppercase tracking-wider text-cyan-400 mb-1 flex items-center gap-1">
                <span>🌊</span> Ocean Basins
              </div>
              <div className="space-y-0.5">
                {oceanRegions.map(r => (
                  <div key={r.regionId} className="flex items-center justify-between text-[10px]">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <div className="w-2 h-2 rounded-full flex-shrink-0" style={{ background: tempColor(r.avgTemp, true) }} />
                      <span className="text-cyber-text-dim truncate">{r.name}</span>
                    </div>
                    <div className="flex items-center gap-1 flex-shrink-0">
                      <span className="font-bold" style={{ color: tempColor(r.avgTemp, true) }}>{r.avgTemp.toFixed(1)}°</span>
                      <span className="text-[8px] text-cyber-text-dim">{r.stationCount}st</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Continents */}
          {landRegions.length > 0 && (
            <div className="px-2.5 py-1.5 border-t border-cyber-border">
              <div className="text-[9px] uppercase tracking-wider text-lime-400 mb-1 flex items-center gap-1">
                <span>🌍</span> Continents
              </div>
              <div className="space-y-0.5">
                {landRegions.map(r => (
                  <div key={r.regionId} className="flex items-center justify-between text-[10px]">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <div className="w-2 h-2 rounded-full flex-shrink-0" style={{ background: tempColor(r.avgTemp, false) }} />
                      <span className="text-cyber-text-dim truncate">{r.name}</span>
                    </div>
                    <div className="flex items-center gap-1 flex-shrink-0">
                      <span className="font-bold" style={{ color: tempColor(r.avgTemp, false) }}>{r.avgTemp.toFixed(1)}°</span>
                      <span className="text-[8px] text-cyber-text-dim">{r.stationCount}st</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function computeDestinationPoint(lat: number, lon: number, bearing: number, distance: number): [number, number] {
  const R = 6371000;
  const brng = (bearing * Math.PI) / 180;
  const lat1 = (lat * Math.PI) / 180;
  const lon1 = (lon * Math.PI) / 180;

  const lat2 = Math.asin(
    Math.sin(lat1) * Math.cos(distance / R) + Math.cos(lat1) * Math.sin(distance / R) * Math.cos(brng)
  );
  const lon2 =
    lon1 +
    Math.atan2(
      Math.sin(brng) * Math.sin(distance / R) * Math.cos(lat1),
      Math.cos(distance / R) - Math.sin(lat1) * Math.sin(lat2)
    );

  return [(lat2 * 180) / Math.PI, (lon2 * 180) / Math.PI];
}
