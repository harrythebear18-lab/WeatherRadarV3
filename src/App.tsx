import { useState, useCallback, useRef, useEffect, useMemo } from 'react';
import { useWeatherData } from './hooks/useWeatherData';
import { useGridData } from './hooks/useGridData';
import { useNetworkData } from './hooks/useNetworkData';
import WeatherMap from './components/WeatherMap';
import StatsBar from './components/StatsBar';
import LayerPanel from './components/LayerPanel';
import TimeControl from './components/TimeControl';
import LocationSearch from './components/LocationSearch';
import WeatherPanel from './components/WeatherPanel';
import WeatherStationPanel from './components/WeatherStationPanel';
import WebcamPanel from './components/WebcamPanel';
import AlertPanel from './components/AlertPanel';
import DataVerificationPanel from './components/DataVerificationPanel';
import PredictionPanel from './components/PredictionPanel';
import { MapStyle, WeatherStation, WebcamFeed } from './types';
import ClimatePanel from './components/ClimatePanel';
import { ClimateIntegrityPanel } from './components/ClimateIntegrityPanel';
import { ChevronLeft, ChevronRight, Radio, Video, CloudRain, ShieldCheck, Waves, Activity, Brain, Zap, Wifi, Network, Gauge, Download } from 'lucide-react';
import { GridAsset } from './types/grid';
import AssetDetailPanel from './components/AssetDetailPanel';
import AssetList from './components/grid/AssetList';
import IntegrityDashboard from './components/grid/IntegrityDashboard';
import EnergyMixPanel from './components/grid/EnergyMixPanel';
import GridAlertPanel from './components/grid/AlertPanel';
import NetConnectionList from './components/network/ConnectionList';
import NetNetworkHealth from './components/network/NetworkHealth';
import NetVPNPanel from './components/network/VPNPanel';
import NetAlertPanel from './components/network/AlertPanel';
import NetOutageHistory from './components/network/OutageHistory';
import NetSpeedTestPanel from './components/network/SpeedTestPanel';
import NetDNSTestPanel from './components/network/DNSTestPanel';
import NetBandwidthPanel from './components/network/BandwidthPanel';
import NetTrafficGraph from './components/network/TrafficGraph';
import NetStatsBar from './components/network/StatsBar';

type RightPanelTab = 'weather' | 'stations' | 'webcams' | 'verify' | 'climate' | 'integrity' | 'prediction' | 'grid' | 'gridIntegrity' | 'energy' | 'netConnections' | 'netHealth' | 'netVPN' | 'netSpeedTest' | 'netDNS' | 'netBandwidth';

