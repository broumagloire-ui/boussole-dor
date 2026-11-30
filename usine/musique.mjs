// Compose les musiques de fond de Boussole d'Or par synthèse (aucun droit d'auteur : tout est calculé ici).
// Usage : node usine/musique.mjs   → marque/musique/{aube,elan,recueil}.m4a
import { writeFileSync, mkdirSync, unlinkSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { RACINE, FFMPEG } from './chemins.mjs';
import { hasard } from '../src/commun/dessin.js';

const SR = 44100;
const freq = (midi) => 440 * Math.pow(2, (midi - 69) / 12);

// Table d'onde douce (fondamentale + harmoniques faibles) pour aller vite
const TAB = 8192;
const ONDE = new Float32Array(TAB);
for (let i = 0; i < TAB; i++) {
  const p = (i / TAB) * Math.PI * 2;
  ONDE[i] = Math.sin(p) + 0.22 * Math.sin(2 * p) + 0.07 * Math.sin(3 * p) + 0.03 * Math.sin(4 * p);
}

function pad(L, R, accords, dureeAccord, duree, amp, rnd) {
  const N = L.length;
  const nb = Math.ceil(duree / dureeAccord) + 1;
  for (let k = 0; k < nb; k++) {
    const accord = accords[k % accords.length];
    const t0 = k * dureeAccord, t1 = t0 + dureeAccord;
    const att = Math.min(2.5, dureeAccord * 0.35), rel = 3.5;
    for (const midi of accord) {
      for (const [cents, pan] of [[-7, 0.25], [0, 0.5], [7, 0.75]]) {
        const f = freq(midi) * Math.pow(2, cents / 1200);
        const inc = (f / SR) * TAB;
        let ph = rnd() * TAB;
        const a = (amp / accord.length) * (midi < 48 ? 0.7 : 1);
        const gL = Math.cos(pan * Math.PI / 2), gR = Math.sin(pan * Math.PI / 2);
        const s0 = Math.max(0, Math.round(t0 * SR)), s1 = Math.min(N, Math.round((t1 + rel) * SR));
        for (let s = s0; s < s1; s++) {
          const t = s / SR - t0;
          let env = t < att ? Math.sin((t / att) * Math.PI / 2) ** 2 : 1;
          if (s / SR > t1) env *= Math.exp(-(s / SR - t1) * 1.6);
          const v = ONDE[ph | 0] * env * a;
          L[s] += v * gL; R[s] += v * gR;
          ph += inc; if (ph >= TAB) ph -= TAB;
        }
      }
    }
  }
}

function cloches(L, R, accords, dureeAccord, duree, pas, amp, rnd, silence = 0.25) {
  const N = L.length;
  let i = 0;
  for (let t = 0.5; t < duree - 1; t += pas, i++) {
    if (rnd() < silence) continue;
    const accord = accords[Math.floor(t / dureeAccord) % accords.length];
    const hauts = accord.filter((m) => m >= 55);
    const notes = [...hauts, ...hauts.map((m) => m + 12)];
    const motif = [0, 1, 2, 3, 4, 3, 2, 1];
    const midi = notes[motif[i % motif.length] % notes.length];
    const f = freq(midi), vel = amp * (0.6 + 0.4 * rnd());
    const pan = i % 2 ? 0.35 : 0.65;
    const gL = Math.cos(pan * Math.PI / 2), gR = Math.sin(pan * Math.PI / 2);
    const s0 = Math.round(t * SR), s1 = Math.min(N, s0 + SR * 3);
    for (let s = s0; s < s1; s++) {
      const u = (s - s0) / SR;
      const w = 2 * Math.PI * f * u;
      const v = (Math.sin(w) * Math.exp(-u * 2.2) + 0.3 * Math.sin(2 * w) * Math.exp(-u * 5) + 0.08 * Math.sin(3.01 * w) * Math.exp(-u * 8))
        * Math.min(1, u * 400) * vel;
      L[s] += v * gL; R[s] += v * gR;
    }
  }
}

function basse(L, R, accords, dureeAccord, duree, amp) {
  for (let k = 0; k * dureeAccord < duree; k++) {
    const f = freq(Math.min(...accords[k % accords.length]) - 12);
    const t0 = k * dureeAccord;
    const s0 = Math.round(t0 * SR), s1 = Math.min(L.length, Math.round((t0 + dureeAccord + 1) * SR));
    for (let s = s0; s < s1; s++) {
      const u = s / SR - t0;
      const env = Math.min(1, u / 1.2) * (u > dureeAccord ? Math.exp(-(u - dureeAccord) * 4) : 1);
      const v = Math.sin(2 * Math.PI * f * u) * env * amp;
      L[s] += v; R[s] += v;
    }
  }
}

function pulsation(L, R, duree, pas, amp) {
  for (let t = 0; t < duree; t += pas) {
    const s0 = Math.round(t * SR);
    for (let s = s0; s < Math.min(L.length, s0 + SR * 0.3); s++) {
      const u = (s - s0) / SR;
      const f = 45 + 50 * Math.exp(-u * 30);
      const v = Math.sin(2 * Math.PI * f * u) * Math.exp(-u * 14) * amp;
      L[s] += v; R[s] += v;
    }
  }
}

// Filtre passe-bas simple (adoucit le son)
function passeBas(buf, fc) {
  const a = 1 - Math.exp((-2 * Math.PI * fc) / SR);
  let y = 0;
  for (let i = 0; i < buf.length; i++) { y += a * (buf[i] - y); buf[i] = y; }
}

// Réverbération (peignes + passe-tout, façon Freeverb)
function reverb(buf, decalage, mouille, piece = 0.84) {
  const combs = [1557, 1617, 1491, 1422].map((d) => ({ b: new Float32Array(d + decalage), i: 0, f: 0 }));
  const aps = [556, 441].map((d) => ({ b: new Float32Array(d + decalage), i: 0 }));
  const out = new Float32Array(buf.length);
  for (let n = 0; n < buf.length; n++) {
    let s = 0;
    for (const c of combs) {
      const y = c.b[c.i];
      c.f = y * 0.75 + c.f * 0.25;
      c.b[c.i] = buf[n] * 0.5 + c.f * piece;
      c.i = (c.i + 1) % c.b.length;
      s += y;
    }
    for (const a of aps) {
      const y = a.b[a.i];
      a.b[a.i] = s + y * 0.5;
      a.i = (a.i + 1) % a.b.length;
      s = y - s * 0.5;
    }
    out[n] = buf[n] * (1 - mouille) + s * 0.25 * mouille;
  }
  return out;
}

function wav(L, R) {
  const N = L.length, b = Buffer.alloc(44 + N * 4);
  b.write('RIFF', 0); b.writeUInt32LE(36 + N * 4, 4); b.write('WAVE', 8); b.write('fmt ', 12);
  b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(2, 22); b.writeUInt32LE(SR, 24);
  b.writeUInt32LE(SR * 4, 28); b.writeUInt16LE(4, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(N * 4, 40);
  for (let i = 0; i < N; i++) {
    b.writeInt16LE(Math.round(Math.max(-1, Math.min(1, L[i])) * 32767), 44 + i * 4);
    b.writeInt16LE(Math.round(Math.max(-1, Math.min(1, R[i])) * 32767), 46 + i * 4);
  }
  return b;
}

const MORCEAUX = {
  // Calme et lumineux (ré majeur) : la plupart des jours
  aube: { accords: [[50, 57, 61, 64, 66], [47, 54, 57, 62, 64], [43, 50, 54, 59, 62], [45, 52, 57, 62, 64]], dureeAccord: 8, pas: 0.5, cloche: 0.16, coupure: 1900, mouille: 0.35 },
  // Élan (sol majeur, pulsation douce) : lundi « Démarre fort », business
  elan: { accords: [[43, 50, 57, 59, 62], [40, 47, 55, 59, 62], [48, 55, 59, 62, 64], [50, 57, 62, 66, 69]], dureeAccord: 6, pas: 0.375, cloche: 0.15, coupure: 2400, mouille: 0.28, pulsation: 0.75 },
  // Recueillement (fa majeur, lent) : dimanche « Foi & gratitude »
  recueil: { accords: [[41, 48, 57, 60, 64], [38, 45, 53, 57, 60], [46, 53, 57, 62, 65], [48, 55, 60, 64, 67]], dureeAccord: 10, pas: 1.0, cloche: 0.13, coupure: 1500, mouille: 0.45 },
};

const duree = 96;
const dossier = path.join(RACINE, 'marque', 'musique');
mkdirSync(dossier, { recursive: true });
for (const [nom, m] of Object.entries(MORCEAUX)) {
  const rnd = hasard('musique-' + nom);
  const N = duree * SR;
  let L = new Float32Array(N), R = new Float32Array(N);
  pad(L, R, m.accords, m.dureeAccord, duree, 0.5, rnd);
  passeBas(L, m.coupure); passeBas(R, m.coupure);
  basse(L, R, m.accords, m.dureeAccord, duree, 0.12);
  cloches(L, R, m.accords, m.dureeAccord, duree, m.pas, m.cloche, rnd);
  if (m.pulsation) pulsation(L, R, duree, m.pulsation, 0.22);
  L = reverb(L, 0, m.mouille); R = reverb(R, 23, m.mouille);
  let pic = 0;
  for (let i = 0; i < N; i++) { L[i] = Math.tanh(L[i] * 1.2); R[i] = Math.tanh(R[i] * 1.2); pic = Math.max(pic, Math.abs(L[i]), Math.abs(R[i])); }
  const g = 0.89 / pic;
  for (let i = 0; i < N; i++) {
    const f = Math.min(1, i / (SR * 0.5)) * Math.min(1, (N - i) / (SR * 3));
    L[i] *= g * f; R[i] *= g * f;
  }
  const tmp = path.join(dossier, nom + '.wav');
  writeFileSync(tmp, wav(L, R));
  execFileSync(FFMPEG, ['-y', '-loglevel', 'error', '-i', tmp, '-c:a', 'aac', '-b:a', '160k', path.join(dossier, nom + '.m4a')]);
  unlinkSync(tmp);
  console.log('Musique : ' + nom + '.m4a');
}
