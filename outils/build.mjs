// Fabrique le dossier www/ de l'appli : polices, banque de contenu, CSS et JavaScript regroupé (esbuild).
// Usage : node outils/build.mjs [--watch]
import { build, context } from 'esbuild';
import { copyFileSync, mkdirSync, writeFileSync, readFileSync, existsSync } from 'node:fs';
import path from 'node:path';
import { RACINE } from '../usine/chemins.mjs';
import { FICHIERS_POLICES } from '../src/commun/marque.js';
import { chargerBanque, chargerBonus } from '../usine/banque.mjs';

const www = path.join(RACINE, 'www');
mkdirSync(path.join(www, 'fonts'), { recursive: true });

// Polices : mêmes fichiers et mêmes noms de famille que l'usine
let css = '/* Fichier généré par outils/build.mjs */\n';
for (const f of FICHIERS_POLICES) {
  const nom = path.basename(f.fichier);
  copyFileSync(path.join(RACINE, 'node_modules', '@expo-google-fonts', f.pkg, f.fichier), path.join(www, 'fonts', nom));
  css += `@font-face{font-family:'${f.famille}';font-weight:${f.poids};font-style:normal;font-display:block;src:url(fonts/${nom}) format('truetype')}\n`;
}
writeFileSync(path.join(www, 'fonts.css'), css);

// Banque de contenu embarquée (l'appli marche hors ligne pour les textes et les images)
mkdirSync(path.join(RACINE, 'src', 'genere'), { recursive: true });
const banque = { jours: [...chargerBanque().values()], bonus: chargerBonus() };
writeFileSync(path.join(RACINE, 'src', 'genere', 'banque.json'), JSON.stringify(banque));

copyFileSync(path.join(RACINE, 'src', 'index.html'), path.join(www, 'index.html'));

const watch = process.argv.includes('--watch');
// Version affichée dans l'appli : celle d'android/app/build.gradle (sinon package.json)
let version = JSON.parse(readFileSync(path.join(RACINE, 'package.json'), 'utf8')).version;
const gradle = path.join(RACINE, 'android', 'app', 'build.gradle');
if (existsSync(gradle)) version = (readFileSync(gradle, 'utf8').match(/versionName "([^"]+)"/) || [])[1] || version;
const opts = {
  define: { __VERSION__: JSON.stringify(version) },
  entryPoints: { app: path.join(RACINE, 'src', 'main.js') },
  outdir: www,
  bundle: true,
  format: 'esm',
  target: ['chrome90'],
  loader: { '.css': 'css' },
  minify: !watch,
  sourcemap: watch ? 'inline' : false,
  logLevel: 'info',
};
if (watch) {
  const ctx = await context(opts);
  await ctx.watch();
  console.log('Surveillance des fichiers src/ ...');
} else {
  await build(opts);
}
