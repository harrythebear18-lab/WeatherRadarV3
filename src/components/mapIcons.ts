import L from 'leaflet';
import { AssetType } from '../types/grid';

// ─── Pictographic SVG icon builder for map markers ───
// Each asset/station type gets a distinct, recognizable shape with a glowing status ring.
// This makes the map instantly readable — buoys look like buoys, ships like ships, etc.

interface IconOptions {
  color: string;        // fill color
  statusColor: string;  // status ring color (green/amber/red)
  size?: number;        // pixel size
  selected?: boolean;   // enlarged + stronger glow
  rotation?: number;    // degrees, for vessels/floats that point in a direction
}

function svgIcon(svgInner: string, opts: IconOptions): L.DivIcon {
  const size = opts.size ?? (opts.selected ? 28 : 20);
  const stroke = opts.selected ? 3 : 2;
  const glowClass = opts.selected ? 'grid-marker-glow-strong' : 'grid-marker-glow';
  const rotation = opts.rotation ? `transform="rotate(${opts.rotation} ${size / 2} ${size / 2})"` : '';

  const svg = `<svg width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" xmlns="http://www.w3.org/2000/svg" ${rotation}>
    <defs>
      <filter id="glow-${size}-${opts.color.replace('#', '')}">
        <feGaussianBlur stdDeviation="1.5" result="blur"/>
        <feMerge><feMergeNode in="blur"/><feMergeNode in="SourceGraphic"/></feMerge>
      </filter>
    </defs>
    ${svgInner.replace(/__COLOR__/g, opts.color).replace(/__STROKE__/g, opts.statusColor).replace(/__STROKE_WIDTH__/g, String(stroke)).replace(/__SIZE__/g, String(size)).replace(/__HALF_MINUS_1__/g, String(size / 2 - 1)).replace(/__HALF__/g, String(size / 2))}
  </svg>`;

  return L.divIcon({
    className: `pictographic-marker ${glowClass}`,
    html: svg,
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
    popupAnchor: [0, -size / 2],
  });
}

// ─── Grid asset icons ───

function powerPlantIcon(opts: IconOptions): L.DivIcon {
  // Cooling tower + smokestack silhouette
  const s = opts.size ?? 20;
  const inner = `
    <circle cx="__HALF__" cy="__HALF__" r="__HALF_MINUS_1__" fill="none" stroke="__STROKE__" stroke-width="__STROKE_WIDTH__" opacity="0.6"/>
    <rect x="${s * 0.25}" y="${s * 0.35}" width="${s * 0.2}" height="${s * 0.45}" fill="__COLOR__"/>
    <rect x="${s * 0.55}" y="${s * 0.25}" width="${s * 0.15}" height="${s * 0.55}" fill="__COLOR__"/>
    <path d="M ${s * 0.55} ${s * 0.25} Q ${s * 0.5} ${s * 0.1} ${s * 0.6} ${s * 0.05}" stroke="__COLOR__" stroke-width="1.5" fill="none" opacity="0.5"/>
  `;
  return svgIcon(inner, opts);
}

function substationIcon(opts: IconOptions): L.DivIcon {
  // Pylon/tower shape — trapezoid with crossbars
  const s = opts.size ?? 20;
  const inner = `
    <circle cx="__HALF__" cy="__HALF__" r="__HALF_MINUS_1__" fill="none" stroke="__STROKE__" stroke-width="__STROKE_WIDTH__" opacity="0.6"/>
    <polygon points="${s * 0.35},${s * 0.15} ${s * 0.65},${s * 0.15} ${s * 0.6},${s * 0.85} ${s * 0.4},${s * 0.85}" fill="__COLOR__"/>
    <line x1="${s * 0.3}" y1="${s * 0.35}" x2="${s * 0.7}" y2="${s * 0.35}" stroke="__STROKE__" stroke-width="1"/>
    <line x1="${s * 0.32}" y1="${s * 0.55}" x2="${s * 0.68}" y2="${s * 0.55}" stroke="__STROKE__" stroke-width="1"/>
  `;
  return svgIcon(inner, opts);
}

