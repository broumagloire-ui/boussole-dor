// Données gardées sur le téléphone (localStorage) : réglages, publications, téléchargements, croissance, coaching.
import { aujourdhui, ajouterJours } from './commun/calendrier.js';
import { MARQUE } from './commun/marque.js';

const P = 'bdo.';
const lire = (k, def) => {
  try { const v = localStorage.getItem(P + k); return v ? JSON.parse(v) : def; } catch { return def; }
};
const ecrire = (k, v) => { try { localStorage.setItem(P + k, JSON.stringify(v)); } catch { /* stockage plein */ } };

export const ADRESSE_PACKS = 'https://broumagloire-ui.github.io/boussole-dor/';

export const REGLAGES_DEFAUT = {
  rappels: {
    matin: { actif: true, heure: '06:30' },
    midi: { actif: true, heure: '12:30' },
    soir: { actif: true, heure: '18:00' },
    gratitude: { actif: false, heure: '21:00' },
  },
  whatsapp: 'com.whatsapp',
  reseaux: ['tiktok', 'youtube', 'instagram', 'whatsapp', 'chaineWhatsapp', 'telegram', 'threads', 'facebook'],
  prechargerWifi: true,
  compte: MARQUE.compte,
  adressePacks: ADRESSE_PACKS,
  notifDemandee: false,
};

export const reglages = {
  get() {
    const r = lire('reglages', {});
    return {
      ...REGLAGES_DEFAUT,
      ...r,
      compte: r.compte !== undefined && r.compte !== '' ? r.compte : MARQUE.compte,
      rappels: { ...REGLAGES_DEFAUT.rappels, ...(r.rappels || {}) },
    };
  },
  set(m) { ecrire('reglages', { ...reglages.get(), ...m }); },
};

// Publications cochées : { 'AAAA-MM-JJ': { tiktok: true, ... } }
export const publies = {
  get: (cle) => lire('publies', {})[cle] || {},
  marquer(cle, reseau, val = true) {
    const t = lire('publies', {});
    t[cle] = { ...(t[cle] || {}), [reseau]: val };
    if (!val) delete t[cle][reseau];
    ecrire('publies', t);
  },
  tous: () => lire('publies', {}),
};

// Packs téléchargés : { cle: { version, chemins: {carre, statut, video, audio}, carrouselChemins, fichiers, carrousel } }
export const telecharges = {
  get: (cle) => lire('telecharges', {})[cle] || null,
  set(cle, info) { const t = lire('telecharges', {}); t[cle] = info; ecrire('telecharges', t); },
  supprimer(cle) { const t = lire('telecharges', {}); delete t[cle]; ecrire('telecharges', t); },
  vider() { ecrire('telecharges', {}); },
  tous: () => lire('telecharges', {}),
};

// Suivi Croissance & Abonnés : relevés par réseau + performances par épisode + objectif
const CROISSANCE_DEFAUT = {
  objectif: 10000,
  releves: [], // [{ date: 'AAAA-MM-JJ', tiktok, youtube, instagram, whatsapp, telegram, facebook }]
  performances: {}, // { 'AAAA-MM-JJ': { vues, partages, commentaires, abonnes, format, serie } }
};
export const croissance = {
  get: () => ({ ...CROISSANCE_DEFAUT, ...lire('croissance', {}) }),
  set(m) { ecrire('croissance', { ...croissance.get(), ...m }); },
  enregistrerReleve(releve) {
    const c = croissance.get();
    const liste = (c.releves || []).filter((x) => x.date !== releve.date);
    liste.push(releve);
    liste.sort((a, b) => a.date.localeCompare(b.date));
    croissance.set({ releves: liste.slice(-90) });
  },
  noterEpisode(cle, data) {
    const c = croissance.get();
    const perfs = { ...(c.performances || {}), [cle]: { ...(c.performances?.[cle] || {}), ...data, maj: aujourdhui() } };
    croissance.set({ performances: perfs });
  },
};

// Coaching perso (conservé pour compatibilité des sauvegardes existantes)
const CAP_DEFAUT = { humeurs: {}, priorites: {}, gratitude: {}, defi: null, defisFinis: [] };
export const cap = {
  get: () => ({ ...CAP_DEFAUT, ...lire('cap', {}) }),
  set(m) { ecrire('cap', { ...cap.get(), ...m }); },
};

// Nombre de jours de suite avec au moins une publication (aujourd'hui compte s'il y en a une)
export function serie() {
  const t = publies.tous();
  const a = (d) => Object.values(t[d] || {}).some(Boolean);
  let d = aujourdhui();
  if (!a(d)) d = ajouterJours(d, -1);
  let n = 0;
  while (a(d)) { n++; d = ajouterJours(d, -1); }
  return n;
}

export function exporter() {
  return JSON.stringify({
    app: 'boussole-dor', version: 2, date: new Date().toISOString(),
    reglages: lire('reglages', {}), publies: lire('publies', {}), croissance: lire('croissance', {}), cap: lire('cap', {}),
  }, null, 1);
}

export function importer(texte) {
  const d = JSON.parse(texte);
  if (d.app !== 'boussole-dor') throw new Error("Ce fichier ne vient pas de Boussole d'Or");
  if (d.reglages) ecrire('reglages', d.reglages);
  if (d.publies) ecrire('publies', d.publies);
  if (d.croissance) ecrire('croissance', d.croissance);
  if (d.cap) ecrire('cap', d.cap);
}
