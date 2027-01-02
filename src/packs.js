// Les packs du jour : textes embarqués (hors ligne) + découverte dynamique en ligne + téléchargements.
import banque from './genere/banque.json';
import { aujourdhui, ajouterJours } from './commun/calendrier.js';
import { reglages, telecharges, ADRESSE_PACKS } from './etat.js';
import { estNatif, Boussole, urlFichier, lireTexteUrl, connexion } from './natif.js';

const parDate = new Map(banque.jours.map((j) => [j.date, j]));
const parBonus = new Map(banque.bonus.map((b) => [b.id, b]));
export const PREMIER = banque.jours[0].date;
export const BONUS = banque.bonus;
export const estBonus = (cle) => cle.startsWith('bonus/');

let indexCache = null;
function lireIndexLocal() {
  if (indexCache) return indexCache;
  try { indexCache = JSON.parse(localStorage.getItem('bdo.index')); } catch { indexCache = null; }
  return indexCache;
}

// Liste dynamique de tous les jours (banque embarquée + nouveaux mois découverts en ligne via index.json)
export function tousLesJours() {
  const map = new Map(parDate);
  const idx = lireIndexLocal();
  if (idx?.jours) {
    for (const [d, info] of Object.entries(idx.jours)) {
      if (!map.has(d)) {
        const cache = telecharges.get(d)?.jour;
        map.set(d, cache || { date: d, titre: info.titre || 'Épisode en ligne', phrase: info.titre || '', or: '', legende: '', action: '', voix: '', theme: 'foi', enLigneUniquement: true });
      }
    }
  }
  for (const [d, t] of Object.entries(telecharges.tous())) {
    if (!estBonus(d) && t?.jour && !map.has(d)) map.set(d, t.jour);
  }
  return [...map.values()].sort((a, b) => a.date.localeCompare(b.date));
}

export const JOURS = banque.jours;
export function dernierJour() {
  const liste = tousLesJours();
  return liste[liste.length - 1]?.date || banque.jours[banque.jours.length - 1].date;
}
export const DERNIER = banque.jours[banque.jours.length - 1].date;

export const jourDe = (cle) => {
  const base = estBonus(cle) ? parBonus.get(cle.slice(6)) : parDate.get(cle);
  const enCache = telecharges.get(cle)?.jour;
  if (enCache) return base ? { ...base, ...enCache } : enCache;
  if (base) return base;
  const idx = lireIndexLocal();
  if (!estBonus(cle) && idx?.jours?.[cle]) {
    const info = idx.jours[cle];
    return { date: cle, titre: info.titre || 'Épisode en ligne', phrase: info.titre || '', or: '', legende: '', action: '', voix: '', theme: 'foi', enLigneUniquement: true };
  }
  return null;
};

// Jour à montrer sur l'écran « Aujourd'hui » (avant le lancement : le premier jour ; après la fin : le dernier)
export function cleDuJour() {
  const a = aujourdhui();
  const dernier = dernierJour();
  if (a < PREMIER) return { cle: PREMIER, avant: true };
  if (a > dernier) return { cle: dernier, apres: true };
  return { cle: a };
}

export function adresse() {
  let a = reglages.get().adressePacks || ADRESSE_PACKS;
  if (!estNatif && /^(localhost|127\.)/.test(location.hostname)) a = '/packs/';
  return a.endsWith('/') ? a : a + '/';
}

// Fichiers déjà disponibles pour une clé (adresses utilisables dans <img>, <video>, <audio>)
export function medias(cle) {
  const t = telecharges.get(cle);
  const res = {
    carre: null, statut: null, video: null, audio: null, chemins: {},
    carrousel: [], carrouselChemins: [],
    version: t?.version || null, fichiers: t?.fichiers || null,
    jour: t?.jour || null, legendes: t?.legendes || null, texteAudio: t?.texteAudio || null, voix: t?.voix || null,
  };
  if (t) {
    for (const [k, ch] of Object.entries(t.chemins || {})) { res[k] = urlFichier(ch); res.chemins[k] = ch; }
    if (Array.isArray(t.carrouselChemins)) {
      res.carrouselChemins = t.carrouselChemins;
      res.carrousel = t.carrouselChemins.map((ch) => (estNatif ? urlFichier(ch) : ch));
    }
  }
  return res;
}

