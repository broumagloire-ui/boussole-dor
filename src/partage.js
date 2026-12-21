// Partage vers chaque réseau : on prépare le bon fichier, on copie la légende, on ouvre l'appli du réseau.
import { legende } from './commun/calendrier.js';
import { reglages } from './etat.js';
import { estNatif, Boussole, copier } from './natif.js';
import { imageCarte, fichierImage } from './rendu.js';

export const FORMATS = {
  carre: { nom: 'Image du post', detail: 'Format 4:5, idéal pour le fil', mime: 'image/jpeg' },
  statut: { nom: 'Image verticale', detail: 'Format 9:16 pour statut ou story', mime: 'image/jpeg' },
  video: { nom: 'Vidéo', detail: 'Texte animé, voix et musique', mime: 'video/mp4' },
  audio: { nom: 'Message audio', detail: 'Voix du coach avec musique douce', mime: 'audio/mpeg' },
  texte: { nom: 'Texte seul', detail: 'La phrase du jour en texte', mime: 'text/plain' },
};

export const RESEAUX = {
  whatsapp: { nom: 'Statut WhatsApp', couleur: '#25D366', lettre: 'W', paquets: 'whatsapp', formats: ['statut', 'video', 'texte'], legende: 'statut',
    aide: 'Dans WhatsApp, choisis « Mon statut » tout en haut, puis envoie.' },
  chaineWhatsapp: { nom: 'Chaîne WhatsApp', couleur: '#128C7E', lettre: 'C', paquets: 'whatsapp', formats: ['carre', 'video', 'texte'], legende: 'facebook',
    aide: 'Choisis ta chaîne dans la liste. Si la légende manque, colle-la.' },
  facebook: { nom: 'Facebook', couleur: '#1877F2', lettre: 'f', paquets: ['com.facebook.katana', 'com.facebook.lite'], formats: ['carre', 'video', 'statut'], legende: 'facebook',
    aide: 'Choisis ta Page, puis colle la légende (elle est copiée).' },
  instagram: { nom: 'Instagram', couleur: '#E1306C', lettre: 'In', paquets: ['com.instagram.android'], formats: ['carre', 'video', 'statut'], legende: 'instagram',
    aide: 'Choisis Publication, Reel ou Story, puis colle la légende.' },
  tiktok: { nom: 'TikTok', couleur: '#161823', lettre: 'Tk', paquets: ['com.zhiliaoapp.musically', 'com.ss.android.ugc.trill', 'com.zhiliaoapp.musically.go'], formats: ['video', 'statut'], legende: 'tiktok',
    aide: 'Astuce du coach : ajoute un son tendance à volume bas, puis colle la légende.' },
  telegram: { nom: 'Telegram', couleur: '#229ED9', lettre: 'Tg', paquets: ['org.telegram.messenger', 'org.telegram.messenger.web'], formats: ['carre', 'video', 'audio', 'texte'], legende: 'telegram',
    aide: 'Choisis ta chaîne Telegram : la légende accompagne le fichier.' },
  youtube: { nom: 'YouTube Shorts', couleur: '#FF0033', lettre: '▶', paquets: ['com.google.android.youtube'], formats: ['video'], legende: 'youtube',
    aide: 'Choisis « Short », puis colle le texte comme titre.' },
  threads: { nom: 'Threads', couleur: '#2B2B2B', lettre: '@', paquets: ['com.instagram.barcelona'], formats: ['carre', 'texte'], legende: 'threads',
    aide: 'Colle le texte (il est copié) sous l’image.' },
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

// Partage un format du jour vers un réseau. med = medias(cle) ; renvoie true si l'appli du réseau a été ouverte.
export async function partager(cle, jour, reseau, format, med) {
  const texte = texteDe(jour, reseau, format, med?.legendes);
  await copier(texte);
  if (!estNatif) return false; // aperçu sur ordinateur : seulement la copie du texte
  let fichier = null;
  if (format !== 'texte') {
    fichier = med.chemins[format] || null;
    if (!fichier && (format === 'carre' || format === 'statut')) fichier = await fichierImage(await imageCarte(jour, format), `${cle}-${format}`);
    if (!fichier) throw new Error(format === 'video' ? "Télécharge d'abord la vidéo." : "Télécharge d'abord l'audio.");
  }
  const inst = await appsInstallees();
  const paquet = paquetsDe(RESEAUX[reseau]).find((p) => !inst || inst.has(p)) || '';
  await Boussole.partager({ fichiers: fichier ? [fichier] : [], type: FORMATS[format].mime, texte, paquet });
  return true;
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
