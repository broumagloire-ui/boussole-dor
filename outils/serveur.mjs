// Petit serveur d'aperçu sur l'ordinateur : l'appli (www/) + les packs (packs/ sous /packs/).
// Usage : node outils/serveur.mjs [port]   (port par défaut : 8793)
import { createServer } from 'node:http';
import { createReadStream, statSync } from 'node:fs';
import path from 'node:path';
import { RACINE } from '../usine/chemins.mjs';

const port = +(process.argv[2] || 8793);
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.jpg': 'image/jpeg', '.png': 'image/png', '.mp4': 'video/mp4', '.mp3': 'audio/mpeg', '.ttf': 'font/ttf', '.svg': 'image/svg+xml' };

createServer((req, res) => {
  let url = decodeURIComponent(req.url.split('?')[0]);
  const base = url.startsWith('/packs/') ? path.join(RACINE, 'packs') : path.join(RACINE, 'www');
  if (url.startsWith('/packs/')) url = url.slice(6);
  if (url.endsWith('/')) url += 'index.html';
  const f = path.join(base, path.normalize(url));
  if (!f.startsWith(base)) { res.writeHead(403); res.end(); return; }
  let st;
  try { st = statSync(f); } catch { res.writeHead(404); res.end('introuvable'); return; }
  const type = TYPES[path.extname(f)] || 'application/octet-stream';
  const plage = req.headers.range && /bytes=(\d*)-(\d*)/.exec(req.headers.range);
  if (plage) {
    const debut = plage[1] ? +plage[1] : 0, fin = plage[2] ? +plage[2] : st.size - 1;
    res.writeHead(206, { 'Content-Type': type, 'Content-Range': `bytes ${debut}-${fin}/${st.size}`, 'Accept-Ranges': 'bytes', 'Content-Length': fin - debut + 1, 'Cache-Control': 'no-store' });
    createReadStream(f, { start: debut, end: fin }).pipe(res);
    return;
  }
  res.writeHead(200, { 'Content-Type': type, 'Content-Length': st.size, 'Accept-Ranges': 'bytes', 'Cache-Control': 'no-store' });
  createReadStream(f).pipe(res);
}).listen(port, () => console.log(`Aperçu : http://localhost:${port}/`));
