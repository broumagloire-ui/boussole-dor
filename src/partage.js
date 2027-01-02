// Partage vers chaque réseau + enregistrement Galerie : prépare les fichiers (dont carrousel 6 slides), copie la légende.
import { legende } from './commun/calendrier.js';
import { reglages } from './etat.js';
import { estNatif, Boussole, copier } from './natif.js';
import { imageCarte, imagesCarrousel, fichierImage } from './rendu.js';

export const FORMATS = {
  video: { nom: 'Vidéo 9:16', detail: 'Cinéma v9 : voix, sound design et sous-titres', mime: 'video/mp4' },
  carrousel: { nom: 'Carrousel (6 slides)', detail: '6 images 4:5 · idéal TikTok Photo & Instagram', mime: 'image/jpeg' },
  statut: { nom: 'Image verticale (9:16)', detail: 'Format statut WhatsApp ou story', mime: 'image/jpeg' },
  carre: { nom: 'Image unique (4:5)', detail: 'Carte citation du jour', mime: 'image/jpeg' },
  audio: { nom: 'Message audio', detail: 'Voix avec musique douce', mime: 'audio/mpeg' },
  texte: { nom: 'Texte seul', detail: 'La phrase du jour en texte', mime: 'text/plain' },
};

export const RESEAUX = {
  tiktok: { nom: 'TikTok', couleur: '#161823', lettre: 'Tk', paquets: ['com.zhiliaoapp.musically', 'com.ss.android.ugc.trill', 'com.zhiliaoapp.musically.go'], formats: ['video', 'carrousel', 'statut'], legende: 'tiktok',
    aide: 'Colle la légende (déjà copiée). En Mode Photo, sélectionne les 6 slides.' },
  youtube: { nom: 'YouTube Shorts', couleur: '#FF0033', lettre: '▶', paquets: ['com.google.android.youtube'], formats: ['video'], legende: 'youtube',
    aide: 'Choisis « Short », puis colle le titre (déjà copié, ≤ 100 caractères).' },
  instagram: { nom: 'Instagram', couleur: '#E1306C', lettre: 'In', paquets: ['com.instagram.android'], formats: ['video', 'carrousel', 'carre', 'statut'], legende: 'instagram',
    aide: 'Choisis Reel, Publication (carrousel 6 slides) ou Story, puis colle la légende.' },
  whatsapp: { nom: 'Statut WhatsApp', couleur: '#25D366', lettre: 'W', paquets: 'whatsapp', formats: ['video', 'statut', 'texte'], legende: 'statut',
    aide: 'Dans WhatsApp, choisis « Mon statut » tout en haut, puis envoie.' },
  chaineWhatsapp: { nom: 'Chaîne WhatsApp', couleur: '#128C7E', lettre: 'C', paquets: 'whatsapp', formats: ['video', 'carrousel', 'carre', 'texte'], legende: 'facebook',
    aide: 'Choisis ta chaîne dans la liste. Si la légende manque, colle-la.' },
  telegram: { nom: 'Telegram', couleur: '#229ED9', lettre: 'Tg', paquets: ['org.telegram.messenger', 'org.telegram.messenger.web'], formats: ['video', 'audio', 'carrousel', 'carre', 'texte'], legende: 'telegram',
    aide: 'Choisis ta chaîne @boussoledorcoach : la légende accompagne le fichier.' },
  threads: { nom: 'Threads', couleur: '#2B2B2B', lettre: '@', paquets: ['com.instagram.barcelona'], formats: ['carrousel', 'carre', 'texte'], legende: 'threads',
    aide: 'Colle le texte (il est copié) sous les images.' },
  facebook: { nom: 'Facebook', couleur: '#1877F2', lettre: 'f', paquets: ['com.facebook.katana', 'com.facebook.lite'], formats: ['video', 'carrousel', 'carre', 'statut'], legende: 'facebook',
    aide: 'Publie manuellement depuis ton téléphone tant que la Page est sous surveillance.' },
};

