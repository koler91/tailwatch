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

## Links to fill at submit time
- Live demo: <deploy URL — or repo link; agent has UI so live link preferred>
- GitHub repo: <https://github.com/koler91/tailwatch> (push pending owner go-ahead)
- Demo video (≤3 min): <record: scout → click token → memo walkthrough → brief>

## Track fit (AI Agents)
The main thing built is the agent: it scouts, decides what to deep-dive, gathers CoinGecko + onchain evidence, and writes grounded memos autonomously (UI + headless loop). Research/monitoring agent — no trading, per FAQ welcome. Lens check: acts on its own (brief loop), answers grounded (every figure sourced, gaps labelled).

## Judging criteria self-check
- Usefulness: pre-trade structural DD for long-tail Solana tokens — a weekly-use tool for traders/researchers.
- CoinGecko data at work: onchain trending/new pools drive scout; pool reserve/volume/age/swing drive 4 of 7 risk factors; token endpoints in key mode.
- Execution: `npm start` / `npm test` — zero deps, runs from README in 2 minutes, no keys required.
- Solana integration: Solana onchain data throughout + RPC authority/holder ground truth + Explorer links.
- Design/demo: dashboard with scout table, memo with factor bars, brief generator; 3-minute story = scout → memo → brief.

## Submission checklist (from listing page)
- [ ] Live app/demo link
- [ ] Public GitHub repo (README + .env.example present; no keys committed)
- [ ] Demo video ≤ 3 min (YouTube/Loom/X, link-viewable)
- [ ] README: setup ✓ · How CoinGecko API is used ✓ · How Solana is used ✓ · 3 screenshots ✓ · built-from-1-Dec note ✓
- [ ] CoinGecko attribution in UI ✓ (footer + per-memo sources)
- [ ] Superteam account signup (owner, Google) + submit before 16 Dec 07:00 WIB
- [ ] Claim complimentary Analyst key via access form by 12 Dec 23:59 UTC (owner email) — optional but strengthens demo
