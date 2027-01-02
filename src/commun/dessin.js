// Dessins de la marque Boussole d'Or : emblème, fond étoilé, cartes (4:5 et 9:16), images de la vidéo.
// Utilise seulement l'API Canvas 2D : même rendu dans l'appli (navigateur) et dans l'usine (@napi-rs/canvas).
import { COULEURS as C, POLICES as P, MARQUE, AMBIANCES, ambianceDe } from './marque.js';
import { infoSerie } from './calendrier.js';

const TAU = Math.PI * 2;
const borne = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const douce = (x) => 1 - Math.pow(1 - borne(x), 3); // ease-out
export const police = (taille, famille = P.texte, poids = 600, style = 'normal') =>
  `${poids} ${Math.max(1, Math.round(taille))}px "${famille}${style === 'italic' ? ' Italic' : ''}"`;

// ——— Hasard reproductible (même graine = mêmes étoiles partout)
export function hasard(graine) {
  let a = 2166136261;
  for (const c of String(graine)) { a ^= c.codePointAt(0); a = Math.imul(a, 16777619); }
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ——— Emblème : rose des vents dorée dans un double anneau, le Nord plus long (le cap)
export function dessinerEmbleme(ctx, x, y, r, { alpha = 1, rotation = 0, centre = C.nuit, anneau = true } = {}) {
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.translate(x, y);
  ctx.rotate(rotation);
  const grad = ctx.createLinearGradient(-r, -r, r, r);
  grad.addColorStop(0, C.orVif);
  grad.addColorStop(0.45, C.or);
  grad.addColorStop(1, C.orFonce);
  if (anneau) {
    ctx.strokeStyle = grad;
    ctx.lineWidth = r * 0.06;
    ctx.beginPath(); ctx.arc(0, 0, r * 0.96, 0, TAU); ctx.stroke();
    ctx.lineWidth = r * 0.022;
    ctx.beginPath(); ctx.arc(0, 0, r * 0.82, 0, TAU); ctx.stroke();
    ctx.lineCap = 'round';
    for (let i = 0; i < 32; i++) {
      const a = (i * TAU) / 32;
      const majeur = i % 4 === 0;
      const l = majeur ? 0.09 : 0.045;
      ctx.lineWidth = r * (majeur ? 0.024 : 0.012);
      ctx.beginPath();
      ctx.moveTo(Math.sin(a) * r * 0.82, -Math.cos(a) * r * 0.82);
      ctx.lineTo(Math.sin(a) * r * (0.82 - l), -Math.cos(a) * r * (0.82 - l));
      ctx.stroke();
    }
  }
  const branche = (angle, long, larg, clair, fonce) => {
    ctx.save();
    ctx.rotate(angle);
    ctx.beginPath(); ctx.moveTo(0, -long); ctx.lineTo(-larg, 0); ctx.lineTo(0, 0); ctx.closePath();
    ctx.fillStyle = clair; ctx.fill();
    ctx.beginPath(); ctx.moveTo(0, -long); ctx.lineTo(larg, 0); ctx.lineTo(0, 0); ctx.closePath();
    ctx.fillStyle = fonce; ctx.fill();
    ctx.restore();
  };
  for (let i = 0; i < 4; i++) branche(TAU / 8 + (i * TAU) / 4, r * 0.48, r * 0.095, C.orClair, C.orFonce);
  for (let i = 1; i < 4; i++) branche((i * TAU) / 4, r * 0.7, r * 0.14, C.or, C.orFonce);
  branche(0, r * 0.9, r * 0.15, C.orVif, C.or);
  ctx.beginPath(); ctx.arc(0, 0, r * 0.1, 0, TAU);
  ctx.fillStyle = centre; ctx.fill();
  ctx.lineWidth = r * 0.03; ctx.strokeStyle = C.orClair; ctx.stroke();
  ctx.restore();
}

// ——— Fond « Or & Nuit »
export function creerEtoiles(W, H, graine, n = Math.round((W * H) / 7000)) {
  const r = hasard(graine);
  return Array.from({ length: n }, () => ({
    x: r() * W, y: r() * H,
    t: (0.5 + r() * r() * 2.4) * (W / 1080),
    a: 0.12 + r() * 0.55,
    or: r() < 0.7,
    phase: r() * TAU, vitesse: 0.6 + r() * 1.8,
    eclat: r() < 0.035,
  }));
}

export function dessinerEtoiles(ctx, W, H, etoiles, t = null) {
  ctx.save();
  for (const e of etoiles) {
    let a = e.a, y = e.y;
    if (t !== null) {
      a *= 0.55 + 0.45 * Math.sin(t * e.vitesse + e.phase);
      y = (e.y - t * 6 * e.vitesse + H) % H;
    }
    ctx.globalAlpha = borne(a);
    ctx.fillStyle = e.or ? C.orClair : C.ivoire;
    ctx.beginPath(); ctx.arc(e.x, y, e.t, 0, TAU); ctx.fill();
    if (e.eclat) {
      ctx.globalAlpha = borne(a * 0.6);
      ctx.fillRect(e.x - e.t * 6, y - e.t * 0.25, e.t * 12, e.t * 0.5);
      ctx.fillRect(e.x - e.t * 0.25, y - e.t * 6, e.t * 0.5, e.t * 12);
    }
  }
  ctx.restore();
}

export function dessinerFond(ctx, W, H, graine, { etoiles = true, filigrane = true, ambiance = null } = {}) {
  const A = ambiance || AMBIANCES.nuit;
  ctx.fillStyle = A.nuitProfonde;
  ctx.fillRect(0, 0, W, H);
  const g = ctx.createRadialGradient(W * 0.5, H * 0.3, 0, W * 0.5, H * 0.3, Math.max(W, H) * 0.85);
  g.addColorStop(0, A.nuitClaire);
  g.addColorStop(0.45, A.nuit);
  g.addColorStop(1, A.nuitProfonde);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  const h = ctx.createRadialGradient(W * 0.5, H * 1.08, 0, W * 0.5, H * 1.08, W * 0.95);
  h.addColorStop(0, `rgba(${A.lueur},0.22)`);
  h.addColorStop(1, `rgba(${A.lueur},0)`);
  ctx.fillStyle = h;
  ctx.fillRect(0, 0, W, H);
  if (filigrane) dessinerEmbleme(ctx, W * 0.88, H * 0.84, W * 0.45, { alpha: 0.05, rotation: 0.2, centre: 'rgba(0,0,0,0)' });
  if (etoiles) dessinerEtoiles(ctx, W, H, creerEtoiles(W, H, graine));
}

// ——— Texte
// Texte espacé lettre par lettre, centré sur x
export function texteEspace(ctx, txt, x, y, esp) {
  const lettres = [...txt];
  const larg = lettres.reduce((s, c) => s + ctx.measureText(c).width, 0) + esp * (lettres.length - 1);
  let cx = x - larg / 2;
  ctx.save();
  ctx.textAlign = 'left';
  for (const c of lettres) { ctx.fillText(c, cx, y); cx += ctx.measureText(c).width + esp; }
  ctx.restore();
  return larg;
}

function losange(ctx, x, y, r, couleur) {
  ctx.save();
  ctx.fillStyle = couleur;
  ctx.beginPath(); ctx.moveTo(x, y - r); ctx.lineTo(x + r, y); ctx.lineTo(x, y + r); ctx.lineTo(x - r, y); ctx.closePath();
  ctx.fill();
  ctx.restore();
}

export function separateur(ctx, x, y, demi, couleur = C.or) {
  ctx.save();
  ctx.strokeStyle = couleur;
  ctx.globalAlpha *= 0.8;
  ctx.lineWidth = Math.max(1.2, demi * 0.02);
  ctx.beginPath(); ctx.moveTo(x - demi, y); ctx.lineTo(x - demi * 0.12, y); ctx.moveTo(x + demi * 0.12, y); ctx.lineTo(x + demi, y); ctx.stroke();
  ctx.restore();
  losange(ctx, x, y, demi * 0.07, couleur);
}

// Typographie française à l'affichage : apostrophe courbe
export const typo = (s) => String(s).replace(/'/g, '’');

// Regroupe la ponctuation isolée (« ! ? : ; » ») avec le mot voisin pour qu'elle ne parte jamais seule à la ligne
export function collerPonctuation(mots, cle = 'mot') {
  const res = [];
  for (const m of mots) {
    const prec = res[res.length - 1];
    if (prec && /^[!?:;»%…]+[.,]?$/.test(m[cle])) { prec[cle] += ' ' + m[cle]; if (m.f !== undefined) prec.f = m.f; continue; }
    if (prec && prec[cle] === '«') { prec[cle] = '« ' + m[cle]; prec.dore = prec.dore || m.dore; if (m.f !== undefined) prec.f = m.f; continue; }
    res.push({ ...m });
  }
  return res;
}

// Découpe la phrase en mots ; ceux qui font partie de « or » seront dorés
export function decouper(phrase, or = '') {
  const res = [];
  let debut = -1, fin = -1;
  if (or) {
    debut = phrase.toLowerCase().indexOf(or.toLowerCase());
    if (debut >= 0) fin = debut + or.length;
  }
  const re = /\S+/g;
  let m;
  while ((m = re.exec(phrase))) res.push({ mot: typo(m[0]), dore: debut >= 0 && m.index < fin && m.index + m[0].length > debut });
  return collerPonctuation(res);
}

function couper(ctx, mots, taille, largeur, famille, poids, italiqueDore) {
  const fN = police(taille, famille, poids);
  const fD = police(taille, famille, poids, italiqueDore ? 'italic' : 'normal');
  ctx.font = fN;
  const espace = ctx.measureText(' ').width;
  const lignes = [];
  let ligne = null;
  for (const m of mots) {
    ctx.font = m.dore ? fD : fN;
    const w = ctx.measureText(m.mot).width;
    if (!ligne || (ligne.mots.length && ligne.largeur + espace + w > largeur)) { ligne = { mots: [], largeur: -espace }; lignes.push(ligne); }
    ligne.mots.push({ ...m, w });
    ligne.largeur += espace + w;
  }
  return { lignes, espace, fN, fD, trop: lignes.some((l) => l.largeur > largeur * 1.02) };
}

// Bloc de texte centré, taille automatique pour remplir la zone ; renvoie {haut, bas, taille}
export function blocTexte(ctx, mots, o) {
  const { x, y, largeur, hauteur, tailleMax, tailleMin, interligne = 1.3, famille = P.titre, poids = 700,
    couleur = C.ivoire, couleurDore = C.or, italiqueDore = true, alignV = 'centre' } = o;
  let taille = tailleMax, c;
  for (; taille >= tailleMin; taille *= 0.95) {
    c = couper(ctx, mots, taille, largeur, famille, poids, italiqueDore);
    if (c.lignes.length * taille * interligne <= hauteur && !c.trop) break;
  }
  taille = Math.max(taille, tailleMin);
  c = couper(ctx, mots, taille, largeur, famille, poids, italiqueDore);
  const lh = taille * interligne;
  const total = c.lignes.length * lh;
  const haut = alignV === 'haut' ? y : y + (hauteur - total) / 2;
  ctx.save();
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  c.lignes.forEach((l, i) => {
    let cx = x + (largeur - l.largeur) / 2;
    const cy = haut + lh * (i + 0.5);
    for (const m of l.mots) {
      ctx.font = m.dore ? c.fD : c.fN;
      ctx.fillStyle = m.dore ? couleurDore : couleur;
      ctx.fillText(m.mot, cx, cy);
      cx += m.w + c.espace;
    }
  });
  ctx.restore();
  return { haut, bas: haut + total, taille };
}

// « Boussole d'Or » : Boussole en ivoire, d'Or en doré italique ; renvoie la largeur
function motMarque(ctx, x, y, taille, alignement = 'centre') {
  const f1 = police(taille, P.titre, 700), f2 = police(taille, P.titre, 700, 'italic');
  ctx.font = f1; const w1 = ctx.measureText('Boussole ').width;
  ctx.font = f2; const w2 = ctx.measureText('d’Or').width;
  const debut = alignement === 'centre' ? x - (w1 + w2) / 2 : x;
  ctx.save();
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.font = f1; ctx.fillStyle = C.ivoire; ctx.fillText('Boussole ', debut, y);
  ctx.font = f2; ctx.fillStyle = C.or; ctx.fillText('d’Or', debut + w1, y);
  ctx.restore();
  return w1 + w2;
}
function largeurMarque(ctx, taille) {
  ctx.font = police(taille, P.titre, 700); const w1 = ctx.measureText('Boussole ').width;
  ctx.font = police(taille, P.titre, 700, 'italic'); return w1 + ctx.measureText('d’Or').width;
}

// Signature : emblème + Boussole d'Or, slogan dessous (et le nom de compte s'il existe)
export function dessinerSignature(ctx, x, y, W, { compte = MARQUE.compte, slogan = true, alpha = 1 } = {}) {
  ctx.save();
  ctx.globalAlpha *= alpha;
  const taille = W * 0.046, r = W * 0.036, ecart = W * 0.018;
  const lm = largeurMarque(ctx, taille);
  const total = r * 2 + ecart + lm;
  const x0 = x - total / 2;
  dessinerEmbleme(ctx, x0 + r, y, r);
  motMarque(ctx, x0 + r * 2 + ecart, y, taille, 'gauche');
  if (slogan) {
    const txt = MARQUE.slogan.toUpperCase() + (compte ? '  ·  ' + compte.toUpperCase() : '');
    let tS = W * 0.02, espS = W * 0.003;
    const maxW = W * 0.8;
    for (let k = 0; k < 6; k++) {
      ctx.font = police(tS, P.texte, 500);
      const larg = [...txt].reduce((s, ch) => s + ctx.measureText(ch).width, 0) + espS * Math.max(0, txt.length - 1);
      if (larg <= maxW) break;
      tS *= 0.9;
      espS *= 0.88;
    }
    ctx.font = police(tS, P.texte, 500);
    ctx.fillStyle = C.brume;
    ctx.textBaseline = 'middle';
    texteEspace(ctx, txt, x, y + W * 0.06, espS);
  }
  ctx.restore();
}

// ——— Décor Cinéma 9:16 (Ken Burns v9 dynamique + voile ambiance + fondus enchaînés multi-scènes)
function dessinerPlanDecor(ctx, W, H, decor, prog, direction = 1, alpha = 1) {
  if (!decor || alpha <= 0.002) return;
  const p = borne(prog);
  const zoom = direction > 0 ? 1.0 + 0.12 * p : 1.12 - 0.1 * p;
  const dw = decor.width || W, dh = decor.height || H;
  const echelle = Math.max(W / dw, H / dh) * zoom;
  const rw = dw * echelle, rh = dh * echelle;
  const dx = (W - rw) / 2 + Math.sin(p * Math.PI) * W * 0.022 * direction;
  const dy = (H - rh) / 2 + (direction > 0 ? -p : p - 1) * H * 0.028;
  ctx.save();
  ctx.globalAlpha *= borne(alpha);
  ctx.drawImage(decor, dx, dy, rw, rh);
  ctx.restore();
}

function dessinerVoileDecor(ctx, W, H, ambiance = null) {
  const A = ambiance || AMBIANCES.nuit;
  ctx.save();
  // Voile cinéma vertical : laisse respirer le décor/B-roll tout en garantissant un contraste net
  const v = ctx.createLinearGradient(0, 0, 0, H);
  v.addColorStop(0, `rgba(${A.voile},0.72)`);
  v.addColorStop(0.24, `rgba(${A.voile},0.40)`);
  v.addColorStop(0.55, `rgba(${A.voile},0.48)`);
  v.addColorStop(1, `rgba(${A.voile},0.82)`);
  ctx.fillStyle = v;
  ctx.fillRect(0, 0, W, H);
  // Vignette radiale périphérique
  const rad = ctx.createRadialGradient(W * 0.5, H * 0.46, W * 0.2, W * 0.5, H * 0.46, Math.max(W, H) * 0.76);
  rad.addColorStop(0, 'rgba(0,0,0,0)');
  rad.addColorStop(1, `rgba(${A.voile},0.48)`);
  ctx.fillStyle = rad;
  ctx.fillRect(0, 0, W, H);
  // Lueur colorée subtile selon l'ambiance de la série
  const lueur = ctx.createRadialGradient(W * 0.5, H * 1.04, 0, W * 0.5, H * 1.04, W * 0.88);
  lueur.addColorStop(0, `rgba(${A.lueur},0.20)`);
  lueur.addColorStop(1, `rgba(${A.lueur},0)`);
  ctx.fillStyle = lueur;
  ctx.fillRect(0, 0, W, H);
  ctx.restore();
}

function dessinerDecor(ctx, W, H, decor, t = 0, duree = 25, ambiance = null) {
  if (!decor) return false;
  dessinerPlanDecor(ctx, W, H, decor, borne(t / Math.max(1, duree)), 1, 1);
  dessinerVoileDecor(ctx, W, H, ambiance);
  return true;
}

function dessinerDecors(ctx, W, H, decors, t = 0, duree = 25, scenes = null, ambiance = null) {
  if (Array.isArray(scenes) && scenes.length >= 2) {
    const actives = scenes.filter((s) => s && s.decor);
    if (actives.length >= 2) {
      let idx = 0;
      for (let i = 1; i < actives.length; i++) {
        if (t >= (actives[i].debut ?? 0) - 0.3) idx = i;
      }
      const debA = actives[idx].debut ?? 0;
      const finA = idx < actives.length - 1 ? actives[idx + 1].debut : duree;
      const segA = Math.max(1, finA - debA);
      const progA = borne((t - debA) / segA);
      const dirA = idx % 2 === 0 ? 1 : -1;
      dessinerPlanDecor(ctx, W, H, actives[idx].decor, progA, dirA, 1);
      // Fondu enchaîné nerveux de 0,75 s amorcé 0,30 s avant le mot-clé
      if (idx > 0 && t < debA + 0.45) {
        const aIn = douce((t - (debA - 0.3)) / 0.75);
        const debP = actives[idx - 1].debut ?? 0;
        const segP = Math.max(1, debA - debP);
        const progP = borne((t - debP) / segP);
        const dirP = (idx - 1) % 2 === 0 ? 1 : -1;
        dessinerPlanDecor(ctx, W, H, actives[idx - 1].decor, progP, dirP, 1);
        dessinerPlanDecor(ctx, W, H, actives[idx].decor, progA, dirA, aIn);
      }
      dessinerVoileDecor(ctx, W, H, ambiance);
      return true;
    }
  }
  const liste = (Array.isArray(decors) ? decors : [decors]).filter(Boolean);
  if (!liste.length) return false;
  if (liste.length === 1) return dessinerDecor(ctx, W, H, liste[0], t, duree, ambiance);
  const D = Math.max(1, duree);
  const seg = D / liste.length;
  const fondu = Math.min(0.85, seg * 0.22);
  const idx = Math.min(liste.length - 1, Math.max(0, Math.floor(t / seg)));
  const local = t - idx * seg;
  const progA = borne(local / seg);
  const dirA = idx % 2 === 0 ? 1 : -1;
  dessinerPlanDecor(ctx, W, H, liste[idx], progA, dirA, 1);
  if (idx < liste.length - 1 && local > seg - fondu) {
    const aB = douce((local - (seg - fondu)) / fondu);
    const progB = borne((local - (seg - fondu)) / seg);
    const dirB = (idx + 1) % 2 === 0 ? 1 : -1;
    dessinerPlanDecor(ctx, W, H, liste[idx + 1], progB, dirB, aB);
  }
  dessinerVoileDecor(ctx, W, H, ambiance);
  return true;
}

function cadreCinema(ctx, W, H, alpha = 1, ambiance = null) {
  const A = ambiance || AMBIANCES.nuit;
  const m = W * 0.042, c = W * 0.045;
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.strokeStyle = `rgba(${A.lueur},0.34)`;
  ctx.lineWidth = Math.max(1.5, W * 0.0018);
  ctx.strokeRect(m, m, W - 2 * m, H - 2 * m);
  // Équerres accentuées aux 4 coins
  ctx.strokeStyle = A.accent;
  ctx.lineWidth = Math.max(2.5, W * 0.0032);
  const coins = [
    [m, m, 1, 1], [W - m, m, -1, 1],
    [m, H - m, 1, -1], [W - m, H - m, -1, -1],
  ];
  for (const [x, y, sx, sy] of coins) {
    ctx.beginPath();
    ctx.moveTo(x, y + sy * c);
    ctx.lineTo(x, y);
    ctx.lineTo(x + sx * c, y);
    ctx.stroke();
  }
  ctx.restore();
}

function piluleVerre(ctx, cx, cy, txt, { taille, couleurTexte = C.orClair, fond = 'rgba(10,16,30,0.72)', bordure = 'rgba(224,165,38,0.65)', esp = 0, maxW = 900 } = {}) {
  const tUpper = String(txt).toUpperCase();
  let tSize = taille;
  let largTxt = 0;
  let e = esp;
  for (let k = 0; k < 8; k++) {
    ctx.font = police(tSize, P.texte, 700);
    largTxt = [...tUpper].reduce((s, ch) => s + ctx.measureText(ch).width, 0) + e * Math.max(0, tUpper.length - 1);
    if (largTxt + tSize * 2.6 <= maxW) break;
    tSize *= 0.9;
    e *= 0.9;
  }
  const padX = tSize * 1.35, hPill = tSize * 2.35;
  const wPill = largTxt + padX * 2, rPill = hPill / 2;
  ctx.save();
  ctx.fillStyle = fond;
  ctx.strokeStyle = bordure;
  ctx.lineWidth = Math.max(1.8, tSize * 0.09);
  ctx.beginPath();
  ctx.roundRect(cx - wPill / 2, cy - hPill / 2, wPill, hPill, rPill);
  ctx.fill();
  ctx.stroke();
  ctx.font = police(tSize, P.texte, 700);
  ctx.fillStyle = couleurTexte;
  ctx.textBaseline = 'middle';
  texteEspace(ctx, tUpper, cx, cy, e);
  ctx.restore();
  return { w: wPill, h: hPill };
}

// ——— Carte du jour (1080×1350 pour les posts, 1080×1920 pour statuts et stories)
// jour : { phrase, or, source, etiquette (texte déjà prêt) }
export function dessinerCarte(ctx, W, H, jour, { etiquette = '', compte = MARQUE.compte, graine, decor = null } = {}) {
  const vertical = H / W > 1.5;
  const A = ambianceDe(jour);
  if (!dessinerDecor(ctx, W, H, decor, 0, 1, A)) {
    dessinerFond(ctx, W, H, graine || jour.date || jour.phrase, { ambiance: A });
  } else {
    dessinerEtoiles(ctx, W, H, creerEtoiles(W, H, graine || jour.date || jour.phrase, 80));
  }
  cadreCinema(ctx, W, H, 1, A);

  const yEt = vertical ? H * 0.14 : H * 0.105;
  if (etiquette) {
    piluleVerre(ctx, W / 2, yEt, etiquette, {
      taille: W * 0.022, esp: W * 0.0042, maxW: W * 0.8, couleurTexte: A.accentClair, bordure: `rgba(${A.lueur},0.65)`,
    });
  }
  separateur(ctx, W / 2, yEt + W * 0.062, W * 0.1, A.accent);

  const zoneY = yEt + W * 0.105;
  const zoneBas = vertical ? H * 0.71 : H * 0.79;
  const reserveSource = jour.source ? W * 0.09 : 0;
  const res = blocTexte(ctx, decouper(jour.phrase, jour.or), {
    x: W * 0.11, largeur: W * 0.78, y: zoneY, hauteur: zoneBas - zoneY - reserveSource,
    tailleMax: W * 0.082, tailleMin: W * 0.04, interligne: 1.3, couleurDore: A.accent,
  });
  if (jour.source) {
    ctx.save();
    ctx.font = police(W * 0.03, P.texte, 600, 'italic');
    ctx.fillStyle = A.accentClair;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('— ' + jour.source, W / 2, res.bas + W * 0.055);
    ctx.restore();
  }
  dessinerSignature(ctx, W / 2, vertical ? H * 0.79 : H * 0.875, W, { compte });
}

// ——— Vidéo 9:16 — Cinéma v9 Hybride (Safe Zones TikTok/Reels/Shorts, Hook 0.0s, sous-titres nerveux 2-4 mots)
export function preparerSousTitres(ctx, mots, W) {
  const taille = W * 0.072;
  ctx.font = police(taille, P.texte, 800);
  // Largeur sûre centrée : laisse de l'air à droite pour les icônes TikTok/Reels/Shorts
  const largeurMax = W * 0.72;
  const espace = ctx.measureText(' ').width;
  const segments = [];
  let seg = null, ligne = null;
  const nouveau = () => { seg = { lignes: [], mots: [] }; segments.push(seg); ligne = null; };
  nouveau();
  mots.forEach((m, i) => {
    const w = ctx.measureText(m.w).width;
    if (!ligne || ligne.largeur + espace + w > largeurMax) {
      if (seg.lignes.length === 2 || seg.mots.length >= 4) nouveau();
      ligne = { mots: [], largeur: -espace };
      seg.lignes.push(ligne);
    }
    ligne.mots.push({ ...m, largeur: w });
    ligne.largeur += espace + w;
    seg.mots.push(m);
    const finPhrase = /[.!?…:;]["»]?$/.test(m.w) || (/,$/.test(m.w) && seg.mots.length >= 3) || seg.mots.length >= 4;
    if (finPhrase && i < mots.length - 1) nouveau();
  });
  const liste = segments.filter((s) => s.mots.length);
  liste.forEach((s, i) => {
    s.debut = s.mots[0].d;
    s.fin = i < liste.length - 1 ? liste[i + 1].mots[0].d : s.mots[s.mots.length - 1].f + 0.35;
  });
  return { segments: liste, taille, espace };
}

function enTete(ctx, W, H, etiquette, a, ambiance = null) {
  const A = ambiance || AMBIANCES.nuit;
  ctx.save();
  ctx.globalAlpha *= a;
  // Zone sûre haute (sous la barre d'interface TikTok/Reels/Shorts)
  const y = H * 0.12, taille = W * 0.036, r = W * 0.026, ecart = W * 0.014;
  const lm = largeurMarque(ctx, taille);
  const x0 = W / 2 - (r * 2 + ecart + lm) / 2;
  dessinerEmbleme(ctx, x0 + r, y, r);
  motMarque(ctx, x0 + r * 2 + ecart, y, taille, 'gauche');
  if (etiquette) {
    piluleVerre(ctx, W / 2, y + W * 0.068, etiquette, {
      taille: W * 0.019, esp: W * 0.0038, maxW: W * 0.76, couleurTexte: A.accentClair, bordure: `rgba(${A.lueur},0.65)`,
    });
  }
  ctx.restore();
}

// Bandeau Hook choc instantané à 0,0 s (visible pendant les 2,6 premières secondes pendant que la voix attaque)
function bandeauHook(ctx, W, H, v, t, ambiance = null) {
  if (!v.jour.accroche) return;
  const finHook = Math.min(2.7, v.finAccroche || 2.7);
  if (t >= finHook + 0.2) return;
  const aIn = douce(t / 0.18);
  const aOut = 1 - borne((t - (finHook - 0.22)) / 0.28);
  const alpha = aIn * aOut;
  if (alpha <= 0.002) return;

  const A = ambiance || AMBIANCES.nuit;
  const parties = String(v.jour.accroche).split('|').map((s) => typo(s.trim())).filter(Boolean);
  const l1 = parties[0] || '';
  const l2 = parties[1] || '';
  const xBox = W * 0.1, wBox = W * 0.8;
  const yBox = H * 0.23, hBox = l2 ? H * 0.13 : H * 0.085;
  const zoom = 0.96 + 0.04 * aIn;

  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.translate(W / 2, yBox + hBox / 2);
  ctx.scale(zoom, zoom);
  ctx.translate(-W / 2, -(yBox + hBox / 2));

  ctx.fillStyle = `rgba(${A.voile},0.82)`;
  ctx.strokeStyle = `rgba(${A.lueur},0.85)`;
  ctx.lineWidth = Math.max(2.2, W * 0.0028);
  ctx.beginPath();
  ctx.roundRect(xBox, yBox, wBox, hBox, W * 0.022);
  ctx.fill();
  ctx.stroke();

  if (l1) {
    blocTexte(ctx, decouper(l1, ''), {
      x: xBox + W * 0.04, largeur: wBox - W * 0.08,
      y: yBox + (l2 ? hBox * 0.12 : hBox * 0.16), hauteur: l2 ? hBox * 0.38 : hBox * 0.68,
      tailleMax: W * 0.048, tailleMin: W * 0.028, famille: P.texte, poids: 800, couleur: C.ivoire, interligne: 1.15,
    });
  }
  if (l2) {
    blocTexte(ctx, decouper(l2, l2), {
      x: xBox + W * 0.04, largeur: wBox - W * 0.08,
      y: yBox + hBox * 0.5, hauteur: hBox * 0.4,
      tailleMax: W * 0.052, tailleMin: W * 0.03, famille: P.titre, poids: 700, couleurDore: A.accentVif, italiqueDore: true, interligne: 1.15,
    });
  }
  ctx.restore();
}

function piluleOrateur(ctx, W, H, v, t, alpha, ambiance = null) {
  if (!v.finAccroche || alpha <= 0.002) return;
  // Attendre la sortie du bandeau hook si une accroche existe
  const debutPilule = v.jour.accroche ? Math.min(2.7, v.finAccroche) - 0.05 : 0;
  if (t < debutPilule) return;
  const aApp = douce((t - debutPilule) / 0.25);
  const A = ambiance || AMBIANCES.nuit;
  const debutChute = v.finVoix > v.finAccroche + 9 ? v.finVoix - Math.max(5.5, (v.finVoix - v.debutVoix) * 0.2) : Infinity;
  let label = 'CE QU’ON CROIT';
  let couleurTexte = '#FFD3CA';
  let fond = 'rgba(224,92,68,0.32)';
  let bordure = 'rgba(224,92,68,0.92)';
  if (t >= debutChute) {
    label = 'CE QUE ÇA CHANGE';
    couleurTexte = '#FFFFFF';
    fond = `rgba(${A.lueur},0.36)`;
    bordure = `rgba(${A.lueur},0.95)`;
  } else if (t >= v.finAccroche) {
    label = 'CE QUI EST ÉCRIT';
    couleurTexte = A.accentVif;
    fond = `rgba(${A.lueur},0.26)`;
    bordure = `rgba(${A.lueur},0.9)`;
  }
  ctx.save();
  ctx.globalAlpha *= alpha * aApp;
  piluleVerre(ctx, W / 2, H * 0.315, label, {
    taille: W * 0.021, couleurTexte, fond, bordure, esp: W * 0.0042, maxW: W * 0.72,
  });
  ctx.restore();
}

function sousTitres(ctx, W, H, v, t, alpha, ambiance = null) {
  let k = 0;
  v.segments.forEach((s, i) => { if (s.debut - 0.1 <= t) k = i; });
  const seg = v.segments[k];
  if (!seg) return;
  const app = borne((t - (seg.debut - 0.12)) / 0.2);
  if (app < 0.4 && k > 0) segmentSousTitre(ctx, W, H, v, v.segments[k - 1], t, alpha * (1 - app / 0.4), -douce(app / 0.4) * W * 0.022, ambiance);
  const aNouveau = k === 0 ? 1 : douce((app - 0.25) / 0.75);
  segmentSousTitre(ctx, W, H, v, seg, t, alpha * aNouveau, (1 - aNouveau) * W * 0.022, ambiance);
}

function segmentSousTitre(ctx, W, H, v, seg, t, alpha, decalage, ambiance = null) {
  if (alpha <= 0.002) return;
  const A = ambiance || AMBIANCES.nuit;
  const lh = v.taille * 1.3;
  // Centré dans la zone sûre (49 % de la hauteur)
  let y = H * 0.49 - ((seg.lignes.length - 1) * lh) / 2 + decalage;
  let courant = null;
  for (const m of seg.mots) if (m.d - 0.03 <= t) courant = m;
  if (courant && t > courant.f + 0.25) courant = null;
  ctx.save();
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  for (const ligne of seg.lignes) {
    let x = W / 2 - ligne.largeur / 2;
    for (const m of ligne.mots) {
      const dit = t >= m.d - 0.03;
      const enCours = courant && m.d === courant.d;
      ctx.save();
      ctx.globalAlpha = alpha * (dit ? 1 : 0.34);
      ctx.font = m.dore ? police(v.taille, P.titre, 700, 'italic') : police(v.taille, P.texte, 800);
      const cxMot = x + m.largeur / 2;
      if (enCours) {
        const pop = 1 + 0.07 * douce(borne((t - m.d + 0.03) / 0.1));
        ctx.translate(cxMot, y);
        ctx.scale(pop, pop);
        ctx.translate(-cxMot, -y);
        ctx.fillStyle = A.accentVif;
        ctx.shadowColor = `rgba(${A.lueur},0.72)`;
        ctx.shadowBlur = v.taille * 0.42;
      } else {
        ctx.fillStyle = m.dore ? A.accentClair : C.ivoire;
        ctx.shadowColor = 'rgba(0,0,0,0.85)';
        ctx.shadowBlur = v.taille * 0.2;
      }
      ctx.fillText(m.w, x, y);
      // Soulignement lumineux animé sous les mots-clés dès qu'ils sont prononcés
      if (m.dore && dit) {
        const pSoul = douce((t - m.d) / 0.2);
        ctx.shadowBlur = 0;
        ctx.fillStyle = A.accent;
        ctx.globalAlpha = alpha * 0.92;
        ctx.fillRect(x, y + v.taille * 0.56, m.largeur * pSoul, Math.max(3, v.taille * 0.068));
      }
      ctx.restore();
      x += m.largeur + v.espace;
    }
    y += lh;
  }
  ctx.restore();
}

function carteVerdictFinale(ctx, W, H, v, t, outro, ambiance = null) {
  const a = douce((t - outro - 0.1) / 0.48);
  if (a <= 0.002) return;
  const A = ambiance || AMBIANCES.nuit;
  // Zone sûre horizontale et verticale : tout reste au-dessus de 74 % de la hauteur
  const xBox = W * 0.11, wBox = W * 0.78;
  ctx.save();
  ctx.globalAlpha *= a;

  if (v.jour.mythe && v.jour.verdict) {
    // Encadré 1 : CE QU'ON CROIT (barré en rouge animé)
    const y1 = H * 0.175, h1 = H * 0.155;
    ctx.fillStyle = 'rgba(42,16,18,0.78)';
    ctx.strokeStyle = 'rgba(224,92,68,0.68)';
    ctx.lineWidth = Math.max(2, W * 0.0024);
    ctx.beginPath();
    ctx.roundRect(xBox, y1, wBox, h1, W * 0.024);
    ctx.fill();
    ctx.stroke();
    ctx.font = police(W * 0.02, P.texte, 700);
    ctx.fillStyle = '#F28B77';
    ctx.textBaseline = 'middle';
    texteEspace(ctx, 'CE QU’ON CROIT', W / 2, y1 + h1 * 0.22, W * 0.004);
    const rMythe = blocTexte(ctx, decouper(v.jour.mythe, ''), {
      x: xBox + W * 0.04, largeur: wBox - W * 0.08, y: y1 + h1 * 0.34, hauteur: h1 * 0.56,
      tailleMax: W * 0.046, tailleMin: W * 0.028, famille: P.texte, poids: 600, couleur: 'rgba(244,239,230,0.8)', interligne: 1.2,
    });
    const pBarre = douce((t - outro - 0.52) / 0.42);
    if (pBarre > 0) {
      const yBarre = (rMythe.haut + rMythe.bas) / 2;
      const mB = W * 0.065;
      ctx.strokeStyle = '#E05C44';
      ctx.lineWidth = Math.max(4, W * 0.0055);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(xBox + mB, yBarre);
      ctx.lineTo(xBox + mB + (wBox - 2 * mB) * pBarre, yBarre);
      ctx.stroke();
    }

    // Encadré 2 : CE QUI EST ÉCRIT (accent lumineux de la série)
    const a2 = douce((t - outro - 0.42) / 0.48);
    ctx.globalAlpha = a * a2;
    const y2 = H * 0.355, h2 = H * 0.215;
    ctx.fillStyle = `rgba(${A.voile},0.88)`;
    ctx.strokeStyle = `rgba(${A.lueur},0.88)`;
    ctx.lineWidth = Math.max(2.5, W * 0.003);
    ctx.beginPath();
    ctx.roundRect(xBox, y2, wBox, h2, W * 0.024);
    ctx.fill();
    ctx.stroke();
    ctx.font = police(W * 0.021, P.texte, 700);
    ctx.fillStyle = A.accent;
    ctx.textBaseline = 'middle';
    texteEspace(ctx, 'CE QUI EST ÉCRIT', W / 2, y2 + h2 * 0.17, W * 0.0045);
    const reserveSrc = v.jour.source ? h2 * 0.2 : 0;
    blocTexte(ctx, decouper(v.jour.verdict, v.jour.verdict), {
      x: xBox + W * 0.045, largeur: wBox - W * 0.09, y: y2 + h2 * 0.26, hauteur: h2 * 0.64 - reserveSrc,
      tailleMax: W * 0.054, tailleMin: W * 0.03, famille: P.titre, poids: 700, couleurDore: A.accentClair, italiqueDore: true, interligne: 1.22,
    });
    if (v.jour.source) {
      ctx.font = police(W * 0.026, P.texte, 600, 'italic');
      ctx.fillStyle = C.brume;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('— ' + v.jour.source, W / 2, y2 + h2 * 0.86);
    }
  } else {
    separateur(ctx, W / 2, H * 0.22, W * 0.1, A.accent);
    const res = blocTexte(ctx, decouper(v.jour.phrase, v.jour.or), {
      x: W * 0.12, largeur: W * 0.76, y: H * 0.25, hauteur: H * 0.3, tailleMax: W * 0.074, tailleMin: W * 0.04, couleurDore: A.accent,
    });
    if (v.jour.source) {
      ctx.font = police(W * 0.028, P.texte, 500, 'italic');
      ctx.fillStyle = C.brume;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('— ' + v.jour.source, W / 2, res.bas + W * 0.048);
    }
  }
  ctx.restore();

  // Signature + CTA d'abonnement dans la zone sûre (63 % à 73 % de hauteur)
  const b = douce((t - outro - 0.82) / 0.48);
  if (b > 0) {
    dessinerSignature(ctx, W / 2, H * 0.635, W, { alpha: b });
    const s = infoSerie(v.jour);
    const cta = s && s.episode && (!s.total || s.episode < s.total)
      ? `Épisode ${s.episode}${s.total ? '/' + s.total : ''} · Abonne-toi pour la suite demain`
      : `Abonne-toi à ${MARQUE.compte || MARQUE.nom} · Partage à un proche`;
    ctx.save();
    ctx.globalAlpha *= b;
    piluleVerre(ctx, W / 2, H * 0.715, cta, {
      taille: W * 0.021, esp: W * 0.0022, maxW: W * 0.82,
      couleurTexte: A.accentVif, fond: `rgba(${A.lueur},0.22)`, bordure: `rgba(${A.lueur},0.85)`,
    });
    ctx.restore();
  }
}

// v : { fond, decor, decors, scenes, etoiles, jour, etiquette, segments, taille, espace, debutVoix, finAccroche, finVoix, duree, transparent }
export function dessinerImageVideo(ctx, W, H, v, t) {
  const A = ambianceDe(v.jour);
  if (v.transparent) {
    // Mode Hybride B-roll : Canvas transparent + voile cinéma, ffmpeg incruste sur le clip .mp4
    ctx.clearRect(0, 0, W, H);
    dessinerVoileDecor(ctx, W, H, A);
  } else {
    const avecDecor = dessinerDecors(ctx, W, H, v.decors?.length ? v.decors : v.decor, t, v.duree, v.scenes, A);
    if (!avecDecor) ctx.drawImage(v.fond, 0, 0);
  }
  dessinerEmbleme(ctx, W * 0.5, H * 0.49, W * 0.56, { alpha: v.transparent ? 0.025 : 0.035, rotation: t * 0.035, centre: 'rgba(0,0,0,0)' });
  dessinerEtoiles(ctx, W, H, v.etoiles, t);
  cadreCinema(ctx, W, H, 0.88, A);

  // Flash lumineux subtil au basculement accroche -> vérité
  if (v.finAccroche > 0 && t >= v.finAccroche && t < v.finAccroche + 0.35) {
    const f = 1 - (t - v.finAccroche) / 0.35;
    ctx.save();
    ctx.fillStyle = `rgba(${A.lueur},${(f * f * 0.16).toFixed(3)})`;
    ctx.fillRect(0, 0, W, H);
    ctx.restore();
  }

  const outro = v.finVoix + 0.4;
  const aTete = douce(t / 0.22) * (1 - borne((t - outro) / 0.35));
  if (aTete > 0) enTete(ctx, W, H, v.etiquette, aTete, A);

  // 1) Hook choc immédiat dès 0,0 s (visuel + voix simultanés)
  if (t < outro) {
    bandeauHook(ctx, W, H, v, t, A);
  }

  // 2) Corps parlé (pilule dynamique + sous-titres nerveux 2-4 mots en zone sûre)
  if (t < outro + 0.35) {
    const a = borne(t / 0.14) * (1 - borne((t - outro) / 0.32));
    if (a > 0) {
      piluleOrateur(ctx, W, H, v, t, a, A);
      sousTitres(ctx, W, H, v, t, a, A);
    }
  }
  let sourceActive = v.jour.source;
  if (Array.isArray(v.scenes) && v.scenes.length) {
    for (const s of v.scenes) {
      if (s && s.source && t >= (s.debut ?? 0) - 0.2) sourceActive = s.source;
    }
  }
  if (sourceActive && t >= 0.35 && t < outro + 0.28) {
    const aSrc = douce((t - 0.35) / 0.4) * (1 - borne((t - outro) / 0.32));
    if (aSrc > 0) {
      ctx.save();
      ctx.globalAlpha *= aSrc * 0.95;
      separateur(ctx, W / 2, H * 0.625, W * 0.065, A.accent);
      ctx.font = police(W * 0.028, P.texte, 600, 'italic');
      ctx.fillStyle = A.accentClair;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('— ' + sourceActive, W / 2, H * 0.66);
      ctx.restore();
    }
  }

  // 3) Filigrane @boussoledorcoach discret pendant la vidéo (zone sûre basse)
  if (MARQUE.compte && t < outro) {
    ctx.save();
    ctx.globalAlpha *= aTete * 0.68;
    ctx.font = police(W * 0.022, P.texte, 600);
    ctx.fillStyle = C.brume;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    texteEspace(ctx, MARQUE.compte.toUpperCase(), W / 2, H * 0.725, W * 0.003);
    ctx.restore();
  }

  // 4) Outro Verdict Signature en zone sûre
  if (t >= outro) {
    carteVerdictFinale(ctx, W, H, v, t, outro, A);
  }

  // Barre de progression en haut (toujours visible sur TikTok, Reels et YouTube Shorts)
  const prog = borne(t / Math.max(0.1, v.duree));
  const hBarre = Math.max(6, Math.round(H * 0.0045));
  ctx.save();
  ctx.fillStyle = `rgba(${A.lueur},0.20)`;
  ctx.fillRect(0, 0, W, hBarre);
  ctx.fillStyle = A.accent;
  ctx.fillRect(0, 0, W * prog, hBarre);
  ctx.restore();
}

// ——— Carrousel 6 slides (1080×1350 pour TikTok Mode Photo, Instagram et Facebook)
export function slidesCarrousel(j) {
  if (Array.isArray(j.carrousel) && j.carrousel.length) return j.carrousel;
  const paras = String(j.legende || '').split(/\n\n+/).map((s) => s.trim()).filter(Boolean);
  const question = j.question || [...paras].reverse().find((p) => p.includes('?')) || "Et toi, qu'en penses-tu ? Dis-le en commentaire.";
  const corpsParas = paras.filter((p) => p !== question);
  const pExplication = corpsParas[1] || corpsParas[0] || j.phrase;
  const partiesAcc = j.accroche ? String(j.accroche).split('|').map((s) => s.trim()).filter(Boolean) : [j.titre];
  const s = infoSerie(j);
  const suite = s && s.episode && (!s.total || s.episode < s.total)
    ? `Abonne-toi à ${MARQUE.compte || MARQUE.nom} pour l’épisode ${s.episode + 1}${s.total ? '/' + s.total : ''} demain.`
    : `Abonne-toi à ${MARQUE.compte || MARQUE.nom} · Envoie ce carrousel à un proche.`;

  return [
    {
      type: 'couverture',
      badge: 'À LIRE JUSQU’AU BOUT',
      titre: partiesAcc[0] || j.titre,
      or: partiesAcc[1] || '',
      sousTexte: j.source ? `— ${j.source}` : '',
    },
    {
      type: 'mythe',
      badge: 'CE QU’ON CROIT',
      titre: j.mythe || (corpsParas[0] || j.titre),
      sousTexte: j.mythe ? (corpsParas[0] || '') : '',
    },
    {
      type: 'verite',
      badge: 'CE QUI EST ÉCRIT',
      titre: j.verdict || j.phrase,
      or: j.verdict ? j.verdict : (j.or || ''),
      sousTexte: j.source ? `— ${j.source}` : '',
    },
    {
      type: 'explication',
      badge: 'CE QU’IL FAUT COMPRENDRE',
      titre: pExplication.length > 210 ? pExplication.slice(0, 207).replace(/\s+\S*$/, '') + '…' : pExplication,
      sousTexte: j.source ? `Référence : ${j.source}` : '',
    },
    {
      type: 'action',
      badge: 'CE QUE ÇA CHANGE AUJOURD’HUI',
      titre: j.action || j.phrase,
      or: '',
      sousTexte: 'Un pas concret vaut mieux que mille intentions.',
    },
    {
      type: 'cta',
      badge: 'TON AVIS COMPTE',
      titre: question.replace(/👇/g, '').trim(),
      sousTexte: suite,
    },
  ];
}

export function dessinerSlideCarrousel(ctx, W, H, jour, slide, { index = 0, total = 6, etiquette = '', compte = MARQUE.compte, decor = null } = {}) {
  const A = ambianceDe(jour);
  if (!dessinerDecor(ctx, W, H, decor, index, Math.max(1, total), A)) {
    dessinerFond(ctx, W, H, `${jour.date || jour.titre}-${index}`, { ambiance: A });
  } else {
    dessinerEtoiles(ctx, W, H, creerEtoiles(W, H, `${jour.date || jour.titre}-${index}`, 65));
  }
  cadreCinema(ctx, W, H, 0.95, A);

  // En-tête : étiquette série à gauche/centre + compteur de slide (1/6) en haut à droite
  const yTop = H * 0.088;
  if (etiquette) {
    piluleVerre(ctx, W * 0.44, yTop, etiquette, {
      taille: W * 0.019, esp: W * 0.0032, maxW: W * 0.64,
      couleurTexte: A.accentClair, bordure: `rgba(${A.lueur},0.65)`,
    });
  }
  piluleVerre(ctx, W * 0.85, yTop, `${index + 1}/${total}`, {
    taille: W * 0.019, esp: W * 0.002, maxW: W * 0.16,
    couleurTexte: C.ivoire, fond: `rgba(${A.voile},0.8)`, bordure: `rgba(${A.lueur},0.7)`,
  });

  // Badge de type de slide
  const estMythe = slide.type === 'mythe';
  const yBadge = H * 0.19;
  if (slide.badge) {
    piluleVerre(ctx, W / 2, yBadge, slide.badge, {
      taille: W * 0.021, esp: W * 0.004, maxW: W * 0.78,
      couleurTexte: estMythe ? '#FFD3CA' : A.accentVif,
      fond: estMythe ? 'rgba(224,92,68,0.3)' : `rgba(${A.lueur},0.22)`,
      bordure: estMythe ? 'rgba(224,92,68,0.9)' : `rgba(${A.lueur},0.85)`,
    });
  }

  // Corps principal selon le type de slide
  if (slide.type === 'couverture') {
    const res1 = blocTexte(ctx, decouper(slide.titre || '', ''), {
      x: W * 0.1, largeur: W * 0.8, y: H * 0.27, hauteur: slide.or ? H * 0.22 : H * 0.38,
      tailleMax: W * 0.088, tailleMin: W * 0.044, famille: P.texte, poids: 800, couleur: C.ivoire, interligne: 1.18,
    });
    if (slide.or) {
      blocTexte(ctx, decouper(slide.or, slide.or), {
        x: W * 0.1, largeur: W * 0.8, y: res1.bas + H * 0.025, hauteur: H * 0.22,
        tailleMax: W * 0.092, tailleMin: W * 0.044, famille: P.titre, poids: 700, couleurDore: A.accentVif, italiqueDore: true, interligne: 1.18,
      });
    }
    if (slide.sousTexte) {
      ctx.save();
      ctx.font = police(W * 0.029, P.texte, 600, 'italic');
      ctx.fillStyle = A.accentClair;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(typo(slide.sousTexte), W / 2, H * 0.725);
      ctx.restore();
    }
  } else if (estMythe) {
    const xBox = W * 0.1, wBox = W * 0.8, yBox = H * 0.26, hBox = H * 0.28;
    ctx.save();
    ctx.fillStyle = 'rgba(42,16,18,0.78)';
    ctx.strokeStyle = 'rgba(224,92,68,0.75)';
    ctx.lineWidth = Math.max(2.5, W * 0.0028);
    ctx.beginPath();
    ctx.roundRect(xBox, yBox, wBox, hBox, W * 0.026);
    ctx.fill();
    ctx.stroke();
    const rM = blocTexte(ctx, decouper(slide.titre || '', ''), {
      x: xBox + W * 0.05, largeur: wBox - W * 0.1, y: yBox + hBox * 0.12, hauteur: hBox * 0.76,
      tailleMax: W * 0.06, tailleMin: W * 0.034, famille: P.texte, poids: 700, couleur: 'rgba(247,241,227,0.88)', interligne: 1.24,
    });
    const yBarre = (rM.haut + rM.bas) / 2;
    ctx.strokeStyle = '#E05C44';
    ctx.lineWidth = Math.max(5, W * 0.006);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(xBox + W * 0.06, yBarre);
    ctx.lineTo(xBox + wBox - W * 0.06, yBarre);
    ctx.stroke();
    ctx.restore();
    if (slide.sousTexte) {
      blocTexte(ctx, decouper(slide.sousTexte, ''), {
        x: W * 0.11, largeur: W * 0.78, y: H * 0.58, hauteur: H * 0.18,
        tailleMax: W * 0.038, tailleMin: W * 0.026, famille: P.texte, poids: 500, couleur: C.ivoire, interligne: 1.32,
      });
    }
  } else if (slide.type === 'verite') {
    const xBox = W * 0.1, wBox = W * 0.8, yBox = H * 0.255, hBox = H * 0.43;
    ctx.save();
    ctx.fillStyle = `rgba(${A.voile},0.88)`;
    ctx.strokeStyle = `rgba(${A.lueur},0.88)`;
    ctx.lineWidth = Math.max(2.5, W * 0.003);
    ctx.beginPath();
    ctx.roundRect(xBox, yBox, wBox, hBox, W * 0.026);
    ctx.fill();
    ctx.stroke();
    blocTexte(ctx, decouper(slide.titre || '', slide.or || ''), {
      x: xBox + W * 0.055, largeur: wBox - W * 0.11, y: yBox + hBox * 0.1, hauteur: hBox * 0.68,
      tailleMax: W * 0.068, tailleMin: W * 0.034, famille: P.titre, poids: 700, couleur: C.ivoire, couleurDore: A.accentClair, italiqueDore: true, interligne: 1.24,
    });
    if (slide.sousTexte) {
      ctx.font = police(W * 0.03, P.texte, 600, 'italic');
      ctx.fillStyle = A.accentClair;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(typo(slide.sousTexte), W / 2, yBox + hBox * 0.86);
    }
    ctx.restore();
  } else {
    // explication, action, cta
    const res = blocTexte(ctx, decouper(slide.titre || '', slide.or || ''), {
      x: W * 0.11, largeur: W * 0.78, y: H * 0.26, hauteur: H * 0.37,
      tailleMax: slide.type === 'cta' ? W * 0.068 : W * 0.056, tailleMin: W * 0.032,
      famille: slide.type === 'cta' ? P.titre : P.texte, poids: 700, couleur: C.ivoire, couleurDore: A.accent, interligne: 1.28,
    });
    separateur(ctx, W / 2, res.bas + H * 0.035, W * 0.09, A.accent);
    if (slide.sousTexte) {
      blocTexte(ctx, decouper(slide.sousTexte, ''), {
        x: W * 0.11, largeur: W * 0.78, y: res.bas + H * 0.065, hauteur: H * 0.13,
        tailleMax: W * 0.034, tailleMin: W * 0.024, famille: P.texte, poids: 600, couleur: A.accentClair, interligne: 1.3,
      });
    }
  }

  // Pied de slide : indication swipe sur slides 1..N-1 + signature Boussole d'Or · @boussoledorcoach
  if (index < total - 1) {
    ctx.save();
    ctx.font = police(W * 0.022, P.texte, 700);
    ctx.fillStyle = A.accentVif;
    ctx.textBaseline = 'middle';
    texteEspace(ctx, 'GLISSE POUR LA SUITE  →', W / 2, H * 0.805, W * 0.003);
    ctx.restore();
  }
  dessinerSignature(ctx, W / 2, H * 0.885, W, { compte });
}

// ——— Carte Verdict réactive (Studio v2 : 4:5 ou 9:16 — Ce qu'on croit barré rouge / Ce qui est écrit doré)
export function dessinerCarteVerdict(ctx, W, H, jour, { etiquette = '', compte = MARQUE.compte, graine } = {}) {
  const vertical = H / W > 1.5;
  const A = ambianceDe(jour);
  dessinerFond(ctx, W, H, graine || jour.verdict || jour.mythe || 'studio', { ambiance: A });
  cadreCinema(ctx, W, H, 1, A);

  const yEt = vertical ? H * 0.135 : H * 0.095;
  if (etiquette) {
    piluleVerre(ctx, W / 2, yEt, etiquette, {
      taille: W * 0.021, esp: W * 0.0038, maxW: W * 0.8, couleurTexte: A.accentClair, bordure: `rgba(${A.lueur},0.65)`,
    });
  }

  const xBox = W * 0.1, wBox = W * 0.8;
  // Encadré 1 : CE QU'ON CROIT (barré rouge)
  const y1 = vertical ? H * 0.21 : H * 0.175;
  const h1 = vertical ? H * 0.19 : H * 0.23;
  ctx.save();
  ctx.fillStyle = 'rgba(42,16,18,0.8)';
  ctx.strokeStyle = 'rgba(224,92,68,0.72)';
  ctx.lineWidth = Math.max(2.2, W * 0.0026);
  ctx.beginPath();
  ctx.roundRect(xBox, y1, wBox, h1, W * 0.024);
  ctx.fill();
  ctx.stroke();
  ctx.font = police(W * 0.021, P.texte, 700);
  ctx.fillStyle = '#F28B77';
  ctx.textBaseline = 'middle';
  texteEspace(ctx, 'CE QU’ON CROIT', W / 2, y1 + h1 * 0.21, W * 0.004);
  const rM = blocTexte(ctx, decouper(jour.mythe || 'Écris une idée reçue…', ''), {
    x: xBox + W * 0.045, largeur: wBox - W * 0.09, y: y1 + h1 * 0.32, hauteur: h1 * 0.58,
    tailleMax: W * 0.052, tailleMin: W * 0.03, famille: P.texte, poids: 600, couleur: 'rgba(247,241,227,0.84)', interligne: 1.22,
  });
  const yBarre = (rM.haut + rM.bas) / 2;
  ctx.strokeStyle = '#E05C44';
  ctx.lineWidth = Math.max(4.5, W * 0.0055);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(xBox + W * 0.06, yBarre);
  ctx.lineTo(xBox + wBox - W * 0.06, yBarre);
  ctx.stroke();
  ctx.restore();

  // Encadré 2 : CE QUI EST ÉCRIT (accent lumineux)
  const y2 = y1 + h1 + (vertical ? H * 0.032 : H * 0.035);
  const h2 = vertical ? H * 0.275 : H * 0.335;
  ctx.save();
  ctx.fillStyle = `rgba(${A.voile},0.88)`;
  ctx.strokeStyle = `rgba(${A.lueur},0.88)`;
  ctx.lineWidth = Math.max(2.5, W * 0.003);
  ctx.beginPath();
  ctx.roundRect(xBox, y2, wBox, h2, W * 0.024);
  ctx.fill();
  ctx.stroke();
  ctx.font = police(W * 0.022, P.texte, 700);
  ctx.fillStyle = A.accent;
  ctx.textBaseline = 'middle';
  texteEspace(ctx, 'CE QUI EST ÉCRIT', W / 2, y2 + h2 * 0.16, W * 0.0045);
  const reserveSrc = jour.source ? h2 * 0.19 : 0;
  blocTexte(ctx, decouper(jour.verdict || 'Écris la vérité ou le verset…', jour.verdict || ''), {
    x: xBox + W * 0.05, largeur: wBox - W * 0.1, y: y2 + h2 * 0.24, hauteur: h2 * 0.66 - reserveSrc,
    tailleMax: W * 0.06, tailleMin: W * 0.032, famille: P.titre, poids: 700, couleurDore: A.accentClair, italiqueDore: true, interligne: 1.24,
  });
  if (jour.source) {
    ctx.font = police(W * 0.028, P.texte, 600, 'italic');
    ctx.fillStyle = C.brume;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('— ' + jour.source, W / 2, y2 + h2 * 0.87);
  }
  ctx.restore();

  dessinerSignature(ctx, W / 2, vertical ? H * 0.785 : H * 0.875, W, { compte });
}
