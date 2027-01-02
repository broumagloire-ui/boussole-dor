// L'usine Boussole d'Or : fabrique le pack de chaque jour (images, voix, audio, vidéo, textes) dans packs/<date>/.
// Usage :
//   node usine/fabriquer.mjs --du 2026-12-01 --au 2026-12-07
//   node usine/fabriquer.mjs --fenetre          (de J-3 à J+30 et nettoyage des vieux packs : utilisé chaque nuit ;
//                                                durées dans config.json : garderJoursPasses, joursAvance)
// Options : --sortie <dossier> (défaut : packs), --bonus (fabrique aussi les contenus bonus), --sans-video,
//           --forcer (refait même si rien n'a changé)
import { readFileSync, writeFileSync, mkdirSync, existsSync, readdirSync, rmSync, statSync } from 'node:fs';
import { execFileSync, spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import path from 'node:path';
import { RACINE, FFMPEG, PYTHON } from './chemins.mjs';
import { createCanvas, loadImage } from './toile.mjs';
import { chargerBanque, chargerBonus } from './banque.mjs';
import { aligner } from './aligner.mjs';
import { dessinerCarte, dessinerFond, creerEtoiles, preparerSousTitres, dessinerImageVideo, slidesCarrousel, dessinerSlideCarrousel } from '../src/commun/dessin.js';
import { ambianceDe } from '../src/commun/marque.js';
import { etiquette, legende, texteAudio, ajouterJours, aujourdhui, isoDe } from '../src/commun/calendrier.js';
import { TROUPE, voixDuJour, voixDeSecours, segmentsVideo, segmentsAudio, libelleVoix } from '../src/commun/voix.js';

// Augmenter ce numéro quand le dessin ou le montage change : tous les packs seront refaits.
const VERSION_RENDU = 9;

const args = process.argv.slice(2);
const opt = (n, def) => {
  const i = args.indexOf('--' + n);
  if (i < 0) return def;
  return args[i + 1] && !args[i + 1].startsWith('--') ? args[i + 1] : true;
};
const cfg = JSON.parse(readFileSync(path.join(RACINE, 'usine', 'config.json'), 'utf8'));
const LANGUE = String(opt('langue', 'fr')).toLowerCase();
const SORTIE = path.resolve(RACINE, opt('sortie', LANGUE === 'fr' ? 'packs' : `packs-${LANGUE}`));
const CACHE = path.join(RACINE, 'voix-cache');
const sansVideo = opt('sans-video', false);
const forcer = opt('forcer', false);
const sha = (s) => createHash('sha1').update(s).digest('hex');

const banque = chargerBanque(LANGUE);
let dates = [];
if (opt('fenetre', false)) {
  const auj = aujourdhui(new Date());
  for (let k = -cfg.garderJoursPasses; k <= (cfg.joursAvance ?? 7); k++) dates.push(ajouterJours(auj, k));
} else {
  const du = opt('du', aujourdhui()), au = opt('au', du);
  for (let d = du; d <= au; d = ajouterJours(d, 1)) dates.push(d);
}
const manquantes = dates.filter((d) => !banque.has(d));
if (manquantes.length) console.warn(`⚠ Pas de contenu (${LANGUE}) pour : ${manquantes.join(', ')}`);
dates = dates.filter((d) => banque.has(d));

// Éléments à fabriquer (clé = sous-dossier de sortie) : les jours, plus les bonus avec --bonus
const elements = new Map(dates.map((d) => [d, { j: banque.get(d), v: voixDuJour(d) }]));
if (opt('bonus', false)) chargerBonus(LANGUE).forEach((b, i) => elements.set('bonus/' + b.id, { j: b, v: voixDuJour('bonus', i), bonus: true }));
const versionDe = (k) => {
  const { j, v } = elements.get(k);
  // (v.duo ? 'duo' : 'solo') : même empreinte qu'avant pour les packs en duo déjà fabriqués
  return sha(JSON.stringify([j, v, TROUPE[v.a], TROUPE[v.b], v.duo ? 'duo' : 'solo', cfg.musique, cfg.video, VERSION_RENDU, !!sansVideo])).slice(0, 12);
};
const lirePack = (k) => { try { return JSON.parse(readFileSync(path.join(SORTIE, k, 'pack.json'), 'utf8')); } catch { return null; } };
const avecGemini = Object.values(TROUPE).some((v) => v.moteur === 'gemini');
const cleGemini = !!(process.env.GEMINI_API_KEY || existsSync(path.join(RACINE, 'secrets', 'gemini.txt')));
// À refaire : contenu ou réglages changés, ou pack « provisoire » (voix de secours) quand Gemini est disponible
const aFaire = [...elements.keys()].filter((k) => {
  const p = lirePack(k);
  return forcer || p?.version !== versionDe(k) || (p?.provisoire && avecGemini && cleGemini);
});
console.log(`Usine : ${elements.size} élément(s) demandés, ${aFaire.length} à fabriquer → ${SORTIE}`);

// 1) Voix : chaque morceau (accroche, message, chute…) est enregistré à part avec sa voix ; le cache évite de refaire
mkdirSync(CACHE, { recursive: true });
const tacheDe = (id, texte, styleOverride = '') => {
  const v = TROUPE[id];
  if (v.moteur === 'gemini') {
    const style = styleOverride || v.style;
    const h = sha(['gemini', v.modele, v.nom, style, texte].join('|')).slice(0, 16);
    return { moteur: 'gemini', texte, voix: v.nom, modele: v.modele, style, audio: path.join(CACHE, 'g-' + h + '.wav'), mots: path.join(CACHE, 'g-' + h + '.json') };
  }
  const h = sha([v.nom, v.vitesse, v.hauteur, texte].join('|')).slice(0, 16);
  return { moteur: 'edge', texte, voix: v.nom, vitesse: v.vitesse, hauteur: v.hauteur, audio: path.join(CACHE, h + '.mp3'), mp3: path.join(CACHE, h + '.mp3'), mots: path.join(CACHE, h + '.json') };
};
const lancer = (script, liste, nom) => {
  if (!liste.length) return 0;
  const f = path.join(CACHE, `_taches-${nom}.json`);
  writeFileSync(f, JSON.stringify(liste));
  try { execFileSync(PYTHON, ['-I', path.join(RACINE, 'usine', script), f], { stdio: 'inherit', env: { ...process.env, FFMPEG, PYTHONIOENCODING: 'utf-8' } }); return 0; } catch (e) { return e.status || 1; }
};
const morceaux = {};
for (const d of aFaire) {
  const { j, v } = elements.get(d);
  morceaux[d] = {
    video: segmentsVideo(j, v).map((s) => ({ ...s, t: tacheDe(s.voix, s.texte, s.style) })),
    audio: segmentsAudio(j, v).map((s) => ({ ...s, t: tacheDe(s.voix, s.texte) })),
  };
}
const tous = () => Object.values(morceaux).flatMap((m) => [...m.video, ...m.audio]);
const uniques = (moteur) => [...new Map(tous().filter((s) => s.t.moteur === moteur).map((s) => [s.t.audio, s.t])).values()];
if (lancer('voix.py', uniques('edge'), 'edge')) throw new Error('Voix Microsoft : échec');
lancer('voix_gemini.py', uniques('gemini'), 'gemini');
// Voix Gemini manquantes (quota du jour, pas de clé) : voix de secours, pack marqué provisoire (refait plus tard)
let secours = 0;
const voixSecours = new Set();
for (const [d, m] of Object.entries(morceaux)) {
  for (const s of [...m.video, ...m.audio]) {
    if (s.t.moteur === 'gemini' && !(existsSync(s.t.audio) && existsSync(s.t.mots))) {
      const id = voixDeSecours(s.voix); // une voix de femme est remplacée par une femme, un homme par un homme
      s.t = tacheDe(id, s.texte);
      voixSecours.add(TROUPE[id].libelle);
      elements.get(d).provisoire = true;
      secours++;
    }
  }
}
if (secours) {
  console.log(`⚠ ${secours} morceau(x) avec une voix de secours (${[...voixSecours].join(', ')})`);
  if (lancer('voix.py', uniques('edge'), 'edge')) throw new Error('Voix Microsoft : échec');
}

// Met les morceaux bout à bout (petite respiration entre deux voix) : un seul fichier WAV + le moment de chaque mot
const TAUX = 24000;
function wavMono(pcm) {
  const h = Buffer.alloc(44);
  h.write('RIFF', 0); h.writeUInt32LE(36 + pcm.length, 4); h.write('WAVE', 8); h.write('fmt ', 12);
  h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(1, 22); h.writeUInt32LE(TAUX, 24);
  h.writeUInt32LE(TAUX * 2, 28); h.writeUInt16LE(2, 32); h.writeUInt16LE(16, 34); h.write('data', 36); h.writeUInt32LE(pcm.length, 40);
  return Buffer.concat([h, pcm]);
}
// Met toutes les voix au même volume (évite les sauts de son entre deux moteurs)
function egaliser(pcm, cible = 0.1) {
  const n = pcm.length / 2;
  let somme = 0;
  for (let i = 0; i < n; i++) { const x = pcm.readInt16LE(i * 2) / 32768; somme += x * x; }
  const rms = Math.sqrt(somme / Math.max(1, n));
  if (rms < 1e-4) return pcm;
  const g = cible / rms;
  const res = Buffer.alloc(pcm.length);
  for (let i = 0; i < n; i++) {
    let x = (pcm.readInt16LE(i * 2) / 32768) * g;
    if (x > 0.95) x = 0.95 + Math.tanh((x - 0.95) * 4) * 0.04; else if (x < -0.95) x = -0.95 + Math.tanh((x + 0.95) * 4) * 0.04;
    res.writeInt16LE(Math.round(x * 32767), i * 2);
  }
  return res;
}

function assembler(segs) {
  const wav = path.join(CACHE, `assemblage-${sha(segs.map((s) => s.t.audio).join('|') + '|v2').slice(0, 16)}.wav`);
  const parts = [], mots = [];
  let t = 0, avant = null, finAccroche = 0;
  segs.forEach((s, i) => {
    if (avant !== null) {
      const pause = avant !== s.voix ? 0.22 : 0.14;
      parts.push(Buffer.alloc(Math.round(pause * TAUX) * 2));
      t += pause;
    }
    const pcm = egaliser(execFileSync(FFMPEG, ['-loglevel', 'error', '-i', s.t.audio, '-f', 's16le', '-ac', '1', '-ar', String(TAUX), '-'], { maxBuffer: 1 << 28 }));
    for (const m of aligner(s.texte, JSON.parse(readFileSync(s.t.mots, 'utf8')))) mots.push({ ...m, d: m.d + t, f: m.f + t, voix: s.voix });
    parts.push(pcm);
    t += pcm.length / 2 / TAUX;
    if (i === 0 && segs.length > 1) finAccroche = t;
    avant = s.voix;
  });
  if (!existsSync(wav)) writeFileSync(wav, wavMono(Buffer.concat(parts)));
  return { wav, mots, duree: t, finAccroche };
}

// Décors Cinéma 9:16 par série (marque/decors/*.jpg)
const decorsCache = new Map();
function fichierDecor(j) {
  const et = (j.etiquette || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  if (et.includes('loi de la terre')) return 'loi_terre.jpg';
  if (et.includes('ce mot ne veut pas dire')) return 'sens_mots.jpg';
  if (et.includes('ecrit vs invente')) return 'ecrit_invente.jpg';
  if (et.includes('6 filtres')) return 'six_filtres.jpg';
  if (et.includes('fondations') || et.includes('nouvel an')) return 'fondations.jpg';
  if (j.theme === 'business') return 'loi_terre.jpg';
  if (j.theme === 'sagesse') return 'sens_mots.jpg';
  if (j.theme === 'demarrer') return 'six_filtres.jpg';
  if (j.theme === 'foi') return 'fondations.jpg';
  return null;
}
async function chargerImageDecor(nom) {
  if (!nom) return null;
  if (decorsCache.has(nom)) return decorsCache.get(nom);
  const chemin = path.join(RACINE, 'marque', 'decors', nom);
  const img = existsSync(chemin) ? await loadImage(chemin) : null;
  decorsCache.set(nom, img);
  return img;
}
async function chargerDecor(j) {
  return chargerImageDecor(fichierDecor(j));
}
async function chargerDecors(j) {
  if (Array.isArray(j.decors) && j.decors.length) {
    const imgs = [];
    for (const nom of j.decors) {
      const img = await chargerImageDecor(nom);
      if (img) imgs.push(img);
    }
    if (imgs.length) return imgs;
  }
  const unique = await chargerDecor(j);
  return unique ? [unique] : [];
}

const musiqueDe = (j) => path.join(RACINE, 'marque', 'musique', (cfg.musique.parTheme[j.theme] || cfg.musique.defaut) + '.m4a');
const ff = (a) => execFileSync(FFMPEG, ['-y', '-loglevel', 'error', ...a], { stdio: ['ignore', 'inherit', 'inherit'] });
const octets = (p) => statSync(p).size;

function carte(j, d, W, H, fichier, decor = null) {
  const c = createCanvas(W, H);
  dessinerCarte(c.getContext('2d'), W, H, j, { etiquette: etiquette(j), decor });
  writeFileSync(fichier, c.encodeSync('jpeg', 90));
}

function audio(j, voix, fichier) {
  const duree = 1.2 + voix.duree + 3.2;
  ff(['-i', voix.wav, '-stream_loop', '-1', '-i', musiqueDe(j), '-filter_complex',
    `[0:a]adelay=1200:all=1,aformat=sample_rates=44100:channel_layouts=stereo[v];` +
    `[1:a]volume=${cfg.musique.volumeAudio},aformat=sample_rates=44100:channel_layouts=stereo,afade=t=in:d=1.5[m];` +
    `[v][m]amix=inputs=2:duration=longest:normalize=0,afade=t=out:st=${(duree - 2.5).toFixed(2)}:d=2.5[a]`,
    '-map', '[a]', '-t', duree.toFixed(2), '-c:a', 'libmp3lame', '-b:a', '96k', fichier]);
  return duree;
}

const MOTS_VIDES = new Set(['le', 'la', 'les', 'l', 'de', 'du', 'des', 'd', 'un', 'une', 'et', 'ou', 'en', 'a', 'au', 'aux', 'ce', 'cet', 'cette', 'ces', 'qui', 'que', 'qu', 'il', 'ils', 'elle', 'elles', 'sa', 'son', 'ses', 'ne', 'pas', 'plus', 'par', 'pour', 'sur', 'dans', 'avec', 'est', 'sont', 'ont', 'mais', 'si', 'tout', 'tous', 'mon', 'ma', 'mes', 'ton', 'ta', 'tes', 'lui', 'leur', 'te', 'me', 'se', 'y', 'c', 'n', 's', 'on']);
const normaliserMot = (w) => String(w).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]/g, '');
const motsDores = (j) => {
  const source = Array.isArray(j.motsOr) && j.motsOr.length ? j.motsOr : (j.or || '').split(/\s+/);
  return new Set(source.map(normaliserMot).filter((m) => m.length >= 3 && !MOTS_VIDES.has(m)));
};

