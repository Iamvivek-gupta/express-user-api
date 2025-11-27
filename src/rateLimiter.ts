import { Request, Response, NextFunction } from "express";

type ClientState = {
  tokens: number;
  lastRefill: number;
  timestamps10s: number[];
};

export function rateLimiter(options?: {
  maxPerMinute?: number;
  burstLimitIn10s?: number;
}) {
  const maxPerMinute = options?.maxPerMinute ?? 10;
  const burstLimitIn10s = options?.burstLimitIn10s ?? 5;
  const refillRatePerMs = maxPerMinute / 60000;
  const clients = new Map<string, ClientState>();

  return (req: Request, res: Response, next: NextFunction) => {
    const id = req.ip || (req.headers["x-forwarded-for"] as string) || req.socket.remoteAddress || "unknown";
    const now = Date.now();

    let st = clients.get(id);
    if (!st) {
      st = { tokens: maxPerMinute, lastRefill: now, timestamps10s: [] };
      clients.set(id, st);
    }

    const elapsed = now - st.lastRefill;
    const refill = elapsed * refillRatePerMs;
    if (refill > 0) {
      st.tokens = Math.min(maxPerMinute, st.tokens + refill);
      st.lastRefill = now;
    }

    const windowStart = now - 10_000;
    st.timestamps10s = st.timestamps10s.filter((t) => t >= windowStart);

    if (st.timestamps10s.length >= burstLimitIn10s) {
      res.status(429).json({ error: `Burst limit exceeded: max ${burstLimitIn10s} requests allowed per 10 seconds.` });
      return;
    }

    if (st.tokens < 1) {
      res.status(429).json({ error: `Rate limit exceeded: max ${maxPerMinute} requests per minute.` });
      return;
    }

    st.tokens -= 1;
    st.timestamps10s.push(now);

    next();
  };
}
