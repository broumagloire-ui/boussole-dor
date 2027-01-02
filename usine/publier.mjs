// Publication automatique du pack du jour sur les réseaux (phase 2).
//
// Usage : node usine/publier.mjs [--date AAAA-MM-JJ] [--reseaux telegram] [--essai] [--journal dossier] [--forcer]
//   --date     jour à publier (par défaut : aujourd'hui, heure d'Abidjan = UTC)
//   --reseaux  liste séparée par des virgules (par défaut : tous ceux dont le jeton est présent)
//   --essai    vérifie les jetons et montre ce qui serait publié, sans rien publier
//   --journal  dossier où noter ce qui est publié, pour ne jamais publier deux fois le même jour
//   --forcer   republie même si le journal dit que c'est déjà fait
//
// Les jetons viennent des variables d'environnement (secrets GitHub), jamais du code ni de l'appli :
//   TELEGRAM_BOT_TOKEN  jeton du robot Telegram (créé avec @BotFather), administrateur de la chaîne
//   META_PAGE_TOKEN     clé de la Page Facebook (outils/jetons-meta.mjs), sert aussi pour Instagram
// Pour de vrai, seuls les réseaux listés dans config.json → publication.actifs sont publiés.
//
// Le script lit les packs déjà fabriqués sur GitHub Pages : il n'a besoin d'aucun paquet npm.
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const RACINE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const CONFIG = JSON.parse(readFileSync(path.join(RACINE, 'usine', 'config.json'), 'utf8')).publication;

// --- Arguments ---
const args = process.argv.slice(2);
const option = (nom) => {
  const i = args.indexOf(nom);
  return i >= 0 && args[i + 1] && !args[i + 1].startsWith('--') ? args[i + 1] : '';
};
const drapeau = (nom) => args.includes(nom);

const DATE = option('--date') || process.env.DATE_DEMANDEE || new Date().toISOString().slice(0, 10);
const ESSAI = drapeau('--essai');
const FORCER = drapeau('--forcer');
const JOURNAL = option('--journal');
const ADRESSE = (process.env.ADRESSE_PACKS || CONFIG.adresse).replace(/\/?$/, '/');

if (!/^\d{4}-\d{2}-\d{2}$/.test(DATE)) {
  console.error(`Date invalide : « ${DATE} » (attendu AAAA-MM-JJ)`);
  process.exit(1);
}

// --- Le pack du jour, lu sur GitHub Pages ---
async function chargerPack(date) {
  const r = await fetch(`${ADRESSE}${date}/pack.json?t=${Date.now()}`);
  if (r.status === 404) return null;
  if (!r.ok) throw new Error(`pack.json du ${date} : HTTP ${r.status}`);
  return r.json();
}

async function telecharger(pack, cle) {
  const f = pack.fichiers[cle];
  const r = await fetch(`${ADRESSE}${pack.id}/${f.nom}?v=${pack.version}`);
  if (!r.ok) throw new Error(`${f.nom} : HTTP ${r.status}`);
  return { nom: f.nom, octets: Buffer.from(await r.arrayBuffer()), duree: f.duree };
}

// --- Telegram (API des robots) ---
// Le jeton ressemble à 123456789:AAH… ; on le retrouve même s'il a été collé avec des espaces
// ou avec le texte du message de BotFather autour.
function jetonTelegram() {
  const brut = process.env.TELEGRAM_BOT_TOKEN || '';
  // caractères « pleine largeur » des claviers de téléphone (： －) → ASCII, tirets typographiques → « - », sans espaces
  const propre = brut.normalize('NFKC').replace(/[‐-―−]/g, '-').replace(/\s+/g, '');
  const trouve = propre.match(/\d{6,}:[A-Za-z0-9_-]{30,}/);
  if (trouve) return trouve[0];
  // Diagnostic sans jamais montrer le jeton (les journaux GitHub d'un dépôt public sont visibles de tous)
  const [avant = '', apres = ''] = propre.split(':');
  const bizarres = [...new Set([...propre].filter((c) => !/[A-Za-z0-9_:-]/.test(c)).map((c) => `U+${c.codePointAt(0).toString(16).toUpperCase().padStart(4, '0')}`))];
  throw new Error(
    `le secret TELEGRAM_BOT_TOKEN n'a pas la forme d'un jeton : ${propre.length} caractères sans espaces, ` +
      `${propre.includes(':') ? `${(avant.match(/\d/g) || []).length} chiffres avant « : » et ${apres.length} caractères après` : 'aucun « : »'}` +
      `${bizarres.length ? `, caractères inattendus : ${bizarres.join(' ')}` : ''}. ` +
      `Attendu : 8 à 10 chiffres, « : », puis environ 35 lettres/chiffres (123456789:AAH…). Recopie-le depuis BotFather.`,
  );
}

