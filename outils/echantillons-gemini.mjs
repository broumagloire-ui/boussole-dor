// Enregistre le même texte de coach avec plusieurs voix d'homme Google Gemini, pour choisir à l'oreille.
// Usage : node outils/echantillons-gemini.mjs   (clé dans secrets/gemini.txt)
// → OneDrive\…\Boussole d'Or\Echantillons voix\G1 … .mp3 + section ajoutée à « Ecouter les voix.html »
import { writeFileSync, readFileSync, mkdirSync, existsSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { RACINE, PYTHON, FFMPEG } from '../usine/chemins.mjs';

const DEST = "C:\\Users\\broum\\OneDrive\\Documents\\Environnement travail claude\\Boussole d'Or\\Echantillons voix";
const TEXTE = "Lundi matin, et pas trop d'envie ? C'est normal. La motivation te fait commencer. Mais c'est la discipline qui te fait continuer, même les jours sans envie. Les gens qui réussissent ne sont pas plus motivés que toi. Ils font simplement ce qu'il faut. Cette semaine, compte sur tes décisions, pas sur ton humeur. On est ensemble !";
const STYLE = 'warm, confident and caring life coach, calm and steady pace';
const VOIX = [
  ['G1', 'Charon', 'informatif, posé'],
  ['G2', 'Orus', 'ferme, assuré'],
  ['G3', 'Algenib', 'grave, voix rocailleuse'],
  ['G4', 'Algieba', 'doux, velouté'],
  ['G5', 'Iapetus', 'clair'],
  ['G6', 'Sadaltager', 'savant, mentor'],
  ['G7', 'Achird', 'amical, chaleureux'],
  ['G8', 'Schedar', 'égal, rassurant'],
];

const tmp = path.join(RACINE, 'voix-cache', 'echantillons-gemini');
mkdirSync(tmp, { recursive: true });
const taches = VOIX.map(([code, voix]) => ({ texte: TEXTE, voix, modele: 'gemini-3.8-flash-tts', style: STYLE, audio: path.join(tmp, `${code}-${voix}.wav`), mots: path.join(tmp, `${code}-${voix}.json`) }));
const f = path.join(tmp, '_taches.json');
writeFileSync(f, JSON.stringify(taches));
try {
  execFileSync(PYTHON, ['-I', path.join(RACINE, 'usine', 'voix_gemini.py'), f], { stdio: 'inherit', env: { ...process.env, FFMPEG, PYTHONIOENCODING: 'utf-8' } });
} catch { console.log('Certaines voix manquent (voir ci-dessus).'); }

let lignes = '';
for (const [[code, voix, desc], t] of VOIX.map((v, i) => [v, taches[i]])) {
  if (!existsSync(t.audio)) continue;
  const nom = `${code} ${voix} (Gemini).mp3`;
  execFileSync(FFMPEG, ['-y', '-loglevel', 'error', '-i', t.audio, '-c:a', 'libmp3lame', '-b:a', '96k', path.join(DEST, nom)]);
  lignes += `  <div class="voix"><div class="haut"><span><span class="code">${code}</span><span class="nom">${voix} · Gemini</span></span><span class="info">${desc}</span></div><audio controls preload="none" src="${nom}"></audio></div>\n`;
}
// Ajoute (ou remplace) la section Gemini dans la page d'écoute
const page = path.join(DEST, 'Ecouter les voix.html');
let html = readFileSync(page, 'utf8').replace(/\n  <h2>Voix d’homme Gemini[\s\S]*?<!-- fin gemini -->\n/, '\n');
html = html.replace(/  <h2>Voix d’homme( Microsoft)?<\/h2>/, `  <h2>Voix d’homme Gemini (Google) — les nouvelles</h2>\n${lignes}  <!-- fin gemini -->\n\n  <h2>Voix d’homme Microsoft</h2>`);
writeFileSync(page, html);
console.log(`Échantillons Gemini : ${lignes.split('class="voix"').length - 1} voix dans ${DEST}`);
