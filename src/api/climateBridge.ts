let socket: WebSocket | null = null;
let latestUpdate: any | null = null;
let connected = false;
const listeners = new Set<(update: any) => void>();

function toRad(deg: number) {
  return (deg * Math.PI) / 180;
}

function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number) {
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export function connectClimateBridge() {
  if (socket) return;

  try {
    socket = new WebSocket('ws://localhost:8123');

    socket.onopen = () => {
      connected = true;
    };

    socket.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data);
        latestUpdate = data;
        for (const cb of listeners) cb(data);
      } catch {
        // ignore malformed
      }
    };

    socket.onclose = () => {
      connected = false;
      socket = null;
      setTimeout(connectClimateBridge, 5000);
    };

    socket.onerror = () => {
      connected = false;
    };
  } catch {
    connected = false;
  }
}

export function onClimateUpdate(callback: (update: any) => void) {
  listeners.add(callback);
  if (latestUpdate) callback(latestUpdate);
  return () => { listeners.delete(callback); };
}

export function getLatestClimateUpdate() {
  return latestUpdate;
}

export function isClimateBridgeConnected() {
  return connected;
}

export function findNearestClimateReading(lat: number, lon: number): any | null {
  const update = latestUpdate;
  if (!update?.stations || !Array.isArray(update.stations)) return null;

  let bestStation: any = null;
  let bestDist = Infinity;

  for (const station of update.stations) {
    const dist = haversineKm(lat, lon, station.lat, station.lon);
    if (dist < bestDist) {
      bestDist = dist;
      bestStation = station;
    }
  }

  if (!bestStation || bestDist > 250) return null;

  const measurement = update.measurements?.find((m: any) => m[0] === bestStation.id);
  return measurement ? measurement[1] : null;
}