async function telegram(methode, corps) {
  const jeton = jetonTelegram();
  let r;
  try {
    r = await fetch(`https://api.telegram.org/bot${jeton}/${methode}`, {
      method: 'POST',
      ...(corps instanceof FormData
        ? { body: corps }
        : { headers: { 'content-type': 'application/json' }, body: JSON.stringify(corps ?? {}) }),
    });
  } catch (e) {
    // le message d'erreur ne doit jamais contenir le jeton
    throw new Error(`Telegram ${methode} : réseau injoignable (${e.cause?.code || e.name})`);
  }
  const d = await r.json().catch(() => ({ ok: false, description: `HTTP ${r.status}` }));
  if (!d.ok) throw new Error(`Telegram ${methode} : ${d.description}`);
  return d.result;
}

// --- Meta : Page Facebook et Instagram (clé de la Page, qui n'expire pas) ---
const META = CONFIG.meta;
const GRAPH = `https://graph.facebook.com/${META.version}`;

function jetonMeta() {
  const t = (process.env.META_PAGE_TOKEN || '').normalize('NFKC').replace(/\s+/g, '');
  if (!/^[A-Za-z0-9]{50,}$/.test(t)) throw new Error(`le secret META_PAGE_TOKEN n'a pas la forme d'une clé Meta (${t.length} caractères)`);
  return t;
}

async function meta(methode, chemin, params = {}, { hote = GRAPH, entetes = {} } = {}) {
  const corps = new URLSearchParams({ ...params, access_token: jetonMeta() });
  let r;
  try {
    r =
      methode === 'GET'
        ? await fetch(`${hote}/${chemin}?${corps}`)
        : await fetch(`${hote}/${chemin}`, { method: 'POST', body: corps, headers: entetes });
  } catch (e) {
    throw new Error(`Meta ${chemin.split('?')[0]} : réseau injoignable (${e.cause?.code || e.name})`);
  }
  const d = await r.json().catch(() => ({}));
  if (!r.ok || d.error) throw new Error(`Meta ${chemin.split('/').pop()} : ${d.error?.error_user_msg || d.error?.message || `HTTP ${r.status}`}`);
  return d;
}

let pageMeta;
const lirePage = async () =>
  (pageMeta ??= await meta('GET', 'me', { fields: 'id,name,instagram_business_account{id,username}' }));
const attendre = (ms) => new Promise((ok) => setTimeout(ok, ms));
const urlPublique = (pack, cle) => `${ADRESSE}${pack.id}/${pack.fichiers[cle].nom}?v=${pack.version}`;

async function compteInstagram() {
  const p = await lirePage();
  if (!p.instagram_business_account) {
    throw new Error(
      `aucun compte Instagram relié à la Page « ${p.name} ». Dans l'appli Instagram : Modifier le profil → Page → ` +
        `choisir ${p.name}, puis relancer « node outils/jetons-meta.mjs ».`,
    );
  }
  return p.instagram_business_account;
}

function formulaire(champs, fichier, champFichier, type) {
  const f = new FormData();
  for (const [k, v] of Object.entries(champs)) if (v !== undefined) f.append(k, String(v));
  f.append(champFichier, new Blob([fichier.octets], { type }), fichier.nom);
  return f;
}