function transformerIcon(opts: IconOptions): L.DivIcon {
  // Transformer — cylinder with coils
  const s = opts.size ?? 20;
  const inner = `
    <circle cx="__HALF__" cy="__HALF__" r="__HALF_MINUS_1__" fill="none" stroke="__STROKE__" stroke-width="__STROKE_WIDTH__" opacity="0.6"/>
    <rect x="${s * 0.3}" y="${s * 0.2}" width="${s * 0.4}" height="${s * 0.6}" rx="${s * 0.08}" fill="__COLOR__"/>
    <line x1="${s * 0.3}" y1="${s * 0.4}" x2="${s * 0.7}" y2="${s * 0.4}" stroke="__STROKE__" stroke-width="0.8"/>
    <line x1="${s * 0.3}" y1="${s * 0.55}" x2="${s * 0.7}" y2="${s * 0.55}" stroke="__STROKE__" stroke-width="0.8"/>
  `;
  return svgIcon(inner, opts);
}

function dataCenterIcon(opts: IconOptions): L.DivIcon {
  // Server rack — stacked horizontal bars
  const s = opts.size ?? 20;
  const inner = `
    <circle cx="__HALF__" cy="__HALF__" r="__HALF_MINUS_1__" fill="none" stroke="__STROKE__" stroke-width="__STROKE_WIDTH__" opacity="0.6"/>
    <rect x="${s * 0.25}" y="${s * 0.15}" width="${s * 0.5}" height="${s * 0.7}" rx="${s * 0.05}" fill="__COLOR__"/>
    <line x1="${s * 0.3}" y1="${s * 0.3}" x2="${s * 0.7}" y2="${s * 0.3}" stroke="__STROKE__" stroke-width="0.8" opacity="0.8"/>
    <line x1="${s * 0.3}" y1="${s * 0.45}" x2="${s * 0.7}" y2="${s * 0.45}" stroke="__STROKE__" stroke-width="0.8" opacity="0.8"/>
    <line x1="${s * 0.3}" y1="${s * 0.6}" x2="${s * 0.7}" y2="${s * 0.6}" stroke="__STROKE__" stroke-width="0.8" opacity="0.8"/>
    <line x1="${s * 0.3}" y1="${s * 0.75}" x2="${s * 0.7}" y2="${s * 0.75}" stroke="__STROKE__" stroke-width="0.8" opacity="0.8"/>
  `;
  return svgIcon(inner, opts);
}

function aiCenterIcon(opts: IconOptions): L.DivIcon {
  // CPU chip — square with pins + central core
  const s = opts.size ?? 20;
  const inner = `
    <circle cx="__HALF__" cy="__HALF__" r="__HALF_MINUS_1__" fill="none" stroke="__STROKE__" stroke-width="__STROKE_WIDTH__" opacity="0.6"/>
    <rect x="${s * 0.3}" y="${s * 0.3}" width="${s * 0.4}" height="${s * 0.4}" rx="${s * 0.04}" fill="__COLOR__"/>
    <rect x="${s * 0.4}" y="${s * 0.4}" width="${s * 0.2}" height="${s * 0.2}" rx="${s * 0.02}" fill="__STROKE__" opacity="0.7"/>
    <line x1="${s * 0.15}" y1="${s * 0.4}" x2="${s * 0.3}" y2="${s * 0.4}" stroke="__COLOR__" stroke-width="1"/>
    <line x1="${s * 0.15}" y1="${s * 0.6}" x2="${s * 0.3}" y2="${s * 0.6}" stroke="__COLOR__" stroke-width="1"/>
    <line x1="${s * 0.7}" y1="${s * 0.4}" x2="${s * 0.85}" y2="${s * 0.4}" stroke="__COLOR__" stroke-width="1"/>
    <line x1="${s * 0.7}" y1="${s * 0.6}" x2="${s * 0.85}" y2="${s * 0.6}" stroke="__COLOR__" stroke-width="1"/>
    <line x1="${s * 0.4}" y1="${s * 0.15}" x2="${s * 0.4}" y2="${s * 0.3}" stroke="__COLOR__" stroke-width="1"/>
    <line x1="${s * 0.6}" y1="${s * 0.15}" x2="${s * 0.6}" y2="${s * 0.3}" stroke="__COLOR__" stroke-width="1"/>
    <line x1="${s * 0.4}" y1="${s * 0.7}" x2="${s * 0.4}" y2="${s * 0.85}" stroke="__COLOR__" stroke-width="1"/>
    <line x1="${s * 0.6}" y1="${s * 0.7}" x2="${s * 0.6}" y2="${s * 0.85}" stroke="__COLOR__" stroke-width="1"/>
  `;
  return svgIcon(inner, opts);
}

