# TailWatch — Solana Long-Tail Due-Diligence Agent

**An autonomous agent that scouts Solana's long tail and writes due-diligence memos where every number is traceable to CoinGecko API data or Solana RPC — nothing invented.**

Built for the **CoinGecko × Superteam "Long Tail" hackathon** (AI Agents track), 11–15 Dec 2026.

![Scout dashboard](docs/screenshot-scout.png)

## The problem

Solana launches thousands of long-tail tokens. The information a buyer needs before touching one — real liquidity depth, whether the mint authority can still inflate supply, how concentrated holders are, whether volume is churn or demand — is scattered across explorers and pool pages, and most "AI research" tools answer with hallucinated figures. TailWatch does the boring, verifiable version: it fetches the numbers, shows its work, and scores structural risk with a transparent rule model.

## What it does

1. **Scout** — pulls CoinGecko's trending + newest Solana pools, filters out majors (SOL, USDC, USDT, liquid-staking tokens) and dust pools (< $1k reserve), ranks what's left by liquidity with buy/sell flow.
2. **Due-diligence memo** — for any token: deepest-pool liquidity, 24h volume/liquidity churn, holder concentration (top 1/5/10/20), mint & freeze authority status, pool age, 24h swing — combined into a 0–100 risk score where **each factor shows its raw value, points, and why it matters**.
3. **Agent brief** — the autonomous loop: scout → deep-dive the deepest pools → write a grounded brief (Markdown). Runs in the UI or headless (`node lib/agent.mjs brief`), suitable for cron/Telegram delivery.

![DD memo](docs/screenshot-dd.png)
![Agent brief](docs/screenshot-brief.png)

## Run it (2 minutes, no keys needed)

Requires Node ≥ 20. Zero dependencies — nothing to install.

```bash
git clone https://github.com/koler91/tailwatch.git
cd tailwatch
npm start            # dashboard on http://localhost:4173
npm test             # unit + live smoke tests
npm run agent:brief  # headless agent loop → data/briefs/brief-<date>.md
```

Optional keys (copy `.env.example`): `COINGECKO_API_KEY` unlocks token-level endpoints (full pool history for any address; a free demo key or the hackathon Analyst key both work); `SOLANA_RPC_URL` points at your own RPC (public RPCs throttle `getTokenLargestAccounts` from shared IPs — a free personal endpoint makes holder figures reliable). Without keys everything still runs: CoinGecko's public trending/new pool lists + Solana RPC, with a 60s cache and real on-disk snapshots so rate limits degrade to clearly-labelled stale data instead of errors.

## How CoinGecko API is used

CoinGecko's **onchain endpoints** are the market-data core (network id `solana`):

| Endpoint | Used for |
|---|---|
| `GET /onchain/networks/solana/trending_pools` | Scout feed: price, USD reserve, 24h volume, price change, buy/sell txns, pool creation time, FDV/market cap |
| `GET /onchain/networks/solana/new_pools` | Scout feed: newly created pools (the true long tail) |
| `GET /onchain/networks/solana/tokens/{address}/pools` | DD: all pools for a token (key mode) |
| `GET /onchain/networks/solana/tokens/{address}` | DD: token metadata, total reserve, volume (key mode) |

Every API response carries its source URL and fetch timestamp into the memo, and the UI attributes data to CoinGecko in the footer and per-memo source list. The risk model consumes CoinGecko figures directly: reserve → liquidity factor, volume/reserve → churn factor, `pool_created_at` → age factor, `price_change_percentage.h24` → swing factor.

## How Solana is used

Solana mainnet JSON-RPC provides the on-chain ground truth CoinGecko doesn't adjudicate:

- `getAccountInfo` (jsonParsed) on the mint → **mint authority** and **freeze authority** status, decimals, supply.
- `getTokenLargestAccounts` + `getTokenSupply` → **holder concentration** (top 1/5/10/20 share of supply).
- Every memo links to the token on Solana Explorer.

Holder concentration includes AMM vault accounts, so TailWatch labels it an **upper bound** on whale control rather than overstating it.

## The risk model (auditable by design)

Seven factors, 100 points, all thresholds in `lib/risk.mjs`:

| Factor | Max | Signal |
|---|---|---|
| Pool liquidity (USD reserve) | 25 | Can you exit without crashing the price? |
| Volume ÷ liquidity (24h) | 15 | Wash churn / blow-off vs steady demand |
| Top-10 holder share | 20 | Dump/coordinated-exit risk |
| Mint authority active | 15 | Supply can be inflated at will |
| Freeze authority active | 10 | Holder accounts can be frozen |
| Pool age | 10 | No track record of surviving a sell-off |
| 24h price swing | 5 | Speculative blow-off marker |

Bands: LOW <15 · LOW-MODERATE <30 · MODERATE <50 · HIGH <70 · EXTREME ≥70. Missing data scores mid-range points and is labelled missing — the agent never fabricates a figure to fill a gap.

## Architecture

```
server.mjs          zero-dependency HTTP server: dashboard + JSON API
lib/coingecko.mjs   CoinGecko client: 60s cache, 429 pacing, snapshot fallback
lib/solana.mjs      Solana RPC: authority/supply/holders, endpoint rotation
lib/risk.mjs        transparent 7-factor risk model + pool normalisation
lib/agent.mjs       scout(), dueDiligence(), brief() + headless CLI
public/             dashboard UI (vanilla JS)
test.mjs            unit tests (rug profile → EXTREME, clean → LOW) + live checks
data/               snapshots + generated briefs (runtime output)
```

API: `GET /api/scout`, `GET /api/dd/:address`, `GET /api/brief`, `GET /api/brief.json`, `GET /api/health`.

## Honest limitations

- Holder concentration needs a non-throttled RPC; from shared IPs public RPCs return 429 for `getTokenLargestAccounts`, in which case the memo shows `n/a` and mid-range points (never a made-up number). Set `SOLANA_RPC_URL` to a free personal endpoint to fix.
- Without a CoinGecko key, DD pool lookup scans the live trending/new lists; a token absent from those lists gets an RPC-only memo with an explicit note. A free demo key removes this limit.
- This is a structural screen, not financial advice and not a rug detector: it cannot see team intent, off-chain promises, or code that isn't in the mint account.

## Built during the hackathon

TailWatch was built from scratch on 11 Dec 2026 for Long Tail. No prior codebase; the risk model, agent loop, dashboard and tests are all new.

## License

MIT. Data by [CoinGecko](https://www.coingecko.com/en/api).
