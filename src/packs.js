// Les packs du jour : textes embarqués (hors ligne) + fichiers téléchargés depuis l'usine en ligne.
import banque from './genere/banque.json';
import { aujourdhui, ajouterJours } from './commun/calendrier.js';
import { reglages, telecharges, ADRESSE_PACKS } from './etat.js';
import { estNatif, Boussole, urlFichier, lireTexteUrl, connexion } from './natif.js';

const parDate = new Map(banque.jours.map((j) => [j.date, j]));
const parBonus = new Map(banque.bonus.map((b) => [b.id, b]));
export const PREMIER = banque.jours[0].date;
export const DERNIER = banque.jours[banque.jours.length - 1].date;
export const BONUS = banque.bonus;
export const JOURS = banque.jours;
export const estBonus = (cle) => cle.startsWith('bonus/');
export const jourDe = (cle) => {
  const base = estBonus(cle) ? parBonus.get(cle.slice(6)) : parDate.get(cle);
  const enCache = telecharges.get(cle)?.jour;
  if (enCache) return base ? { ...base, ...enCache } : enCache;
  return base;
};

// Jour à montrer sur l'écran « Aujourd'hui » (avant le lancement : le premier jour ; après la fin : le dernier)
export function cleDuJour() {
  const a = aujourdhui();
  if (a < PREMIER) return { cle: PREMIER, avant: true };
  if (a > DERNIER) return { cle: DERNIER, apres: true };
  return { cle: a };
}

export function adresse() {
  let a = reglages.get().adressePacks || ADRESSE_PACKS;
  // Aperçu dans le navigateur de l'ordinateur : packs servis par le petit serveur local
  if (!estNatif && /^(localhost|127\.)/.test(location.hostname)) a = '/packs/';
  return a.endsWith('/') ? a : a + '/';
}

// Fichiers déjà disponibles pour une clé (adresses utilisables dans <img>, <video>, <audio>)
export function medias(cle) {
  const t = telecharges.get(cle);
  const res = {
    carre: null, statut: null, video: null, audio: null, chemins: {},
    version: t?.version || null, fichiers: t?.fichiers || null,
    jour: t?.jour || null, legendes: t?.legendes || null, texteAudio: t?.texteAudio || null, voix: t?.voix || null,
  };
  if (t) for (const [k, ch] of Object.entries(t.chemins || {})) { res[k] = urlFichier(ch); res.chemins[k] = ch; }
  return res;
}

let indexCache = null;
export async function index(forcer = false) {
  if (indexCache && !forcer) return indexCache;
  try {
    indexCache = JSON.parse(await lireTexteUrl(adresse() + 'index.json'));
    try { localStorage.setItem('bdo.index', JSON.stringify(indexCache)); } catch { /* plein */ }
  } catch {
    try { indexCache = JSON.parse(localStorage.getItem('bdo.index')); } catch { indexCache = null; }
  }
  return indexCache;
}

export async function infosEnLigne(cle) {
  try { return JSON.parse(await lireTexteUrl(adresse() + cle + '/pack.json')); } catch { return null; }
}

// Télécharge les fichiers d'un pack. progres(type, i, n) est appelé avant chaque fichier.
export async function telecharger(cle, { types = ['carre', 'statut', 'video', 'audio'], progres } = {}) {
  const p = await infosEnLigne(cle);
  if (!p) throw new Error("Ce pack n'est pas encore en ligne. Vérifie ta connexion et réessaie plus tard.");
  const ancien = telecharges.get(cle);
  const chemins = ancien && ancien.version === p.version ? { ...ancien.chemins } : {};
  const liste = types.filter((t) => p.fichiers[t] && !chemins[t]);
  let i = 0;
  for (const t of liste) {
    progres?.(t, i++, liste.length);
    const url = adresse() + cle + '/' + p.fichiers[t].nom;
    if (estNatif) {
      const r = await Boussole.telecharger({ url: url + '?v=' + p.version, chemin: `packs/${cle}/${p.fichiers[t].nom}` });
      chemins[t] = r.chemin;
    } else {
      chemins[t] = url; // navigateur : lecture directe en ligne
    }
  }
  progres?.('fini', liste.length, liste.length);
  telecharges.set(cle, {
    version: p.version, chemins, fichiers: p.fichiers,
    jour: p.jour || null, legendes: p.legendes || null, texteAudio: p.texteAudio || null, voix: p.voix || null,
  });
  return medias(cle);
}

// Prépare automatiquement aujourd'hui et les 2 jours suivants quand le téléphone est en Wi-Fi
export async function prechargement() {
  if (!estNatif || !reglages.get().prechargerWifi) return;
  if ((await connexion()) !== 'wifi') return;
  const idx = await index(true);
  if (!idx) return;
  for (let k = 0; k < 3; k++) {
    const d = ajouterJours(aujourdhui(), k);
    const v = idx.jours?.[d]?.version;
    if (!v) continue;
    const t = telecharges.get(d);
    if (t && t.version === v && t.chemins.video && t.chemins.audio && t.chemins.carre) continue;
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
