# Superteam submission draft — Long Tail, AI Agents track

## Title
TailWatch — Solana Long-Tail Due-Diligence Agent

## One-liner
An autonomous agent that scouts Solana's long tail with CoinGecko onchain data and writes due-diligence memos where every figure is traceable to CoinGecko or Solana RPC — no invented numbers.

## Description (paste-ready)
Solana's long tail is where the money is made and lost: thousands of tokens, thin pools, live mint authorities, concentrated holders — and research tools that hallucinate the numbers. TailWatch is a due-diligence agent built to be boring in the right way: it fetches, it shows its work, it scores.

**Scout.** The agent pulls CoinGecko's trending and newest Solana pools, filters out majors and dust, and ranks the long tail by real liquidity with buy/sell flow.

**Due-diligence memo.** For any token address, TailWatch combines CoinGecko pool data (USD reserve, 24h volume, price change, pool age, FDV) with Solana RPC ground truth (mint/freeze authority via getAccountInfo, holder concentration via getTokenLargestAccounts) into a transparent 7-factor risk score. Every factor displays its raw value, points, and reasoning; every figure carries its source and fetch timestamp. Missing data is labelled missing — never fabricated.

**Agent brief.** One click (or one cron job) runs the full loop: scout → deep-dive the deepest pools → grounded Markdown brief with verdicts. Headless CLI included.

Runs with zero dependencies and zero keys (CoinGecko public lists + Solana RPC, with cache and snapshot fallback); a free CoinGecko demo key or the hackathon Analyst key unlocks full token-level pool history.

## Links
- Live demo: run locally from the repo (`npm start` → http://localhost:4173, zero keys needed); no public deploy yet
- GitHub repo: https://github.com/koler91/tailwatch (public, live since 11 Dec 2026)
- Demo video (≤3 min): script ready in `docs/demo-script.md` (scout → memo walkthrough → brief → tests); recording still to do

## Verified run — 12 Dec 2026, 17:50 WIB (public tier, no key)
- `npm test`: ALL TESTS PASS (unit rug→EXTREME / clean→LOW / normalisation; live scout; live DD).
- Scout: 20 long-tail pools screened (trending + new, majors excluded, ≥$1k reserve).
  Deepest: CATE $1,234,542 reserve, $414,859 24h volume, +1.8% 24h; PONKE $990,368
  reserve, +63.8% 24h; STONK $928,806 reserve, −10.8% 24h.
- Agent brief (`data/briefs/brief-2026-12-12.md`): deep-dived the 5 deepest —
  CATE 12/100 LOW, STONK 23 LOW-MODERATE, SI 23 LOW-MODERATE,
  CLAUDIA 28 LOW-MODERATE, PONKE 41 MODERATE (mint authority still active).
- Honest data modes: new-pools feed live at fetch time; trending feed served
  from the labelled on-disk snapshot (fetched 12 Dec 06:48 WIB) because the
  public tier was rate-limiting — the UI/brief label this rather than hiding it.
- Holder concentration showed `n/a` this run (public Solana RPC throttling
  `getTokenLargestAccounts` from a shared IP); scored mid-range, not invented.
- Analyst key: received 11 Dec 2026, access until 31 Dec 2026, stored env-only
  outside the repo. Key-mode run executed 12 Dec 17:59 WIB (pro host): ALL
  TESTS PASS; brief deep-dived PONKE 43/100 MODERATE (liquidity $853,057,
  mint ACTIVE), CLAUDIA 23, Punch 36, mihao 29, JOB 39.

## Track fit (AI Agents)
The main thing built is the agent: it scouts, decides what to deep-dive, gathers CoinGecko + onchain evidence, and writes grounded memos autonomously (UI + headless loop). Research/monitoring agent — no trading, per FAQ welcome. Lens check: acts on its own (brief loop), answers grounded (every figure sourced, gaps labelled).

## Judging criteria self-check
- Usefulness: pre-trade structural DD for long-tail Solana tokens — a weekly-use tool for traders/researchers.
- CoinGecko data at work: onchain trending/new pools drive scout; pool reserve/volume/age/swing drive 4 of 7 risk factors; token endpoints in key mode.
- Execution: `npm start` / `npm test` — zero deps, runs from README in 2 minutes, no keys required.
- Solana integration: Solana onchain data throughout + RPC authority/holder ground truth + Explorer links.
- Design/demo: dashboard with scout table, memo with factor bars, brief generator; 3-minute story = scout → memo → brief.

## Submission checklist (from listing page)
- [ ] Live app/demo link (local run documented; public deploy not done)
- [x] Public GitHub repo https://github.com/koler91/tailwatch (README + .env.example present; no keys committed; live 11 Dec 2026)
- [ ] Demo video ≤ 3 min (YouTube/Loom/X, link-viewable) — script ready in `docs/demo-script.md`, recording pending
- [x] README: setup ✓ · How CoinGecko API is used ✓ · How Solana is used ✓ · 3 screenshots ✓ · built-from-1-Dec note ✓
- [x] CoinGecko attribution in UI ✓ (footer + per-memo sources)
- [x] Superteam account signup (owner, Google; profile beige-remote-76)
- [ ] Submit final before 16 Dec 06:59 WIB (15 Dec 23:59 UTC) with referral 7ES6VLA — waiting owner go-ahead
- [x] Analyst key claimed and received 11 Dec 2026 (access until 31 Dec 2026; env-only, never committed)
- [x] Key-mode Analyst run: pro-host test + scout + DD executed 12 Dec 17:59 WIB, ALL TESTS PASS, brief refreshed
