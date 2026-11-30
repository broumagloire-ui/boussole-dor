// Images des pages de réseaux sociaux (photo de profil, couverture Facebook, bannière YouTube).
// Usage : node outils/kit-reseaux.mjs   → OneDrive\…\Boussole d'Or\Kit pages\
import { writeFileSync, mkdirSync } from 'node:fs';
import path from 'node:path';
import { createCanvas } from '../usine/toile.mjs';
import { dessinerEmbleme, dessinerFond, dessinerSignature, police, texteEspace } from '../src/commun/dessin.js';
import { COULEURS as C, POLICES as P, MARQUE } from '../src/commun/marque.js';

const DEST = "C:\\Users\\broum\\OneDrive\\Documents\\Environnement travail claude\\Boussole d'Or\\Kit pages";
mkdirSync(DEST, { recursive: true });
const sauver = (c, nom, jpeg = false) => writeFileSync(path.join(DEST, nom), jpeg ? c.encodeSync('jpeg', 92) : c.encodeSync('png'));

function fondUni(x, W, H) {
  const g = x.createRadialGradient(W * 0.5, H * 0.38, 0, W * 0.5, H * 0.38, Math.max(W, H) * 0.75);
  g.addColorStop(0, C.nuitClaire);
  g.addColorStop(1, C.nuitProfonde);
  x.fillStyle = g;
  x.fillRect(0, 0, W, H);
}

// Photo de profil : l'emblème seul, bien centré (les réseaux la découpent en cercle)
{
  const n = 1080, c = createCanvas(n, n), x = c.getContext('2d');
  fondUni(x, n, n);
  dessinerEmbleme(x, n / 2, n / 2, n * 0.34);
  sauver(c, 'profil-1080.png');
}

// Bandeau horizontal : emblème + nom + slogan centrés dans la zone sûre
function bandeau(W, H, zoneH, nom) {
  const c = createCanvas(W, H), x = c.getContext('2d');
  dessinerFond(x, W, H, 'bandeau-' + nom, { filigrane: false });
  // grand filigrane à droite
  dessinerEmbleme(x, W * 0.86, H * 0.5, H * 0.62, { alpha: 0.06, rotation: 0.2, centre: 'rgba(0,0,0,0)' });
  const cy = H / 2;
  const r = zoneH * 0.34;
  const taille = zoneH * 0.3;
  x.font = police(taille, P.titre, 700);
  const w1 = x.measureText('Boussole ').width;
  x.font = police(taille, P.titre, 700, 'italic');
  const w2 = x.measureText('d\u2019Or').width;
  const ecart = zoneH * 0.12;
  const total = r * 2 + ecart + w1 + w2;
  const x0 = W / 2 - total / 2;
  dessinerEmbleme(x, x0 + r, cy, r);
  x.textBaseline = 'middle';
  x.textAlign = 'left';
  x.font = police(taille, P.titre, 700); x.fillStyle = C.ivoire; x.fillText('Boussole ', x0 + r * 2 + ecart, cy - zoneH * 0.08);
  x.font = police(taille, P.titre, 700, 'italic'); x.fillStyle = C.or; x.fillText('d\u2019Or', x0 + r * 2 + ecart + w1, cy - zoneH * 0.08);
  x.font = police(zoneH * 0.075, P.texte, 600);
  x.fillStyle = C.orClair;
  texteEspace(x, MARQUE.slogan.toUpperCase(), x0 + r * 2 + ecart + (w1 + w2) / 2, cy + zoneH * 0.2, zoneH * 0.012);
  return c;
}
sauver(bandeau(1640, 624, 360, 'facebook'), 'couverture-facebook-1640x624.jpg', true);
sauver(bandeau(2560, 1440, 423, 'youtube'), 'banniere-youtube-2560x1440.jpg', true);
// Couverture carrée pour une chaîne (WhatsApp/Telegram) ou une publication d'annonce
{
  const n = 1080, c = createCanvas(n, n), x = c.getContext('2d');
  dessinerFond(x, n, n, 'annonce', { filigrane: false });
  dessinerEmbleme(x, n / 2, n * 0.4, n * 0.22);
  dessinerSignature(x, n / 2, n * 0.72, n);
  x.font = police(n * 0.032, P.texte, 600);
  x.fillStyle = C.orClair;
  x.textAlign = 'center';
  x.fillText('Une dose de courage, chaque jour.', n / 2, n * 0.86);
  sauver(c, 'annonce-1080.png');
}
console.log('Kit dans ' + DEST);
