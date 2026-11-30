// Lecture de la banque de contenu : contenu/AAAA-MM.json (un tableau de jours par mois) et contenu/bonus.json.
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import path from 'node:path';
import { RACINE } from './chemins.mjs';
import { THEME_DU_JOUR, jourSemaine } from '../src/commun/calendrier.js';

export const DOSSIER_CONTENU = path.join(RACINE, 'contenu');

// Complète un jour : thème selon le jour de la semaine s'il n'est pas précisé
export const completer = (j) => ({ ...j, theme: j.theme || THEME_DU_JOUR[jourSemaine(j.date)] });

export function chargerBanque() {
  const banque = new Map();
  for (const f of readdirSync(DOSSIER_CONTENU).filter((f) => /^\d{4}-\d{2}\.json$/.test(f)).sort()) {
    const jours = JSON.parse(readFileSync(path.join(DOSSIER_CONTENU, f), 'utf8'));
    for (const j of jours) {
      if (banque.has(j.date)) throw new Error(`Date en double : ${j.date} (${f})`);
      banque.set(j.date, completer(j));
    }
  }
  return banque;
}

export function chargerBonus() {
  const p = path.join(DOSSIER_CONTENU, 'bonus.json');
  return existsSync(p) ? JSON.parse(readFileSync(p, 'utf8')) : [];
}
