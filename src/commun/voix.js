// La troupe de voix (Microsoft et Google Gemini) et leur répartition chaque jour.
// Partagé par l'usine (enregistrement) et l'appli (affichage des noms).
import { partiesAudio, ajouterJours } from './calendrier.js';

// moteur 'edge' : voix Microsoft (gratuites, sans clé) ; moteur 'gemini' : voix Google Gemini (clé gratuite AI Studio).
// Pour Gemini, « style » est une consigne de ton (en anglais, conseillé par Google même pour un texte français).
const COACH = 'warm, confident and caring life coach, calm and steady pace';
const GEMINI = 'gemini-3.8-flash-tts';
export const TROUPE = {
  vivienne: { moteur: 'edge', nom: 'fr-FR-VivienneMultilingualNeural', vitesse: '-6%', hauteur: '+0Hz', genre: 'femme', libelle: 'Vivienne' },
  algenib: { moteur: 'gemini', nom: 'Algenib', modele: GEMINI, style: COACH, genre: 'homme', libelle: 'Algenib' },
  algieba: { moteur: 'gemini', nom: 'Algieba', modele: GEMINI, style: COACH, genre: 'homme', libelle: 'Algieba' },
  iapetus: { moteur: 'gemini', nom: 'Iapetus', modele: GEMINI, style: COACH, genre: 'homme', libelle: 'Iapetus' },
  remy: { moteur: 'edge', nom: 'fr-FR-RemyMultilingualNeural', vitesse: '-9%', hauteur: '-5Hz', genre: 'homme', libelle: 'Rémy' },
};

// mode 'duo' : deux voix (une femme, un homme) dans chaque vidéo et chaque audio ;
// mode 'solo' : une seule voix par jour, homme et femme en alternance.
// secours : voix utilisée si Gemini ne répond pas (quota du jour, pas de clé) ; le pack sera refait plus tard.
// Choisies par l'utilisateur le 2026-11-30 : G3 Algenib, G4 Algieba, G5 Iapetus (+ Vivienne).
export const DISTRIBUTION = { mode: 'duo', femmes: ['vivienne'], hommes: ['algenib', 'algieba', 'iapetus'], secours: 'remy' };

// Tirage « au hasard » mais fixé par la clé : le même jour donne toujours le même résultat
function tirage(cle) {
  let h = 2166136261;
  for (const c of String(cle)) { h ^= c.codePointAt(0); h = Math.imul(h, 16777619); }
  h ^= h >>> 13; h = Math.imul(h, 0x5bd1e995); h ^= h >>> 15;
  return h >>> 0;
}

// Qui ouvre chaque jour (true = homme) : au hasard, mais jamais plus de 2 jours de suite pareil.
// Calculé de proche en proche depuis le 1er novembre 2026 (mémorisé).
const DEPART = '2026-11-01';
const ouvreurs = new Map();
function hommeOuvre(iso) {
  if (iso < DEPART) return tirage(iso) % 2 === 0;
  if (ouvreurs.has(iso)) return ouvreurs.get(iso);
  let d = DEPART, h1 = null, h2 = null;
  while (d <= iso) {
    let h = ouvreurs.get(d);
    if (h === undefined) {
      h = tirage(d) % 2 === 0;
      if (h1 !== null && h1 === h2 && h === h1) h = !h;
      ouvreurs.set(d, h);
    }
    h2 = h1; h1 = h;
    d = ajouterJours(d, 1);
  }
  return ouvreurs.get(iso);
}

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

// Voix du jour : a = voix principale (accroche et chute), b = deuxième voix (le cœur du message).
export function voixDuJour(cle, rang = 0) {
  const date = /^\d{4}-\d{2}-\d{2}$/.test(cle);
  const r = tirage(date ? cle : `${cle}-${rang}`);
  const f = date ? voixDuJourDans(DISTRIBUTION.femmes, cle, 'f') : DISTRIBUTION.femmes[(r >>> 4) % DISTRIBUTION.femmes.length];
  const h = date ? voixDuJourDans(DISTRIBUTION.hommes, cle, 'h') : DISTRIBUTION.hommes[(r >>> 9) % DISTRIBUTION.hommes.length];
  const homme = date ? hommeOuvre(cle) : r % 2 === 0;
  const [a, b] = homme ? [h, f] : [f, h];
  return { a, b, duo: DISTRIBUTION.mode === 'duo' };
}

export const libelleVoix = (v) => (v.duo ? `${TROUPE[v.a].libelle} & ${TROUPE[v.b].libelle}` : TROUPE[v.a].libelle);

// Coupe un texte en phrases (la ponctuation reste attachée)
export function phrases(texte) {
  return (texte.match(/[^.!?…]+[.!?…]+["»]?|[^.!?…]+$/g) || [texte]).map((s) => s.trim()).filter(Boolean);
}

// Morceaux de la vidéo : accroche (a), cœur du message (b), chute (a)
export function segmentsVideo(j, v) {
  const ph = phrases(j.voix);
  if (!v.duo || ph.length < 2) return [{ voix: v.a, texte: j.voix }];
  if (ph.length === 2) return [{ voix: v.a, texte: ph[0] }, { voix: v.b, texte: ph[1] }];
  return [
    { voix: v.a, texte: ph[0] },
    { voix: v.b, texte: ph.slice(1, -1).join(' ') },
    { voix: v.a, texte: ph[ph.length - 1] },
  ];
}

// Morceaux de l'audio, comme une petite émission à deux : accueil (a), message (b), défi et au revoir (a)
export function segmentsAudio(j, v) {
  const p = partiesAudio(j);
  const fin = [p.defi, p.fin].filter(Boolean).join(' ');
  if (!v.duo) return [{ voix: v.a, texte: [p.salut, p.message, fin].filter(Boolean).join(' ') }];
  return [{ voix: v.a, texte: p.salut }, { voix: v.b, texte: p.message }, { voix: v.a, texte: fin }];
}
