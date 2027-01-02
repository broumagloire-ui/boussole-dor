// Boussole d'Or : démarrage, navigation entre les écrans, cycle de vie Android.
import './style.css';
import { vueJour } from './ecrans/jour.js';
import { vueCalendrier } from './ecrans/calendrier.js';
import { vueStudio } from './ecrans/studio.js';
import { vueCroissance } from './ecrans/croissance.js';
import { vueReglages } from './ecrans/reglages.js';
import { prechargement, nettoyer } from './packs.js';
import { programmerRappels } from './rappels.js';
import { estNatif, App, LocalNotifications, SplashScreen } from './natif.js';
import { ICONES, feuilleOuverte, fermerFeuille, esc } from './ui.js';
import { policesPretes } from './rendu.js';

const NAV = [
  ['aujourdhui', "Aujourd'hui", ICONES.auj],
  ['calendrier', 'Calendrier', ICONES.cal],
  ['studio', 'Studio', ICONES.studio],
  ['croissance', 'Croissance', ICONES.croissance],
  ['reglages', 'Réglages', ICONES.regl],
];
const ACTIF = { jour: 'calendrier', bonus: 'studio', cap: 'croissance' };

function nav(ecran) {
  const actif = ACTIF[ecran] || ecran;
  document.getElementById('nav').innerHTML = NAV.map(([k, nom, ic]) => `<a href="#/${k}" class="${k === actif ? 'actif' : ''}" ${k === actif ? 'aria-current="page"' : ''}>${ic}<span>${esc(nom)}</span></a>`).join('');
}

async function router() {
  const [, ecran = 'aujourdhui', param] = (location.hash || '#/aujourdhui').split('/');
  const app = document.getElementById('app');
  if (feuilleOuverte()) fermerFeuille();
  nav(ecran);
  window.scrollTo(0, 0);
  try {
    switch (ecran) {
      case 'jour': await vueJour(app, param); break;
      case 'bonus': await vueJour(app, 'bonus/' + param); break;
      case 'calendrier': vueCalendrier(app, param); break;
      case 'studio': vueStudio(app); break;
      case 'croissance':
      case 'cap': vueCroissance(app); break;
      case 'reglages': await vueReglages(app); break;
      default: await vueJour(app, null, { accueil: true });
    }
  } catch (e) {
    console.error(e);
    app.innerHTML = `<div class="carte"><h2>Oups</h2><p class="brume">${esc(e.message || e)}</p></div>`;
  }
}

window.addEventListener('hashchange', router);

async function demarrer() {
  await policesPretes();
  await router();
  if (!estNatif) return;
  SplashScreen.hide().catch(() => {});
  programmerRappels();
  nettoyer().then(prechargement).catch(() => {});
  App.addListener('appStateChange', ({ isActive }) => {
    if (!isActive) return;
    programmerRappels();
    prechargement().catch(() => {});
  });
  App.addListener('backButton', () => {
    if (feuilleOuverte()) { fermerFeuille(); return; }
    const h = location.hash || '#/aujourdhui';
    if (h === '#/aujourdhui' || h === '#/' || h === '') App.exitApp();
    else history.back();
  });
  LocalNotifications.addListener('localNotificationActionPerformed', ({ notification }) => {
    location.hash = '#/' + (notification.extra?.ecran || 'aujourdhui');
  });
}

demarrer();
