import { createServer } from 'node:http';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { createFitVisionHandler } from './fitvision-handler.mjs';
import { generateMealPlan } from './meal-plan.mjs';

const env = { ...process.env, ENVIRONMENT: process.env.NODE_ENV };
if (!env.FIREBASE_API_KEY?.trim()) throw new Error('Set FIREBASE_API_KEY to enable Firebase authentication');
if (env.ENVIRONMENT === 'production' && !env.MONGUSTO_API_KEY?.trim()) {
  throw new Error('Set MONGUSTO_API_KEY in the FitVision server environment');
}

const counters = new Map();
const active = new Map();
function take(key, max) {
  const now = Date.now();
  if (counters.size >= 15_000) {
    for (const [id, entry] of counters) if (entry.reset <= now) counters.delete(id);
    if (counters.size >= 15_000) return false;
  }
  let entry = counters.get(key);
  if (!entry || entry.reset <= now) {
    entry = { count: 0, reset: now + 60_000 };
    counters.set(key, entry);
  }
  return ++entry.count <= max;
}

const handle = createFitVisionHandler({
  env,
  limits: {
    preAuth: ip => take('ip:' + ip, 180),
    user: uid => take('user:' + uid, 20),
    provider: () => true,
  },
  async runPlan(uid, input, key, fetcher) {
    const signature = JSON.stringify(input);
    const current = active.get(uid);
    if (current) return current.signature === signature ? current.pending : { status: 409, body: { error: 'in_progress' } };
    if (!take('meal-plan:' + uid, 3)) return { status: 429, body: { error: 'rate' } };
    const pending = generateMealPlan(input, key, fetcher).finally(() => active.delete(uid));
    active.set(uid, { signature, pending });
    return pending;
  },
});

const server = createServer({ requestTimeout: 30_000, headersTimeout: 10_000 }, async (req, res) => {
  try {
    const hasBody = req.method !== 'GET' && req.method !== 'HEAD';
    const request = new Request(new URL(req.url, 'http://localhost'), {
      method: req.method,
      headers: req.headers,
      ...(hasBody ? { body: Readable.toWeb(req), duplex: 'half' } : {}),
    });
    const response = await handle(request, { ip: req.socket.remoteAddress });
    res.writeHead(response.status, Object.fromEntries(response.headers));
    if (response.body) await pipeline(Readable.fromWeb(response.body), res);
    else res.end();
  } catch {
    if (res.headersSent) res.destroy();
    else {
      res.writeHead(500, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
      res.end('{"error":"provider"}');
    }
  }
});

server.listen(Number(env.PORT ?? 8787), '0.0.0.0');
