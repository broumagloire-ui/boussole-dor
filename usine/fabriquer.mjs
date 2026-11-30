// L'usine Boussole d'Or : fabrique le pack de chaque jour (images, voix, audio, vidéo, textes) dans packs/<date>/.
// Usage :
//   node usine/fabriquer.mjs --du 2026-12-01 --au 2026-12-07
//   node usine/fabriquer.mjs --fenetre          (de J-3 à J+7 et nettoyage des vieux packs : utilisé chaque nuit)
// Options : --sortie <dossier> (défaut : packs), --bonus (fabrique aussi les contenus bonus), --sans-video,
//           --forcer (refait même si rien n'a changé)
import { readFileSync, writeFileSync, mkdirSync, existsSync, readdirSync, rmSync, statSync } from 'node:fs';
import { execFileSync, spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import path from 'node:path';
import { RACINE, FFMPEG, PYTHON } from './chemins.mjs';
import { createCanvas } from './toile.mjs';
import { chargerBanque, chargerBonus } from './banque.mjs';
import { aligner } from './aligner.mjs';
import { dessinerCarte, dessinerFond, creerEtoiles, preparerSousTitres, dessinerImageVideo } from '../src/commun/dessin.js';
import { etiquette, legende, texteAudio, genreVoix, ajouterJours, aujourdhui, isoDe } from '../src/commun/calendrier.js';

// Augmenter ce numéro quand le dessin ou le montage change : tous les packs seront refaits.
const VERSION_RENDU = 1;

const args = process.argv.slice(2);
const opt = (n, def) => {
  const i = args.indexOf('--' + n);
  if (i < 0) return def;
  return args[i + 1] && !args[i + 1].startsWith('--') ? args[i + 1] : true;
};
const cfg = JSON.parse(readFileSync(path.join(RACINE, 'usine', 'config.json'), 'utf8'));
const SORTIE = path.resolve(RACINE, opt('sortie', 'packs'));
const CACHE = path.join(RACINE, 'voix-cache');
const sansVideo = opt('sans-video', false);
const forcer = opt('forcer', false);
const sha = (s) => createHash('sha1').update(s).digest('hex');

const banque = chargerBanque();
let dates = [];
if (opt('fenetre', false)) {
  const auj = aujourdhui(new Date());
  for (let k = -cfg.garderJoursPasses; k <= 7; k++) dates.push(ajouterJours(auj, k));
} else {
  const du = opt('du', aujourdhui()), au = opt('au', du);
  for (let d = du; d <= au; d = ajouterJours(d, 1)) dates.push(d);
}
const manquantes = dates.filter((d) => !banque.has(d));
if (manquantes.length) console.warn(`⚠ Pas de contenu pour : ${manquantes.join(', ')}`);
dates = dates.filter((d) => banque.has(d));

// Éléments à fabriquer (clé = sous-dossier de sortie) : les jours, plus les bonus avec --bonus
const elements = new Map(dates.map((d) => [d, { j: banque.get(d), genre: genreVoix(d) }]));
if (opt('bonus', false)) chargerBonus().forEach((b, i) => elements.set('bonus/' + b.id, { j: b, genre: i % 2 ? 'femme' : 'homme', bonus: true }));
const voixDe = (k) => cfg.voix[elements.get(k).genre];
const versionDe = (k) => sha(JSON.stringify([elements.get(k).j, voixDe(k), cfg.musique, cfg.video, VERSION_RENDU, !!sansVideo])).slice(0, 12);
const lirePack = (k) => { try { return JSON.parse(readFileSync(path.join(SORTIE, k, 'pack.json'), 'utf8')); } catch { return null; } };
const aFaire = [...elements.keys()].filter((k) => forcer || lirePack(k)?.version !== versionDe(k));
console.log(`Usine : ${elements.size} élément(s) demandés, ${aFaire.length} à fabriquer → ${SORTIE}`);

// 1) Voix : tous les enregistrements d'un coup (le cache évite de refaire)
mkdirSync(CACHE, { recursive: true });
const taches = [];
const voixDuJour = {};
for (const d of aFaire) {
  const j = elements.get(d).j, v = voixDe(d);
  voixDuJour[d] = {};
  for (const [type, texte] of [['video', j.voix], ['audio', texteAudio(j)]]) {
    const h = sha([v.nom, v.vitesse, v.hauteur, texte].join('|')).slice(0, 16);
    const t = { texte, voix: v.nom, vitesse: v.vitesse, hauteur: v.hauteur, mp3: path.join(CACHE, h + '.mp3'), mots: path.join(CACHE, h + '.json') };
    taches.push(t);
    voixDuJour[d][type] = t;
  }
}
if (taches.length) {
  const f = path.join(CACHE, '_taches.json');
  writeFileSync(f, JSON.stringify(taches));
  execFileSync(PYTHON, ['-I', path.join(RACINE, 'usine', 'voix.py'), f], { stdio: 'inherit' });
}

const musiqueDe = (j) => path.join(RACINE, 'marque', 'musique', (cfg.musique.parTheme[j.theme] || cfg.musique.defaut) + '.m4a');
const ff = (a) => execFileSync(FFMPEG, ['-y', '-loglevel', 'error', ...a], { stdio: ['ignore', 'inherit', 'inherit'] });
const octets = (p) => statSync(p).size;

function carte(j, d, W, H, fichier) {
  const c = createCanvas(W, H);
  dessinerCarte(c.getContext('2d'), W, H, j, { etiquette: etiquette(j) });
  writeFileSync(fichier, c.encodeSync('jpeg', 90));
}

function audio(j, t, fichier) {
  const mots = JSON.parse(readFileSync(t.mots, 'utf8'));
  const duree = 1.2 + mots[mots.length - 1].f + 3.6;
  ff(['-i', t.mp3, '-stream_loop', '-1', '-i', musiqueDe(j), '-filter_complex',
    `[0:a]adelay=1200:all=1,aformat=sample_rates=44100:channel_layouts=stereo[v];` +
    `[1:a]volume=${cfg.musique.volumeAudio},aformat=sample_rates=44100:channel_layouts=stereo,afade=t=in:d=1.5[m];` +
    `[v][m]amix=inputs=2:duration=longest:normalize=0,afade=t=out:st=${(duree - 2.5).toFixed(2)}:d=2.5[a]`,
    '-map', '[a]', '-t', duree.toFixed(2), '-c:a', 'libmp3lame', '-b:a', '96k', fichier]);
  return duree;
}

const motsDores = (j) => new Set((j.or || '').split(/\s+/).map((w) => w.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]/g, '')).filter(Boolean));

