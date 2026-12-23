// La scène : le défilement donne un temps t (0 à 15, un entier par chapitre) ; tout le reste en découle.
import { THREE, rad } from './core.js';
import { studio } from './studio.js';
import { tirage } from './rendu.js';
import { blocs as fabrique } from './blocs.js';
import { figures, survol } from './figures.js';
import { CHAPITRES, N, CAMERA, FONDS, NUIT } from './recit.js';

const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), lerp = (a, b, k) => a + (b - a) * k;
const doux = x => { x = clamp(x); return x * x * x * (x * (x * 6 - 15) + 10); }, passe = (x, a, b) => doux((x - a) / (b - a));
const racine = document.documentElement;

export async function demarrer(etat, repli) {
  const fin = new AbortController(), ecoute = (cible, nom, f) => cible.addEventListener(nom, f, { signal: fin.signal });
  const calme = matchMedia('(prefers-reduced-motion: reduce)').matches, tactile = matchMedia('(pointer:coarse)').matches, etroit = Math.min(innerWidth, innerHeight) < 600;
  const cv = $('#scene'), voile = $('#voile'), nappe = $('#nappe'), nb = etroit ? 2400 : 4200, gros = etroit ? 420 : 900;
  let dpr = Math.min(devicePixelRatio, etroit ? 1.75 : 2);
  const { renderer, scene, rig, key, rim, suivre } = studio(cv, { dpr }); if (etroit) key.shadow.mapSize.set(1024, 1024);
  const cam = new THREE.PerspectiveCamera(24, 1, 1, 1500), tirer = tirage(renderer, { occlusion: !etroit }), photoDom = $('#about .portrait');
  const F = await figures(nb, gros), amas = fabrique(nb, gros); const SENS = [2, 1, 0, 1, 3, 2, 1, 0, 1, 0, 2, 0, 2, 1, 0], ACCUEIL = amas.apparier(F.depart, F.liste[0], 0), ROUTES = SENS.map((s, i) => amas.apparier(F.liste[i], F.liste[i + 1], s)); scene.add(amas.groupe);
  const sol = new THREE.Mesh(new THREE.PlaneGeometry(900, 900), new THREE.ShadowMaterial({ color: 0x0b1018, depthWrite: false })); sol.rotation.x = -Math.PI / 2; sol.receiveShadow = true; sol.renderOrder = -1; scene.add(sol);
  const jour = FONDS.map(f => new THREE.Color(f)), noir = NUIT.map(f => new THREE.Color(f)); let sombre = racine.dataset.theme === 'sombre', fonds = jour; const teinte = new THREE.Color();

  /* ---------- défilement et temps du récit ---------- */
  const chap = CHAPITRES.map(id => document.getElementById(id)), textes = chap.map(s => $('.texte', s));
  const blocs = textes.map(x => [...x.children].filter(e => !e.matches('.fixe,.portrait,.partie')).flatMap(e => e.classList.contains('pile') ? [...e.children] : [e]).flatMap(e => /^H\d$/.test(e.tagName) ? [...e.children].filter(c => !c.classList.contains('lu')) : [e]));
  const parties = chap.map(s => $('.partie', s)), corps = textes.map(x => [...x.children].filter(e => !e.matches('.fixe,.portrait'))); let trop = [], arrets = [0];
  let hauts = [], W = 0, HT = 0, portrait = false, t = 0, vues = [];
  const tg = Math.tan(rad(cam.fov / 2));
  const mesurer = force => {
    const avant = W, ici = hauts.length ? t : null, vh = innerHeight, w = racine.clientWidth, h = cv.clientHeight || vh;
    hauts = chap.map(s => s.offsetTop + s.offsetHeight / 2 - vh / 2); hauts[0] = 0; hauts[N - 1] = racine.scrollHeight - vh;
    if (force === true || w !== W || h !== HT) { W = w; HT = h; portrait = W / HT < .8; renderer.setSize(W, HT, false); cam.aspect = W / HT; }
    trop = textes.map((x, i) => { x.classList.remove('long'); corps[i].forEach(e => { e.style.transform = e.style.maskImage = e.style.webkitMaskImage = ''; }); const d = portrait ? x.offsetHeight - parseFloat(getComputedStyle(x).minHeight) : 0; if (d > 2) x.classList.add('long'); return d > 2 ? d : 0; });
    arrets = trop.flatMap((d, j) => { if (!d) return [j]; if (d < 32) return [j + .2]; const lisible = HT - parseFloat(getComputedStyle(textes[j]).paddingTop), n = Math.max(1, Math.ceil(d / (lisible * .8))); return Array.from({ length: n + 1 }, (_, k) => clamp(j - .12 + .32 * k / n, 0, N - 1)); });
    vues = CAMERA.map(cadrer); if (ici !== null && (avant !== W || !tactile)) placer(ici);
  };
  /** Place la figure dans l'espace que le texte laisse libre : à côté en paysage, au-dessus en portrait. */
  const cadrer = (c, i) => {
    const vue = { dx: 0, dy: 0, ph: .84, ...c, ...(portrait ? { ...c.p, dx: 0 } : 0), voir: 1 }, ref = textes[i].getBoundingClientRect(), marge = Math.max(W * .042, 24), haut = $('header').offsetHeight;
    const zone = e => { const b = e.getBoundingClientRect(); return { g: b.left - ref.left, d: b.right - ref.left, h: b.top - ref.top, b: b.bottom - ref.top }; };
    if (c.photo && photoDom.offsetParent !== null) { const z = zone(photoDom); return { ...vue, dx: (z.g + z.d) / 2 / W - .5, dy: .5 - (z.h + z.b) / 2 / HT, dist: 30 / tg * HT / (z.b - z.h) + .9 }; }
    if (portrait) {
      const y1 = Math.min(...[...textes[i].children].filter(e => e.offsetParent !== null).map(e => zone(e).h)) - 10, part = (y1 - haut) / HT;
      vue.dy = .5 - (haut + y1) / 2 / HT; vue.ph = Math.max(part * .96, .12); vue.pl = .94; vue.voir = clamp((part - .1) / .1);
    } else if (c.lib) {
      const z = blocs[i].filter(e => e.offsetParent !== null).map(zone), g = Math.min(...z.map(b => b.g)), d = Math.max(...z.map(b => b.d)), droite = g > W * .3;
      const x0 = droite ? marge * .5 : d + W * .02, x1 = droite ? g - W * .025 : W - marge * .5; vue.dx = (x0 + x1) / 2 / W - .5; vue.pl = Math.max((x1 - x0) / W, .16); vue.dy = -.015;
    } else vue.pl = 1 - Math.abs(vue.dx) * 1.3;
    return { ...vue, dist: Math.max(vue.r / tg / vue.ph, vue.l / tg / cam.aspect / vue.pl) + vue.r * .5 };
  };
  const placer = (x, behavior = 'instant') => { const i = Math.min(Math.floor(x), N - 2); scrollTo({ top: lerp(hauts[i], hauts[i + 1], x - i), behavior }); };
  const lire = () => { const y = scrollY; let i = 0; while (i < N - 2 && y > hauts[i + 1]) i++; return clamp(i + (y - hauts[i]) / (hauts[i + 1] - hauts[i]), 0, N - 1); };
  /** Palier autour de chaque chapitre, sans jamais arrêter tout à fait le mouvement. */
  const palier = x => { const i = Math.min(Math.floor(x), N - 2), f = x - i; return i + lerp(f, doux((f - .15) / .7), .94); };
  // un voisin se rejoint en glissant ; plus loin, on saute, pour ne pas faire défiler toutes les figures
  /** Sur téléphone, un long chapitre s'ouvre sur le haut de son texte. */
  const entree = j => arrets.find(a => a > j - .5);
  etat.aller = j => { const x = entree(j); attente = 0; if (!calme && Math.abs(x - t) < 1.6) partir(x); else { voyage = null; placer(x); t = lire(); } };

  /* ---------- un geste, une section ---------- */
  // Le geste ne fait pas défiler la page : il lance un trajet jusqu'à l'arrêt suivant (une section, ou la suite d'un long texte sur téléphone).
  let voyage = null, attente = 0, fige = 0, place = 0;
  const partir = x => {
    const de = voyage ? voyage.x : lire(), d = Math.abs(x - de), titre = x > de && d > .5 && !!parties[Math.round(x)]; if (d < .002) { voyage = null; return; }
    voyage = { de, a: x, x: de, p: 0, titre, duree: titre ? 1.6 : d < .5 ? .65 : 1.15 };
  };
  /** Trajet : départ franc et arrivée douce ; quand une partie commence, on ralentit au milieu pour laisser lire son titre. */
  const avancer = dt => {
    const v = voyage; v.p = Math.min(1, v.p + dt / v.duree); const k = v.titre ? v.p + .85 * Math.sin(2 * Math.PI * v.p) / (2 * Math.PI) : 1 - (1 - v.p) ** 1.8;
    v.x = lerp(v.de, v.a, k); placer(v.x); if (v.p >= 1) { voyage = null; fige = performance.now(); }
    if (attente && v.p > .72) { const s = attente; attente = 0; pas(s, v.a); }
    return v.x;
  };
  const pas = (sens, depuis = lire()) => {
    const x = sens > 0 ? arrets.find(a => a > depuis + .03) : arrets.findLast(a => a < depuis - .03); if (x === undefined) return;
    if (calme) { placer(x); fige = performance.now(); } else partir(x);
  };
  /** Un nouveau geste : il part tout de suite, fait demi-tour, ou attend la fin du trajet en cours. */
  const geste = sens => {
    if (!voyage) { if (!calme || performance.now() - fige > 400) pas(sens); return; } const cours = Math.sign(voyage.a - voyage.de);
    if (sens !== cours) { attente = 0; pas(sens, voyage.a); } else if (voyage.p > .72) pas(sens, voyage.a); else if (voyage.p > .45) attente = sens;
  };
  const libreDefiler = e => index.open || !racine.classList.contains('scene') || (window.visualViewport?.scale || 1) > 1.02 || e.ctrlKey || e.metaKey;
  // molette et trackpad : l'élan qui suit un geste ne compte pas ; il faut une pause, une reprise nette ou un défilement tenu
  let roue = { quand: 0, sens: 0, somme: 0, pic: 0, creux: 0, pris: false };
  window.addEventListener('wheel', e => {
    if (!vivant || libreDefiler(e) || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return; e.preventDefault(); if (!e.deltaY) return;
    const d = Math.abs(e.deltaY) * (e.deltaMode === 1 ? 32 : e.deltaMode === 2 ? HT : 1), sens = Math.sign(e.deltaY), now = e.timeStamp;
    const tenu = roue.pris && !voyage && now - fige > 350 && d > 20 && d >= roue.pic * .8;
    if (now - roue.quand > 160 || sens !== roue.sens || (roue.pris && d > roue.creux * 1.7 + 10) || tenu) roue = { sens, somme: 0, pic: 0, creux: 0, pris: false };
    roue.quand = now; roue.somme += d; if (d >= roue.pic) roue.pic = roue.creux = d; else roue.creux = Math.min(roue.creux, d);
    if (!roue.pris && roue.somme >= 8) { roue.pris = true; geste(sens); }
  }, { passive: false, signal: fin.signal });
  // doigt : le premier mouvement vertical franc suffit
  let doigt = null;
  ecoute(window, 'touchstart', e => { doigt = e.touches.length === 1 ? { x: e.touches[0].clientX, y: e.touches[0].clientY, pris: false } : null; });
  window.addEventListener('touchmove', e => {
    if (!vivant || !doigt || e.touches.length > 1 || libreDefiler(e)) return; const dx = e.touches[0].clientX - doigt.x, dy = e.touches[0].clientY - doigt.y;
    if (!voyage && dy > 0 && scrollY < 2) return;                                         // tout en haut, tirer vers le bas recharge la page comme d'habitude
    if (e.cancelable) e.preventDefault(); if (!doigt.pris && Math.abs(dy) > 24 && Math.abs(dy) > Math.abs(dx)) { doigt.pris = true; geste(dy < 0 ? 1 : -1); }
  }, { passive: false, signal: fin.signal });
  ecoute(window, 'keydown', e => {
    if (!vivant || libreDefiler(e) || e.altKey || e.defaultPrevented || e.target.closest?.('input,textarea,select')) return; const espace = e.key === ' ' && !e.target.closest?.('a,button');
    const sens = e.key === 'ArrowDown' || e.key === 'PageDown' || (espace && !e.shiftKey) ? 1 : e.key === 'ArrowUp' || e.key === 'PageUp' || espace ? -1 : 0;
    if (sens) { e.preventDefault(); if (!e.repeat || !voyage) geste(sens); } else if (e.key === 'Home' || e.key === 'End') { e.preventDefault(); etat.aller(e.key === 'Home' ? 0 : N - 1); }
  });
  /** Barre de défilement ou recherche dans la page : on se range ensuite sur l'arrêt le plus proche. */
  const ranger = (x, now) => { if (Math.abs(x - place) > 1e-4) { place = x; fige = now; } else if (now - fige > 450) { const a = arrets.reduce((m, b) => Math.abs(b - x) < Math.abs(m - x) ? b : m); if (Math.abs(a - x) > .012) calme ? placer(a) : partir(a); } };
  const vise = new Float32Array(10); $$('.certifs li').forEach((li, i) => { li.addEventListener('pointerenter', () => { vise.fill(0); vise[i] = 1; }); li.addEventListener('pointerleave', () => vise.fill(0)); });
  const v = new THREE.Vector3(), cible = new THREE.Vector3(), souris = { x: 0, y: 0, X: 0, Y: 0 };
  /** Lumière du plateau : de nuit, moins d'ambiance et un contre-jour plus franc. */
  const eclairer = () => { fonds = sombre ? noir : jour; scene.environmentIntensity = sombre ? .62 : 1; key.intensity = sombre ? 2.1 : 2.5; rim.intensity = sombre ? 3.4 : 1.4; sol.material.color.set(sombre ? 0x000000 : 0x0b1018); }; eclairer();
  let eveil = 0, temps = 0, actif = -1;

  function poser(T) {
    const i = Math.min(Math.floor(T), N - 2), f = T - i, k = doux(f), A = vues[i], B = vues[i + 1], m = c => lerp(A[c] || 0, B[c] || 0, k), geo = c => Math.exp(lerp(Math.log(A[c]), Math.log(B[c]), k));
    // figures : à l'arrivée, les blocs épars s'assemblent ; ensuite, chaque chapitre se recompose dans le suivant
    for (let n = 0; n < 10; n++) survol[n] += (vise[n] - survol[n]) * .14;
    const tourne = (c, u) => calme ? 0 : (c.tour || 0) * u, E = F.liste;
    if (eveil < 1 && i === 0 && f < .01) amas.poser(F.depart, E[0], ACCUEIL, doux(eveil), temps, 0, t, .9 * (1 - doux(eveil)), tourne(A, t), .6);
    else amas.poser(E[i], E[i + 1], ROUTES[i], calme ? +(f > .5) : f, temps, t - i, t - i - 1, tourne(A, t - i), tourne(B, t - i - 1));

    // caméra ; devant la photo, elle ne suit plus la souris, pour que les tuiles tombent juste
    cible.set(lerp(A.c[0], B.c[0], k), lerp(A.c[1], B.c[1], k), lerp(A.c[2], B.c[2], k));
    const libre = clamp(Math.abs(T - 1) * 4), az = rad(m('az') + souris.x * 6 * libre), el = rad(m('el') + souris.y * 4 * libre), dx = m('dx'), dy = m('dy'), dist = geo('dist'); cv.style.opacity = m('voir').toFixed(3);
    v.set(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)); cam.position.copy(cible).addScaledVector(v, dist); cam.lookAt(cible);
    cam.near = Math.max(1, dist * .2); cam.far = dist + 700; cam.setViewOffset(W, HT, -dx * W, dy * HT, W, HT); cam.updateMatrixWorld(); suivre(cam); rig.position.copy(cible);
    const eo = 70, sc = key.shadow.camera; if (sc.right !== eo) { sc.left = sc.bottom = -eo; sc.right = sc.top = eo; sc.updateProjectionMatrix(); }
    const oA = A.sol === undefined ? 0 : 1 - passe(f, .05, .4), oB = B.sol === undefined ? 0 : passe(f, .6, .95); sol.material.opacity = Math.max(oA, oB) * (sombre ? .6 : .26); sol.visible = sol.material.opacity > .002; sol.position.y = oA > 0 ? A.sol : B.sol ?? 0;
    tirer.u.ombre.value = lerp(A.sol === undefined ? .3 : .1, B.sol === undefined ? .3 : .1, k);

    amas.nuit.value = sombre ? clamp(Math.abs(T - 1) * 1.6) : 0;      // devant le portrait, les tuiles gardent les couleurs de la photo
    // fond, photo
    const dernierPas = i === N - 2, onde = dernierPas ? passe(f, .3, .82) : 0; teinte.lerpColors(fonds[i], fonds[i + 1], dernierPas ? +(f > .84) : passe(f, .25, .75));
    nappe.style.clipPath = `circle(${(onde * 125).toFixed(2)}% at ${((.5 + dx) * 100).toFixed(1)}% ${((.5 - dy) * 100).toFixed(1)}%)`; nappe.style.visibility = onde > 0 ? 'visible' : 'hidden'; voile.style.opacity = (1 - onde * .62).toFixed(3);      // le dernier fond s'ouvre en cercle depuis la figure
    racine.classList.toggle('vif', onde > .8); racine.style.setProperty('--fond', '#' + teinte.getHexString()); voile.style.transform = `translate3d(${(dx * W).toFixed(1)}px,${(-dy * HT).toFixed(1)}px,0)`;
    photoDom.style.opacity = (1 - passe(Math.abs(T - 1), .012, .09)).toFixed(3);

    // textes, ligne après ligne ; ils restent dans l'arbre d'accessibilité même invisibles
    blocs.forEach((l, j) => { const u = t - j; if (Math.abs(u) > .7 && l.cache) return; l.cache = Math.abs(u) > .7; l.forEach((b, n) => {
      const dec = Math.min(n, 5) * .024, o = (j ? passe(u, -.42 + dec, -.25 + dec) : 1) * (j === N - 1 ? 1 : 1 - passe(u, .24 + dec * .5, .4 + dec * .5));
      b.style.opacity = o.toFixed(3); if (!calme) b.style.transform = `translate3d(0,${((1 - o) * (u < 0 ? 34 : -24)).toFixed(1)}px,0)`; }); });
    // titre de partie, pendant que les blocs se recomposent ; long texte qui défile dans sa zone
    const brut = calme ? lire() : t;
    parties.forEach((e, j) => { if (!e) return; const u = brut - j, o = passe(u, -.6, -.51) * (1 - passe(u, -.45, -.38)); e.style.opacity = o.toFixed(3); e.style.visibility = o > .004 && !(voyage && voyage.a < voyage.de) ? 'visible' : 'hidden'; if (!calme) e.style.transform = `translate3d(0,${((1 - o) * (u < -.52 ? 34 : -24)).toFixed(1)}px,0)`; });
    trop.forEach((d, j) => { if (!d || Math.abs(brut - j) > .75) return; const y = d * clamp((brut - j + .12) / .32); corps[j].forEach(e => { e.style.transform = `translate3d(0,${(-y).toFixed(1)}px,0)`; const h = y - (e.offsetTop - corps[j][0].offsetTop), m = `linear-gradient(transparent ${(h - 6).toFixed(1)}px,#000 ${(h + Math.min(26, y)).toFixed(1)}px)`; e.style.maskImage = e.style.webkitMaskImage = y > 1 ? m : ''; }); });
    const lu = Math.round(t); if (lu !== actif) { actif = etat.ici = lu; etat.passage?.(lu); textes.forEach((x, j) => x.classList.toggle('ici', j === lu)); }
  }

  let dernier = performance.now(), lent = 0, vivant = true, repos = 0, pair = false;
  /** Rend la page à sa version à lire : plus d'écoute, plus de style posé par la scène. */
  const nettoyer = () => { racine.classList.remove('vif'); racine.style.removeProperty('--fond'); for (const e of [...blocs.flat(), ...corps.flat(), ...parties.filter(Boolean), photoDom]) e.removeAttribute('style'); for (const l of blocs) l.cache = false; };
  const panne = () => { if (!vivant) return; const ou = chap[actif]; vivant = false; fin.abort(); nettoyer(); repli(); tirer.vider(); renderer.dispose(); ou?.scrollIntoView({ behavior: 'instant' }); };
  function image(now) {
    if (!vivant) return; requestAnimationFrame(image); const brut = now - dernier, dt = Math.min(.05, brut / 1000);
    const enRoute = !!voyage, but = enRoute && !index.open ? avancer(Math.min(.12, brut / 1000)) : lire(); if (!enRoute && !index.open) ranger(but, now); const bouge = Math.abs(but - t) > 1e-4 || Math.abs(souris.X - souris.x) + Math.abs(souris.Y - souris.y) > .01; repos = bouge ? 0 : repos + 1;
    if (repos > 240 && (pair = !pair)) return;                                             // au repos : une image sur deux suffit
    dernier = now; t = calme ? Math.round(but) : lerp(t, but, 1 - Math.exp(-dt * (enRoute ? 13 : 9))); if (Math.abs(but - t) < 1e-4) t = but;
    eveil = calme ? 1 : Math.min(1, eveil + dt / 2.6); if (!calme) temps += dt; const s = 1 - Math.exp(-dt * 4); souris.x = lerp(souris.x, souris.X, s); souris.y = lerp(souris.y, souris.Y, s);
    if (index.open || document.hidden || !racine.classList.contains('scene')) { lent = 0; return; }
    poser(palier(t)); tirer.rendre(scene, cam, temps);
    lent = repos > 240 ? 0 : brut > 37 && brut < 250 ? lent + 1 : Math.max(0, lent - .5);     // sous 27 images par seconde, on réduit la définition ; un écran bridé à 30 garde la sienne
    if (lent > 30) { lent = 0; if (tirer.alleger()) return; if (dpr > 1) { dpr = Math.max(1, dpr - .35); renderer.setPixelRatio(dpr); renderer.setSize(W, HT, false); } }
  }
  etat.theme = s => { sombre = s; eclairer(); if (racine.classList.contains('scene')) { poser(palier(t)); tirer.rendre(scene, cam, temps); } };
  const index = $('#index'), chapitre = () => { let id = ''; try { id = decodeURIComponent(location.hash.slice(1)); } catch {} return CHAPITRES.indexOf(document.getElementById(id)?.closest('section')?.id); };
  ecoute(window, 'resize', mesurer); mesurer(true); document.fonts?.ready.then(() => vivant && mesurer()); ecoute(window, 'load', mesurer);
  if (matchMedia('(hover:hover)').matches && !calme) ecoute(window, 'pointermove', e => { souris.X = e.clientX / W * 2 - 1; souris.Y = e.clientY / HT * 2 - 1; });
  ecoute(document, 'focusin', e => { const j = chap.findIndex(s => s.contains(e.target) && s !== e.target); if (j >= 0 && Math.abs(lire() - j) > (trop[j] ? .12 : .22)) { voyage = null; placer(j + (trop[j] ? .2 : 0)); } });   // au clavier, la scène suit le lien atteint
  ecoute(window, 'popstate', () => etat.aller(Math.max(0, chapitre())));
  ecoute(window, 'beforeprint', () => { racine.classList.remove('scene'); nettoyer(); }); ecoute(window, 'afterprint', () => { racine.classList.add('scene'); mesurer(); });
  ecoute(cv, 'webglcontextlost', panne);
  const depart = chapitre(); if (depart > 0) placer(entree(depart)); if (scrollY > innerHeight) eveil = 1;
  t = lire(); poser(palier(t)); renderer.compile(scene, cam); poser(palier(t)); tirer.rendre(scene, cam, temps);
  racine.classList.add('pret'); requestAnimationFrame(n => { dernier = n; image(n); });
  // banc d'essai : fige la boucle et photographie une position du récit
  window.__banc = { theme: etat.theme, pose: (x, s = 3) => { vivant = false; placer(x); t = calme ? Math.round(x) : x; temps = s; eveil = 1; poser(palier(t)); tirer.rendre(scene, cam, temps); }, infos: () => ({ t, triangles: renderer.info.render.triangles, appels: renderer.info.render.calls }), scene, cam, renderer, photo: tirer };
}
