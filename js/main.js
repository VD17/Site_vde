// Page : menu, bascule entre les deux versions, puis mise en route de la scène quand elle est demandée.
import { CHAPITRES } from './recit.js';
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)], racine = document.documentElement;
const NS = 'http://www.w3.org/2000/svg', trace = (svg, tag, at) => { const e = document.createElementNS(NS, tag); for (const k in at) e.setAttribute(k, at[k]); svg.append(e); return e; };

/** Le cadran : une graduation par chapitre, un index fixe à midi. Rend l'élément qui tourne. */
function cadran(svg, R, n = CHAPITRES.length) {
  const g = trace(svg, 'g', {}); trace(g, 'circle', { r: R }); trace(g, 'circle', { r: R * .3 });
  for (let i = 0; i < n * 4; i++) { const a = i / (n * 4) * 2 * Math.PI, k = i % 4 ? .92 : .8, x = Math.sin(a), y = -Math.cos(a); trace(g, 'path', { d: `M${x * R * k} ${y * R * k}L${x * R * .97} ${y * R * .97}`, 'stroke-opacity': i % 4 ? .5 : 1 }); }
  trace(svg, 'path', { d: `M0 ${-R * 1.02}l${-R * .07} ${-R * .13}h${R * .14}Z`, style: 'fill:currentColor' }); return g;
}
const index = $('#index'), petit = cadran($('.ouvre svg'), 20), grand = cadran($('#index svg'), 100), pas = 360 / CHAPITRES.length;
const etat = { ici: 0, aller: null };
const tourner = i => { grand.style.rotate = `${-i * pas}deg`; };
$('.ouvre').addEventListener('click', () => {
  $$('nav a', index).forEach(a => a.hash === '#' + CHAPITRES[etat.ici] && racine.classList.contains('scene') ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current'));
  tourner(etat.ici); index.showModal();
});
$('.ferme').addEventListener('click', () => index.close());
index.addEventListener('click', e => { if (e.target === index || e.target.tagName === 'NAV') index.close(); });
$$('nav a', index).forEach(a => { const i = CHAPITRES.indexOf(a.hash.slice(1)); for (const e of ['pointerenter', 'focus']) a.addEventListener(e, () => tourner(i)); });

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

const repli = () => { racine.classList.remove('scene', 'pret', 'clair'); racine.classList.add('sans3d'); etat.aller = null; };
// la langue change, le chapitre reste
$('.langue').addEventListener('click', e => { if (etat.aller) e.currentTarget.href = e.currentTarget.getAttribute('href').split('#')[0] + '#' + CHAPITRES[etat.ici]; });
if (racine.classList.contains('scene')) import('./scene.js').then(m => m.demarrer(etat, a => { petit.setAttribute('transform', `rotate(${a})`); }, repli)).catch(e => { console.error(e); repli(); });
