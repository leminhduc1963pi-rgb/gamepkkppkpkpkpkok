import { Request, Response, NextFunction } from 'express';

interface IpRecord {
  count: number;
  resetAt: number;
  blockedUntil: number;
}

const ipBuckets = new Map<string, IpRecord>();
let totalBlockedConnections = 0;
let peakCps = 0;
let currentCps = 0;
let lastCpsReset = Date.now();
let connectionCounter = 0;

export function antiBotMiddleware(req: Request, res: Response, next: NextFunction) {
  const now = Date.now();
  if (now - lastCpsReset >= 1000) {
    if (connectionCounter > peakCps) peakCps = connectionCounter;
    currentCps = connectionCounter;
    connectionCounter = 0;
    lastCpsReset = now;
  }
  connectionCounter++;

  const ip = req.headers['x-forwarded-for'] || req.socket.remoteAddress || '127.0.0.1';
  const ipStr = Array.isArray(ip) ? ip[0] : String(ip);

  let record = ipBuckets.get(ipStr);
  if (!record || record.resetAt < now) {
    record = { count: 1, resetAt: now + 1000, blockedUntil: 0 };
    ipBuckets.set(ipStr, record);
  } else {
    record.count++;
  }

  if (record.blockedUntil > now) {
    totalBlockedConnections++;
    res.status(429).json({ error: 'AntiBot Shield: IP temporarily rate-limited due to high CPS request volume.', blocked: true });
    return;
  }

  // If > 80 requests per second from single IP, trigger temporary block
  if (record.count > 80) {
    record.blockedUntil = now + 60000; // block for 60s
    totalBlockedConnections++;
    res.status(429).json({ error: 'AntiBot Shield: Excessive connection rate detected. Blocked for 60s.', blocked: true });
    return;
  }

  next();
}

export function getAntiBotStats() {
  return {
    enabled: true,
    totalBlockedConnections,
    currentCps,
    peakCps,
    activeIpsTracked: ipBuckets.size,
  };
}