async function chargerScenes(j) {
  if (!Array.isArray(j.scenes) || !j.scenes.length) return [];
  const res = [];
  for (const s of j.scenes) {
    const decor = await chargerImageDecor(s.decor);
    if (decor) res.push({ decor, mot: s.mot || null, source: s.source || null, debut: typeof s.debut === 'number' ? s.debut : null });
  }
  return res;
}

function resoudreScenes(scenesBrutes, mots, duree) {
  if (!Array.isArray(scenesBrutes) || !scenesBrutes.length) return [];
  const res = [];
  let cursor = 0;
  scenesBrutes.forEach((s, i) => {
    let debut = i === 0 ? 0 : s.debut;
    if (debut === null || debut === undefined) {
      if (s.mot) {
        const cible = normaliserMot(s.mot);
        const found = mots.findIndex((m, idx) => idx >= cursor && normaliserMot(m.w) === cible);
        if (found >= 0) {
          debut = mots[found].d;
          cursor = found + 1;
        }
      }
      if (debut === null || debut === undefined) {
        debut = (duree * i) / scenesBrutes.length;
      }
    }
    res.push({ decor: s.decor, debut, source: s.source || null });
  });
  return res.sort((a, b) => a.debut - b.debut);
}

const SON = (nom) => {
  const f = path.join(RACINE, 'marque', 'sons', `${nom}.wav`);
  return existsSync(f) ? f : null;
};
const BROLL = (nom) => {
  if (!nom) return null;
  const f = path.join(RACINE, 'marque', 'broll', nom);
  return existsSync(f) ? f : null;
};

