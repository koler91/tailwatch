// Solana JSON-RPC reads (mainnet). Read-only: mint/freeze authority, supply,
// and holder concentration. This is the on-chain ground truth that backs
// every authority / concentration figure in a TailWatch memo.
// Public RPCs rate-limit hard (429 on getTokenLargestAccounts is common),
// so calls retry with backoff and rotate across public endpoints.
// Set SOLANA_RPC_URL to pin your own endpoint.
const ENDPOINTS = process.env.SOLANA_RPC_URL
  ? [process.env.SOLANA_RPC_URL]
  : ['https://api.mainnet-beta.solana.com', 'https://solana-rpc.publicnode.com'];

async function rpc(method, params) {
  let lastErr;
  for (let round = 0; round < 2; round++) {
    for (const url of ENDPOINTS) {
      try {
        const res = await fetch(url, {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }),
        });
        if (!res.ok) { lastErr = new Error(`Solana RPC HTTP ${res.status} @ ${new URL(url).host}`); continue; }
        const body = await res.json();
        if (body.error) { lastErr = new Error(`Solana RPC error ${body.error.code}: ${body.error.message || ''}`); continue; }
        return body.result;
      } catch (e) { lastErr = e; }
    }
    await new Promise((r) => setTimeout(r, 800 * (round + 1)));
  }
  throw lastErr || new Error('Solana RPC failed');
}

// Mint account: authorities + decimals + supply.
export async function mintInfo(address) {
  const r = await rpc('getAccountInfo', [address, { encoding: 'jsonParsed' }]);
  const info = r?.value?.data?.parsed?.info;
  if (!info) return null;
  return {
    mintAuthority: info.mintAuthority ?? null,     // null = revoked (good)
    freezeAuthority: info.freezeAuthority ?? null, // null = revoked (good)
    decimals: info.decimals,
    supplyRaw: info.supply,
    program: r.value.data.program,
  };
}

// Top-20 token accounts -> concentration of the largest holders.
export async function holderConcentration(address, decimals) {
  const largest = await rpc('getTokenLargestAccounts', [address]);
  const supply = await rpc('getTokenSupply', [address]);
  const total = Number(supply.value.uiAmount);
  const accounts = largest.value.map((a) => ({ address: a.address, uiAmount: Number(a.uiAmount) }));
  const sum = (n) => accounts.slice(0, n).reduce((s, a) => s + a.uiAmount, 0);
  const pct = (n) => (total > 0 ? (sum(n) / total) * 100 : null);
  return {
    totalSupplyUi: total,
    decimals: supply.value.decimals ?? decimals,
    top1Pct: pct(1),
    top5Pct: pct(5),
    top10Pct: pct(10),
    top20Pct: pct(20),
    largestAccounts: accounts.slice(0, 5),
    note: 'Largest accounts include pool/AMM vaults; concentration is an upper bound on whale control.',
  };
}

export async function solBalanceLamports(address) {
  const r = await rpc('getBalance', [address]);
  return r.value;
}

export function explorerTx(address) {
  return `https://explorer.solana.com/address/${address}`;
}
