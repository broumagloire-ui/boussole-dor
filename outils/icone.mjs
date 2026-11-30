// Fabrique l'icône et l'écran de démarrage (assets/*.png) pour @capacitor/assets, avec le dessin de la marque.
// Usage : node outils/icone.mjs && npx capacitor-assets generate --android
import { writeFileSync, mkdirSync } from 'node:fs';
import path from 'node:path';
import { createCanvas, RACINE } from '../usine/toile.mjs';
import { dessinerEmbleme, dessinerFond, dessinerSignature } from '../src/commun/dessin.js';
import { COULEURS as C } from '../src/commun/marque.js';

const dossier = path.join(RACINE, 'assets');
mkdirSync(dossier, { recursive: true });
const sauver = (c, nom) => writeFileSync(path.join(dossier, nom), c.encodeSync('png'));

function fondUni(x, n) {
  const g = x.createRadialGradient(n * 0.5, n * 0.35, 0, n * 0.5, n * 0.35, n * 0.8);
  g.addColorStop(0, C.nuitClaire);
  g.addColorStop(1, C.nuitProfonde);
  x.fillStyle = g;
  x.fillRect(0, 0, n, n);
}

// Icône classique (carrée, fond compris)
{
  const n = 1024, c = createCanvas(n, n), x = c.getContext('2d');
  fondUni(x, n);
  dessinerEmbleme(x, n / 2, n / 2, n * 0.36);
  sauver(c, 'icon-only.png');
}
// Icône adaptative : premier plan transparent (zone sûre ≈ 66 %) + fond
{
  const n = 1024, c = createCanvas(n, n), x = c.getContext('2d');
  dessinerEmbleme(x, n / 2, n / 2, n * 0.27);
  sauver(c, 'icon-foreground.png');
  const b = createCanvas(n, n);
  fondUni(b.getContext('2d'), n);
  sauver(b, 'icon-background.png');
}
// Écran de démarrage
for (const nom of ['splash.png', 'splash-dark.png']) {
  const n = 2732, c = createCanvas(n, n), x = c.getContext('2d');
  dessinerFond(x, n, n, 'demarrage', { filigrane: false });
  dessinerEmbleme(x, n / 2, n * 0.44, n * 0.11);
  dessinerSignature(x, n / 2, n * 0.58, n * 0.42, {});
  sauver(c, nom);
}
console.log('Icônes et écran de démarrage dans ' + dossier);
