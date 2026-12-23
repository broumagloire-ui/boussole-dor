// La troupe de voix (Microsoft et Google Gemini) et leur répartition chaque jour.
// Partagé par l'usine (enregistrement) et l'appli (affichage des noms).
import { partiesAudio, ajouterJours } from './calendrier.js';

// moteur 'edge' : voix Microsoft (gratuites, sans clé) ; moteur 'gemini' : voix Google Gemini (clé gratuite AI Studio).
// Pour Gemini, « style » est une consigne de ton (en anglais, conseillé par Google même pour un texte français).
const COACH = 'warm, confident and caring life coach, calm and steady pace';
const ACCROCHE = 'direct, intriguing and slightly brisk tone, challenging a common belief like opening a sharp short video';
const VERITE = 'calm, grounded and authoritative narrator, clear deliberate pace, firm conviction without shouting';
const CHUTE = 'resolute, warm and memorable closing tone, clear pause and emphasis on the final takeaway';
const GEMINI = 'gemini-3.8-flash-tts';
export const TROUPE = {
  vivienne: { moteur: 'edge', nom: 'fr-FR-VivienneMultilingualNeural', vitesse: '-6%', hauteur: '+0Hz', genre: 'femme', libelle: 'Vivienne' },
  algenib: { moteur: 'gemini', nom: 'Algenib', modele: GEMINI, style: COACH, genre: 'homme', libelle: 'Algenib' },
  algieba: { moteur: 'gemini', nom: 'Algieba', modele: GEMINI, style: COACH, genre: 'homme', libelle: 'Algieba' },
  iapetus: { moteur: 'gemini', nom: 'Iapetus', modele: GEMINI, style: COACH, genre: 'homme', libelle: 'Iapetus' },
  despina: { moteur: 'gemini', nom: 'Despina', modele: GEMINI, style: COACH, genre: 'femme', libelle: 'Despina' },
  gacrux: { moteur: 'gemini', nom: 'Gacrux', modele: GEMINI, style: COACH, genre: 'femme', libelle: 'Gacrux' },
  aoede: { moteur: 'gemini', nom: 'Aoede', modele: GEMINI, style: COACH, genre: 'femme', libelle: 'Aoede' },
  remy: { moteur: 'edge', nom: 'fr-FR-RemyMultilingualNeural', vitesse: '-9%', hauteur: '-5Hz', genre: 'homme', libelle: 'Rémy' },
};

// mode 'duo' : deux voix (une femme, un homme) dans chaque vidéo et chaque audio ;
// mode 'solo' : une seule voix par jour, homme ou femme au hasard ;
// mode 'mixte' : chaque jour, duo ou solo tiré au sort (jamais plus de 2 jours de suite pareil).
// depuis : premier jour concerné ; avant (et pour les bonus), l'ANCIENNE distribution reste, pour ne pas refaire
//          les packs déjà fabriqués (et économiser le quota Gemini).
// secours : voix utilisée si Gemini ne répond pas (quota du jour, pas de clé), selon le genre de la voix prévue ;
//           le pack est marqué provisoire et refait plus tard.
// Voix d'homme choisies le 2026-11-30 : G3 Algenib, G4 Algieba, G5 Iapetus. Le 2026-12-03 : duo ET solo au hasard,
// et plus de voix de femme que Vivienne : GF2 Despina, GF3 Gacrux, GF7 Aoede choisies à l'écoute.
export const DISTRIBUTION = {
  mode: 'mixte',
  depuis: '2026-12-11',
  femmes: ['vivienne', 'despina', 'gacrux', 'aoede'],
  hommes: ['algenib', 'algieba', 'iapetus'],
  secours: { femme: 'vivienne', homme: 'remy' },
};
const ANCIENNE = { mode: 'duo', femmes: ['vivienne'], hommes: ['algenib', 'algieba', 'iapetus'] };

// Tirage « au hasard » mais fixé par la clé : le même jour donne toujours le même résultat
function tirage(cle) {
  let h = 2166136261;
  for (const c of String(cle)) { h ^= c.codePointAt(0); h = Math.imul(h, 16777619); }
  h ^= h >>> 13; h = Math.imul(h, 0x5bd1e995); h ^= h >>> 15;
  return h >>> 0;
}