async function video(j, d, t, fichier) {
  const { largeur: W, hauteur: H, ips, crf } = cfg.video;
  const c = createCanvas(W, H), ctx = c.getContext('2d');
  const fond = createCanvas(W, H);
  dessinerFond(fond.getContext('2d'), W, H, d, { etoiles: false, filigrane: false });
  const debutVoix = 0.45;
  const dores = motsDores(j);
  const mots = aligner(j.voix, JSON.parse(readFileSync(t.mots, 'utf8'))).map((m) => ({
    ...m, d: m.d + debutVoix, f: m.f + debutVoix,
    dore: dores.has(m.w.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]/g, '')),
  }));
  const st = preparerSousTitres(ctx, mots, W);
  const finVoix = mots[mots.length - 1].f;
  const duree = finVoix + 0.45 + 4.4;
  const v = { fond, etoiles: creerEtoiles(W, H, d, 260), jour: j, etiquette: etiquette(j), ...st, debutVoix, finVoix, duree };
  const p = spawn(FFMPEG, ['-y', '-loglevel', 'error', '-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', `${W}x${H}`, '-r', String(ips), '-i', 'pipe:0',
    '-i', t.mp3, '-stream_loop', '-1', '-i', musiqueDe(j), '-filter_complex',
    `[1:a]adelay=${debutVoix * 1000}:all=1,aformat=sample_rates=44100:channel_layouts=stereo[v];` +
    `[2:a]volume=${cfg.musique.volumeVideo},aformat=sample_rates=44100:channel_layouts=stereo,afade=t=in:d=1.2[m];` +
    `[v][m]amix=inputs=2:duration=longest:normalize=0,afade=t=out:st=${(duree - 2.2).toFixed(2)}:d=2.2[a]`,
    '-map', '0:v', '-map', '[a]', '-t', duree.toFixed(2), '-c:v', 'libx264', '-preset', 'medium', '-crf', String(crf),
    '-pix_fmt', 'yuv420p', '-profile:v', 'high', '-movflags', '+faststart', '-c:a', 'aac', '-b:a', '128k', fichier], { stdio: ['pipe', 'inherit', 'inherit'] });
  const fini = new Promise((ok, ko) => p.on('close', (code) => (code === 0 ? ok() : ko(new Error('ffmpeg a échoué : ' + code)))));
  const total = Math.ceil(duree * ips);
  for (let i = 0; i < total; i++) {
    dessinerImageVideo(ctx, W, H, v, i / ips);
    const img = ctx.getImageData(0, 0, W, H);
    if (!p.stdin.write(Buffer.from(img.data.buffer, img.data.byteOffset, img.data.byteLength))) await new Promise((r) => p.stdin.once('drain', r));
  }
  p.stdin.end();
  await fini;
  return duree;
}

