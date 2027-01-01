// Génère les micro-effets sonores de Cinéma v9 par synthèse (0 droit d'auteur, 100 % reproductible).
// Usage : node usine/sons.mjs  →  marque/sons/{hook,bascule,verdict}.wav
import { writeFileSync, mkdirSync } from 'node:fs';
import path from 'node:path';
import { RACINE } from './chemins.mjs';
import { hasard } from '../src/commun/dessin.js';

const SR = 48000;

function ecrireWavStereo(fichier, L, R) {
  const n = L.length;
  const pcm = Buffer.alloc(n * 4);
  for (let i = 0; i < n; i++) {
    const l = Math.max(-0.98, Math.min(0.98, L[i]));
    const r = Math.max(-0.98, Math.min(0.98, R[i]));
    pcm.writeInt16LE(Math.round(l * 32767), i * 4);
    pcm.writeInt16LE(Math.round(r * 32767), i * 4 + 2);
  }
  const h = Buffer.alloc(44);
  h.write('RIFF', 0); h.writeUInt32LE(36 + pcm.length, 4); h.write('WAVE', 8); h.write('fmt ', 12);
  h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(2, 22); h.writeUInt32LE(SR, 24);
  h.writeUInt32LE(SR * 4, 28); h.writeUInt16LE(4, 32); h.writeUInt16LE(16, 34); h.write('data', 36); h.writeUInt32LE(pcm.length, 40);
  writeFileSync(fichier, Buffer.concat([h, pcm]));
}

// 1) Hook (0,65 s) : impact grave feutré + légère brillance d'attaque pour capter l'attention à 0,0 s
function creerHook() {
  const dur = 0.65;
  const n = Math.round(dur * SR);
  const L = new Float32Array(n), R = new Float32Array(n);
  const rnd = hasard('son-hook-v9');
  let phase = 0, bruitFiltre = 0;
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    const f = 42 + 68 * Math.exp(-t * 15);
    phase += (2 * Math.PI * f) / SR;
    const att = Math.min(1, t / 0.008);
    const sub = Math.sin(phase) * att * Math.exp(-t * 5.2) * 0.55;
    // Souffle très court filtré
    const raw = (rnd() * 2 - 1);
    bruitFiltre = bruitFiltre * 0.86 + raw * 0.14;
    const air = bruitFiltre * Math.min(1, t / 0.04) * Math.exp(-t * 11) * 0.18;
    const v = sub + air;
    L[i] = v;
    R[i] = v * 0.98 + air * 0.08;
  }
  return { L, R };
}

// 2) Bascule (0,55 s) : transition douce + impulsion sèche (changement d'acte ou trait rouge sur le mythe)
function creerBascule() {
  const dur = 0.55;
  const n = Math.round(dur * SR);
  const L = new Float32Array(n), R = new Float32Array(n);
  const rnd = hasard('son-bascule-v9');
  let lp = 0, ph = 0;
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    // Léger whoosh centré sur t = 0.12 s
    const envWhoosh = Math.exp(-Math.pow((t - 0.12) / 0.09, 2));
    const raw = rnd() * 2 - 1;
    lp = lp * 0.9 + raw * 0.1;
    const whoosh = lp * envWhoosh * 0.24;
    // Impulsion grave feutrée à t = 0.08 s
    let coup = 0;
    if (t >= 0.08) {
      const u = t - 0.08;
      const f = 58 + 72 * Math.exp(-u * 26);
      ph += (2 * Math.PI * f) / SR;
      coup = Math.sin(ph) * Math.min(1, u / 0.005) * Math.exp(-u * 10) * 0.42;
    }
    L[i] = coup + whoosh * 0.9;
    R[i] = coup + whoosh * 1.1;
  }
  return { L, R };
}

// 3) Verdict (1,25 s) : accord doré cristallin chaleureux à l'ouverture de la carte finale
function creerVerdict() {
  const dur = 1.25;
  const n = Math.round(dur * SR);
  const L = new Float32Array(n), R = new Float32Array(n);
  const notes = [
    { f: 293.66, pan: 0.4, amp: 0.24, delai: 0.0 },   // Ré4
    { f: 440.0, pan: 0.6, amp: 0.20, delai: 0.035 },  // La4
    { f: 587.33, pan: 0.45, amp: 0.14, delai: 0.07 }, // Ré5
    { f: 739.99, pan: 0.58, amp: 0.09, delai: 0.11 }, // Fa#5
  ];
  for (const note of notes) {
    const gL = Math.cos((note.pan * Math.PI) / 2);
    const gR = Math.sin((note.pan * Math.PI) / 2);
    const s0 = Math.round(note.delai * SR);
    for (let i = s0; i < n; i++) {
      const u = (i - s0) / SR;
      const env = Math.min(1, u / 0.025) * Math.exp(-u * 2.6);
      const w = 2 * Math.PI * note.f * u;
      const v = (Math.sin(w) + 0.22 * Math.sin(2 * w) * Math.exp(-u * 4.5) + 0.06 * Math.sin(3 * w) * Math.exp(-u * 7)) * env * note.amp;
      L[i] += v * gL;
      R[i] += v * gR;
    }
  }
  return { L, R };
}

const dos = path.join(RACINE, 'marque', 'sons');
mkdirSync(dos, { recursive: true });
for (const [nom, gen] of [['hook', creerHook], ['bascule', creerBascule], ['verdict', creerVerdict]]) {
  const { L, R } = gen();
  ecrireWavStereo(path.join(dos, `${nom}.wav`), L, R);
  console.log(`✓ marque/sons/${nom}.wav`);
}