export async function index(forcer = false) {
  if (indexCache && !forcer) return indexCache;
  try {
    indexCache = JSON.parse(await lireTexteUrl(adresse() + 'index.json?t=' + Date.now()));
    try { localStorage.setItem('bdo.index', JSON.stringify(indexCache)); } catch { /* plein */ }
  } catch {
    indexCache = lireIndexLocal();
  }
  return indexCache;
}

export async function infosEnLigne(cle) {
  try { return JSON.parse(await lireTexteUrl(adresse() + cle + '/pack.json?t=' + Date.now())); } catch { return null; }
}

// Télécharge les fichiers d'un pack (images, vidéo, audio et carrousel 6 slides).
export async function telecharger(cle, { types = ['carre', 'statut', 'video', 'audio'], inclureCarrousel = true, progres } = {}) {
  const p = await infosEnLigne(cle);
  if (!p) throw new Error("Ce pack n'est pas encore en ligne. Vérifie ta connexion et réessaie plus tard.");
  const ancien = telecharges.get(cle);
  const memeVersion = ancien && ancien.version === p.version;
  const chemins = memeVersion ? { ...ancien.chemins } : {};
  let carrouselChemins = memeVersion && Array.isArray(ancien.carrouselChemins) ? [...ancien.carrouselChemins] : [];

  const liste = types.filter((t) => p.fichiers?.[t] && !chemins[t]);
  const slidesAFaire = inclureCarrousel && Array.isArray(p.carrousel) && carrouselChemins.length !== p.carrousel.length
    ? p.carrousel
    : [];
  const totalTaches = liste.length + slidesAFaire.length;
  let i = 0;

  for (const t of liste) {
    progres?.(t, i++, totalTaches);
    const url = adresse() + cle + '/' + p.fichiers[t].nom;
    if (estNatif) {
      const r = await Boussole.telecharger({ url: url + '?v=' + p.version, chemin: `packs/${cle}/${p.fichiers[t].nom}` });
      chemins[t] = r.chemin;
    } else {
      chemins[t] = url + '?v=' + p.version;
    }
  }
  if (slidesAFaire.length) {
    carrouselChemins = [];
    for (const s of slidesAFaire) {
      progres?.('carrousel', i++, totalTaches);
      const url = adresse() + cle + '/' + s.nom;
      if (estNatif) {
        const r = await Boussole.telecharger({ url: url + '?v=' + p.version, chemin: `packs/${cle}/${s.nom}` });
        carrouselChemins.push(r.chemin);
      } else {
        carrouselChemins.push(url + '?v=' + p.version);
      }
    }
  }
  progres?.('fini', totalTaches, totalTaches);
  telecharges.set(cle, {
    version: p.version, chemins, carrouselChemins, fichiers: p.fichiers, carrousel: p.carrousel || [],
    jour: p.jour || null, legendes: p.legendes || null, texteAudio: p.texteAudio || null, voix: p.voix || null,
  });
  return medias(cle);
}

// Prépare automatiquement aujourd'hui et les 2 jours suivants quand le téléphone est en Wi-Fi
export async function prechargement() {
  const idx = await index(true);
  if (!estNatif || !reglages.get().prechargerWifi) return;
  if ((await connexion()) !== 'wifi') return;
  if (!idx) return;
  for (let k = 0; k < 3; k++) {
    const d = ajouterJours(aujourdhui(), k);
    const v = idx.jours?.[d]?.version;
    if (!v) continue;
    const t = telecharges.get(d);
    if (t && t.version === v && t.chemins?.video && t.chemins?.audio && t.chemins?.carre) continue;
    try { await telecharger(d); } catch { /* on réessaiera à la prochaine ouverture */ }
  }
}

// Supprime les packs de plus de 7 jours (place sur le téléphone)
export async function nettoyer() {
  if (!estNatif) return;
  const limite = ajouterJours(aujourdhui(), -7);
  for (const cle of Object.keys(telecharges.tous())) {
    if (estBonus(cle) || cle >= limite) continue;
    try { await Boussole.supprimer({ chemin: 'packs/' + cle }); } catch { /* déjà supprimé */ }
    telecharges.supprimer(cle);
  }
}

// Vide tout le cache local (packs + rendus temporaires)
export async function viderCache() {
  if (estNatif) {
    try { await Boussole.supprimer({ chemin: 'packs' }); } catch { /* vide */ }
    try { await Boussole.supprimer({ chemin: 'rendus' }); } catch { /* vide */ }
  }
  telecharges.vider();
}