for (const d of aFaire) {
  const { j, genre, bonus } = elements.get(d);
  const dos = path.join(SORTIE, d);
  mkdirSync(dos, { recursive: true });
  const t0 = Date.now();
  carte(j, d, 1080, 1350, path.join(dos, 'carre.jpg'));
  carte(j, d, 1080, 1920, path.join(dos, 'statut.jpg'));
  const dureeAudio = audio(j, voixDuJour[d].audio, path.join(dos, 'audio.mp3'));
  let dureeVideo = null;
  if (!sansVideo) dureeVideo = await video(j, d, voixDuJour[d].video, path.join(dos, 'video.mp4'));
  const fichiers = { carre: { nom: 'carre.jpg' }, statut: { nom: 'statut.jpg' }, audio: { nom: 'audio.mp3', duree: +dureeAudio.toFixed(1) } };
  if (dureeVideo) fichiers.video = { nom: 'video.mp4', duree: +dureeVideo.toFixed(1) };
  for (const f of Object.values(fichiers)) f.octets = octets(path.join(dos, f.nom));
  const pack = {
    date: bonus ? null : d, id: bonus ? j.id : d, version: versionDe(d), voix: genre, theme: j.theme, titre: j.titre, etiquette: etiquette(j),
    jour: j,
    legendes: Object.fromEntries(['facebook', 'instagram', 'telegram', 'tiktok', 'youtube', 'threads', 'statut'].map((r) => [r, legende(j, r)])),
    texteAudio: texteAudio(j),
    fichiers,
    fabrique: new Date().toISOString(),
  };
  writeFileSync(path.join(dos, 'pack.json'), JSON.stringify(pack, null, 1));
  console.log(`✓ ${d} (${j.titre}) en ${((Date.now() - t0) / 1000).toFixed(0)} s`);
}

// Nettoyage des vieux packs (mode fenêtre) puis index
mkdirSync(SORTIE, { recursive: true });
if (opt('fenetre', false)) {
  const limite = ajouterJours(aujourdhui(new Date()), -cfg.garderJoursPasses);
  for (const n of readdirSync(SORTIE)) if (/^\d{4}-\d{2}-\d{2}$/.test(n) && n < limite) rmSync(path.join(SORTIE, n), { recursive: true, force: true });
}
const index = { maj: isoDe(new Date()), fabrique: new Date().toISOString(), jours: {}, bonus: {} };
const resume = (p) => ({ version: p.version, titre: p.titre, octets: Object.values(p.fichiers).reduce((s, f) => s + f.octets, 0) });
for (const n of readdirSync(SORTIE).sort()) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(n)) continue;
  const p = lirePack(n);
  if (p) index.jours[n] = resume(p);
}
if (existsSync(path.join(SORTIE, 'bonus'))) {
  for (const n of readdirSync(path.join(SORTIE, 'bonus')).sort()) {
    const p = lirePack('bonus/' + n);
    if (p) index.bonus[n] = resume(p);
  }
}
writeFileSync(path.join(SORTIE, 'index.json'), JSON.stringify(index, null, 1));
if (!existsSync(path.join(SORTIE, '.nojekyll'))) writeFileSync(path.join(SORTIE, '.nojekyll'), '');
console.log(`Index : ${Object.keys(index.jours).length} pack(s) disponibles.`);