function renewableFarmIcon(opts: IconOptions): L.DivIcon {
  // Wind turbine — tower + blades
  const s = opts.size ?? 20;
  const inner = `
    <circle cx="__HALF__" cy="__HALF__" r="__HALF_MINUS_1__" fill="none" stroke="__STROKE__" stroke-width="__STROKE_WIDTH__" opacity="0.6"/>
    <rect x="${s * 0.47}" y="${s * 0.45}" width="${s * 0.06}" height="${s * 0.4}" fill="__COLOR__"/>
    <circle cx="${s * 0.5}" cy="${s * 0.4}" r="${s * 0.04}" fill="__STROKE__"/>
    <line x1="${s * 0.5}" y1="${s * 0.4}" x2="${s * 0.5}" y2="${s * 0.15}" stroke="__COLOR__" stroke-width="1.5"/>
    <line x1="${s * 0.5}" y1="${s * 0.4}" x2="${s * 0.72}" y2="${s * 0.52}" stroke="__COLOR__" stroke-width="1.5"/>
    <line x1="${s * 0.5}" y1="${s * 0.4}" x2="${s * 0.28}" y2="${s * 0.52}" stroke="__COLOR__" stroke-width="1.5"/>
  `;
  return svgIcon(inner, opts);
}

function batteryStorageIcon(opts: IconOptions): L.DivIcon {
  // Battery — rectangle with terminal + charge level
  const s = opts.size ?? 20;
  const inner = `
    <circle cx="__HALF__" cy="__HALF__" r="__HALF_MINUS_1__" fill="none" stroke="__STROKE__" stroke-width="__STROKE_WIDTH__" opacity="0.6"/>
    <rect x="${s * 0.25}" y="${s * 0.3}" width="${s * 0.45}" height="${s * 0.4}" rx="${s * 0.04}" fill="__COLOR__"/>
    <rect x="${s * 0.7}" y="${s * 0.4}" width="${s * 0.08}" height="${s * 0.2}" fill="__COLOR__"/>
    <rect x="${s * 0.3}" y="${s * 0.38}" width="${s * 0.15}" height="${s * 0.24}" fill="__STROKE__" opacity="0.6"/>
    <path d="M ${s * 0.38} ${s * 0.42} L ${s * 0.36} ${s * 0.5} L ${s * 0.4} ${s * 0.5} L ${s * 0.38} ${s * 0.56}" stroke="__STROKE__" stroke-width="1" fill="none"/>
  `;
  return svgIcon(inner, opts);
}

function edgeNodeIcon(opts: IconOptions): L.DivIcon {
  // Small node — circle with radiating dots (edge distribution)
  const s = opts.size ?? 20;
  const inner = `
    <circle cx="__HALF__" cy="__HALF__" r="__HALF_MINUS_1__" fill="none" stroke="__STROKE__" stroke-width="__STROKE_WIDTH__" opacity="0.6"/>
    <circle cx="${s * 0.5}" cy="${s * 0.5}" r="${s * 0.12}" fill="__COLOR__"/>
    <circle cx="${s * 0.25}" cy="${s * 0.3}" r="${s * 0.06}" fill="__COLOR__" opacity="0.6"/>
    <circle cx="${s * 0.75}" cy="${s * 0.3}" r="${s * 0.06}" fill="__COLOR__" opacity="0.6"/>
    <circle cx="${s * 0.25}" cy="${s * 0.7}" r="${s * 0.06}" fill="__COLOR__" opacity="0.6"/>
    <circle cx="${s * 0.75}" cy="${s * 0.7}" r="${s * 0.06}" fill="__COLOR__" opacity="0.6"/>
    <line x1="${s * 0.5}" y1="${s * 0.5}" x2="${s * 0.25}" y2="${s * 0.3}" stroke="__COLOR__" stroke-width="0.5" opacity="0.4"/>
    <line x1="${s * 0.5}" y1="${s * 0.5}" x2="${s * 0.75}" y2="${s * 0.3}" stroke="__COLOR__" stroke-width="0.5" opacity="0.4"/>
    <line x1="${s * 0.5}" y1="${s * 0.5}" x2="${s * 0.25}" y2="${s * 0.7}" stroke="__COLOR__" stroke-width="0.5" opacity="0.4"/>
    <line x1="${s * 0.5}" y1="${s * 0.5}" x2="${s * 0.75}" y2="${s * 0.7}" stroke="__COLOR__" stroke-width="0.5" opacity="0.4"/>
  `;
  return svgIcon(inner, opts);
}