function paquetsDe(r) {
  if (r.paquets !== 'whatsapp') return r.paquets;
  const p = reglages.get().whatsapp;
  return [p, p === 'com.whatsapp' ? 'com.whatsapp.w4b' : 'com.whatsapp'];
}

let installes;
export async function appsInstallees() {
  if (!estNatif) return null;
  if (installes !== undefined) return installes;
  const tous = [...new Set(Object.values(RESEAUX).flatMap(paquetsDe))];
  try { installes = new Set((await Boussole.installees({ paquets: tous })).installees); } catch { installes = null; }
  return installes;
}
export const oublierApps = () => { installes = undefined; };

export function estInstalle(reseau, inst) {
  if (!inst) return true;
  return paquetsDe(RESEAUX[reseau]).some((p) => inst.has(p));
}

// Texte qui accompagne le partage (et qui est copié)
export const texteDe = (jour, reseau, format, legendesPack = null) => {
  const cle = format === 'texte' ? 'statut' : RESEAUX[reseau].legende;
  return legendesPack?.[cle] || legende(jour, cle);
};

async function preparerFichiers(cle, jour, format, med) {
  if (format === 'texte') return [];
  if (format === 'carrousel') {
    if (med?.carrouselChemins?.length) return med.carrouselChemins;
    const urls = await imagesCarrousel(jour);
    const chemins = [];
    for (let i = 0; i < urls.length; i++) {
      const ch = await fichierImage(urls[i], `${cle}-carrousel-${i + 1}`);
      if (ch) chemins.push(ch);
    }
    if (!chemins.length) throw new Error('Impossible de préparer les slides du carrousel.');
    return chemins;
  }
  let fichier = med?.chemins?.[format] || null;
  if (!fichier && (format === 'carre' || format === 'statut')) {
    fichier = await fichierImage(await imageCarte(jour, format), `${cle}-${format}`);
  }
  if (!fichier) throw new Error(format === 'video' ? "Télécharge d'abord la vidéo." : "Télécharge d'abord l'audio.");
  return [fichier];
}

// Partage un format du jour vers un réseau (dont carrousel 6 slides via ACTION_SEND_MULTIPLE).
export async function partager(cle, jour, reseau, format, med) {
  const texte = texteDe(jour, reseau, format, med?.legendes);
  await copier(texte);
  if (!estNatif) return false;
  const fichiers = await preparerFichiers(cle, jour, format, med);
  const inst = await appsInstallees();
  const paquet = paquetsDe(RESEAUX[reseau]).find((p) => !inst || inst.has(p)) || '';
  await Boussole.partager({ fichiers, type: FORMATS[format].mime, texte, paquet });
  return true;
}

// Enregistre vidéo, image ou les 6 slides du carrousel directement dans la Galerie Android
export async function sauvegarderGalerie(cle, jour, format, med) {
  if (!estNatif) return 0;
  const fichiers = await preparerFichiers(cle, jour, format, med);
  const r = await Boussole.enregistrerGalerie({ fichiers, type: FORMATS[format].mime });
  return r?.enregistres ?? fichiers.length;
}

// Partage libre (Studio) : image dessinée vers un réseau ou vers le menu Android
export async function partagerImage(dataUrl, nom, texte, reseau) {
  if (texte) await copier(texte);
  if (!estNatif) return false;
  const fichier = await fichierImage(dataUrl, nom);
  let paquet = '';
  if (reseau) {
    const inst = await appsInstallees();
    paquet = paquetsDe(RESEAUX[reseau]).find((p) => !inst || inst.has(p)) || '';
  }
  await Boussole.partager({ fichiers: [fichier], type: 'image/jpeg', texte: texte || '', paquet });
  return true;
}

export async function sauvegarderImageGalerie(dataUrl, nom) {
  if (!estNatif) return 0;
  const fichier = await fichierImage(dataUrl, nom);
  const r = await Boussole.enregistrerGalerie({ fichiers: [fichier], type: 'image/jpeg' });
  return r?.enregistres ?? 1;
}
