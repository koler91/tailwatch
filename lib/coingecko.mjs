// CoinGecko API client (onchain / GeckoTerminal endpoints + core coin data).
// Works without a key on the public tier; set COINGECKO_API_KEY (demo or
// hackathon Analyst key) to raise limits and unlock the pro host.
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.dirname(fileURLToPath(import.meta.url)) + '/..';
const SNAP_DIR = path.join(ROOT, 'data', 'snapshots');
const API_KEY = process.env.COINGECKO_API_KEY || '';
const BASE = API_KEY ? 'https://pro-api.coingecko.com/api/v3' : 'https://api.coingecko.com/api/v3';

const cache = new Map(); // url -> {at, data}
const TTL_MS = 60_000;

function headers() {
  const h = { accept: 'application/json' };
  if (API_KEY) h['x-cg-pro-api-key'] = API_KEY;
  return h;
}

async function snapshotPath(url) {
  const slug = url.replace(/[^a-z0-9]+/gi, '_').slice(0, 120);
  return path.join(SNAP_DIR, slug + '.json');
}

export async function cgGet(pathname, { ttl = TTL_MS } = {}) {
  const url = BASE + pathname;
  const hit = cache.get(url);
  if (hit && Date.now() - hit.at < ttl) return { data: hit.data, source: 'cache', url, fetchedAt: hit.at };
  try {
    let res;
    for (let attempt = 0; attempt < 3; attempt++) {
      res = await fetch(url, { headers: headers() });
      if (res.status !== 429) break;
      await new Promise((r) => setTimeout(r, 1500 * (attempt + 1))); // public tier is tight; pace retries
    }
    if (!res.ok) throw new Error(`CoinGecko HTTP ${res.status}`);
    const data = await res.json();
    const at = Date.now();
    cache.set(url, { at, data });
    // Persist a real snapshot so the demo survives rate limits / outages.
    try {
      await mkdir(SNAP_DIR, { recursive: true });
      await writeFile(await snapshotPath(url), JSON.stringify({ fetchedAt: at, url, data }));
    } catch { /* snapshot is best-effort */ }
    return { data, source: 'live', url, fetchedAt: at };
  } catch (err) {
    // Fall back to the last real snapshot, clearly labelled stale.
    const p = await snapshotPath(url);
    if (existsSync(p)) {
      const snap = JSON.parse(await readFile(p, 'utf8'));
      return { data: snap.data, source: 'snapshot', url, fetchedAt: snap.fetchedAt, error: String(err.message || err) };
    }
    throw err;
  }
}

// --- Onchain (Solana network id: "solana") ---
// Public no-key surface (verified 2026-12-11): the trending/new pool LISTS.
// Token-level endpoints and `include=` need a key (free demo or hackathon
// Analyst). With a key we use them; without, the agent scans the live lists.
export const trendingPools = () => cgGet('/onchain/networks/solana/trending_pools');
export const newPools = (page = 1) => cgGet(`/onchain/networks/solana/new_pools?page=${page}`);
export const tokenPools = (address) => cgGet(`/onchain/networks/solana/tokens/${address}/pools`);
export const tokenInfo = (address) => cgGet(`/onchain/networks/solana/tokens/${address}`);
export const poolInfo = (poolAddress) => cgGet(`/onchain/networks/solana/pools/${poolAddress}`);
export const poolOhlcv = (poolAddress, timeframe = 'hour') =>
  cgGet(`/onchain/networks/solana/pools/${poolAddress}/ohlcv/${timeframe}?limit=24`);

// --- Core coin data (for majors context / SOL price) ---
export const simplePrice = (ids) => cgGet(`/simple/price?ids=${ids}&vs_currencies=usd&include_24hr_change=true`);

export function keyMode() {
  return API_KEY ? 'pro-key' : 'public-no-key';
}