const RESEAUX = {
  telegram: {
    libelle: 'Telegram',
    pret: () => Boolean(process.env.TELEGRAM_BOT_TOKEN),
    manque: 'le secret TELEGRAM_BOT_TOKEN',

    // Le robot existe, voit la chaîne et a le droit d'y publier
    async verifier() {
      const canal = CONFIG.telegram.canal;
      const robot = await telegram('getMe');
      const chaine = await telegram('getChat', { chat_id: canal });
      const membre = await telegram('getChatMember', { chat_id: canal, user_id: robot.id });
      if (membre.status !== 'administrator' || membre.can_post_messages === false) {
        throw new Error(
          `le robot @${robot.username} n'est pas administrateur de ${canal} avec le droit de publier ` +
            `(statut : ${membre.status}). Ajoute-le dans la chaîne : Administrateurs → Ajouter un administrateur.`,
        );
      }
      return `robot @${robot.username}, chaîne « ${chaine.title} » (${canal})`;
    },

    // Une vidéo avec la légende complète, puis le message audio
    apercu: (pack) => [
      `vidéo ${pack.fichiers.video.nom} (${pack.fichiers.video.duree} s) + légende de ${pack.legendes.telegram.length} caractères`,
      `audio ${pack.fichiers.audio.nom} (${pack.fichiers.audio.duree} s) « ${pack.titre} »`,
    ],

    async publier(pack) {
      const canal = CONFIG.telegram.canal;
      const video = await telecharger(pack, 'video');
      const m1 = await telegram(
        'sendVideo',
        formulaire(
          {
            chat_id: canal,
            caption: pack.legendes.telegram.slice(0, 1024),
            width: 1080,
            height: 1920,
            duration: Math.round(video.duree || 0) || undefined,
            supports_streaming: true,
          },
          video,
          'video',
          'video/mp4',
        ),
      );
      const audio = await telecharger(pack, 'audio');
      const m2 = await telegram(
        'sendAudio',
        formulaire(
          {
            chat_id: canal,
            caption: `🎧 Le message audio du jour : « ${pack.titre} »\n\n🧭 Boussole d'Or`,
            title: pack.titre,
            performer: "Boussole d'Or",
            duration: Math.round(audio.duree || 0) || undefined,
          },
          audio,
          'audio',
          'audio/mpeg',
        ),
      );
      const nom = canal.replace(/^@/, '');
      return { liens: [m1, m2].map((m) => `https://t.me/${nom}/${m.message_id}`) };
    },
  },

  facebook: {
    libelle: 'Facebook',
    pret: () => Boolean(process.env.META_PAGE_TOKEN),
    manque: 'le secret META_PAGE_TOKEN',

    async verifier() {
      const p = await lirePage();
      return `Page « ${p.name} » (${p.id})`;
    },

    apercu: (pack) => [
      `reel ${pack.fichiers.video.nom} (${pack.fichiers.video.duree} s) + légende de ${pack.legendes.facebook.length} caractères`,
    ],

    // Reel en 3 temps : réserver, faire télécharger la vidéo par Facebook depuis GitHub Pages, publier
    async publier(pack) {
      const p = await lirePage();
      const debut = await meta('POST', `${p.id}/video_reels`, { upload_phase: 'start' });
      const envoi = await fetch(`https://rupload.facebook.com/video-upload/${META.version}/${debut.video_id}`, {
        method: 'POST',
        headers: { authorization: `OAuth ${jetonMeta()}`, file_url: urlPublique(pack, 'video') },
      });
      const e = await envoi.json().catch(() => ({}));
      if (!envoi.ok || !e.success) throw new Error(`Meta envoi de la vidéo : ${e.debug_info?.message || e.error?.message || `HTTP ${envoi.status}`}`);
      await meta('POST', `${p.id}/video_reels`, {
        upload_phase: 'finish',
        video_id: debut.video_id,
        video_state: 'PUBLISHED',
        description: pack.legendes.facebook,
      });
      return { liens: [`https://www.facebook.com/reel/${debut.video_id}`] };
    },
  },

  instagram: {
    libelle: 'Instagram',
    pret: () => Boolean(process.env.META_PAGE_TOKEN),
    manque: 'le secret META_PAGE_TOKEN',

    async verifier() {
      const ig = await compteInstagram();
      const q = await meta('GET', `${ig.id}/content_publishing_limit`, { fields: 'quota_usage,config' }).catch(() => null);
      const quota = q?.data?.[0] ? ` — ${q.data[0].quota_usage}/${q.data[0].config?.quota_total ?? '?'} publications sur 24 h` : '';
      return `compte @${ig.username}${quota}`;
    },

    apercu: (pack) => [
      `reel ${pack.fichiers.video.nom} (${pack.fichiers.video.duree} s) + légende de ${pack.legendes.instagram.length} caractères`,
    ],

    // Reel : Instagram télécharge la vidéo, la prépare (quelques dizaines de secondes), puis on publie
    async publier(pack) {
      const ig = await compteInstagram();
      const conteneur = await meta('POST', `${ig.id}/media`, {
        media_type: 'REELS',
        video_url: urlPublique(pack, 'video'),
        caption: pack.legendes.instagram,
        share_to_feed: 'true',
      });
      for (let essai = 0; ; essai++) {
        const s = await meta('GET', conteneur.id, { fields: 'status_code,status' });
        if (s.status_code === 'FINISHED') break;
        if (s.status_code === 'ERROR' || s.status_code === 'EXPIRED') throw new Error(`Instagram refuse la vidéo : ${s.status || s.status_code}`);
        if (essai >= 60) throw new Error('Instagram met plus de 5 minutes à préparer la vidéo');
        await attendre(5000);
      }
      const media = await meta('POST', `${ig.id}/media_publish`, { creation_id: conteneur.id });
      const lien = await meta('GET', media.id, { fields: 'permalink' }).catch(() => ({}));
      return { liens: [lien.permalink || `https://www.instagram.com/${ig.username}/`] };
    },
  },

  youtube: {
    libelle: 'YouTube Shorts',
    pret: () => Boolean(process.env.YOUTUBE_CLIENT_ID && process.env.YOUTUBE_CLIENT_SECRET && process.env.YOUTUBE_REFRESH_TOKEN),
    manque: 'les secrets YOUTUBE_CLIENT_ID, YOUTUBE_CLIENT_SECRET et YOUTUBE_REFRESH_TOKEN',

    async _token() {
      const r = await fetch('https://oauth2.googleapis.com/token', {
        method: 'POST',
        headers: { 'content-type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({
          client_id: process.env.YOUTUBE_CLIENT_ID.trim(),
          client_secret: process.env.YOUTUBE_CLIENT_SECRET.trim(),
          refresh_token: process.env.YOUTUBE_REFRESH_TOKEN.trim(),
          grant_type: 'refresh_token',
        }),
      });
      const d = await r.json().catch(() => ({}));
      if (!r.ok || !d.access_token) throw new Error(`YouTube OAuth : ${d.error_description || d.error || `HTTP ${r.status}`}`);
      return d.access_token;
    },

    async verifier() {
      const tok = await this._token();
      const r = await fetch('https://www.googleapis.com/youtube/v3/channels?part=snippet&mine=true', {
        headers: { authorization: `Bearer ${tok}` },
      });
      const d = await r.json().catch(() => ({}));
      const ch = d.items?.[0];
      if (!r.ok || !ch) throw new Error(`YouTube chaîne introuvable (${d.error?.message || `HTTP ${r.status}`})`);
      return `chaîne « ${ch.snippet.title} » (${ch.snippet.customUrl || ch.id})`;
    },

    apercu: (pack) => [
      `Short ${pack.fichiers.video.nom} (${pack.fichiers.video.duree} s) « ${(pack.legendes.youtube || `${pack.titre} #Shorts`).slice(0, 100)} »`,
    ],

    async publier(pack) {
      const tok = await this._token();
      const video = await telecharger(pack, 'video');
      const titre = (pack.legendes.youtube || `${pack.titre} #Shorts`).slice(0, 100);
      const description = pack.legendes.tiktok || pack.legendes.instagram || pack.titre;
      const init = await fetch('https://www.googleapis.com/upload/youtube/v3/videos?uploadType=resumable&part=snippet,status', {
        method: 'POST',
        headers: {
          authorization: `Bearer ${tok}`,
          'content-type': 'application/json; charset=UTF-8',
          'x-upload-content-length': String(video.octets.length),
          'x-upload-content-type': 'video/mp4',
        },
        body: JSON.stringify({
          snippet: { title: titre, description, categoryId: '22', defaultLanguage: 'fr' },
          status: { privacyStatus: 'public', selfDeclaredMadeForKids: false },
        }),
      });
      const uploadUrl = init.headers.get('location');
      if (!init.ok || !uploadUrl) throw new Error(`YouTube init upload : HTTP ${init.status}`);
      const up = await fetch(uploadUrl, {
        method: 'PUT',
        headers: { 'content-type': 'video/mp4', 'content-length': String(video.octets.length) },
        body: video.octets,
      });
      const res = await up.json().catch(() => ({}));
      if (!up.ok || !res.id) throw new Error(`YouTube upload : ${res.error?.message || `HTTP ${up.status}`}`);
      return { liens: [`https://youtube.com/shorts/${res.id}`] };
    },
  },
};

