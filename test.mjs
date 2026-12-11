// Smoke tests: risk model units + live scout/DD shape checks.
// Run: npm test   (needs network for the live checks; units always run)
import assert from 'node:assert';
import { scoreToken, normalisePool } from './lib/risk.mjs';
import { scout, dueDiligence } from './lib/agent.mjs';

// --- Unit: a textbook rug profile must score EXTREME ---
const rug = scoreToken({
  pool: { reserveUsd: 2_000, volume24hUsd: 40_000, priceChange24hPct: 180, poolCreatedAt: new Date().toISOString() },
  mint: { mintAuthority: 'SomeAuthority1111111111111111111111111111111', freezeAuthority: 'SomeAuthority1111111111111111111111111111111' },
  holders: { top10Pct: 92 },
});
assert.equal(rug.band, 'EXTREME', `rug profile should be EXTREME, got ${rug.score}`);
assert.ok(rug.score >= 85, `rug score ${rug.score} < 85`);

// --- Unit: a clean, deep, old pool must score LOW ---
const clean = scoreToken({
  pool: { reserveUsd: 2_000_000, volume24hUsd: 300_000, priceChange24hPct: -4, poolCreatedAt: new Date(Date.now() - 200 * 86_400_000).toISOString() },
  mint: { mintAuthority: null, freezeAuthority: null },
  holders: { top10Pct: 18 },
});
assert.equal(clean.band, 'LOW', `clean profile should be LOW, got ${clean.score}`);

// --- Unit: pool normalisation parses symbol from pool name (no-key mode) ---
const n = normalisePool({
  id: 'solana_PoolAddr111111111111111111111111111111111',
  attributes: { address: 'PoolAddr111111111111111111111111111111111', name: 'TWO / SOL', reserve_in_usd: '12345', volume_usd: { h24: '999' }, price_change_percentage: { h24: '3.5' } },
  relationships: {
    base_token: { data: { id: 'solana_7jHGjfwer6d7eMjvPuHJdxpRxsQk7TDZ7BxVyHEFpump', type: 'token' } },
    quote_token: { data: { id: 'solana_So11111111111111111111111111111111111111112', type: 'token' } },
    dex: { data: { id: 'pumpswap', type: 'dex' } },
  },
});
assert.equal(n.baseToken.symbol, 'TWO');
assert.equal(n.baseToken.address, '7jHGjfwer6d7eMjvPuHJdxpRxsQk7TDZ7BxVyHEFpump');
assert.equal(n.reserveUsd, 12345);
console.log('unit tests: PASS');

// --- Live: scout returns real pools with sources ---
const s = await scout({ limit: 5 });
assert.ok(s.count > 0, 'scout returned no pools');
assert.ok(s.pools[0].baseToken.address, 'scout pool missing token address');
assert.ok(s.sources.every((x) => x.url.includes('coingecko.com')), 'scout sources must be CoinGecko');
console.log(`live scout: PASS (${s.count} pools, top: ${s.pools[0].baseToken.symbol} liq $${Math.round(s.pools[0].reserveUsd)})`);

// --- Live: DD memo is grounded (score + factors + sources present) ---
const m = await dueDiligence(s.pools[0].baseToken.address);
assert.ok(m.risk.score >= 0 && m.risk.score <= 100);
assert.equal(m.risk.factors.length, 7);
assert.ok(m.sources.length >= 3);
assert.ok(m.solana.explorer.includes('explorer.solana.com'));
console.log(`live DD: PASS (${m.token.symbol} risk ${m.risk.score}/100 ${m.risk.band}, pools ${m.poolCount})`);
console.log('ALL TESTS PASS');
