// Transparent, rule-based risk model for Solana long-tail tokens.
// Every factor maps 1:1 to a number fetched from CoinGecko or Solana RPC —
// no invented figures. Score 0 (safest) .. 100 (riskiest). Each factor
// returns its raw value, its points, and why it matters, so a memo reader
// can audit the score line by line.

export const MAJORS = new Set([
  'So11111111111111111111111111111111111111112', // SOL (wrapped)
  'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v', // USDC
  'Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB', // USDT
  'mSoLzYCxHdYgdzU16g5QSh3i5K3z3KZK7ytfqcJm7So', // mSOL
  'J1toso1uCk3RLmjorhTtrVwY9HJ7X8V9yYac6Y7kGCPn', // jitoSOL
  'bSo13r4TkiE4KumL71LsHTPpL2euBYLFx6h9HP3piy1', // bSOL
]);

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const num = (v) => (v === null || v === undefined || v === '' ? null : Number(v));

export function scoreToken({ pool, mint, holders }) {
  const factors = [];
  const add = (key, label, value, points, max, why) =>
    factors.push({ key, label, value, points: Math.round(clamp(points, 0, max)), max, why });

  // 1) Liquidity depth (USD reserve of the deepest pool) — max 25
  const liq = num(pool?.reserveUsd);
  if (liq === null) add('liquidity', 'Pool liquidity (USD reserve)', null, 25, 25, 'No pool reserve data — treated as riskiest.');
  else {
    const p = liq >= 1_000_000 ? 0 : liq >= 250_000 ? 6 : liq >= 50_000 ? 12 : liq >= 10_000 ? 18 : 25;
    add('liquidity', 'Pool liquidity (USD reserve)', liq, p, 25, 'Thin reserves mean a single sell can crash the price and exit slippage is brutal.');
  }

  // 2) Volume / liquidity churn (24h) — max 15
  const vol = num(pool?.volume24hUsd);
  if (liq && vol !== null) {
    const ratio = vol / liq;
    const p = ratio > 3 ? 15 : ratio > 1.5 ? 10 : ratio > 0.5 ? 5 : 0;
    add('churn', '24h volume ÷ liquidity', Number(ratio.toFixed(2)), p, 15, 'Volume many times the reserve suggests wash churn or a blow-off top, not steady demand.');
  } else add('churn', '24h volume ÷ liquidity', null, 8, 15, 'Missing volume or liquidity data.');

  // 3) Holder concentration (top 10 accounts) — max 20
  const top10 = num(holders?.top10Pct);
  if (top10 === null) add('concentration', 'Top-10 holder share (%)', null, 12, 20, 'Holder data unavailable.');
  else {
    const p = top10 >= 80 ? 20 : top10 >= 60 ? 15 : top10 >= 40 ? 9 : top10 >= 25 ? 4 : 0;
    add('concentration', 'Top-10 holder share (%)', Number(top10.toFixed(1)), p, 20, 'A few wallets holding most supply can dump or coordinate exits. Includes AMM vaults, so it is an upper bound.');
  }

  // 4) Mint authority — max 15
  if (!mint) add('mint', 'Mint authority', 'unknown', 8, 15, 'Mint account could not be read.');
  else add('mint', 'Mint authority', mint.mintAuthority ? 'ACTIVE' : 'revoked', mint.mintAuthority ? 15 : 0, 15,
    'An active mint authority can inflate supply at will. Revoked is the safe state.');

  // 5) Freeze authority — max 10
  if (!mint) add('freeze', 'Freeze authority', 'unknown', 5, 10, 'Mint account could not be read.');
  else add('freeze', 'Freeze authority', mint.freezeAuthority ? 'ACTIVE' : 'revoked', mint.freezeAuthority ? 10 : 0, 10,
    'An active freeze authority can freeze holder token accounts. Revoked is the safe state.');

  // 6) Pool age — max 10
  const created = pool?.poolCreatedAt ? Date.parse(pool.poolCreatedAt) : null;
  if (!created) add('age', 'Pool age (days)', null, 6, 10, 'Pool creation time unavailable.');
  else {
    const days = (Date.now() - created) / 86_400_000;
    const p = days < 1 ? 10 : days < 7 ? 7 : days < 30 ? 4 : 0;
    add('age', 'Pool age (days)', Number(days.toFixed(1)), p, 10, 'Brand-new pools have no track record of surviving a sell-off.');
  }

  // 7) 24h price swing — max 5
  const chg = num(pool?.priceChange24hPct);
  if (chg === null) add('swing', '24h price change (%)', null, 3, 5, 'No 24h change data.');
  else {
    const a = Math.abs(chg);
    const p = a > 100 ? 5 : a > 50 ? 3 : a > 25 ? 1 : 0;
    add('swing', '24h price change (%)', Number(chg.toFixed(1)), p, 5, 'Extreme one-day swings mark speculative blow-offs, not durable demand.');
  }

  const score = factors.reduce((s, f) => s + f.points, 0);
  const band = score >= 70 ? 'EXTREME' : score >= 50 ? 'HIGH' : score >= 30 ? 'MODERATE' : score >= 15 ? 'LOW-MODERATE' : 'LOW';
  return { score, band, factors };
}

// Normalise a CoinGecko onchain pool payload into the flat shape the
// scorer and UI use. Keeps the raw ids so every figure stays traceable.
export function normalisePool(poolData, included = []) {
  const a = poolData.attributes || {};
  const rel = poolData.relationships || {};
  const find = (type, id) => included.find((i) => i.type === type && i.id === id);
  const base = find('token', rel.base_token?.data?.id);
  const quote = find('token', rel.quote_token?.data?.id);
  const dex = find('dex', rel.dex?.data?.id);
  const tokenAddr = (t) => (t?.id ? t.id.replace(/^solana_/, '') : null);
  // Without `include=` (no-key mode) symbols come from the pool name "TWO / SOL".
  const nameParts = (a.name || '').split('/').map((s) => s.trim());
  return {
    poolId: poolData.id,
    poolAddress: a.address,
    name: a.name,
    dex: dex?.attributes?.name || rel.dex?.data?.id || null,
    baseToken: {
      address: tokenAddr(base) || (rel.base_token?.data?.id || '').replace(/^solana_/, '') || null,
      symbol: base?.attributes?.symbol || nameParts[0] || null,
      name: base?.attributes?.name || null,
    },
    quoteToken: {
      address: tokenAddr(quote) || (rel.quote_token?.data?.id || '').replace(/^solana_/, '') || null,
      symbol: quote?.attributes?.symbol || nameParts[1] || null,
    },
    priceUsd: num(a.base_token_price_usd),
    reserveUsd: num(a.reserve_in_usd),
    volume24hUsd: num(a.volume_usd?.h24),
    priceChange24hPct: num(a.price_change_percentage?.h24),
    txns24h: a.transactions?.h24 ? { buys: a.transactions.h24.buys, sells: a.transactions.h24.sells } : null,
    poolCreatedAt: a.pool_created_at || null,
    fdvUsd: num(a.fdv_usd),
    marketCapUsd: num(a.market_cap_usd),
  };
}
