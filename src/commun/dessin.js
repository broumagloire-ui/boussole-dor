// Dessins de la marque Boussole d'Or : emblème, fond étoilé, cartes (4:5 et 9:16), images de la vidéo.
// Utilise seulement l'API Canvas 2D : même rendu dans l'appli (navigateur) et dans l'usine (@napi-rs/canvas).
import { COULEURS as C, POLICES as P, MARQUE } from './marque.js';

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

export function dessinerFond(ctx, W, H, graine, { etoiles = true, filigrane = true } = {}) {
  ctx.fillStyle = C.nuitProfonde;
  ctx.fillRect(0, 0, W, H);
  const g = ctx.createRadialGradient(W * 0.5, H * 0.3, 0, W * 0.5, H * 0.3, Math.max(W, H) * 0.85);
  g.addColorStop(0, C.nuitClaire);
  g.addColorStop(0.45, C.nuit);
  g.addColorStop(1, C.nuitProfonde);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  const h = ctx.createRadialGradient(W * 0.5, H * 1.08, 0, W * 0.5, H * 1.08, W * 0.95);
  h.addColorStop(0, 'rgba(224,165,38,0.20)');
  h.addColorStop(1, 'rgba(224,165,38,0)');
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
    ctx.font = police(W * 0.021, P.texte, 500);
    ctx.fillStyle = C.brume;
    ctx.textBaseline = 'middle';
    texteEspace(ctx, MARQUE.slogan.toUpperCase() + (compte ? '  ·  ' + compte.toUpperCase() : ''), x, y + W * 0.06, W * 0.0035);
  }
  ctx.restore();
}

// ——— Carte du jour (1080×1350 pour les posts, 1080×1920 pour statuts et stories)
// jour : { phrase, or, source, etiquette (texte déjà prêt) }
export function dessinerCarte(ctx, W, H, jour, { etiquette = '', compte = MARQUE.compte, graine } = {}) {
  const vertical = H / W > 1.5;
  dessinerFond(ctx, W, H, graine || jour.date || jour.phrase);
  const m = W * 0.045;
  ctx.save();
  ctx.strokeStyle = 'rgba(224,165,38,0.42)';
  ctx.lineWidth = Math.max(1.5, W * 0.0019);
  ctx.strokeRect(m, m, W - 2 * m, H - 2 * m);
  ctx.restore();
  for (const [cx, cy] of [[m, m], [W - m, m], [m, H - m], [W - m, H - m]]) losange(ctx, cx, cy, W * 0.009, C.or);

  const yEt = vertical ? H * 0.155 : H * 0.11;
  if (etiquette) {
    ctx.save();
    ctx.font = police(W * 0.024, P.texte, 600);
    ctx.fillStyle = C.or;
    ctx.textBaseline = 'middle';
    texteEspace(ctx, etiquette.toUpperCase(), W / 2, yEt, W * 0.0055);
    ctx.restore();
  }
  separateur(ctx, W / 2, yEt + W * 0.05, W * 0.1);

  const zoneY = yEt + W * 0.1;
  const zoneBas = vertical ? H * 0.74 : H * 0.79;
  const reserveSource = jour.source ? W * 0.09 : 0;
  const res = blocTexte(ctx, decouper(jour.phrase, jour.or), {
    x: W * 0.12, largeur: W * 0.76, y: zoneY, hauteur: zoneBas - zoneY - reserveSource,
    tailleMax: W * 0.085, tailleMin: W * 0.04, interligne: 1.3,
  });
  if (jour.source) {
    ctx.save();
    ctx.font = police(W * 0.03, P.texte, 500, 'italic');
    ctx.fillStyle = C.brume;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('— ' + jour.source, W / 2, res.bas + W * 0.055);
    ctx.restore();
  }
  dessinerSignature(ctx, W / 2, vertical ? H * 0.835 : H * 0.875, W, { compte });
}

