// Relie l'appli Meta « Boussole d'Or Publication » à la Page Facebook et au compte Instagram,
// puis range la clé d'accès de la Page dans les secrets GitHub (sans jamais l'afficher).
//
// Usage : node outils/jetons-meta.mjs   puis ouvrir http://localhost:8795 dans le navigateur
//
// Déroulé :
//  1. la page locale demande la « clé secrète » de l'appli (Paramètres de l'app → Général) ;
//  2. connexion Facebook : on choisit la Page Boussole d'Or et le compte Instagram, on accepte ;
//  3. l'outil échange le code contre une clé longue durée, puis contre la clé de la Page
//     (qui n'expire pas), vérifie Instagram, et la range dans le secret GitHub META_PAGE_TOKEN.
// La clé secrète de l'appli reste en mémoire le temps de l'opération : elle n'est écrite nulle part.
import http from 'node:http';
import { spawnSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const RACINE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const CONFIG = JSON.parse(readFileSync(path.join(RACINE, 'usine', 'config.json'), 'utf8')).publication.meta;
const PORT = 8795;
const RETOUR = `http://localhost:${PORT}/facebook`;
const GRAPH = `https://graph.facebook.com/${CONFIG.version}`;
const PERMISSIONS = [
  'pages_show_list',
  'pages_read_engagement',
  'pages_manage_posts',
  'instagram_basic',
  'instagram_content_publish',
  'business_management',
];
const DEPOT = 'broumagloire-ui/boussole-dor';

let cleSecrete = '';
const etat = randomBytes(12).toString('hex');

async function graphe(chemin, params = {}) {
  const u = new URL(chemin.startsWith('http') ? chemin : `${GRAPH}/${chemin}`);
  for (const [k, v] of Object.entries(params)) u.searchParams.set(k, v);
  const r = await fetch(u);
  const d = await r.json().catch(() => ({}));
  if (!r.ok || d.error) throw new Error(d.error?.message || `HTTP ${r.status}`);
  return d;
}

function rangerSecret(nom, valeur) {
  const r = spawnSync('gh', ['secret', 'set', nom, '--repo', DEPOT], { input: valeur, encoding: 'utf8' });
  if (r.status !== 0) throw new Error(`gh secret set ${nom} : ${(r.stderr || '').trim()}`);
}

const page = (titre, corps) => `<!doctype html><html lang="fr"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1"><title>${titre}</title>
<style>
  body{font-family:system-ui,sans-serif;background:#0B1F3A;color:#F7F1E3;margin:0;padding:24px;line-height:1.5}
  main{max-width:560px;margin:0 auto;background:#1B3B66;border-radius:16px;padding:24px}
  h1{color:#E0A526;font-size:1.4rem;margin-top:0} a{color:#F4D58D}
  input{width:100%;box-sizing:border-box;padding:12px;border-radius:8px;border:1px solid #8FA3BF;font-size:1rem;margin:8px 0 16px}
  button{background:#E0A526;color:#06121F;border:0;border-radius:8px;padding:12px 20px;font-size:1rem;font-weight:700;cursor:pointer}
  .ok{color:#9fe0a5} .err{color:#ffb4a8} small{color:#8FA3BF}
</style></head><body><main>${corps}</main></body></html>`;

function envoyer(res, code, html) {
  res.writeHead(code, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' });
  res.end(html);
}

async function terminer(code) {
  // 1. code → clé courte → clé longue durée (60 jours)
  const courte = await graphe('oauth/access_token', {
    client_id: CONFIG.appId,
    client_secret: cleSecrete,
    redirect_uri: RETOUR,
    code,
  });
  const longue = await graphe('oauth/access_token', {
    grant_type: 'fb_exchange_token',
    client_id: CONFIG.appId,
    client_secret: cleSecrete,
    fb_exchange_token: courte.access_token,
  });
  // 2. les Pages gérées, avec leur clé (qui n'expire pas quand elle vient d'une clé longue durée)
  const comptes = await graphe('me/accounts', {
    fields: 'id,name,access_token,instagram_business_account{id,username}',
    access_token: longue.access_token,
  });
  const pages = comptes.data || [];
  const cible = pages.find((p) => /boussole/i.test(p.name)) || (pages.length === 1 ? pages[0] : null);
  if (!cible) {
    throw new Error(
      `aucune Page « Boussole d'Or » parmi celles autorisées (${pages.map((p) => p.name).join(', ') || 'aucune'}). ` +
        `Recommence et coche bien la Page Boussole d'Or.`,
    );
  }
  // 3. vérifier que la clé de la Page n'expire pas
  const info = await graphe('debug_token', {
    input_token: cible.access_token,
    access_token: `${CONFIG.appId}|${cleSecrete}`,
  });
  const expire = info.data?.expires_at ? new Date(info.data.expires_at * 1000).toLocaleDateString('fr-FR') : 'jamais';
  const ig = cible.instagram_business_account;
  // 4. ranger la clé dans GitHub
  rangerSecret('META_PAGE_TOKEN', cible.access_token);
  return { page: cible.name, pageId: cible.id, ig: ig ? `@${ig.username}` : null, expire, autorisations: info.data?.scopes || [] };
}

const serveur = http.createServer(async (req, res) => {
  const u = new URL(req.url, `http://localhost:${PORT}`);
  try {
    if (u.pathname === '/' && req.method === 'GET') {
      return envoyer(
        res,
        200,
        page(
          'Relier Facebook et Instagram',
          `<h1>🧭 Relier ta Page et Instagram</h1>
          <p>1. Colle ici la <b>clé secrète</b> de l'appli Meta<br><small>(developers.facebook.com → Boussole d'Or Publication → Paramètres de l'app → Général → Clé secrète → Afficher)</small></p>
          <form method="post" action="/cle">
            <input type="password" name="cle" autocomplete="off" required placeholder="Clé secrète de l'appli">
            <button>Continuer vers Facebook</button>
          </form>
          <p><small>La clé reste sur ton ordinateur le temps de l'opération ; elle n'est enregistrée nulle part.</small></p>`,
        ),
      );
    }
    if (u.pathname === '/cle' && req.method === 'POST') {
      let corps = '';
      for await (const morceau of req) corps += morceau;
      cleSecrete = (new URLSearchParams(corps).get('cle') || '').replace(/\s+/g, '');
      if (!/^[0-9a-f]{32}$/i.test(cleSecrete)) {
        return envoyer(res, 400, page('Clé invalide', `<h1 class="err">Clé invalide</h1><p>La clé secrète fait 32 caractères (chiffres et lettres a à f). <a href="/">Réessayer</a></p>`));
      }
      const dialogue = new URL(`https://www.facebook.com/${CONFIG.version}/dialog/oauth`);
      dialogue.search = new URLSearchParams({
        client_id: CONFIG.appId,
        redirect_uri: RETOUR,
        scope: PERMISSIONS.join(','),
        response_type: 'code',
        state: etat,
      }).toString();
      res.writeHead(302, { location: dialogue.toString() });
      return res.end();
    }
    if (u.pathname === '/facebook') {
      if (u.searchParams.get('state') !== etat) throw new Error('réponse inattendue (state) : recommence depuis http://localhost:8795');
      if (u.searchParams.get('error')) throw new Error(u.searchParams.get('error_description') || u.searchParams.get('error'));
      if (!cleSecrete) throw new Error('clé secrète manquante : recommence depuis http://localhost:8795');
      const r = await terminer(u.searchParams.get('code'));
      const manque = ['pages_manage_posts', 'instagram_content_publish'].filter((p) => !r.autorisations.includes(p));
      console.log(`✓ Page « ${r.page} » (${r.pageId}) reliée, Instagram : ${r.ig ?? 'non relié'}, expiration : ${r.expire}`);
      console.log(`  Secret GitHub META_PAGE_TOKEN enregistré. Autorisations : ${r.autorisations.join(', ')}`);
      envoyer(
        res,
        200,
        page(
          'C’est fait',
          `<h1 class="ok">✅ C'est fait !</h1>
          <p>Page Facebook : <b>${r.page}</b><br>Instagram : <b>${r.ig ?? '⚠️ non relié à la Page'}</b><br>Expiration de la clé : <b>${r.expire}</b></p>
          ${manque.length ? `<p class="err">⚠️ Autorisations non accordées : ${manque.join(', ')}. Recommence et accepte tout.</p>` : ''}
          <p>La clé est rangée dans GitHub (secret <b>META_PAGE_TOKEN</b>). Tu peux fermer cette page.</p>`,
        ),
      );
      cleSecrete = '';
      setTimeout(() => process.exit(0), 500);
      return;
    }
    envoyer(res, 404, page('Introuvable', '<p>Page introuvable. <a href="/">Retour</a></p>'));
  } catch (e) {
    console.error(`✗ ${e.message}`);
    envoyer(res, 500, page('Problème', `<h1 class="err">Problème</h1><p>${String(e.message).replace(/[<>&]/g, '')}</p><p><a href="/">Recommencer</a></p>`));
  }
});

serveur.listen(PORT, '127.0.0.1', () => {
  console.log(`Ouvre http://localhost:${PORT} dans le navigateur pour relier Facebook et Instagram.`);
});