export default function App() {
  const {
    radarData,
    weatherData,
    verification,
    isVerifying,
    selectedLocation,
    weatherStations,
    stormCells,
    lightningStrikes,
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
  } = useWeatherData();

  const {
    assets: gridAssets,
    measurements: gridMeasurements,
    measurementHistory: gridMeasurementHistory,
    interconnects: gridInterconnects,
    stats: gridStats,
    isConnected: isGridConnected,
    alerts: gridAlerts,
    integrity: gridIntegrity,
    crossDomainEnabled,
    toggleCrossDomain,
  } = useGridData();

  const {
    connections: netConnections,
    stats: netStats,
    trafficHistory: netTrafficHistory,
    alerts: netAlerts,
    health: netHealth,
    outages: netOutages,
    activeOutage: netActiveOutage,
    vpnStatus: netVpnStatus,
    userLocation: netUserLocation,
    pendingGeoLookups: netPendingGeoLookups,
    whitelist: netWhitelist,
    isSnoozed: netIsSnoozed,
    clearAlerts: clearNetAlerts,
    snoozeAlerts: snoozeNetAlerts,
    whitelistProcess: whitelistNetProcess,
    unwhitelistProcess: unwhitelistNetProcess,
    refreshVPN: refreshNetVPN,
  } = useNetworkData();

  // Build asset health map from integrity update
  const gridAssetHealthMap = useMemo(() => {
    const m = new Map<string, any>();
    if (gridIntegrity?.assetHealth) {
      for (const [id, health] of gridIntegrity.assetHealth) {
        m.set(id, health);
      }
    }
    return m;
  }, [gridIntegrity]);

  // Build cross-verification map from integrity update
  const gridVerificationMap = useMemo(() => {
    const m = new Map<string, any>();
    if (gridIntegrity?.crossVerifications) {
      for (const v of gridIntegrity.crossVerifications) {
        m.set(v.assetId, v);
      }
    }
    return m;
  }, [gridIntegrity]);

  const [mapStyle, setMapStyle] = useState<MapStyle>('dark');
  const [showLeftSidebar, setShowLeftSidebar] = useState(true);
  const [showRightSidebar, setShowRightSidebar] = useState(true);
  const [leftWidth, setLeftWidth] = useState(288); // w-72 = 288px
  const [rightWidth, setRightWidth] = useState(320); // w-80 = 320px
  const [rightTab, setRightTab] = useState<RightPanelTab>('weather');
  const [selectedStation, setSelectedStation] = useState<WeatherStation | null>(null);
  const [selectedWebcam, setSelectedWebcam] = useState<WebcamFeed | null>(null);
  const [selectedGridAsset, setSelectedGridAsset] = useState<GridAsset | null>(null);
  const [aircraftAltitudeFilter, setAircraftAltitudeFilter] = useState<{ min: number; max: number }>({ min: -Infinity, max: Infinity });

  const handlePlayPause = useCallback(() => {
    setPlayState(timeControl.playState === 'playing' ? 'paused' : 'playing');
  }, [timeControl.playState, setPlayState]);

  const handleMapClick = useCallback((lat: number, lon: number) => {
    setMapLocation(lat, lon);
  }, [setMapLocation]);

  const handleSelectStation = useCallback((station: WeatherStation) => {
    setSelectedStation(station);
  }, []);

  const handleSelectWebcam = useCallback((cam: WebcamFeed) => {
    setSelectedWebcam(cam);
  }, []);

  // Drag-to-resize for sidebars
  const draggingRef = useRef<'left' | 'right' | null>(null);

  useEffect(() => {
    if (!draggingRef.current) return;
    const onMove = (e: MouseEvent) => {
      if (draggingRef.current === 'left') {
        setLeftWidth(Math.max(200, Math.min(500, e.clientX)));
      } else if (draggingRef.current === 'right') {
        const w = window.innerWidth - e.clientX;
        setRightWidth(Math.max(240, Math.min(600, w)));
      }
    };
    const onUp = () => { draggingRef.current = null; document.body.style.cursor = ''; document.body.style.userSelect = ''; };
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
    document.body.style.cursor = 'col-resize';
    document.body.style.userSelect = 'none';
    return () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
      document.body.style.cursor = '';
      document.body.style.userSelect = '';
    };
  }, [draggingRef.current]);

  const startDrag = useCallback((side: 'left' | 'right') => {
    draggingRef.current = side;
  }, []);

  const locationName = selectedLocation
    ? `${selectedLocation.name}${selectedLocation.country ? ', ' + selectedLocation.country : ''}`
    : '';

  return (
    <div className="flex flex-col h-screen w-screen bg-cyber-bg">
      {/* Top stats bar */}
      <StatsBar
        weatherData={weatherData}
        stormCells={stormCells}
        radarData={radarData}
        lightningStrikes={lightningStrikes}
        isLoadingRadar={isLoadingRadar}
        error={error}
        isClimateConnected={isClimateConnected}
        lastClimateUpdate={lastClimateUpdate}
        climateStationCount={climateStations.length}
      />

      {/* Main content area */}
      <div className="flex flex-1 overflow-hidden">
        {/* Left sidebar - Search + Layers */}
        {showLeftSidebar ? (
          <>
            <div style={{ width: leftWidth }} className="flex-shrink-0 flex flex-col bg-cyber-panel border-r border-cyber-border overflow-y-auto">
            <div className="p-3 border-b border-cyber-border">
              <LocationSearch
                onSearch={search}
                onSelect={selectLocation}
                selectedLocation={selectedLocation}
              />
            </div>
            <LayerPanel
              layers={layers}
              onToggle={toggleLayer}
              mapStyle={mapStyle}
              onMapStyleChange={setMapStyle}
              aircraftAltitudeFilter={aircraftAltitudeFilter}
              onAircraftAltitudeFilterChange={setAircraftAltitudeFilter}
            />
            {/* Selected webcam quick view */}
            {selectedWebcam && (
              <div className="p-2 border-t border-cyber-border">
                <div className="text-[10px] text-cyber-text-dim uppercase mb-1">Selected Webcam</div>
                <div className="text-xs text-cyber-text truncate">{selectedWebcam.name}</div>
                <div className="text-[10px] text-cyber-text-dim">{selectedWebcam.country} · {selectedWebcam.category}</div>
              </div>
            )}
            {/* Selected station quick view */}
            {selectedStation && (
              <div className="p-2 border-t border-cyber-border">
                <div className="text-[10px] text-cyber-text-dim uppercase mb-1">Selected Station</div>
                <div className="text-xs text-cyber-text truncate">{selectedStation.name}</div>
                <div className="text-[10px] text-cyber-text-dim">
                  {selectedStation.source.toUpperCase()} · {selectedStation.distance?.toFixed(1)}km
                </div>
              </div>
            )}
          </div>
          {/* Drag handle for left sidebar */}
          <div
            onMouseDown={() => startDrag('left')}
            className="w-1 bg-cyber-border hover:bg-cyber-accent cursor-col-resize flex-shrink-0 transition-colors"
            title="Drag to resize"
          />
          </>
        ) : null}

        {/* Sidebar toggle */}
        <button
          onClick={() => setShowLeftSidebar(!showLeftSidebar)}
          className="w-4 bg-cyber-border hover:bg-cyber-accent-dim transition-colors flex items-center justify-center flex-shrink-0 border-r border-cyber-border"
          title={showLeftSidebar ? 'Hide panel' : 'Show panel'}
        >
          {showLeftSidebar ? (
            <ChevronLeft size={12} className="text-cyber-text-dim" />
          ) : (
            <ChevronRight size={12} className="text-cyber-text-dim" />
          )}
        </button>

        {/* Center - Map + Time controls */}
        <div className="flex-1 flex flex-col relative">
          <div className="flex-1 relative">
            <WeatherMap
              radarData={radarData}
              layers={layers}
              stormCells={stormCells}
              lightningStrikes={lightningStrikes}
              weatherStations={weatherStations}
              climateStations={climateStations}
              climateMeasurements={climateMeasurements}
              climateVessels={climateVessels}
              aircraft={aircraft}
              earthquakes={earthquakes}
              wildfires={wildfires}
              spaceWeather={spaceWeather}
              aircraftAltitudeFilter={aircraftAltitudeFilter}
              climateStats={climateStats}
              selectedLocation={selectedLocation}
              timeControl={timeControl}
              mapStyle={mapStyle}
              predictionUpdate={predictionUpdate}
              onMapClick={handleMapClick}
              gridAssets={gridAssets}
              gridMeasurements={gridMeasurements}
              gridInterconnects={gridInterconnects}
              gridAssetHealth={gridAssetHealthMap}
              selectedGridAsset={selectedGridAsset}
              onSelectGridAsset={setSelectedGridAsset}
              netConnections={netConnections}
              netUserLocation={netUserLocation}
            />
            <AlertPanel
              stormCells={stormCells}
              weatherAlerts={weatherData?.alerts}
              layers={layers}
            />
            {selectedGridAsset && (
              <AssetDetailPanel
                asset={selectedGridAsset}
                measurement={gridMeasurements.get(selectedGridAsset.id)}
                health={gridAssetHealthMap.get(selectedGridAsset.id)}
                verification={gridVerificationMap.get(selectedGridAsset.id)}
                interconnects={gridInterconnects}
                history={gridMeasurementHistory.get(selectedGridAsset.id) ?? []}
                onClose={() => setSelectedGridAsset(null)}
              />
            )}
          </div>

          {/* Bottom time control */}
          <TimeControl
            timeControl={timeControl}
            isLive={isLive}
            onPlayPause={handlePlayPause}
            onFrameChange={setFrameIndex}
            onSpeedChange={setPlaySpeed}
            onFrameTypeChange={setFrameType}
            onGoLive={goLive}
          />
        </div>

        {/* Right sidebar toggle */}
        <button
          onClick={() => setShowRightSidebar(!showRightSidebar)}
          className="w-4 bg-cyber-border hover:bg-cyber-accent-dim transition-colors flex items-center justify-center flex-shrink-0 border-l border-cyber-border"
          title={showRightSidebar ? 'Hide panel' : 'Show panel'}
        >
          {showRightSidebar ? (
            <ChevronRight size={12} className="text-cyber-text-dim" />
          ) : (
            <ChevronLeft size={12} className="text-cyber-text-dim" />
          )}
        </button>

        {/* Right sidebar - Weather / Stations / Webcams */}
        {showRightSidebar ? (
          <>
          {/* Drag handle for right sidebar */}
          <div
            onMouseDown={() => startDrag('right')}
            className="w-1 bg-cyber-border hover:bg-cyber-accent cursor-col-resize flex-shrink-0 transition-colors"
            title="Drag to resize"
          />
          <div style={{ width: rightWidth }} className="flex-shrink-0 flex flex-col bg-cyber-panel border-l border-cyber-border">
            {/* Tab selector — two rows of 8, equally sized */}
            <div className="border-b border-cyber-border">
              <div className="flex">
              <TabButton
                active={rightTab === 'weather'}
                onClick={() => setRightTab('weather')}
                icon={CloudRain}
                label="Weather"
              />
              <TabButton
                active={rightTab === 'stations'}
                onClick={() => setRightTab('stations')}
                icon={Radio}
                label="Stations"
              />
              <TabButton
                active={rightTab === 'webcams'}
                onClick={() => setRightTab('webcams')}
                icon={Video}
                label="Cams"
              />
              <TabButton
                active={rightTab === 'verify'}
                onClick={() => setRightTab('verify')}
                icon={ShieldCheck}
                label="Verify"
              />
              <TabButton
                active={rightTab === 'climate'}
                onClick={() => setRightTab('climate')}
                icon={Waves}
                label="Ocean"
              />
              <TabButton
                active={rightTab === 'integrity'}
                onClick={() => setRightTab('integrity')}
                icon={Activity}
                label="Integ"
              />
              <TabButton
                active={rightTab === 'prediction'}
                onClick={() => setRightTab('prediction')}
                icon={Brain}
                label="Predict"
              />
              <TabButton
                active={rightTab === 'grid'}
                onClick={() => setRightTab('grid')}
                icon={Zap}
                label="Grid"
              />
              </div>
              <div className="flex border-t border-cyber-border/30">
              <TabButton
                active={rightTab === 'gridIntegrity'}
                onClick={() => setRightTab('gridIntegrity')}
                icon={ShieldCheck}
                label="Grid Ver"
              />
              <TabButton
                active={rightTab === 'energy'}
                onClick={() => setRightTab('energy')}
                icon={Activity}
                label="Energy"
              />
              <TabButton
                active={rightTab === 'netConnections'}
                onClick={() => setRightTab('netConnections')}
                icon={Network}
                label="Net"
              />
              <TabButton
                active={rightTab === 'netHealth'}
                onClick={() => setRightTab('netHealth')}
                icon={Gauge}
                label="Health"
              />
              <TabButton
                active={rightTab === 'netVPN'}
                onClick={() => setRightTab('netVPN')}
                icon={ShieldCheck}
                label="VPN"
              />
              <TabButton
                active={rightTab === 'netSpeedTest'}
                onClick={() => setRightTab('netSpeedTest')}
                icon={Download}
                label="Speed"
              />
              <TabButton
                active={rightTab === 'netDNS'}
                onClick={() => setRightTab('netDNS')}
                icon={Wifi}
                label="DNS"
              />
              <TabButton
                active={rightTab === 'netBandwidth'}
                onClick={() => setRightTab('netBandwidth')}
                icon={Activity}
                label="Traffic"
              />
              </div>
            </div>

            {/* Tab content */}
            <div className="flex-1 overflow-hidden">
              {rightTab === 'weather' && (
                <WeatherPanel
                  weatherData={weatherData}
                  stormCells={stormCells}
                  isLoading={isLoadingWeather}
                  locationName={locationName}
                />
              )}
              {rightTab === 'stations' && (
                <WeatherStationPanel
                  lat={selectedLocation?.latitude ?? null}
                  lon={selectedLocation?.longitude ?? null}
                  onSelectStation={handleSelectStation}
                />
              )}
              {rightTab === 'webcams' && (
                <WebcamPanel
                  lat={selectedLocation?.latitude ?? null}
                  lon={selectedLocation?.longitude ?? null}
                  onSelectWebcam={handleSelectWebcam}
                />
              )}
              {rightTab === 'verify' && (
                <div className="h-full overflow-y-auto">
                  {/* Location-based weather verification */}
                  <div className="flex items-center gap-2 px-3 py-2 border-b border-cyber-border sticky top-0 bg-cyber-panel z-10">
                    <ShieldCheck size={14} className={isVerifying ? 'text-cyber-warning animate-pulse' : 'text-cyber-accent'} />
                    <span className="text-xs font-bold text-cyber-text uppercase tracking-wider">Weather Verification</span>
                    {isVerifying && <span className="text-[10px] text-cyber-warning ml-auto">Checking sources...</span>}
                  </div>
                  <DataVerificationPanel verification={verification} />

                  {/* Divider between the two systems */}
                  <div className="flex items-center gap-2 px-3 py-2 border-y border-cyber-border bg-cyber-bg/30 sticky top-0 bg-cyber-panel z-10">
                    <Activity size={14} className="text-cyber-accent" />
                    <span className="text-xs font-bold text-cyber-text uppercase tracking-wider">Climate Integrity Verification</span>
                    <span className="text-[10px] text-cyber-text-dim ml-auto">Always on</span>
                  </div>

                  {/* Always-on climate integrity from backend */}
                  <ClimateIntegrityPanel
                    integrity={climateIntegrity}
                    alerts={climateAlerts}
                    onSnooze={(ms) => (window as any).electronAPI?.snoozeAlerts?.(ms)}
                    onWhitelist={(stationId) => (window as any).electronAPI?.whitelistStation?.(stationId)}
                  />
                </div>
              )}
              {rightTab === 'climate' && (
                <ClimatePanel
                  stations={climateStations}
                  measurements={climateMeasurements}
                  isConnected={isClimateConnected}
                  lastUpdate={lastClimateUpdate}
                  stats={climateStats}
                  traffic={climateTraffic}
                  vessels={climateVessels}
                  integrity={climateIntegrity}
                />
              )}
              {rightTab === 'integrity' && (
                <div className="h-full overflow-y-auto">
                  <ClimateIntegrityPanel
                    integrity={climateIntegrity}
                    alerts={climateAlerts}
                    onSnooze={(ms) => (window as any).electronAPI?.snoozeAlerts?.(ms)}
                    onWhitelist={(stationId) => (window as any).electronAPI?.whitelistStation?.(stationId)}
                  />
                </div>
              )}
              {rightTab === 'prediction' && (
                <PredictionPanel prediction={predictionUpdate} />
              )}
              {rightTab === 'grid' && (
                <div className="h-full flex flex-col">
                  {/* Cross-domain influence toggle */}
                  <div className="flex items-center justify-between px-3 py-2 border-b border-cyber-border bg-cyber-bg/30">
                    <div className="flex items-center gap-2">
                      <CloudRain size={12} className="text-cyber-accent" />
                      <span className="text-[10px] uppercase tracking-wider text-cyber-text-dim font-bold">Weather → Grid</span>
                    </div>
                    <button
                      onClick={() => toggleCrossDomain(!crossDomainEnabled)}
                      className={`relative w-9 h-5 rounded-full transition-colors ${crossDomainEnabled ? 'bg-cyber-accent' : 'bg-cyber-border'}`}
                      title="Toggle cross-domain weather influence on grid risk alerts"
                    >
                      <span className={`absolute top-0.5 w-4 h-4 rounded-full bg-white transition-transform ${crossDomainEnabled ? 'translate-x-4' : 'translate-x-0.5'}`} />
                    </button>
                  </div>
                  {crossDomainEnabled && (
                    <div className="px-3 py-1.5 bg-emerald-900/10 border-b border-emerald-800/20 text-[9px] text-emerald-400">
                      Cross-domain active — grid assets near storms/lightning will receive weather-correlated risk alerts
                    </div>
                  )}
                  <GridAlertPanel
                    alerts={gridAlerts}
                    onClear={() => (window as any).electronAPI?.clearGridAlerts?.()}
                    snoozeUntil={null}
                    onSnooze={(mins) => (window as any).electronAPI?.snoozeGridAlerts?.(mins)}
                    whitelist={[]}
                    onWhitelist={(id) => (window as any).electronAPI?.whitelistAsset?.(id)}
                  />
                  <AssetList
                    assets={gridAssets}
                    measurements={gridMeasurements}
                    selectedAsset={selectedGridAsset}
                    onSelectAsset={setSelectedGridAsset}
                    verMap={gridVerificationMap}
                  />
                </div>
              )}
              {rightTab === 'gridIntegrity' && (
                <IntegrityDashboard integrity={gridIntegrity} />
              )}
              {rightTab === 'energy' && (
                <div className="h-full overflow-y-auto custom-scrollbar">
                  <EnergyMixPanel assets={gridAssets} measurements={gridMeasurements} />
                </div>
              )}
              {rightTab === 'netConnections' && (
                <div className="h-full flex flex-col">
                  {netStats && <NetStatsBar stats={netStats} isConnected={true} pendingGeoLookups={netPendingGeoLookups} />}
                  <NetAlertPanel
                    alerts={netAlerts}
                    onClear={clearNetAlerts}
                    snoozeUntil={netIsSnoozed ? Date.now() + 60000 : null}
                    onSnooze={snoozeNetAlerts}
                    whitelist={netWhitelist}
                    onWhitelist={whitelistNetProcess}
                  />
                  <NetConnectionList
                    connections={netConnections}
                    onSelectConnection={() => {}}
                    selectedConnection={null}
                  />
                </div>
              )}
              {rightTab === 'netHealth' && (
                <div className="h-full overflow-y-auto custom-scrollbar">
                  <NetNetworkHealth health={netHealth} />
                  <NetOutageHistory outages={netOutages} activeOutage={netActiveOutage} />
                </div>
              )}
              {rightTab === 'netVPN' && (
                <div className="h-full overflow-y-auto custom-scrollbar">
                  <NetVPNPanel vpnStatus={netVpnStatus} onRefresh={refreshNetVPN} />
                </div>
              )}
              {rightTab === 'netSpeedTest' && (
                <div className="h-full overflow-y-auto custom-scrollbar">
                  <NetSpeedTestPanel />
                </div>
              )}
              {rightTab === 'netDNS' && (
                <div className="h-full overflow-y-auto custom-scrollbar">
                  <NetDNSTestPanel />
                </div>
              )}
              {rightTab === 'netBandwidth' && (
                <div className="h-full overflow-y-auto custom-scrollbar">
                  <NetTrafficGraph data={netTrafficHistory} />
                  <NetBandwidthPanel />
                </div>
              )}
            </div>
          </div>
          </>
        ) : null}
      </div>
    </div>
  );
}

function TabButton({
  active,
  onClick,
  icon: Icon,
  label,
}: {
  active: boolean;
  onClick: () => void;
  icon: typeof CloudRain;
  label: string;
}) {
  return (
    <button
      onClick={onClick}
      title={label}
      className={`flex items-center justify-center gap-1 px-1 py-2 text-[10px] transition-all ${
        active
          ? 'bg-cyber-accent/10 text-cyber-accent border-b-2 border-cyber-accent'
          : 'text-cyber-text-dim hover:text-cyber-text hover:bg-cyber-border border-b-2 border-transparent'
      }`}
      style={{ flex: '1 1 0', minWidth: 0 }}
    >
      <Icon size={12} />
      <span className="truncate">{label}</span>
    </button>
  );
}
