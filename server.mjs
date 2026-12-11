// TailWatch server — zero-dependency Node HTTP server.
// Serves the dashboard UI and the agent API:
//   GET /api/health          service + key mode
//   GET /api/scout           long-tail pool scout (CoinGecko onchain)
//   GET /api/dd/:address     grounded due-diligence memo (CoinGecko + Solana RPC)
//   GET /api/brief           agent brief (scout + DD on top candidates), markdown
//   GET /api/brief.json      same, structured
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { scout, dueDiligence, brief } from './lib/agent.mjs';
import { keyMode } from './lib/coingecko.mjs';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT || 4173);
const BASE58 = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;

const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.md': 'text/markdown' };

function send(res, status, body, type = 'application/json') {
  res.writeHead(status, { 'content-type': type, 'cache-control': 'no-store' });
  res.end(typeof body === 'string' ? body : JSON.stringify(body, null, 2));
}

const server = createServer(async (req, res) => {
  const url = new URL(req.url, `http://localhost:${PORT}`);
  try {
    if (url.pathname === '/api/health') {
      return send(res, 200, { ok: true, service: 'tailwatch', coingeckoKeyMode: keyMode(), time: new Date().toISOString() });
    }
    if (url.pathname === '/api/scout') {
      return send(res, 200, await scout({ limit: Number(url.searchParams.get('limit') || 20) }));
    }
    if (url.pathname.startsWith('/api/dd/')) {
      const address = decodeURIComponent(url.pathname.slice('/api/dd/'.length));
      if (!BASE58.test(address)) return send(res, 400, { error: 'Not a valid Solana address (base58, 32–44 chars).' });
      return send(res, 200, await dueDiligence(address));
    }
    if (url.pathname === '/api/brief') {
      const b = await brief();
      return send(res, 200, b.markdown, 'text/markdown');
    }
    if (url.pathname === '/api/brief.json') {
      return send(res, 200, await brief());
    }
    // Static UI
    const file = url.pathname === '/' ? 'index.html' : url.pathname.slice(1);
    if (!/^[a-z0-9._-]+$/i.test(file)) return send(res, 404, { error: 'not found' });
    const body = await readFile(path.join(ROOT, 'public', file));
    return send(res, 200, body.toString(), MIME[path.extname(file)] || 'text/plain');
  } catch (err) {
    return send(res, 500, { error: String(err.message || err) });
  }
});

server.listen(PORT, () => {
  console.log(`TailWatch listening on http://localhost:${PORT} (CoinGecko key mode: ${keyMode()})`);
});
