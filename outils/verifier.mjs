// Vérifie la banque de contenu avant fabrication. Usage : npm test
import { createCanvas } from '../usine/toile.mjs';
import { chargerBanque, chargerBonus } from '../usine/banque.mjs';
import { decouper, blocTexte } from '../src/commun/dessin.js';
import { ajouterJours, jourSemaine, legende, THEMES } from '../src/commun/calendrier.js';
import { AMBIANCES } from '../src/commun/marque.js';

const erreurs = [], alertes = [];
const err = (d, m) => erreurs.push(`${d} : ${m}`);
const alerte = (d, m) => alertes.push(`${d} : ${m}`);
const emoji = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u;
const nbMots = (s) => s.split(/\s+/).filter(Boolean).length;

const c = createCanvas(1080, 1350), ctx = c.getContext('2d');
function tient(phrase, or, W, H) {
  const r = blocTexte(ctx, decouper(phrase, or), { x: W * 0.12, largeur: W * 0.76, y: 0, hauteur: H * 0.5, tailleMax: W * 0.085, tailleMin: W * 0.04 });
  return r.bas <= H * 0.5 + 1 && r.taille > W * 0.041;
}

function verifierJour(j, id, bonus = false) {
  for (const champ of ['titre', 'phrase', 'legende', 'action', 'voix']) if (!j[champ] || typeof j[champ] !== 'string') err(id, `champ « ${champ} » manquant`);
  if (!j.phrase) return;
  if (j.or && !j.phrase.toLowerCase().includes(j.or.toLowerCase())) err(id, `« or » (${j.or}) absent de la phrase`);
  if (!j.or) alerte(id, 'pas de mot doré (or)');
  if (j.phrase.length > 190) err(id, `phrase trop longue (${j.phrase.length} car.)`);
  if (!tient(j.phrase, j.or, 1080, 1350)) err(id, 'la phrase ne tient pas bien sur la carte');
  const mv = nbMots(j.voix || '');
  if (mv < 30 || mv > 240) err(id, `voix : ${mv} mots (30 à 240 attendus)`);
  if (j.format && !['impact', 'revelation'].includes(j.format)) err(id, `format inconnu : ${j.format}`);
  if (j.format === 'impact' && mv > 115) alerte(id, `format impact un peu long (${mv} mots, cible 70-95)`);
  if (j.ambiance && !AMBIANCES[j.ambiance]) err(id, `ambiance inconnue : ${j.ambiance}`);
  if ((j.legende || '').length > 1400) err(id, 'légende trop longue');
  if (!/[.!?]$/.test(j.action || '')) err(id, "l'action doit finir par un point");
  for (const champ of ['phrase', 'voix', 'action', 'titre']) {
    if (emoji.test(j[champ] || '')) err(id, `pas d'emoji dans « ${champ} » (dessin et voix)`);
    if (/"/.test(j[champ] || '')) err(id, `guillemets droits dans « ${champ} » : utiliser « »`);
  }
  if (/\d+\s*:\s*\d+/.test(j.voix || '')) err(id, 'voix : écrire les références en toutes lettres (chapitre, verset)');
  if (j.theme === 'special' && !j.etiquette && !j.serie) err(id, 'jour spécial sans étiquette');
  if (j.theme && !THEMES[j.theme]) err(id, `thème inconnu : ${j.theme}`);
  if (!bonus && legende(j, 'threads').length > 500) err(id, 'légende Threads > 500 caractères');
  if (legende(j, 'youtube').length > 100) err(id, `titre YouTube Shorts > 100 caractères (${legende(j, 'youtube').length})`);
}

const banque = chargerBanque();
const dates = [...banque.keys()].sort();
const premier = dates[0], dernier = dates[dates.length - 1];
for (let d = premier; d <= dernier; d = ajouterJours(d, 1)) if (!banque.has(d)) err(d, 'jour manquant');
const phrases = new Map();
const parTheme = {};
for (const d of dates) {
  const j = banque.get(d);
  verifierJour(j, d);
  if (jourSemaine(d) === 0 && j.theme === 'foi' && !j.source) err(d, 'dimanche sans référence biblique (source)');
  const cle = j.phrase.toLowerCase();
  if (phrases.has(cle)) err(d, `même phrase que le ${phrases.get(cle)}`);
  phrases.set(cle, d);
  parTheme[j.theme] = (parTheme[j.theme] || 0) + 1;
}
const bonus = chargerBonus();
const ids = new Set();
for (const b of bonus) {
  if (!b.id) err('bonus', 'id manquant');
  if (ids.has(b.id)) err(b.id, 'id de bonus en double');
  ids.add(b.id);
  verifierJour(b, 'bonus ' + b.id, true);
}

console.log(`Banque : ${dates.length} jours (${premier} → ${dernier}), ${bonus.length} bonus`);
console.log('Par thème : ' + Object.entries(parTheme).map(([k, n]) => `${k} ${n}`).join(', '));
for (const a of alertes) console.log('  ⚠ ' + a);
if (erreurs.length) {
  for (const e of erreurs) console.log('  ✗ ' + e);
  console.log(`${erreurs.length} erreur(s).`);
  process.exit(1);
}
console.log('✓ Tout est bon.');
