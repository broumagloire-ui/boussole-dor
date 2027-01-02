// Petits outils d'interface : échappement, toast, fenêtre du bas, icônes.
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const $ = (sel, racine = document) => racine.querySelector(sel);
export const $$ = (sel, racine = document) => [...racine.querySelectorAll(sel)];

let minuteur;
export function toast(msg, duree = 2800) {
  const t = document.getElementById('toast');
  t.textContent = msg;
  t.hidden = false;
  clearTimeout(minuteur);
  minuteur = setTimeout(() => { t.hidden = true; }, duree);
}

// Fenêtre qui monte du bas ; renvoie le panneau (pour y brancher des événements)
export function ouvrirFeuille(html) {
  const f = document.getElementById('feuille');
  f.innerHTML = `<div class="panneau" role="dialog" aria-modal="true"><div class="poignee"></div>${html}</div>`;
  f.hidden = false;
  f.onclick = (e) => { if (e.target === f) fermerFeuille(); };
  return f.querySelector('.panneau');
}
export function fermerFeuille() {
  const f = document.getElementById('feuille');
  f.hidden = true;
  f.innerHTML = '';
}
export const feuilleOuverte = () => !document.getElementById('feuille').hidden;

// Phrase avec les mots dorés en italique doré (HTML)
export function phraseHtml(phrase, or) {
  const p = esc(phrase).replace(/'/g, '’');
  if (!or) return p;
  const i = phrase.toLowerCase().indexOf(or.toLowerCase());
  if (i < 0) return p;
  return esc(phrase.slice(0, i)).replace(/'/g, '’') + '<em>' + esc(phrase.slice(i, i + or.length)).replace(/'/g, '’') + '</em>' + esc(phrase.slice(i + or.length)).replace(/'/g, '’');
}

export const formatOctets = (n) => (n > 1e6 ? (n / 1e6).toFixed(1).replace('.', ',') + ' Mo' : Math.max(1, Math.round(n / 1e3)) + ' Ko');

export const EMBLEME_SVG = `<svg class="embleme" viewBox="0 0 100 100" aria-hidden="true"><defs><linearGradient id="go" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#FFE7A8"/><stop offset=".45" stop-color="#E0A526"/><stop offset="1" stop-color="#A8761A"/></linearGradient></defs><circle cx="50" cy="50" r="46" fill="none" stroke="url(#go)" stroke-width="5"/><circle cx="50" cy="50" r="39" fill="none" stroke="url(#go)" stroke-width="1.6"/><g transform="translate(50 50)"><g fill="#F4D58D"><path d="M0-24L-4.5 0H0z" transform="rotate(45)"/><path d="M0-24L-4.5 0H0z" transform="rotate(135)"/><path d="M0-24L-4.5 0H0z" transform="rotate(225)"/><path d="M0-24L-4.5 0H0z" transform="rotate(315)"/></g><g fill="#A8761A"><path d="M0-24L4.5 0H0z" transform="rotate(45)"/><path d="M0-24L4.5 0H0z" transform="rotate(135)"/><path d="M0-24L4.5 0H0z" transform="rotate(225)"/><path d="M0-24L4.5 0H0z" transform="rotate(315)"/></g><g fill="#E0A526"><path d="M0-34L-6.5 0H0z" transform="rotate(90)"/><path d="M0-34L-6.5 0H0z" transform="rotate(180)"/><path d="M0-34L-6.5 0H0z" transform="rotate(270)"/></g><g fill="#A8761A"><path d="M0-34L6.5 0H0z" transform="rotate(90)"/><path d="M0-34L6.5 0H0z" transform="rotate(180)"/><path d="M0-34L6.5 0H0z" transform="rotate(270)"/></g><path d="M0-42L-7 0H0z" fill="#FFE7A8"/><path d="M0-42L7 0H0z" fill="#E0A526"/><circle r="4.6" fill="#0B1F3A" stroke="#F4D58D" stroke-width="1.4"/></g></svg>`;

const ic = (d) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
export const ICONES = {
  auj: ic('<circle cx="12" cy="12" r="9"/><path d="M15.5 8.5l-2 5-5 2 2-5z"/>'),
  cal: ic('<rect x="3.5" y="5" width="17" height="15" rx="3"/><path d="M3.5 10h17M8 3v4M16 3v4"/>'),
  studio: ic('<path d="M4 20l4-1 10-10-3-3L5 16z"/><path d="M14 7l3 3"/><path d="M19 3l.6 1.4L21 5l-1.4.6L19 7l-.6-1.4L17 5l1.4-.6z"/>'),
  cap: ic('<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4.5"/><circle cx="12" cy="12" r="1" fill="currentColor"/>'),
  croissance: ic('<path d="M3 17l6-6 4 4 8-8"/><path d="M15 7h6v6"/>'),
  regl: ic('<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>'),
  copier: ic('<rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V5a2 2 0 0 1 2-2h8"/>'),
  telecharger: ic('<path d="M12 4v11M7 10l5 5 5-5M5 20h14"/>'),
  partager: ic('<circle cx="18" cy="5" r="2.5"/><circle cx="6" cy="12" r="2.5"/><circle cx="18" cy="19" r="2.5"/><path d="M8.2 10.8l7.6-4.4M8.2 13.2l7.6 4.4"/>'),
};
