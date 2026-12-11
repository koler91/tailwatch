const $ = (s) => document.querySelector(s);
const fmtUsd = (n) => n === null || n === undefined ? 'n/a' : '$' + Number(n).toLocaleString('en-US', { maximumFractionDigits: n < 1 ? 6 : 0 });
const fmtPct = (n) => n === null || n === undefined ? 'n/a' : (n >= 0 ? '+' : '') + Number(n).toFixed(1) + '%';
const short = (a) => a ? a.slice(0, 4) + '…' + a.slice(-4) : '—';

async function loadHealth() {
  try {
    const h = await (await fetch('/api/health')).json();
    $('#health').textContent = `● live · CoinGecko: ${h.coingeckoKeyMode}`;
  } catch { $('#health').textContent = '○ server unreachable'; }
}

async function loadScout() {
  const tb = $('#scout-table tbody');
  tb.innerHTML = '<tr><td colspan="9" class="muted">Scouting…</td></tr>';
  try {
    const s = await (await fetch('/api/scout?limit=15')).json();
    $('#scout-meta').textContent = `${s.count} pools · generated ${new Date(s.generatedAt).toLocaleTimeString()} · sources: ${s.sources.map(x => x.feed + ' (' + x.mode + ')').join(', ')}`;
    tb.innerHTML = s.pools.map((p) => `
      <tr>
        <td><strong>${p.baseToken.symbol || '?'}</strong> <span class="muted">${p.baseToken.name || ''}</span><br><span class="mono muted">${short(p.baseToken.address)}</span></td>
        <td>${p.dex || '—'}</td>
        <td>${fmtUsd(p.priceUsd)}</td>
        <td>${fmtUsd(p.reserveUsd)}</td>
        <td>${fmtUsd(p.volume24hUsd)}</td>
        <td class="${(p.priceChange24hPct ?? 0) >= 0 ? 'up' : 'down'}">${fmtPct(p.priceChange24hPct)}</td>
        <td>${p.buyRatio24h === null ? 'n/a' : Math.round(p.buyRatio24h * 100) + '% buys'}</td>
        <td><span class="chip">${p.feed}</span></td>
        <td><button data-dd="${p.baseToken.address}">DD memo</button></td>
      </tr>`).join('') || '<tr><td colspan="9" class="muted">No pools passed the screen right now.</td></tr>';
    tb.querySelectorAll('[data-dd]').forEach((b) => b.addEventListener('click', () => runDD(b.dataset.dd)));
  } catch (e) {
    tb.innerHTML = `<tr><td colspan="9" class="down">Scout failed: ${e.message}</td></tr>`;
  }
}

function riskBar(f) {
  const pct = Math.round((f.points / f.max) * 100);
  const cls = pct >= 70 ? 'bad' : pct >= 40 ? 'warn' : 'ok';
  return `<div class="factor">
    <div class="row between"><span>${f.label}</span><span class="mono">${f.value ?? 'n/a'} · ${f.points}/${f.max} pts</span></div>
    <div class="bar"><div class="fill ${cls}" style="width:${pct}%"></div></div>
    <p class="muted small">${f.why}</p>
  </div>`;
}

async function runDD(address) {
  const out = $('#dd-out');
  out.innerHTML = '<p class="muted">Agent working: CoinGecko pools + Solana RPC authority & holder checks…</p>';
  out.scrollIntoView({ behavior: 'smooth', block: 'start' });
  try {
    const m = await (await fetch('/api/dd/' + encodeURIComponent(address))).json();
    if (m.error) throw new Error(m.error);
    const bandCls = ['EXTREME', 'HIGH'].includes(m.risk.band) ? 'bad' : m.risk.band === 'MODERATE' ? 'warn' : 'ok';
    out.innerHTML = `
      <div class="row between">
        <h3>${m.token.symbol || '?'} — ${m.token.name || ''}</h3>
        <span class="score ${bandCls}">${m.risk.score}/100 · ${m.risk.band}</span>
      </div>
      <p class="mono muted">${m.address} · fetched ${new Date(m.fetchedAt).toLocaleString()}</p>
      <div class="grid">
        <div class="stat"><span>Price</span><strong>${fmtUsd(m.token.priceUsd)}</strong></div>
        <div class="stat"><span>Deepest pool liquidity</span><strong>${fmtUsd(m.deepestPool?.reserveUsd)}</strong></div>
        <div class="stat"><span>Pools found</span><strong>${m.poolCount}</strong></div>
        <div class="stat"><span>Top-10 holders</span><strong>${m.solana.top10Pct === null ? 'n/a' : m.solana.top10Pct.toFixed(1) + '%'}</strong></div>
        <div class="stat"><span>Mint authority</span><strong>${m.solana.mintAuthority ? 'ACTIVE' : 'revoked'}</strong></div>
        <div class="stat"><span>Freeze authority</span><strong>${m.solana.freezeAuthority ? 'ACTIVE' : 'revoked'}</strong></div>
      </div>
      <p><strong>Verdict:</strong> ${m.verdict}</p>
      ${m.risk.factors.map(riskBar).join('')}
      <p class="muted small">Sources: ${m.sources.map((s) => `${s.what} — ${s.via}`).join(' · ')} · <a href="${m.solana.explorer}" target="_blank" rel="noopener">Solana Explorer</a></p>
      <p class="muted small">${m.solana.holderNote || ''} ${m.disclaimer}</p>`;
  } catch (e) {
    out.innerHTML = `<p class="down">DD failed: ${e.message}</p>`;
  }
}

async function runBrief() {
  const out = $('#brief-out');
  out.textContent = 'Agent loop running (scout + deep-dives)…';
  try {
    out.textContent = await (await fetch('/api/brief')).text();
    out.classList.remove('muted');
  } catch (e) { out.textContent = 'Brief failed: ' + e.message; }
}

$('#refresh-scout').addEventListener('click', loadScout);
$('#run-brief').addEventListener('click', runBrief);
$('#dd-form').addEventListener('submit', (e) => {
  e.preventDefault();
  const a = $('#dd-address').value.trim();
  if (a) runDD(a);
});

loadHealth();
loadScout();