// ——— Vidéo 9:16
// Regroupe les mots chronométrés ({w, d, f} en secondes) en écrans de 1 à 2 lignes.
export function preparerSousTitres(ctx, mots, W) {
  const taille = W * 0.077;
  ctx.font = police(taille, P.texte, 800);
  const largeurMax = W * 0.76;
  const espace = ctx.measureText(' ').width;
  const segments = [];
  let seg = null, ligne = null;
  const nouveau = () => { seg = { lignes: [], mots: [] }; segments.push(seg); ligne = null; };
  nouveau();
  mots.forEach((m, i) => {
    const w = ctx.measureText(m.w).width;
    if (!ligne || ligne.largeur + espace + w > largeurMax) {
      if (seg.lignes.length === 2) nouveau();
      ligne = { mots: [], largeur: -espace };
      seg.lignes.push(ligne);
    }
    ligne.mots.push({ ...m, largeur: w });
    ligne.largeur += espace + w;
    seg.mots.push(m);
    const finPhrase = /[.!?…:;]["»]?$/.test(m.w) || (/,$/.test(m.w) && seg.mots.length >= 4);
    if (finPhrase && i < mots.length - 1) nouveau();
  });
  const liste = segments.filter((s) => s.mots.length);
  liste.forEach((s, i) => {
    s.debut = s.mots[0].d;
    s.fin = i < liste.length - 1 ? liste[i + 1].mots[0].d : s.mots[s.mots.length - 1].f + 0.4;
  });
  return { segments: liste, taille, espace };
}

function enTete(ctx, W, H, etiquette, a) {
  ctx.save();
  ctx.globalAlpha *= a;
  const y = H * 0.115, taille = W * 0.04, r = W * 0.03, ecart = W * 0.016;
  const lm = largeurMarque(ctx, taille);
  const x0 = W / 2 - (r * 2 + ecart + lm) / 2;
  dessinerEmbleme(ctx, x0 + r, y, r);
  motMarque(ctx, x0 + r * 2 + ecart, y, taille, 'gauche');
  if (etiquette) {
    const txt = etiquette.toUpperCase();
    const f = police(W * 0.021, P.texte, 700);
    ctx.font = f;
    const esp = W * 0.0045;
    const largTxt = [...txt].reduce((s, c) => s + ctx.measureText(c).width, 0) + esp * Math.max(0, txt.length - 1);
    const padX = W * 0.036, hPill = W * 0.062, yPill = y + W * 0.078;
    const xPill = W / 2 - largTxt / 2 - padX, wPill = largTxt + padX * 2, rPill = hPill / 2;
    ctx.fillStyle = 'rgba(224,165,38,0.12)';
    ctx.strokeStyle = 'rgba(224,165,38,0.58)';
    ctx.lineWidth = Math.max(1.5, W * 0.0022);
    ctx.beginPath();
    ctx.roundRect(xPill, yPill - hPill / 2, wPill, hPill, rPill);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = C.orClair;
    ctx.textBaseline = 'middle';
    texteEspace(ctx, txt, W / 2, yPill, esp);
  }
  ctx.restore();
}

function sousTitres(ctx, W, H, v, t, alpha) {
  let k = 0;
  v.segments.forEach((s, i) => { if (s.debut - 0.12 <= t) k = i; });
  const seg = v.segments[k];
  const app = borne((t - (seg.debut - 0.14)) / 0.26);
  // l'écran précédent s'efface en montant, puis le nouveau apparaît (sans se superposer)
  if (app < 0.45 && k > 0) segmentSousTitre(ctx, W, H, v, v.segments[k - 1], t, alpha * (1 - app / 0.45), -douce(app / 0.45) * W * 0.03);
  const aNouveau = k === 0 ? 1 : douce((app - 0.35) / 0.65);
  segmentSousTitre(ctx, W, H, v, seg, t, alpha * aNouveau, (1 - aNouveau) * W * 0.03);
}

function segmentSousTitre(ctx, W, H, v, seg, t, alpha, decalage) {
  if (alpha <= 0.002) return;
  const lh = v.taille * 1.28;
  let y = H * 0.5 - ((seg.lignes.length - 1) * lh) / 2 + decalage;
  // un seul mot doré à la fois : le dernier commencé (il reste doré pendant les petites pauses)
  let courant = null;
  for (const m of seg.mots) if (m.d - 0.03 <= t) courant = m;
  if (courant && t > courant.f + 0.3) courant = null;
  ctx.save();
  ctx.font = police(v.taille, P.texte, 800);
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  for (const ligne of seg.lignes) {
    let x = W / 2 - ligne.largeur / 2;
    for (const m of ligne.mots) {
      const dit = t >= m.d - 0.03;
      const enCours = courant && m.d === courant.d;
      ctx.globalAlpha = alpha * (dit ? 1 : 0.4);
      if (enCours) {
        ctx.fillStyle = C.or;
        ctx.shadowColor = 'rgba(224,165,38,0.6)';
        ctx.shadowBlur = v.taille * 0.35;
      } else {
        ctx.fillStyle = m.dore ? C.orClair : C.ivoire;
        ctx.shadowBlur = 0;
        ctx.shadowColor = 'rgba(0,0,0,0)';
      }
      ctx.fillText(m.w, x, y);
      x += m.largeur + v.espace;
    }
    y += lh;
  }
  ctx.restore();
}

// v : { fond (canvas statique), etoiles, jour, etiquette, segments, taille, espace, debutVoix, finVoix, duree }
export function dessinerImageVideo(ctx, W, H, v, t) {
  ctx.drawImage(v.fond, 0, 0);
  dessinerEmbleme(ctx, W * 0.5, H * 0.5, W * 0.62, { alpha: 0.045, rotation: t * 0.035, centre: 'rgba(0,0,0,0)' });
  dessinerEtoiles(ctx, W, H, v.etoiles, t);
  const outro = v.finVoix + 0.45;

  // En-tête permanent (marque + thème du jour), présent dès la première image
  const aTete = douce(t / 0.3) * (1 - borne((t - outro) / 0.4));
  if (aTete > 0) enTete(ctx, W, H, v.etiquette, aTete);
  // Sous-titres synchronisés avec la voix
  if (t < outro + 0.4) {
    const a = borne(t / 0.2) * (1 - borne((t - outro) / 0.35));
    if (a > 0) sousTitres(ctx, W, H, v, t, a);
  }
  // Bandeau discret de référence biblique/source pendant le corps de la vidéo
  if (v.jour.source && t < outro + 0.3) {
    const aSrc = douce((t - 0.8) / 0.5) * (1 - borne((t - outro) / 0.35));
    if (aSrc > 0) {
      ctx.save();
      ctx.globalAlpha *= aSrc * 0.9;
      separateur(ctx, W / 2, H * 0.655, W * 0.06);
      ctx.font = police(W * 0.027, P.texte, 600, 'italic');
      ctx.fillStyle = C.brume;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('— ' + v.jour.source, W / 2, H * 0.69);
      ctx.restore();
    }
  }
  // Fin : la phrase du jour, puis la signature et l'appel à l'action
  if (t >= outro) {
    const a = douce((t - outro - 0.15) / 0.6);
    ctx.save();
    ctx.globalAlpha *= a;
    separateur(ctx, W / 2, H * 0.27, W * 0.1);
    const res = blocTexte(ctx, decouper(v.jour.phrase, v.jour.or), {
      x: W * 0.13, largeur: W * 0.74, y: H * 0.3, hauteur: H * 0.32, tailleMax: W * 0.08, tailleMin: W * 0.045,
    });
    if (v.jour.source) {
      ctx.font = police(W * 0.03, P.texte, 500, 'italic');
      ctx.fillStyle = C.brume;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('— ' + v.jour.source, W / 2, res.bas + W * 0.05);
    }
    ctx.restore();
    const b = douce((t - outro - 1.0) / 0.6);
    if (b > 0) {
      dessinerSignature(ctx, W / 2, H * 0.7, W, { alpha: b });
      ctx.save();
      ctx.globalAlpha *= b;
      ctx.font = police(W * 0.033, P.texte, 600);
      ctx.fillStyle = C.orClair;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('Enregistre pour relire. Partage à un proche.', W / 2, H * 0.79);
      ctx.restore();
    }
  }
  // Barre de progression dorée ultra-fine en bas (favorise la complétion jusqu'à la fin)
  const prog = borne(t / Math.max(0.1, v.duree));
  const hBarre = Math.max(6, Math.round(H * 0.004));
  ctx.save();
  ctx.fillStyle = 'rgba(224,165,38,0.18)';
  ctx.fillRect(0, H - hBarre, W, hBarre);
  ctx.fillStyle = C.or;
  ctx.fillRect(0, H - hBarre, W * prog, hBarre);
  ctx.restore();
}