// Pile ou face pour un jour : au hasard, mais jamais plus de 2 jours de suite pareil.
// Calculé de proche en proche depuis le 1er novembre 2026 (mémorisé). « sel » sépare les tirages entre eux.
const DEPART = '2026-11-01';
const tirages = new Map();
function pileOuFace(sel, iso) {
  if (iso < DEPART) return tirage(sel + iso) % 2 === 0;
  if (!tirages.has(sel)) tirages.set(sel, new Map());
  const memo = tirages.get(sel);
  if (memo.has(iso)) return memo.get(iso);
  let d = DEPART, h1 = null, h2 = null;
  while (d <= iso) {
    let h = memo.get(d);
    if (h === undefined) {
      h = tirage(sel + d) % 2 === 0;
      if (h1 !== null && h1 === h2 && h === h1) h = !h;
      memo.set(d, h);
    }
    h2 = h1; h1 = h;
    d = ajouterJours(d, 1);
  }
  return memo.get(iso);
}
// Qui ouvre le duo (ou parle seul) ce jour-là : true = un homme
const hommeOuvre = (iso) => pileOuFace('', iso);
// Jour en solo (une seule voix) en mode mixte
const jourSolo = (iso) => pileOuFace('solo|', iso);

// Voix d'une liste pour un jour : au hasard, mais jamais la même que la veille (s'il y a le choix)
const choisies = new Map();
function voixDuJourDans(liste, iso, sel) {
  if (liste.length === 1) return liste[0];
  const cle = sel + '|' + liste.join(',');
  if (!choisies.has(cle)) choisies.set(cle, new Map());
  const memo = choisies.get(cle);
  if (memo.has(iso)) return memo.get(iso);
  let d = iso < DEPART ? iso : DEPART, veille = null;
  while (d <= iso) {
    let v = memo.get(d);
    if (v === undefined) {
      const r = tirage(sel + d);
      v = liste[r % liste.length];
      if (v === veille) v = liste[(liste.indexOf(v) + 1 + ((r >>> 8) % (liste.length - 1))) % liste.length];
      memo.set(d, v);
    }
    veille = v;
    d = ajouterJours(d, 1);
  }
  return memo.get(iso);
}

// Voix du jour : a = voix principale (accroche et chute, ou tout le texte en solo), b = deuxième voix (le cœur du message).
export function voixDuJour(cle, rang = 0) {
  const date = /^\d{4}-\d{2}-\d{2}$/.test(cle);
  const D = date && cle >= DISTRIBUTION.depuis ? DISTRIBUTION : ANCIENNE;
  const r = tirage(date ? cle : `${cle}-${rang}`);
  const f = date ? voixDuJourDans(D.femmes, cle, 'f') : D.femmes[(r >>> 4) % D.femmes.length];
  const h = date ? voixDuJourDans(D.hommes, cle, 'h') : D.hommes[(r >>> 9) % D.hommes.length];
  const homme = date ? hommeOuvre(cle) : r % 2 === 0;
  const [a, b] = homme ? [h, f] : [f, h];
  const duo = D.mode === 'duo' || (D.mode === 'mixte' && !(date && jourSolo(cle)));
  return { a, b, duo };
}

// Voix de secours (Microsoft, sans quota) pour une voix Gemini qui n'a pas pu être enregistrée : même genre
export const voixDeSecours = (id) => DISTRIBUTION.secours[TROUPE[id]?.genre] || DISTRIBUTION.secours.homme;

export const libelleVoix = (v) => (v.duo ? `${TROUPE[v.a].libelle} & ${TROUPE[v.b].libelle}` : TROUPE[v.a].libelle);

// Coupe un texte en phrases (la ponctuation reste attachée)
export function phrases(texte) {
  return (texte.match(/[^.!?…]+[.!?…]+["»]?|[^.!?…]+$/g) || [texte]).map((s) => s.trim()).filter(Boolean);
}

// Morceaux de la vidéo : accroche incisive (a), cœur/vérité posée (b), chute mémorable (a)
export function segmentsVideo(j, v) {
  const ph = phrases(j.voix);
  const estLong = (j.voix || '').split(/\s+/).filter(Boolean).length >= 90;
  const enDuo = (v.duo || estLong) && v.a && v.b && v.a !== v.b;
  if (!enDuo || ph.length < 2) return [{ voix: v.a, texte: j.voix, style: VERITE }];
  if (ph.length === 2) return [
    { voix: v.a, texte: ph[0], style: ACCROCHE },
    { voix: v.b, texte: ph[1], style: VERITE },
  ];
  return [
    { voix: v.a, texte: ph[0], style: ACCROCHE },
    { voix: v.b, texte: ph.slice(1, -1).join(' '), style: VERITE },
    { voix: v.a, texte: ph[ph.length - 1], style: CHUTE },
  ];
}

// Morceaux de l'audio, comme une petite émission à deux : accueil (a), message (b), défi et au revoir (a)
export function segmentsAudio(j, v) {
  const p = partiesAudio(j);
  const fin = [p.defi, p.fin].filter(Boolean).join(' ');
  if (!v.duo) return [{ voix: v.a, texte: [p.salut, p.message, fin].filter(Boolean).join(' ') }];
  return [{ voix: v.a, texte: p.salut }, { voix: v.b, texte: p.message }, { voix: v.a, texte: fin }];
}
