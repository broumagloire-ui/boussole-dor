// Enregistre le même texte de coach avec plusieurs voix, pour choisir à l'oreille.
// Usage : node outils/echantillons-voix.mjs   → OneDrive\…\Boussole d'Or\Echantillons voix\
import { writeFileSync, mkdirSync, copyFileSync, readdirSync, unlinkSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { RACINE, PYTHON } from '../usine/chemins.mjs';

const DEST = "C:\\Users\\broum\\OneDrive\\Documents\\Environnement travail claude\\Boussole d'Or\\Echantillons voix";
const TEXTE = "Lundi matin, et pas trop d'envie ? C'est normal. La motivation te fait commencer. Mais c'est la discipline qui te fait continuer, même les jours sans envie. Les gens qui réussissent ne sont pas plus motivés que toi. Ils font simplement ce qu'il faut. Cette semaine, compte sur tes décisions, pas sur ton humeur. On est ensemble !";

const VOIX = [
  ['H1 Henri (France)', 'fr-FR-HenriNeural', '-5%', '-2Hz'],
  ['H2 Henri grave et posé', 'fr-FR-HenriNeural', '-10%', '-6Hz'],
  ['H3 Rémy (voix actuelle)', 'fr-FR-RemyMultilingualNeural', '-4%', '+0Hz'],
  ['H4 Rémy grave et posé', 'fr-FR-RemyMultilingualNeural', '-9%', '-5Hz'],
  ['H5 Andrew (chaleureux, multilingue)', 'en-US-AndrewMultilingualNeural', '-6%', '+0Hz'],
  ['H6 Brian (proche, multilingue)', 'en-US-BrianMultilingualNeural', '-6%', '+0Hz'],
  ['H7 Gérard (Belgique)', 'fr-BE-GerardNeural', '-6%', '-2Hz'],
  ['H8 Fabrice (Suisse)', 'fr-CH-FabriceNeural', '-6%', '-2Hz'],
  ['F1 Vivienne (voix actuelle)', 'fr-FR-VivienneMultilingualNeural', '-6%', '+0Hz'],
  ['F2 Denise (France)', 'fr-FR-DeniseNeural', '-5%', '+0Hz'],
  ['F3 Eloise (jeune, France)', 'fr-FR-EloiseNeural', '-5%', '+0Hz'],
  ['F4 Ava (expressive, multilingue)', 'en-US-AvaMultilingualNeural', '-6%', '+0Hz'],
];

const tmp = path.join(RACINE, 'voix-cache', 'echantillons');
mkdirSync(tmp, { recursive: true });
mkdirSync(DEST, { recursive: true });
for (const f of readdirSync(DEST)) if (f.endsWith('.mp3')) unlinkSync(path.join(DEST, f));
const taches = VOIX.map(([nom, voix, vitesse, hauteur], i) => ({ texte: TEXTE, voix, vitesse, hauteur, mp3: path.join(tmp, `e${i}.mp3`), mots: path.join(tmp, `e${i}.json`), nom }));
const f = path.join(tmp, '_taches.json');
writeFileSync(f, JSON.stringify(taches));
execFileSync(PYTHON, ['-I', path.join(RACINE, 'usine', 'voix.py'), f], { stdio: 'inherit' });
for (const t of taches) copyFileSync(t.mp3, path.join(DEST, t.nom + '.mp3'));
console.log('Échantillons dans ' + DEST);
