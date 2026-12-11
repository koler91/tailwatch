// TailWatch agent core: scout the Solana long tail, then write grounded
// due-diligence memos. Every figure in a memo carries its source (CoinGecko
// endpoint or Solana RPC method) and fetch timestamp — the agent never
// invents a number; missing data is reported as missing.
import { trendingPools, newPools, tokenPools, tokenInfo, keyMode } from './coingecko.mjs';
import { mintInfo, holderConcentration, explorerTx } from './solana.mjs';
import { scoreToken, normalisePool, MAJORS } from './risk.mjs';

const isLongTail = (p) => p.baseToken.address && !MAJORS.has(p.baseToken.address);

// Scout: trending + newest Solana pools, majors filtered out, ranked by a
// simple opportunity screen (liquidity present, real buy flow, not already
// blown off). Full risk scoring happens in the DD step.
export async function scout({ limit = 20 } = {}) {
  const trend = await trendingPools();
  const fresh = await newPools(1);
  const pools = [];
  const seen = new Set();
  for (const [resp, feed] of [[trend, 'trending'], [fresh, 'new']]) {
    const included = resp.data.included || [];
    for (const p of resp.data.data || []) {
      const n = normalisePool(p, included);
      if (!isLongTail(n) || seen.has(n.poolAddress)) continue;
      seen.add(n.poolAddress);
      pools.push({ ...n, feed });
    }
  }
  const screened = pools
    .filter((p) => (p.reserveUsd ?? 0) >= 1_000) // dust pools are noise, not signal
    .map((p) => {
      const buys = p.txns24h?.buys ?? 0, sells = p.txns24h?.sells ?? 0;
      const buyRatio = buys + sells > 0 ? buys / (buys + sells) : null;
      return { ...p, buyRatio24h: buyRatio === null ? null : Number(buyRatio.toFixed(2)) };
    })
    .sort((a, b) => (b.reserveUsd ?? 0) - (a.reserveUsd ?? 0))
    .slice(0, limit);
  return {
    generatedAt: new Date().toISOString(),
    sources: [
      { feed: 'trending', url: trend.url, fetchedAt: new Date(trend.fetchedAt).toISOString(), mode: trend.source },
      { feed: 'new', url: fresh.url, fetchedAt: new Date(fresh.fetchedAt).toISOString(), mode: fresh.source },
    ],
    count: screened.length,
    pools: screened,
  };
}

// Find a token's pools. With a CoinGecko key: the token pools endpoint.
// Without a key that endpoint is 401, so scan the live trending + new-pool
// lists (the public surface) for pools containing the token.
async function findTokenPools(address) {
  if (keyMode() !== 'public-no-key') {
    try {
      const resp = await tokenPools(address);
      const included = resp.data?.included || [];
      return { pools: (resp.data?.data || []).map((p) => normalisePool(p, included)), via: 'token-pools endpoint', url: resp.url, mode: resp.source };
    } catch { /* fall through to list scan */ }
  }
  // Sequential (not parallel) to stay inside the public rate limit; the
  // 60s cache means scout + DD share these fetches.
  const lists = [];
  for (const fetchList of [() => trendingPools(), () => newPools(1), () => newPools(2)]) lists.push(await fetchList());
  const pools = [];
  for (const l of lists) {
    for (const p of l.data?.data || []) {
      const n = normalisePool(p, l.data?.included || []);
      if (n.baseToken.address === address || n.quoteToken.address === address) pools.push(n);
    }
  }
  return { pools, via: 'live trending/new list scan (no-key mode)', url: lists[0].url, mode: lists[0].source };
}

