export interface LightningStrike {
  id: string;
  lat: number;
  lon: number;
  time: number; // ms timestamp
  age: number; // seconds since strike
}

type StrikeHandler = (strikes: LightningStrike[]) => void;

const WS_SERVERS = [
  'wss://ws1.blitzortung.org/',
  'wss://ws7.blitzortung.org/',
  'wss://ws8.blitzortung.org/',
  'wss://ws1.blitzortung.org:3000/',
  'wss://ws7.blitzortung.org:3000/',
  'wss://ws8.blitzortung.org:3000/',
];

const MAX_STRIKES = 100000;
const STRIKE_TTL_MS = 20 * 60 * 1000; // 20 minutes

// Blitzortung's LZW decoder — string-based (from live-lightning project)
function decode(b: any): string {
  const d = ('' + b).split('');
  let c = d[0], f = c, g = [c], o = 256;
  const e: Record<number, string> = {};
  for (let i = 1; i < d.length; i++) {
    let a: any = d[i].charCodeAt(0);
    a = 256 > a ? d[i] : (e[a] ? e[a] : f + c);
    g.push(a);
    c = a.charAt(0);
    e[o] = f + c;
    o++;
    f = a;
  }
  return g.join('');
}

export class LightningFeed {
  private ws: WebSocket | null = null;
  private serverIndex = 0;
  private strikes: LightningStrike[] = [];
  private handlers: Set<StrikeHandler> = new Set();
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  private cleanupTimer: ReturnType<typeof setInterval> | null = null;
  private isRunning = false;
  private totalStrikes = 0;
  private notifyTimer: ReturnType<typeof setTimeout> | null = null;
  private notifyPending = false;

  start() {
    if (this.isRunning) return;
    this.isRunning = true;
    this.connect();
    // Clean up old strikes every 10 seconds
    this.cleanupTimer = setInterval(() => this.cleanup(), 10000);
  }

  stop() {
    this.isRunning = false;
    if (this.ws) {
      this.ws.onclose = null;
      this.ws.close();
      this.ws = null;
    }
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    if (this.cleanupTimer) {
      clearInterval(this.cleanupTimer);
      this.cleanupTimer = null;
    }
    if (this.notifyTimer) {
      clearTimeout(this.notifyTimer);
      this.notifyTimer = null;
    }
  }

  onStrikes(handler: StrikeHandler) {
    this.handlers.add(handler);
    handler(this.strikes);
    return () => this.handlers.delete(handler);
  }

  getStrikes(): LightningStrike[] {
    return this.strikes;
  }

  getTotalStrikes(): number {
    return this.totalStrikes;
  }

  private connect() {
    const server = WS_SERVERS[this.serverIndex % WS_SERVERS.length];
    this.serverIndex++;

    try {
      this.ws = new WebSocket(server);
    } catch {
      this.scheduleReconnect();
      return;
    }

    this.ws.onopen = () => {
      console.log('[lightning] connected to', server);
      try {
        // Send both subscription messages for compatibility
        this.ws?.send(JSON.stringify({ a: 111 }));
        this.ws?.send(JSON.stringify({ time: 0 }));
      } catch {
        // ignore
      }
    };

    this.ws.onmessage = (event) => {
      try {
        const decoded = decode(event.data);
        const s = JSON.parse(decoded);
        if (s && typeof s.lat === 'number' && typeof s.lon === 'number') {
          const now = Date.now();
          const strike: LightningStrike = {
            id: `${now}-${this.totalStrikes}`,
            lat: s.lat,
            lon: s.lon,
            time: now,
            age: 0,
          };
          this.totalStrikes++;
          this.strikes.push(strike);
          if (this.strikes.length > MAX_STRIKES) {
            this.strikes = this.strikes.slice(-MAX_STRIKES);
          }
          this.notifyHandlers();
        }
      } catch {
        // ignore non-strike frames
      }
    };

    this.ws.onerror = () => {
      try { this.ws?.close(); } catch { /* ignore */ }
    };

    this.ws.onclose = () => {
      this.ws = null;
      if (this.isRunning) {
        this.scheduleReconnect();
      }
    };
  }

  private scheduleReconnect() {
    if (this.reconnectTimer) clearTimeout(this.reconnectTimer);
    this.reconnectTimer = setTimeout(() => {
      if (this.isRunning) this.connect();
    }, 2000);
  }

  private cleanup() {
    const cutoff = Date.now() - STRIKE_TTL_MS;
    const before = this.strikes.length;
    this.strikes = this.strikes.filter(s => s.time > cutoff);
    const now = Date.now();
    for (const s of this.strikes) {
      s.age = (now - s.time) / 1000;
    }
    if (this.strikes.length !== before) {
      this.notifyHandlers();
    }
  }

  private notifyHandlers() {
    // Throttle: only notify at most once per second to avoid flooding React
    // with re-renders when lightning is active (hundreds of strikes/sec)
    if (this.notifyTimer) {
      this.notifyPending = true;
      return;
    }
    this.notifyPending = false;
    for (const handler of this.handlers) {
      handler(this.strikes);
    }
    this.notifyTimer = setTimeout(() => {
      this.notifyTimer = null;
      if (this.notifyPending) {
        this.notifyHandlers();
      }
    }, 1000);
  }
}

// Singleton instance
let _instance: LightningFeed | null = null;

export function getLightningFeed(): LightningFeed {
  if (!_instance) {
    _instance = new LightningFeed();
  }
  return _instance;
}
