// Planche de marque : emblème + exemples de cartes, dans apercus/.
// Usage : node outils/apercu-marque.mjs
import { writeFileSync, mkdirSync } from 'node:fs';
import path from 'node:path';
import { createCanvas, RACINE } from '../usine/toile.mjs';
import { dessinerEmbleme, dessinerFond, dessinerCarte, dessinerSignature } from '../src/commun/dessin.js';
import { etiquette } from '../src/commun/calendrier.js';

const dossier = path.join(RACINE, 'apercus');
mkdirSync(dossier, { recursive: true });
const sauver = (c, nom) => writeFileSync(path.join(dossier, nom), c.encodeSync('png'));

// Emblème seul
{
  const c = createCanvas(1080, 1080), x = c.getContext('2d');
  dessinerFond(x, 1080, 1080, 'embleme', { filigrane: false });
  dessinerEmbleme(x, 540, 470, 330);
  dessinerSignature(x, 540, 920, 1080);
  sauver(c, 'embleme.png');
}

const exemples = [
  { date: '2026-12-01', theme: 'jeunes', phrase: "Ton diplôme ne tombera pas du ciel. Mais chaque page que tu lis ce soir t'en rapproche.", or: 'chaque page' },
  { date: '2026-12-06', theme: 'foi', phrase: "Ne t'effraie point et ne t'épouvante point, car l'Éternel, ton Dieu, est avec toi dans tout ce que tu entreprendras.", or: "est avec toi", source: 'Josué 1:9' },
  { date: '2026-12-04', theme: 'sagesse', phrase: "Le bois qui reste dans l'eau ne devient jamais crocodile.", or: 'jamais crocodile', source: 'Proverbe africain' },
];
for (const j of exemples) {
  for (const [W, H, suffixe] of [[1080, 1350, 'carre'], [1080, 1920, 'statut']]) {
    const c = createCanvas(W, H);
    dessinerCarte(c.getContext('2d'), W, H, j, { etiquette: etiquette(j) });
    sauver(c, `${j.date}-${suffixe}.png`);
  }
}
console.log('Aperçus dans ' + dossier);