// Due-diligence memo for one token address.
export async function dueDiligence(address) {
  const fetchedAt = new Date().toISOString();
  const [found, infoResp, mint, holders] = await Promise.all([
    findTokenPools(address),
    keyMode() === 'public-no-key'
      ? Promise.resolve({ data: {}, source: 'skipped-no-key' })
      : tokenInfo(address).catch((e) => ({ error: String(e.message || e), data: {} })),
    mintInfo(address).catch((e) => ({ error: String(e.message || e) })),
    holderConcentration(address).catch((e) => ({ error: String(e.message || e) })),
  ]);

  const pools = found.pools;
  const deepest = pools.slice().sort((a, b) => (b.reserveUsd ?? 0) - (a.reserveUsd ?? 0))[0] || null;
  const info = infoResp.data?.data?.attributes || {};

  const risk = scoreToken({
    pool: deepest,
    mint: mint && !mint.error ? mint : null,
    holders: holders && !holders.error ? holders : null,
  });

  const verdict =
    risk.band === 'EXTREME' || risk.band === 'HIGH'
      ? 'Avoid unless you can verify what the data cannot: who holds the supply and why liquidity would stay.'
      : risk.band === 'MODERATE'
        ? 'Speculative. Position size should assume the pool can halve without warning.'
        : 'Passes the structural screens. Still verify team, contract history and socials before any decision.';

  return {
    address,
    fetchedAt,
    token: {
      name: info.name || deepest?.baseToken.name || null,
      symbol: info.symbol || deepest?.baseToken.symbol || null,
      priceUsd: deepest?.priceUsd ?? null,
      fdvUsd: deepest?.fdvUsd ?? null,
      marketCapUsd: deepest?.marketCapUsd ?? null,
      totalReserveUsd: info.total_reserve_in_usd ? Number(info.total_reserve_in_usd) : null,
      volume24hUsd: info.volume_usd?.h24 ? Number(info.volume_usd.h24) : null,
    },
    deepestPool: deepest,
    poolCount: pools.length,
    solana: {
      mintAuthority: mint?.mintAuthority ?? null,
      freezeAuthority: mint?.freezeAuthority ?? null,
      decimals: mint?.decimals ?? null,
      supplyUi: holders?.totalSupplyUi ?? null,
      top1Pct: holders?.top1Pct ?? null,
      top5Pct: holders?.top5Pct ?? null,
      top10Pct: holders?.top10Pct ?? null,
      top20Pct: holders?.top20Pct ?? null,
      holderNote: holders?.note ?? null,
      explorer: explorerTx(address),
      errors: [mint?.error, holders?.error].filter(Boolean),
    },
    risk,
    verdict,
    sources: [
      { what: 'Pools, price, liquidity, volume', via: `CoinGecko API (onchain) — ${found.via}`, url: found.url || null, mode: found.mode || null },
      { what: 'Token metadata', via: 'CoinGecko API (onchain)', url: infoResp.url || null, mode: infoResp.source || null },
      { what: 'Mint/freeze authority, supply, holder concentration', via: 'Solana mainnet JSON-RPC (getAccountInfo, getTokenLargestAccounts, getTokenSupply)', url: explorerTx(address) },
    ],
    poolLookupNote: pools.length === 0
      ? 'No live pool for this token in the current trending/new lists. Pool-level data for arbitrary tokens needs a free CoinGecko demo/Analyst key (set COINGECKO_API_KEY); authority and holder figures above are live from Solana RPC regardless.'
      : null,
    disclaimer: 'Automated structural screen, not financial advice. Figures are snapshots at fetchedAt.',
  };
}

// Agent brief: scout, run DD on the top candidates, and write a short
// grounded brief. This is the autonomous loop judges can run headless:
//   node lib/agent.mjs brief
export async function brief({ top = 5 } = {}) {
  const s = await scout({ limit: 12 });
  const picks = s.pools.slice(0, top);
  const memos = [];
  for (const p of picks) {
    try { memos.push(await dueDiligence(p.baseToken.address)); }
    catch (e) { memos.push({ address: p.baseToken.address, error: String(e.message || e) }); }
  }
  const lines = [
    `# TailWatch agent brief — ${new Date().toISOString()}`,
    '',
    `Scouted ${s.count} long-tail Solana pools (trending + new, majors excluded, ≥ $1k reserve). Deep-dived the ${memos.length} deepest.`,
    '',
  ];
  for (const m of memos) {
    if (m.error) { lines.push(`## ${m.address}\nDD failed: ${m.error}\n`); continue; }
    const f = Object.fromEntries(m.risk.factors.map((x) => [x.key, x]));
    lines.push(
      `## ${m.token.symbol || '?'} — ${m.token.name || m.address}`,
      `- Risk: **${m.risk.score}/100 (${m.risk.band})** — liquidity $${fmt(m.deepestPool?.reserveUsd)}, top-10 holders ${f.concentration.value ?? 'n/a'}%, mint ${f.mint.value}, freeze ${f.freeze.value}, pool age ${f.age.value ?? 'n/a'}d`,
      `- Price $${m.token.priceUsd ?? 'n/a'} · 24h ${f.swing.value ?? 'n/a'}% · volume/liquidity ${f.churn.value ?? 'n/a'}`,
      `- Verdict: ${m.verdict}`,
      `- Sources: CoinGecko onchain pools + Solana RPC · ${m.solana.explorer}`,
      '',
    );
  }
  lines.push('Data by CoinGecko. Holder concentration includes AMM vaults (upper bound). Not financial advice.');
  return { markdown: lines.join('\n'), scout: s, memos };
}

const fmt = (n) => (n === null || n === undefined ? 'n/a' : Number(n).toLocaleString('en-US', { maximumFractionDigits: 0 }));

if (import.meta.url === `file://${process.argv[1]}`) {
  const cmd = process.argv[2] || 'brief';
  if (cmd === 'brief') {
    const b = await brief();
    const { writeFile, mkdir } = await import('node:fs/promises');
    await mkdir(new URL('../data/briefs/', import.meta.url), { recursive: true });
    const file = new URL(`../data/briefs/brief-${new Date().toISOString().slice(0, 10)}.md`, import.meta.url);
    await writeFile(file, b.markdown);
    console.log(b.markdown);
    console.log(`\n[saved to ${file.pathname}]`);
  } else if (cmd === 'dd' && process.argv[3]) {
    console.log(JSON.stringify(await dueDiligence(process.argv[3]), null, 2));
  } else if (cmd === 'scout') {
    console.log(JSON.stringify(await scout(), null, 2));
  }
}
