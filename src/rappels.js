// Rappels du jour (notifications locales) : programmés pour les 14 prochains jours à chaque ouverture.
import { LocalNotifications, estNatif } from './natif.js';
import { reglages } from './etat.js';
import { jourDe } from './packs.js';
import { aujourdhui } from './commun/calendrier.js';

const TEXTES = {
  matin: (j) => ({ title: '🧭 Ton pack du jour est prêt', body: `« ${j.titre} » : ton statut du matin t'attend.` }),
  midi: () => ({ title: "📸 C'est l'heure du post", body: "Publie l'image du jour sur Facebook, Instagram et Threads." }),
  soir: () => ({ title: '🎬 La vidéo du soir', body: 'TikTok, Reels, Shorts : publie la vidéo du jour (pense au son tendance).' }),
  gratitude: () => ({ title: '🌙 Trois mercis', body: 'Avant de dormir, note trois choses pour lesquelles tu dis merci.' }),
};
const BASE = { matin: 100, midi: 200, soir: 300, gratitude: 400 };

export async function programmerRappels() {
  if (!estNatif) return;
  try {
    const en = await LocalNotifications.getPending();
    if (en.notifications.length) await LocalNotifications.cancel({ notifications: en.notifications.map((n) => ({ id: n.id })) });
    const perm = await LocalNotifications.checkPermissions();
    if (perm.display !== 'granted') return;
    const r = reglages.get().rappels;
    const maintenant = new Date();
    const liste = [];
    for (let i = 0; i < 14; i++) {
      const jour = new Date(maintenant.getFullYear(), maintenant.getMonth(), maintenant.getDate() + i);
      const j = jourDe(aujourdhui(jour));
      for (const [cle, conf] of Object.entries(r)) {
        if (!conf.actif || (!j && cle !== 'gratitude')) continue;
        const [hh, mm] = conf.heure.split(':').map(Number);
        const at = new Date(jour.getFullYear(), jour.getMonth(), jour.getDate(), hh, mm);
        if (at <= maintenant) continue;
        liste.push({ id: BASE[cle] + i, ...TEXTES[cle](j), schedule: { at, allowWhileIdle: true }, smallIcon: 'ic_stat_boussole',
          extra: { ecran: cle === 'gratitude' ? 'cap' : 'aujourdhui' } });
      }
    }
    if (liste.length) await LocalNotifications.schedule({ notifications: liste });
  } catch (e) { console.warn('rappels', e); }
}

export async function rappelsAutorises() {
  if (!estNatif) return false;
  try { return (await LocalNotifications.checkPermissions()).display === 'granted'; } catch { return false; }
}

export async function demanderRappels() {
  if (!estNatif) return false;
  reglages.set({ notifDemandee: true });
  const p = await LocalNotifications.requestPermissions();
  await programmerRappels();
  return p.display === 'granted';
}

export async function rappelTest() {
  if (!estNatif) return;
  await LocalNotifications.schedule({ notifications: [{ id: 999, title: '🧭 Boussole d’Or', body: 'Les rappels fonctionnent. Garde le cap !', schedule: { at: new Date(Date.now() + 5000), allowWhileIdle: true }, smallIcon: 'ic_stat_boussole' }] });
}
