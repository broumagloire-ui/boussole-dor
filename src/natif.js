// Accès aux fonctions du téléphone (Capacitor + plugin maison « Boussole »).
import { Capacitor, registerPlugin } from '@capacitor/core';
import { App } from '@capacitor/app';
import { Clipboard } from '@capacitor/clipboard';
import { LocalNotifications } from '@capacitor/local-notifications';
import { Network } from '@capacitor/network';
import { Haptics, ImpactStyle } from '@capacitor/haptics';
import { SplashScreen } from '@capacitor/splash-screen';

export const estNatif = Capacitor.isNativePlatform();
// Plugin Java : android/app/src/main/java/local/boussole/dor/BoussolePlugin.java
export const Boussole = registerPlugin('Boussole');
export { App, LocalNotifications, SplashScreen };

// Adresse utilisable par <img>/<video> pour un fichier enregistré sur le téléphone
export const urlFichier = (chemin) => Capacitor.convertFileSrc(chemin);

export async function copier(texte) {
  try {
    if (estNatif) await Clipboard.write({ string: texte });
    else await navigator.clipboard.writeText(texte);
    return true;
  } catch { return false; }
}

export async function vibrer() {
  if (!estNatif) return;
  try { await Haptics.impact({ style: ImpactStyle.Light }); } catch { /* sans importance */ }
}

// Lit un petit fichier texte en ligne (pas de souci de CORS côté téléphone)
export async function lireTexteUrl(url) {
  if (estNatif) return (await Boussole.lireTexte({ url })).texte;
  const r = await fetch(url, { cache: 'no-store' });
  if (!r.ok) throw new Error('HTTP ' + r.status);
  return r.text();
}

// 'wifi', 'cellular', 'none' ou 'unknown'
export async function connexion() {
  try {
    const s = await Network.getStatus();
    return s.connected ? s.connectionType : 'none';
  } catch { return navigator.onLine ? 'unknown' : 'none'; }
}
