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
const demandes = (option('--reseaux') || Object.keys(RESEAUX).join(','))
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