// ─── Climate / ocean station icons ───

function buoyIcon(opts: IconOptions): L.DivIcon {
  // Buoy — cone floating on water with antenna
  const s = opts.size ?? 18;
  const inner = `
    <ellipse cx="${s * 0.5}" cy="${s * 0.8}" rx="${s * 0.3}" ry="${s * 0.08}" fill="__STROKE__" opacity="0.3"/>
    <polygon points="${s * 0.35},${s * 0.75} ${s * 0.65},${s * 0.75} ${s * 0.55},${s * 0.4} ${s * 0.45},${s * 0.4}" fill="__COLOR__"/>
    <rect x="${s * 0.48}" y="${s * 0.2}" width="${s * 0.04}" height="${s * 0.22}" fill="__COLOR__"/>
    <circle cx="${s * 0.5}" cy="${s * 0.18}" r="${s * 0.06}" fill="__STROKE__"/>
  `;
  return svgIcon(inner, opts);
}

function argoFloatIcon(opts: IconOptions): L.DivIcon {
  // Argo float — thin vertical sausage/cylinder (profiling float)
  const s = opts.size ?? 18;
  const inner = `
    <ellipse cx="${s * 0.5}" cy="${s * 0.15}" rx="${s * 0.08}" ry="${s * 0.06}" fill="__COLOR__" opacity="0.7"/>
    <rect x="${s * 0.44}" y="${s * 0.15}" width="${s * 0.12}" height="${s * 0.65}" rx="${s * 0.06}" fill="__COLOR__"/>
    <line x1="${s * 0.5}" y1="${s * 0.15}" x2="${s * 0.5}" y2="${s * 0.08}" stroke="__COLOR__" stroke-width="0.8"/>
    <circle cx="${s * 0.5}" cy="${s * 0.06}" r="${s * 0.04}" fill="__STROKE__"/>
  `;
  return svgIcon(inner, opts);
}

function carbonStationIcon(opts: IconOptions): L.DivIcon {
  // CO2 station — flask/beaker shape
  const s = opts.size ?? 18;
  const inner = `
    <path d="M ${s * 0.4} ${s * 0.2} L ${s * 0.4} ${s * 0.4} L ${s * 0.3} ${s * 0.75} Q ${s * 0.3} ${s * 0.85} ${s * 0.5} ${s * 0.85} Q ${s * 0.7} ${s * 0.85} ${s * 0.7} ${s * 0.75} L ${s * 0.6} ${s * 0.4} L ${s * 0.6} ${s * 0.2} Z" fill="__COLOR__" opacity="0.8"/>
    <line x1="${s * 0.38}" y1="${s * 0.2}" x2="${s * 0.62}" y2="${s * 0.2}" stroke="__STROKE__" stroke-width="1.5"/>
    <text x="${s * 0.5}" y="${s * 0.65}" text-anchor="middle" font-size="${s * 0.22}" fill="__STROKE__" font-weight="bold">CO₂</text>
  `;
  return svgIcon(inner, opts);
}

function weatherStationIcon(opts: IconOptions): L.DivIcon {
  // Weather station — pole with anemometer cups + wind vane
  const s = opts.size ?? 18;
  const inner = `
    <line x1="${s * 0.5}" y1="${s * 0.85}" x2="${s * 0.5}" y2="${s * 0.3}" stroke="__COLOR__" stroke-width="1.5"/>
    <circle cx="${s * 0.5}" cy="${s * 0.3}" r="${s * 0.05}" fill="__STROKE__"/>
    <line x1="${s * 0.5}" y1="${s * 0.3}" x2="${s * 0.2}" y2="${s * 0.25}" stroke="__COLOR__" stroke-width="1"/>
    <polygon points="${s * 0.2},${s * 0.25} ${s * 0.15},${s * 0.22} ${s * 0.15},${s * 0.28}" fill="__COLOR__"/>
    <circle cx="${s * 0.3}" cy="${s * 0.18}" r="${s * 0.05}" fill="__COLOR__" opacity="0.8"/>
    <circle cx="${s * 0.5}" cy="${s * 0.12}" r="${s * 0.05}" fill="__COLOR__" opacity="0.8"/>
    <circle cx="${s * 0.7}" cy="${s * 0.18}" r="${s * 0.05}" fill="__COLOR__" opacity="0.8"/>
  `;
  return svgIcon(inner, opts);
}

