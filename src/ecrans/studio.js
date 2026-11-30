// Studio : créer son propre visuel aux couleurs de la marque, et accès aux contenus bonus.
import { BONUS } from '../packs.js';
import { RESEAUX, partagerImage } from '../partage.js';
import { imageCarte } from '../rendu.js';
import { reglages } from '../etat.js';
import { MARQUE } from '../commun/marque.js';
import { esc, toast, ouvrirFeuille, fermerFeuille, EMBLEME_SVG, $, $$ } from '../ui.js';
import { copier, vibrer } from '../natif.js';

const CLE = 'bdo.studio';
const lireBrouillon = () => { try { return JSON.parse(localStorage.getItem(CLE)) || {}; } catch { return {}; } };
const sauver = (b) => { try { localStorage.setItem(CLE, JSON.stringify(b)); } catch { /* plein */ } };

export function vueStudio(racine) {
  const b = { phrase: '', or: '', source: '', etiquette: 'Pensée du jour', format: 'carre', ...lireBrouillon() };
  let image = null;

  racine.innerHTML = `
    <header class="entete">${EMBLEME_SVG}<div><h1>Studio</h1><p class="sous">Crée ton visuel aux couleurs de ${esc(MARQUE.nom)}</p></div></header>
    <section class="carte">
      <div class="onglets"><button data-format="carre">Post 4:5</button><button data-format="statut">Statut 9:16</button></div>
      <div class="studio-apercu"><img alt="Aperçu du visuel" id="apercu"></div>
      <label class="champ"><span>Ta phrase (160 caractères max.)</span><textarea id="phrase" maxlength="160" placeholder="Écris ici ton message d'encouragement…">${esc(b.phrase)}</textarea></label>
      <label class="champ"><span>Mots en or (copie-les depuis ta phrase)</span><input type="text" id="or" value="${esc(b.or)}" placeholder="Ex. : ne lâche rien"></label>
      <div class="rangee">
        <label class="champ"><span>Petit titre en haut</span><input type="text" id="etiquette" maxlength="40" value="${esc(b.etiquette)}"></label>
        <label class="champ"><span>Source (facultatif)</span><input type="text" id="source" maxlength="40" value="${esc(b.source)}" placeholder="Ex. : Proverbe africain"></label>
      </div>
      <div class="rangee">
        <button class="bouton" data-partager>Partager vers…</button>
        <button class="bouton secondaire" data-copier>Copier le texte</button>
      </div>
    </section>
    <section class="carte">
      <h3>Contenus bonus</h3>
      <p class="brume petit" style="margin-top:-4px">Prêts à publier le jour venu : image, vidéo, audio et légende.</p>
      <div class="liste">${BONUS.map((x) => `<a class="item" href="#/bonus/${esc(x.id)}" style="color:inherit;text-decoration:none"><span><span class="grand">${esc(x.etiquette)}</span><br><span class="petit brume">${esc(x.titre)}</span></span><span class="chev">›</span></a>`).join('')}</div>
    </section>`;

  const lire = () => {
    b.phrase = $('#phrase', racine).value.trim();
    b.or = $('#or', racine).value.trim();
    b.source = $('#source', racine).value.trim();
    b.etiquette = $('#etiquette', racine).value.trim();
    sauver(b);
  };
  const jour = () => ({ phrase: b.phrase || 'Écris ta phrase pour voir le visuel.', or: b.or, source: b.source, theme: 'special', etiquette: b.etiquette });

  let minuteur;
  async function dessiner() {
    $$('[data-format]', racine).forEach((x) => x.classList.toggle('actif', x.dataset.format === b.format));
    image = await imageCarte(jour(), b.format, { etiquetteLibre: b.etiquette, compte: reglages.get().compte });
    $('#apercu', racine).src = image;
  }
  racine.addEventListener('input', () => { lire(); clearTimeout(minuteur); minuteur = setTimeout(dessiner, 350); });
  $$('[data-format]', racine).forEach((x) => x.addEventListener('click', () => { b.format = x.dataset.format; sauver(b); dessiner(); }));
  const texte = () => `${b.phrase}${b.source ? ' — ' + b.source : ''}\n\n🧭 ${MARQUE.nom} · ${MARQUE.slogan}\n\n${MARQUE.hashtag} #Motivation`;
  $('[data-copier]', racine).addEventListener('click', async () => { if (await copier(texte())) { vibrer(); toast('Copié ✓'); } });
  $('[data-partager]', racine).addEventListener('click', () => {
    if (!b.phrase) { toast("Écris d'abord ta phrase"); return; }
    const reseaux = ['whatsapp', 'facebook', 'instagram', 'telegram', 'threads'];
    const p = ouvrirFeuille(`<h2>Partager vers…</h2><div class="liste">${reseaux.map((r) => `<button class="item" data-vers="${r}"><span class="pastille" style="width:30px;height:30px;border-radius:9px;display:grid;place-items:center;font-weight:800;font-size:.8rem;background:${RESEAUX[r].couleur}">${RESEAUX[r].lettre}</span><span class="grand">${esc(RESEAUX[r].nom)}</span><span class="chev">›</span></button>`).join('')}
      <button class="item" data-vers=""><span class="grand">Autre appli ou enregistrer…</span><span class="chev">›</span></button></div>`);
    p.addEventListener('click', async (e) => {
      const v = e.target.closest('[data-vers]');
      if (!v) return;
      try {
        const ok = await partagerImage(image, 'studio-' + Date.now(), texte(), v.dataset.vers || null);
        fermerFeuille();
        toast(ok ? 'Texte copié ✓ colle-le si besoin.' : 'Texte copié ✓ (le partage se fait sur le téléphone)');
      } catch (err) { toast(err.message || 'Partage impossible'); }
    });
  });
  dessiner();
}