// --- Journal : ce qui a déjà été publié ---
const fichierJournal = (reseau) => (JOURNAL ? path.join(JOURNAL, `${DATE}-${reseau}.json`) : '');
const dejaPublie = (reseau) => Boolean(JOURNAL) && existsSync(fichierJournal(reseau));
function noter(reseau, resultat) {
  if (!JOURNAL) return;
  mkdirSync(JOURNAL, { recursive: true });
  writeFileSync(fichierJournal(reseau), JSON.stringify({ date: DATE, reseau, le: new Date().toISOString(), ...resultat }, null, 1));
}

// --- Programme ---
// Par défaut : en essai, on vérifie tous les réseaux ; pour de vrai, seulement ceux activés dans config.json
const parDefaut = ESSAI ? Object.keys(RESEAUX) : CONFIG.actifs;
const demandes = (option('--reseaux') || parDefaut.join(','))
  .split(',')
  .map((s) => s.trim())
  .filter(Boolean);
const inconnus = demandes.filter((r) => !RESEAUX[r]);
if (inconnus.length) {
  console.error(`Réseau inconnu : ${inconnus.join(', ')} (connus : ${Object.keys(RESEAUX).join(', ')})`);
  process.exit(1);
}

const pack = await chargerPack(DATE);
if (!pack) {
  console.error(`Aucun pack en ligne pour le ${DATE} (${ADRESSE}${DATE}/pack.json). L'usine a-t-elle tourné ?`);
  process.exit(1);
}
console.log(`Pack du ${DATE} : « ${pack.titre} » — voix ${pack.voix?.libelle ?? '?'}${pack.provisoire ? ' (voix de secours provisoire)' : ''}`);
if (ESSAI) console.log('Mode essai : rien ne sera publié.');

let echecs = 0;
for (const cle of demandes) {
  const r = RESEAUX[cle];
  if (!r.pret()) {
    console.log(`– ${r.libelle} : ignoré (il manque ${r.manque})`);
    continue;
  }
  if (!FORCER && dejaPublie(cle)) {
    console.log(`– ${r.libelle} : déjà publié aujourd'hui (journal), rien à faire`);
    continue;
  }
  try {
    console.log(`– ${r.libelle} : ${await r.verifier()}`);
    if (ESSAI) {
      for (const ligne of r.apercu(pack)) console.log(`    serait publié : ${ligne}`);
      continue;
    }
    const resultat = await r.publier(pack);
    noter(cle, resultat);
    console.log(`✓ ${r.libelle} : publié ${resultat.liens?.join(' ') ?? ''}`);
  } catch (e) {
    echecs++;
    console.error(`✗ ${r.libelle} : ${e.message}`);
  }
}
process.exit(echecs ? 1 : 0);
