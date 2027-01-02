// Calendrier éditorial, dates en français, séries, légendes par réseau et texte des audios.
// Partagé par l'appli et l'usine.
import { MARQUE } from './marque.js';

export const THEMES = {
  demarrer: { nom: 'Démarre fort', tags: ['#Discipline', '#Cap'] },
  jeunes: { nom: 'Jeunes & études', tags: ['#Jeunesse', '#Reussite'] },
  business: { nom: 'Business & argent', tags: ['#Argent', '#Travail'] },
  famille: { nom: 'Couple & famille', tags: ['#Couple', '#Famille'] },
  sagesse: { nom: 'Sagesse & vérité', tags: ['#Sagesse', '#Verite'] },
  bienetre: { nom: 'Bien-être', tags: ['#PaixInterieure', '#Equilibre'] },
  foi: { nom: 'Foi & Écritures', tags: ['#Foi', '#Bible'] },
  special: { nom: 'Jour spécial', tags: ['#Verite'] },
};

// Thème selon le jour de la semaine (index = getUTCDay(), 0 = dimanche)
export const THEME_DU_JOUR = ['foi', 'demarrer', 'jeunes', 'business', 'famille', 'sagesse', 'bienetre'];

const JOURS = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'];
const MOIS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];

// Les dates sont des chaînes « AAAA-MM-JJ » ; calculs en UTC pour éviter les surprises de fuseau.
export const dateDe = (iso) => { const [a, m, j] = iso.split('-').map(Number); return new Date(Date.UTC(a, m - 1, j)); };
export const isoDe = (d) => d.toISOString().slice(0, 10);
export const ajouterJours = (iso, n) => isoDe(new Date(dateDe(iso).getTime() + n * 86400000));
export const jourSemaine = (iso) => dateDe(iso).getUTCDay();
export const ecartJours = (a, b) => Math.round((dateDe(b) - dateDe(a)) / 86400000);
// Date du jour sur le téléphone (heure locale ; Afrique de l'Ouest = UTC)
export function aujourdhui(d = new Date()) {
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

export const nomJour = (iso) => JOURS[jourSemaine(iso)];
export const nomMois = (m) => MOIS[m];
export function libelleDate(iso, { annee = false, jour = true } = {}) {
  const d = dateDe(iso);
  const n = d.getUTCDate();
  return `${jour ? JOURS[d.getUTCDay()] + ' ' : ''}${n === 1 ? '1er' : n} ${MOIS[d.getUTCMonth()]}${annee ? ' ' + d.getUTCFullYear() : ''}`;
}

// Informations de série : j.serie ({ nom, episode, total }) ou détectée dans j.etiquette (« La loi de la terre · 04 »)
export function infoSerie(j = {}) {
  if (j.serie && j.serie.nom) {
    return {
      nom: j.serie.nom,
      episode: Number(j.serie.episode) || null,
      total: Number(j.serie.total) || null,
    };
  }
  const m = String(j.etiquette || '').match(/^(.+?)\s*·\s*0*(\d+)(?:\s*\/\s*0*(\d+))?$/);
  if (m) return { nom: m[1].trim(), episode: Number(m[2]), total: m[3] ? Number(m[3]) : null };
  return null;
}

export const nomTheme = (j) => {
  const s = infoSerie(j);
  if (s) return s.episode ? `${s.nom} · Ép. ${s.episode}${s.total ? '/' + s.total : ''}` : s.nom;
  return j.etiquette || THEMES[j.theme]?.nom || '';
};

// Petite étiquette en haut des images et vidéos
export function etiquette(j) {
  const s = infoSerie(j);
  if (s) return s.episode ? `${s.nom} · Ép. ${s.episode}${s.total ? '/' + s.total : ''}` : s.nom;
  if (!j.date) return nomTheme(j);
  return j.etiquette ? `${libelleDate(j.date, { jour: false })} · ${j.etiquette}` : `${nomJour(j.date)} · ${nomTheme(j)}`;
}

// Hashtags francophones universels (3 à 5 max, sans verrou géographique local)
export function hashtags(j) {
  const th = THEMES[j.theme]?.tags || [];
  const base = j.source
    ? [MARQUE.hashtag, '#Bible', ...th, ...(j.tags || [])]
    : [MARQUE.hashtag, '#Sagesse', ...th, ...(j.tags || [])];
  return [...new Set(base)].slice(0, 5);
}

const premierePhrase = (t) => (t.match(/^.+?[.!?…](\s|$)/) || [t])[0].trim();

// Extrait la question de débat (j.question, sinon la dernière phrase interrogative de j.legende)
function questionDebat(j) {
  if (j.question) return j.question.trim();
  const lignes = String(j.legende || '').split('\n').map((l) => l.trim()).filter(Boolean);
  for (let i = lignes.length - 1; i >= 0; i--) {
    if (lignes[i].includes('?')) return lignes[i];
  }
  return "Et toi, qu'en penses-tu ? Dis-le en commentaire 👇";
}

// Légende adaptée à chaque réseau (orientée commentaires, partages et abonnements @boussoledorcoach)
export function legende(j, reseau = 'facebook') {
  const tags = hashtags(j).join(' ');
  const s = infoSerie(j);
  const badgeSerie = s
    ? `[${s.nom}${s.episode ? ` · Ép. ${s.episode}${s.total ? '/' + s.total : ''}` : ''}]`
    : (j.etiquette ? `[${j.etiquette}]` : '');
  const source = j.source ? ` (${j.source})` : '';
  const action = j.action ? `👉 Défi du jour : ${j.action}` : '';
  const compte = MARQUE.compte ? ` · ${MARQUE.compte}` : '';
  const signature = `🧭 ${MARQUE.nom}${compte}`;
  const suite = s && s.episode && (!s.total || s.episode < s.total)
    ? `🔔 Abonne-toi à ${MARQUE.compte || MARQUE.nom} pour ne pas rater l'épisode ${s.episode + 1}${s.total ? '/' + s.total : ''} demain.`
    : `🔔 Abonne-toi à ${MARQUE.compte || MARQUE.nom} et envoie ce message à un proche.`;
  const accrocheCourte = j.accroche
    ? String(j.accroche).replace(/\s*\|\s*/g, ' — ')
    : premierePhrase(j.voix || j.phrase);

  const couperPropre = (txt, max) => (txt.length <= max ? txt : txt.slice(0, max - 1).replace(/\s+\S*$/, '') + '…');
  const titreYoutube = () => {
    const suffixe = ' #Shorts';
    const base = j.accroche ? accrocheCourte : j.titre;
    const avecSource = j.source ? `${base} (${j.source})${suffixe}` : `${base}${suffixe}`;
    if (avecSource.length <= 100) return avecSource;
    const sansSource = `${base}${suffixe}`;
    if (sansSource.length <= 100) return sansSource;
    const court = j.source ? `${j.titre} (${j.source})${suffixe}` : `${j.titre}${suffixe}`;
    if (court.length <= 100) return court;
    return couperPropre(j.titre, 100 - suffixe.length) + suffixe;
  };

  switch (reseau) {
    case 'statut': // texte seul (statut WhatsApp, Telegram court)
      return [badgeSerie, `${j.phrase}${source}`, signature].filter(Boolean).join('\n\n');
    case 'youtube': // titre YouTube Shorts strictement <= 100 caractères
      return titreYoutube();
    case 'tiktok':
    case 'reel':
      return [badgeSerie, `${accrocheCourte}${source}`, questionDebat(j), suite, tags].filter(Boolean).join('\n\n');
    case 'threads':
      return [badgeSerie, `« ${j.phrase} »${source}`, questionDebat(j), signature].filter(Boolean).join('\n\n').slice(0, 495);
    default: // facebook, instagram, telegram, chaîne WhatsApp
      return [badgeSerie, j.legende, action, suite, signature, tags].filter(Boolean).join('\n\n');
  }
}

function hachage(s) {
  let h = 2166136261;
  for (const c of s) { h ^= c.codePointAt(0); h = Math.imul(h, 16777619); }
  return h >>> 0;
}

// Voix en alternance : homme un jour, femme le lendemain
export const genreVoix = (iso) => (ecartJours('2026-01-01', iso) % 2 === 0 ? 'homme' : 'femme');

const SALUTS = [
  "Bonjour la famille ! Ici Boussole d'Or, ton rendez-vous du jour.",
  "Salut à toi ! C'est Boussole d'Or. Prends une petite minute pour toi.",
  "Bonjour ! Ici Boussole d'Or. On est ensemble pour une nouvelle journée.",
  "Bonjour la famille ! Boussole d'Or au micro. Écoute bien ceci.",
  "Bonjour à toi qui avances chaque jour. Ici Boussole d'Or.",
  "Bonjour la famille ! C'est l'heure de ton cap du jour, avec Boussole d'Or.",
];
const SALUT_DIMANCHE = "Bon dimanche la famille ! Ici Boussole d'Or, pour un moment de foi et de vérité.";
const FINS = [
  'Garde le cap. On est ensemble, à demain !',
  'Prends soin de toi, et surtout, garde le cap. À demain !',
  "Si ce message t'a parlé, partage-le à quelqu'un qui en a besoin. À demain, la famille !",
  'Avance avec lucidité et courage. À demain !',
  "Tu n'es pas seul. Garde le cap, et à demain !",
];

// Les parties du message audio du jour : salutation, message, défi, au revoir
export function partiesAudio(j) {
  const h = hachage(j.date || j.phrase);
  return {
    salut: j.date && jourSemaine(j.date) === 0 ? SALUT_DIMANCHE : SALUTS[h % SALUTS.length],
    message: j.voix,
    defi: j.action ? `Ton défi du jour : ${j.action}` : '',
    fin: FINS[(h >>> 3) % FINS.length],
  };
}

// Texte complet du message audio du jour
export function texteAudio(j) {
  const p = partiesAudio(j);
  return [p.salut, p.message, p.defi, p.fin].filter(Boolean).join(' ');
}
