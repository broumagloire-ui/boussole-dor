// Dessin des cartes et carrousels directement sur le téléphone (même code que l'usine) : hors ligne et pour le Studio.
import { dessinerCarte, dessinerCarteVerdict, slidesCarrousel, dessinerSlideCarrousel } from './commun/dessin.js';
import { etiquette } from './commun/calendrier.js';
import { FICHIERS_POLICES } from './commun/marque.js';
import { estNatif, Boussole } from './natif.js';

let pret = null;
export function policesPretes() {
  if (!pret) pret = Promise.all(FICHIERS_POLICES.map((f) => document.fonts.load(`${f.poids} 40px "${f.famille}"`))).catch(() => {});
  return pret;
}

const cache = new Map();
// Renvoie une image JPEG (data URL) de la carte. format : 'carre' (1080×1350) ou 'statut' (1080×1920)
export async function imageCarte(jour, format, { compte, etiquetteLibre } = {}) {
  const cle = JSON.stringify([jour.phrase, jour.or, jour.source, jour.date, jour.etiquette, jour.theme, jour.ambiance, format, compte, etiquetteLibre]);
  if (cache.has(cle)) return cache.get(cle);
  await policesPretes();
  const [W, H] = format === 'statut' ? [1080, 1920] : [1080, 1350];
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const opts = { etiquette: etiquetteLibre ?? etiquette(jour) };
  if (compte !== undefined) opts.compte = compte;
  dessinerCarte(c.getContext('2d'), W, H, jour, opts);
  const url = c.toDataURL('image/jpeg', 0.9);
  if (cache.size > 30) cache.clear();
  cache.set(cle, url);
  return url;
}

// Carte Verdict réactive (Studio v2 : Ce qu'on croit barré rouge / Ce qui est écrit doré)
export async function imageVerdict(jour, format, { compte, etiquetteLibre } = {}) {
  const cle = 'ver|' + JSON.stringify([jour.mythe, jour.verdict, jour.source, jour.ambiance, format, compte, etiquetteLibre]);
  if (cache.has(cle)) return cache.get(cle);
  await policesPretes();
  const [W, H] = format === 'statut' ? [1080, 1920] : [1080, 1350];
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const opts = { etiquette: etiquetteLibre ?? etiquette(jour) };
  if (compte !== undefined) opts.compte = compte;
  dessinerCarteVerdict(c.getContext('2d'), W, H, jour, opts);
  const url = c.toDataURL('image/jpeg', 0.9);
  if (cache.size > 30) cache.clear();
  cache.set(cle, url);
  return url;
}

// Dessine les slides d'un carrousel (1080×1350) en data URLs JPEG
export async function imagesCarrousel(jour) {
  const cle = 'car|' + JSON.stringify([jour.date, jour.titre, jour.accroche, jour.mythe, jour.verdict, jour.phrase, jour.ambiance]);
  if (cache.has(cle)) return cache.get(cle);
  await policesPretes();
  const slides = slidesCarrousel(jour);
  const et = etiquette(jour);
  const urls = slides.map((slide, i) => {
    const c = document.createElement('canvas');
    c.width = 1080;
    c.height = 1350;
    dessinerSlideCarrousel(c.getContext('2d'), 1080, 1350, jour, slide, { index: i, total: slides.length, etiquette: et });
    return c.toDataURL('image/jpeg', 0.88);
  });
  if (cache.size > 30) cache.clear();
  cache.set(cle, urls);
  return urls;
}

// Enregistre l'image dessinée dans un fichier du téléphone (pour la partager) ; renvoie son chemin
export async function fichierImage(dataUrl, nom) {
  if (!estNatif) return null;
  const r = await Boussole.ecrireBase64({ chemin: 'rendus/' + nom.replace(/[^\w.-]/g, '_') + '.jpg', data: dataUrl });
  return r.chemin;
}