// ─── Vessel icon (ship with heading) ───

function vesselIcon(opts: IconOptions): L.DivIcon {
  // Ship — pointed bow hull with superstructure, rotated to heading
  const s = opts.size ?? 20;
  const inner = `
    <path d="M ${s * 0.5} ${s * 0.1} L ${s * 0.7} ${s * 0.7} L ${s * 0.6} ${s * 0.85} L ${s * 0.4} ${s * 0.85} L ${s * 0.3} ${s * 0.7} Z" fill="__COLOR__" stroke="__STROKE__" stroke-width="__STROKE_WIDTH__"/>
    <rect x="${s * 0.42}" y="${s * 0.3}" width="${s * 0.16}" height="${s * 0.25}" fill="__STROKE__" opacity="0.5"/>
    <line x1="${s * 0.5}" y1="${s * 0.15}" x2="${s * 0.5}" y2="${s * 0.3}" stroke="__STROKE__" stroke-width="0.8"/>
  `;
  return svgIcon(inner, opts);
}

// ─── Dispatchers ───

export function buildGridAssetIcon(
  type: AssetType,
  color: string,
  statusColor: string,
  selected: boolean
): L.DivIcon {
  const opts: IconOptions = { color, statusColor, selected };
  switch (type) {
    case 'power_plant':       return powerPlantIcon(opts);
    case 'substation':        return substationIcon(opts);
    case 'transformer':       return transformerIcon(opts);
    case 'data_center':       return dataCenterIcon(opts);
    case 'ai_center':         return aiCenterIcon(opts);
    case 'renewable_farm':    return renewableFarmIcon(opts);
    case 'battery_storage':   return batteryStorageIcon(opts);
    case 'edge_node':         return edgeNodeIcon(opts);
    default:                  return substationIcon(opts);
  }
}

export function buildClimateStationIcon(
  type: string,
  color: string,
  statusColor: string,
  invalidated: boolean
): L.DivIcon {
  const opts: IconOptions = { color, statusColor: invalidated ? '#dc2626' : statusColor, size: 18 };
  switch (type) {
    case 'buoy':              return buoyIcon(opts);
    case 'argo_float':
    case 'bgc_argo_float':    return argoFloatIcon(opts);
    case 'carbon_station':    return carbonStationIcon(opts);
    case 'weather_station':   return weatherStationIcon(opts);
    default:                  return buoyIcon(opts);
  }
}

export function buildVesselIcon(
  color: string,
  course: number | undefined,
  selected: boolean
): L.DivIcon {
  // course is in degrees from north; Leaflet rotation is clockwise from east
  // Convert: rotation = course - 90 (so 0° = points up/north)
  const rotation = course !== undefined ? course : 0;
  const opts: IconOptions = { color, statusColor: '#00aa88', selected, rotation, size: 20 };
  return vesselIcon(opts);
}

// ─── Lightning bolt icon ───

export function buildLightningIcon(color: string, fresh: boolean): L.DivIcon {
  const size = fresh ? 22 : 16;
  const glow = fresh ? 'drop-shadow(0 0 6px currentColor) drop-shadow(0 0 12px currentColor)' : 'drop-shadow(0 0 3px currentColor)';
  const opacity = fresh ? '1' : '0.6';
  const animClass = fresh ? 'lightning-bolt-fresh' : '';

  const svg = `<svg width="${size}" height="${size}" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg" style="filter:${glow};opacity:${opacity}" class="${animClass}">
    <path d="M13 2 L4 14 L10 14 L8 22 L20 10 L14 10 L16 2 Z" fill="${color}" stroke="${color}" stroke-width="1.5" stroke-linejoin="round"/>
  </svg>`;

  return L.divIcon({
    className: 'pictographic-marker',
    html: svg,
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
    popupAnchor: [0, -size / 2],
  });
}
