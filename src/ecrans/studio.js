// Studio v2 réactif : mode Verdict (Ce qu'on croit / Ce qui est écrit) ou Citation, 4 ambiances, Galerie et bonus.
import { BONUS } from '../packs.js';
import { RESEAUX, partagerImage, sauvegarderImageGalerie } from '../partage.js';
import { imageCarte, imageVerdict } from '../rendu.js';
import { reglages } from '../etat.js';
import { MARQUE, AMBIANCES } from '../commun/marque.js';
import { esc, toast, ouvrirFeuille, fermerFeuille, EMBLEME_SVG, $, $$ } from '../ui.js';
import { copier, vibrer, estNatif } from '../natif.js';

const CLE = 'bdo.studio';
const lireBrouillon = () => { try { return JSON.parse(localStorage.getItem(CLE)) || {}; } catch { return {}; } };
const sauver = (b) => { try { localStorage.setItem(CLE, JSON.stringify(b)); } catch { /* plein */ } };

export function vueStudio(racine) {
  const b = {
    mode: 'verdict',
    ambiance: 'obsidienne',
    mythe: '',
    verdict: '',
    phrase: '',
    or: '',
    source: '',
    etiquette: 'Ce qui est écrit',
    format: 'carre',
    ...lireBrouillon(),
  };
  let image = null;

  function rendreFormulaire() {
    const estVerdict = b.mode === 'verdict';
    racine.innerHTML = `
      <header class="entete">${EMBLEME_SVG}<div><h1>Studio <em>réactif</em></h1><p class="sous">Réagis à un sujet en 30 s aux couleurs de ${esc(MARQUE.compte || MARQUE.nom)}</p></div></header>
      <section class="carte">
        <div class="onglets">
          <button data-mode="verdict" class="${estVerdict ? 'actif' : ''}">⚔️ Mythe / Vérité</button>
          <button data-mode="citation" class="${!estVerdict ? 'actif' : ''}">✦ Citation</button>
        </div>
        <div class="onglets">
          <button data-format="carre" class="${b.format === 'carre' ? 'actif' : ''}">Post 4:5</button>
          <button data-format="statut" class="${b.format === 'statut' ? 'actif' : ''}">Statut 9:16</button>
        </div>
        <div class="puces" style="margin-bottom:12px">
          ${Object.entries(AMBIANCES).map(([k, A]) => `<button class="puce ${b.ambiance === k ? 'vert' : ''}" data-amb="${k}">${esc(A.nom)}</button>`).join('')}
        </div>
        <div class="studio-apercu"><img alt="Aperçu du visuel" id="apercu"></div>
        ${estVerdict
          ? `<label class="champ"><span>Ce qu'on croit (le mythe barré en rouge)</span><textarea id="mythe" maxlength="120" placeholder="Ex. : L'argent est la racine de tous les maux.">${esc(b.mythe)}</textarea></label>
             <label class="champ"><span>Ce qui est écrit (la vérité en doré)</span><textarea id="verdict" maxlength="150" placeholder="Ex. : C'est l'amour de l'argent qui est une racine de tous les maux.">${esc(b.verdict)}</textarea></label>`
          : `<label class="champ"><span>Ta phrase (160 caractères max.)</span><textarea id="phrase" maxlength="160" placeholder="Écris ici ton message…">${esc(b.phrase)}</textarea></label>
             <label class="champ"><span>Mots en or (copie-les depuis ta phrase)</span><input type="text" id="or" value="${esc(b.or)}" placeholder="Ex. : la vérité"></label>`}
        <div class="rangee">
          <label class="champ"><span>Badge en haut</span><input type="text" id="etiquette" maxlength="40" value="${esc(b.etiquette)}"></label>
          <label class="champ"><span>Référence / Source</span><input type="text" id="source" maxlength="40" value="${esc(b.source)}" placeholder="Ex. : 1 Timothée 6:10"></label>
        </div>
        <div class="rangee">
          <button class="bouton" data-partager>Partager vers…</button>
          <button class="bouton secondaire" data-copier>Copier la légende</button>
        </div>
        ${estNatif ? '<button class="bouton discret plein petit" data-galerie style="margin-top:10px">📥 Enregistrer dans la Galerie</button>' : ''}
      </section>
      <section class="carte">
        <h3>Contenus bonus</h3>
        <p class="brume petit" style="margin-top:-4px">Prêts à publier le jour venu : image, vidéo, audio et légende.</p>
        <div class="liste">${BONUS.map((x) => `<a class="item" href="#/bonus/${esc(x.id)}" style="color:inherit;text-decoration:none"><span><span class="grand">${esc(x.etiquette)}</span><br><span class="petit brume">${esc(x.titre)}</span></span><span class="chev">›</span></a>`).join('')}</div>
      </section>`;
    brancher();
    dessiner();
  }

  const lire = () => {
    if (b.mode === 'verdict') {
      b.mythe = ($('#mythe', racine)?.value || '').trim();
      b.verdict = ($('#verdict', racine)?.value || '').trim();
    } else {
      b.phrase = ($('#phrase', racine)?.value || '').trim();
      b.or = ($('#or', racine)?.value || '').trim();
    }
    b.source = ($('#source', racine)?.value || '').trim();
    b.etiquette = ($('#etiquette', racine)?.value || '').trim();
    sauver(b);
  };

  let minuteur;
  async function dessiner() {
    const compte = reglages.get().compte || MARQUE.compte;
    if (b.mode === 'verdict') {
      image = await imageVerdict(
        { mythe: b.mythe, verdict: b.verdict, source: b.source, ambiance: b.ambiance, etiquette: b.etiquette },
        b.format,
        { etiquetteLibre: b.etiquette, compte },
      );
    } else {
      image = await imageCarte(
        { phrase: b.phrase || 'Écris ta phrase pour voir le visuel.', or: b.or, source: b.source, theme: 'special', ambiance: b.ambiance, etiquette: b.etiquette },
        b.format,
        { etiquetteLibre: b.etiquette, compte },
      );
    }
    const img = $('#apercu', racine);
    if (img) img.src = image;
  }

  const texte = () => {
    const compte = reglages.get().compte || MARQUE.compte;
    if (b.mode === 'verdict') {
      return [
        `❌ Ce qu'on croit : ${b.mythe}`,
        `✅ Ce qui est écrit : ${b.verdict}${b.source ? ` (${b.source})` : ''}`,
        "Et toi, qu'en penses-tu ? Dis-le en commentaire 👇",
        `🧭 ${MARQUE.nom} · ${compte}`,
        `${MARQUE.hashtag} #Verite #Bible`,
      ].filter(Boolean).join('\n\n');
    }
    return [
      `${b.phrase}${b.source ? ' — ' + b.source : ''}`,
      `🧭 ${MARQUE.nom} · ${compte}`,
      `${MARQUE.hashtag} #Sagesse #Verite`,
    ].join('\n\n');
  };

  function brancher() {
    racine.oninput = () => { lire(); clearTimeout(minuteur); minuteur = setTimeout(dessiner, 300); };
    $$('[data-mode]', racine).forEach((x) => x.addEventListener('click', () => { b.mode = x.dataset.mode; sauver(b); rendreFormulaire(); }));
    $$('[data-format]', racine).forEach((x) => x.addEventListener('click', () => {
      b.format = x.dataset.format;
      sauver(b);
      $$('[data-format]', racine).forEach((el) => el.classList.toggle('actif', el === x));
      dessiner();
    }));
    $$('[data-amb]', racine).forEach((x) => x.addEventListener('click', () => {
      b.ambiance = x.dataset.amb;
      sauver(b);
      $$('[data-amb]', racine).forEach((el) => el.classList.toggle('vert', el === x));
      dessiner();
    }));
    $('[data-copier]', racine).addEventListener('click', async () => { if (await copier(texte())) { vibrer(); toast('Légende copiée ✓'); } });
    $('[data-galerie]', racine)?.addEventListener('click', async () => {
      if (b.mode === 'verdict' ? (!b.mythe && !b.verdict) : !b.phrase) { toast("Écris d'abord ton texte"); return; }
      try {
        await sauvegarderImageGalerie(image, 'studio-' + Date.now());
        vibrer();
        toast('Enregistré dans la Galerie ✓');
      } catch (e) { toast(e.message || 'Enregistrement impossible'); }
    });
    $('[data-partager]', racine).addEventListener('click', () => {
      if (b.mode === 'verdict' ? (!b.mythe && !b.verdict) : !b.phrase) { toast("Écris d'abord ton texte"); return; }
      const reseaux = ['tiktok', 'instagram', 'whatsapp', 'chaineWhatsapp', 'telegram', 'threads', 'facebook'];
      const p = ouvrirFeuille(`<h2>Partager vers…</h2><div class="liste">${reseaux.map((r) => `<button class="item" data-vers="${r}"><span class="pastille" style="width:30px;height:30px;border-radius:9px;display:grid;place-items:center;font-weight:800;font-size:.8rem;background:${RESEAUX[r].couleur}">${RESEAUX[r].lettre}</span><span class="grand">${esc(RESEAUX[r].nom)}</span><span class="chev">›</span></button>`).join('')}
        <button class="item" data-vers=""><span class="grand">Autre appli ou enregistrer…</span><span class="chev">›</span></button></div>`);
      p.addEventListener('click', async (e) => {
        const v = e.target.closest('[data-vers]');
        if (!v) return;
        try {
          const ok = await partagerImage(image, 'studio-' + Date.now(), texte(), v.dataset.vers || null);
          fermerFeuille();
          toast(ok ? 'Légende copiée ✓ colle-la si besoin.' : 'Légende copiée ✓ (le partage se fait sur le téléphone)');
        } catch (err) { toast(err.message || 'Partage impossible'); }
      });
    });
  }

  rendreFormulaire();
}
