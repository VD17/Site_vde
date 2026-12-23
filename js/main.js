// Page : menu, bascule entre les deux versions, puis mise en route de la scène quand elle est demandée.
import { CHAPITRES } from './recit.js';
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)], racine = document.documentElement;
const index = $('#index');
const etat = { ici: 0, aller: null, theme: null };

// clair ou sombre : le choix est gardé ; sans choix, la page suit le réglage de l'appareil
const boutons = $$('.theme'), systeme = matchMedia('(prefers-color-scheme: dark)');
const habiller = () => {
  const s = racine.dataset.theme === 'sombre'; boutons.forEach(b => { b.ariaLabel = b.title = s ? b.dataset.clair : b.dataset.sombre; });
  $('meta[name=theme-color]').content = s ? '#111215' : '#e8eaec'; $$('.piece').forEach(i => { const u = 'images/' + (s ? 'nuit/' : '') + i.getAttribute('src').split('/').pop(); if (i.getAttribute('src') !== u) i.src = u; });
};
const changer = (s, b) => {
  const faire = () => { racine.dataset.theme = s ? 'sombre' : 'clair'; habiller(); etat.theme?.(s); };
  if (!b || !document.startViewTransition || matchMedia('(prefers-reduced-motion: reduce)').matches) return faire();
  const r = b.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2; racine.style.setProperty('--ox', x + 'px'); racine.style.setProperty('--oy', y + 'px'); racine.style.setProperty('--or', Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y)) + 'px');
  document.startViewTransition(faire);      // le nouveau thème s'ouvre en cercle depuis le bouton
};
boutons.forEach(b => b.addEventListener('click', () => { const s = racine.dataset.theme !== 'sombre'; try { localStorage.setItem('theme', s ? 'sombre' : 'clair'); } catch {} changer(s, b); }));
systeme.addEventListener('change', e => { let choix = null; try { choix = localStorage.getItem('theme'); } catch {} if (!choix) changer(e.matches); });
habiller();

$('.ouvre').addEventListener('click', () => {
  $$('nav a', index).forEach(a => a.hash === '#' + CHAPITRES[etat.ici] && racine.classList.contains('scene') ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current'));
  index.showModal();
});
$('.ferme').addEventListener('click', () => index.close());
index.addEventListener('click', e => { if (e.target === index || e.target.tagName === 'NAV') index.close(); });

// repère de section dans l'en-tête
const reperes = $$('.reperes a'), debuts = reperes.map(a => CHAPITRES.indexOf(a.hash.slice(1)));
etat.passage = i => { const k = debuts.findLastIndex(d => d <= i); reperes.forEach((a, j) => j === k ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current')); };

// liens internes : dans la scène, on va au centre du chapitre
document.addEventListener('click', e => {
  const a = e.target.closest?.('a[href^="#"]'); if (!a) return; const menu = index.contains(a); if (menu) index.close();
  const cible = document.getElementById(a.hash.slice(1)), sec = cible?.closest('section'); if (!sec || !etat.aller || !racine.classList.contains('scene')) return;
  e.preventDefault(); etat.aller(CHAPITRES.indexOf(sec.id)); try { history.scrollRestoration = 'manual'; if (a.hash !== location.hash) history.pushState(null, '', a.hash); } catch {}; sec.tabIndex = -1; sec.focus({ preventScroll: true });
});
$$('.bascule').forEach(b => b.addEventListener('click', () => {
  try { localStorage.setItem('version', b.dataset.version); } catch {}
  const u = new URL(location.href); u.searchParams.set('version', b.dataset.version); if (etat.aller) u.hash = CHAPITRES[etat.ici]; location.href = u.href;
}));

const repli = () => { racine.classList.remove('scene', 'pret'); racine.classList.add('sans3d'); etat.aller = etat.theme = null; };
// la langue change, le chapitre reste
$('.langue').addEventListener('click', e => { if (etat.aller) e.currentTarget.href = e.currentTarget.getAttribute('href').split('#')[0] + '#' + CHAPITRES[etat.ici]; });
if (racine.classList.contains('scene')) import('./scene.js').then(m => m.demarrer(etat, repli)).catch(e => { console.error(e); repli(); });
