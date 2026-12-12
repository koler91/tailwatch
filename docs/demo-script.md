# TailWatch demo script (≤3 minutes)

Record at 1080p, browser zoom ~110%. Start the app first (`npm start`,
http://localhost:4173) and let the scout table load before recording so
rate-limit pacing never eats screen time. If CoinGecko's public tier is
throttling, the UI labels the data as a snapshot with its fetch time — say
so out loud; that honesty is part of the pitch. With `COINGECKO_API_KEY`
set (free demo key or the hackathon Analyst key), token-level pool history
unlocks and the same flow runs on the pro host.

## 0:00–0:25 — The problem + scout
- Say: "Solana's long tail is thousands of thin pools. Research tools
  hallucinate the numbers. TailWatch fetches them, shows its work, and
  scores structural risk."
- Show the scout table: trending + newest Solana pools from CoinGecko
  onchain data, majors and dust filtered out, ranked by real USD reserve
  with 24h buy/sell flow.

## 0:25–1:35 — Due-diligence memo
- Click the deepest pool (or paste any token address).
- Walk the 7-factor risk score top to bottom: liquidity, volume/liquidity
  churn, top-10 holder concentration, mint authority, freeze authority,
  pool age, 24h swing. Point at one factor's raw value + points + reason.
- Highlight: mint/freeze authority and holder concentration come from
  Solana RPC ground truth (`getAccountInfo`, `getTokenLargestAccounts`),
  not from a price feed. Missing data is labelled `n/a` and scored
  mid-range — never invented.
- Show the per-memo source list with fetch timestamps and the Solana
  Explorer link.

## 1:35–2:30 — Agent brief (the autonomous loop)
- Click "Agent brief" (or cut to terminal: `npm run agent:brief`).
- Say: "One click or one cron job: scout, deep-dive the deepest pools,
  write a grounded Markdown brief with verdicts. No trading — research
  and monitoring only."
- Scroll one verdict; show the brief saved under `data/briefs/`.

## 2:30–3:00 — Close
- Terminal: `npm test` → unit + live smoke tests, ALL TESTS PASS.
- Say: "Zero dependencies, runs with zero keys in two minutes from the
  README. A CoinGecko key unlocks full token-level pool history. Every
  figure traceable to CoinGecko or Solana RPC — that's TailWatch."
- End card: GitHub repo URL + "Data by CoinGecko".

## Fallbacks while recording
- Public-tier 429 → snapshot mode (labelled in UI); keep recording, narrate it.
- Holder concentration `n/a` → public RPC throttling; narrate the upper-bound
  caveat and that a personal `SOLANA_RPC_URL` fixes it.
- Never show a real API key on screen; keys live in env only.
