// Calendrier éditorial, dates en français, légendes par réseau et texte des audios.
// Partagé par l'appli et l'usine.
import { MARQUE } from './marque.js';

export const THEMES = {
  demarrer: { nom: 'Démarre fort', tags: ['#Objectifs', '#Discipline'] },
  jeunes: { nom: 'Jeunes & études', tags: ['#Etudiants', '#Reussite'] },
  business: { nom: 'Business & argent', tags: ['#Entrepreneuriat', '#Business'] },
  famille: { nom: 'Couple & famille', tags: ['#Famille', '#Couple'] },
  sagesse: { nom: 'Sagesse & proverbes', tags: ['#Sagesse', '#ProverbeAfricain'] },
  bienetre: { nom: 'Bien-être', tags: ['#BienEtre', '#PrendsSoinDeToi'] },
  foi: { nom: 'Foi & gratitude', tags: ['#Foi', '#Gratitude'] },
  special: { nom: 'Jour spécial', tags: [] },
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
// Date du jour sur le téléphone (heure locale ; Côte d'Ivoire = UTC)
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

export const nomTheme = (j) => j.etiquette || THEMES[j.theme]?.nom || '';

// Petite étiquette en haut des images : « MARDI · JEUNES & ÉTUDES » ou « 25 DÉCEMBRE · JOYEUX NOËL »
export function etiquette(j) {
  if (!j.date) return nomTheme(j);
  return j.etiquette ? `${libelleDate(j.date, { jour: false })} · ${j.etiquette}` : `${nomJour(j.date)} · ${nomTheme(j)}`;
}

export function hashtags(j) {
  const th = THEMES[j.theme]?.tags || [];
  const base = j.source
    ? [MARQUE.hashtag, ...th, ...(j.tags || []), '#CoteDIvoire', '#225']
    : [MARQUE.hashtag, '#Motivation', ...th, ...(j.tags || []), '#CoteDIvoire', '#225'];
  return [...new Set(base)];
}

const premierePhrase = (t) => (t.match(/^.+?[.!?…](\s|$)/) || [t])[0].trim();

// Légende adaptée à chaque réseau
export function legende(j, reseau = 'facebook') {
  const tags = hashtags(j).join(' ');
  const serie = j.etiquette ? `[${j.etiquette}]` : '';
  const source = j.source ? ` (${j.source})` : '';
  const action = j.action ? `👉 Défi du jour : ${j.action}` : '';
  const signature = `🧭 ${MARQUE.nom} · ${MARQUE.slogan}`;
  switch (reseau) {
    case 'statut': // texte seul (statut WhatsApp, Telegram court)
      return [serie, `${j.phrase}${source}`, `🧭 ${MARQUE.nom}`].filter(Boolean).join('\n\n');
    case 'tiktok':
    case 'youtube':
    case 'reel':
      return [serie, `${premierePhrase(j.voix || j.phrase)}${source}`, 'Enregistre pour relire le texte.', tags].filter(Boolean).join('\n\n');
    case 'threads':
      return [serie, `« ${j.phrase} »${source}`, j.legende.split('\n\n')[0], signature].filter(Boolean).join('\n\n').slice(0, 495);
    default: // facebook, instagram, telegram, chaîne WhatsApp
      return [serie, j.legende, action, signature, tags].filter(Boolean).join('\n\n');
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
  "Bonjour à toi qui te bats chaque jour. Ici Boussole d'Or.",
  "Bonjour la famille ! C'est l'heure de ta dose de courage, avec Boussole d'Or.",
];
const SALUT_DIMANCHE = "Bon dimanche la famille ! Ici Boussole d'Or, pour un moment de foi et de gratitude.";
const FINS = [
  'Garde le cap. On est ensemble, à demain !',
  'Prends soin de toi, et surtout, ne lâche rien. À demain !',
  "Si ce message t'a fait du bien, partage-le à quelqu'un qui en a besoin. À demain, la famille !",
  'Ça va aller. Avance, doucement mais sûrement. À demain !',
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
