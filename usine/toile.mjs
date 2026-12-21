// Canvas côté Node (@napi-rs/canvas) avec les polices de la marque enregistrées.
import { createCanvas, GlobalFonts, loadImage } from '@napi-rs/canvas';
import path from 'node:path';
import { FICHIERS_POLICES } from '../src/commun/marque.js';
import { RACINE } from './chemins.mjs';

export { RACINE };

for (const f of FICHIERS_POLICES) {
  const p = path.join(RACINE, 'node_modules', '@expo-google-fonts', f.pkg, f.fichier);
  if (!GlobalFonts.registerFromPath(p, f.famille)) throw new Error('Police non chargée : ' + p);
}

export { createCanvas, loadImage };
