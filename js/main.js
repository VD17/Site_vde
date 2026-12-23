// Page : menu, bascule entre les deux versions, puis mise en route de la scène quand elle est demandée.
import { CHAPITRES } from './recit.js';
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)], racine = document.documentElement;
const index = $('#index');
const etat = { ici: 0, aller: null };
$('.ouvre').addEventListener('click', () => {
  $$('nav a', index).forEach(a => a.hash === '#' + CHAPITRES[etat.ici] && racine.classList.contains('scene') ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current'));
  index.showModal();
});
$('.ferme').addEventListener('click', () => index.close());
index.addEventListener('click', e => { if (e.target === index || e.target.tagName === 'NAV') index.close(); });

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

const repli = () => { racine.classList.remove('scene', 'pret'); racine.classList.add('sans3d'); etat.aller = null; };
// la langue change, le chapitre reste
$('.langue').addEventListener('click', e => { if (etat.aller) e.currentTarget.href = e.currentTarget.getAttribute('href').split('#')[0] + '#' + CHAPITRES[etat.ici]; });
if (racine.classList.contains('scene')) import('./scene.js').then(m => m.demarrer(etat, repli)).catch(e => { console.error(e); repli(); });