async function video(j, d, voix, fichier, decors = []) {
  const listeDecors = (Array.isArray(decors) ? decors : [decors]).filter(Boolean);
  const decor = listeDecors[0] || null;
  const broll = BROLL(j.broll);
  const { largeur: W, hauteur: H, ips, crf } = cfg.video;
  const c = createCanvas(W, H), ctx = c.getContext('2d');
  const fond = createCanvas(W, H);
  dessinerFond(fond.getContext('2d'), W, H, d, { etoiles: false, filigrane: false, ambiance: ambianceDe(j) });
  const debutVoix = 0.08;
  const finAccroche = voix.finAccroche ? debutVoix + voix.finAccroche : debutVoix + Math.min(7, Math.max(3.2, voix.duree * 0.22));
  const dores = motsDores(j);
  const mots = voix.mots.map((m) => ({
    ...m, d: m.d + debutVoix, f: m.f + debutVoix,
    dore: dores.has(normaliserMot(m.w)),
  }));
  const st = preparerSousTitres(ctx, mots, W);
  const finVoix = mots[mots.length - 1].f;
  const outro = finVoix + 0.4;
  const duree = outro + 4.2;
  const scenes = resoudreScenes(await chargerScenes(j), mots, duree);
  const v = {
    fond, decor, decors: listeDecors, scenes, transparent: Boolean(broll),
    etoiles: creerEtoiles(W, H, d, broll || decor ? 95 : 220),
    jour: j, etiquette: etiquette(j), ...st, debutVoix, finAccroche, finVoix, duree,
  };

  // Entrées ffmpeg : [0] flux RGBA Canvas, [1] voix, [2] musique, puis B-roll éventuel + effets sonores
  const inputs = [
    '-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', `${W}x${H}`, '-r', String(ips), '-i', 'pipe:0',
    '-i', voix.wav,
    '-stream_loop', '-1', '-i', musiqueDe(j),
  ];
  let idxIn = 3;
  let idxBroll = null;
  if (broll) {
    inputs.push('-stream_loop', '-1', '-i', broll);
    idxBroll = idxIn++;
  }

  // Effets sonores discrets (hook à 0s, bascule à finAccroche + trait rouge, verdict à l'outro)
  const cues = [];
  const fHook = SON('hook');
  const fBascule = SON('bascule');
  const fVerdict = SON('verdict');
  if (fHook) cues.push({ fichier: fHook, ms: 0, vol: 0.28 });
  if (fBascule && finAccroche > 1 && finAccroche < finVoix - 1) cues.push({ fichier: fBascule, ms: Math.round(finAccroche * 1000), vol: 0.24 });
  if (fVerdict) cues.push({ fichier: fVerdict, ms: Math.round((outro + 0.2) * 1000), vol: 0.26 });
  if (fBascule && j.mythe && j.verdict) cues.push({ fichier: fBascule, ms: Math.round((outro + 0.52) * 1000), vol: 0.2 });

  const sfxInputs = [];
  for (const cue of cues) {
    inputs.push('-i', cue.fichier);
    sfxInputs.push({ idx: idxIn++, ms: cue.ms, vol: cue.vol });
  }

  const filtres = [];
  let mapVideo = '0:v';
  if (idxBroll !== null) {
    filtres.push(
      `[${idxBroll}:v]scale=${W}:${H}:force_original_aspect_ratio=increase,crop=${W}:${H},fps=${ips},format=rgba[bg]`,
      `[bg][0:v]overlay=0:0:shortest=1,format=yuv420p[vout]`,
    );
    mapVideo = '[vout]';
  }

  const mixLabels = ['[v]', '[m]'];
  filtres.push(
    `[1:a]adelay=${Math.round(debutVoix * 1000)}:all=1,aformat=sample_rates=48000:channel_layouts=stereo[v]`,
    `[2:a]volume=${cfg.musique.volumeVideo},aformat=sample_rates=48000:channel_layouts=stereo,afade=t=in:d=0.9[m]`,
  );
  sfxInputs.forEach((s, i) => {
    const lbl = `[s${i}]`;
    filtres.push(`[${s.idx}:a]adelay=${s.ms}:all=1,volume=${s.vol},aformat=sample_rates=48000:channel_layouts=stereo${lbl}`);
    mixLabels.push(lbl);
  });
  filtres.push(
    `${mixLabels.join('')}amix=inputs=${mixLabels.length}:duration=longest:normalize=0,` +
    `afade=t=out:st=${(duree - 1.8).toFixed(2)}:d=1.8,` +
    `loudnorm=I=-14:TP=-1.5:LRA=11[a]`,
  );

  const p = spawn(FFMPEG, [
    '-y', '-loglevel', 'error', ...inputs,
    '-filter_complex', filtres.join(';'),
    '-map', mapVideo, '-map', '[a]', '-t', duree.toFixed(2),
    '-c:v', 'libx264', '-preset', 'medium', '-crf', String(crf),
    '-pix_fmt', 'yuv420p', '-profile:v', 'high', '-movflags', '+faststart',
    '-c:a', 'aac', '-ar', '48000', '-b:a', '192k', fichier,
  ], { stdio: ['pipe', 'inherit', 'inherit'] });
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

function carrousel(j, dos, decors = []) {
  const slides = slidesCarrousel(j);
  const et = etiquette(j);
  return slides.map((slide, i) => {
    const nom = `carrousel-${i + 1}.jpg`;
    const fichier = path.join(dos, nom);
    const c = createCanvas(1080, 1350);
    const decor = decors.length ? decors[i % decors.length] : null;
    dessinerSlideCarrousel(c.getContext('2d'), 1080, 1350, j, slide, { index: i, total: slides.length, etiquette: et, decor });
    writeFileSync(fichier, c.encodeSync('jpeg', 90));
    return { nom, octets: octets(fichier) };
  });
}

for (const d of aFaire) {
  const { j, v, bonus } = elements.get(d);
  const dos = path.join(SORTIE, d);
  mkdirSync(dos, { recursive: true });
  const t0 = Date.now();
  const decors = await chargerDecors(j);
  const decor = decors[0] || null;
  carte(j, d, 1080, 1350, path.join(dos, 'carre.jpg'), decor);
  carte(j, d, 1080, 1920, path.join(dos, 'statut.jpg'), decor);
  const slides = carrousel(j, dos, decors);
  const dureeAudio = audio(j, assembler(morceaux[d].audio), path.join(dos, 'audio.mp3'));
  let dureeVideo = null;
  if (!sansVideo) dureeVideo = await video(j, d, assembler(morceaux[d].video), path.join(dos, 'video.mp4'), decors);
  const fichiers = { carre: { nom: 'carre.jpg' }, statut: { nom: 'statut.jpg' }, audio: { nom: 'audio.mp3', duree: +dureeAudio.toFixed(1) } };
  if (dureeVideo) fichiers.video = { nom: 'video.mp4', duree: +dureeVideo.toFixed(1) };
  for (const f of Object.values(fichiers)) f.octets = octets(path.join(dos, f.nom));
  const pack = {
    date: bonus ? null : d, id: bonus ? j.id : d, version: versionDe(d), theme: j.theme, titre: j.titre, etiquette: etiquette(j),
    voix: { mode: v.duo ? 'duo' : 'solo', principale: TROUPE[v.a].libelle, seconde: v.duo ? TROUPE[v.b].libelle : null, libelle: libelleVoix(v) },
    provisoire: !!elements.get(d).provisoire,
    jour: j,
    legendes: Object.fromEntries(['facebook', 'instagram', 'telegram', 'tiktok', 'youtube', 'threads', 'statut'].map((r) => [r, legende(j, r)])),
    texteAudio: texteAudio(j),
    fichiers,
    carrousel: slides,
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
