// La scène : le défilement donne un temps t (0 à 14, un entier par chapitre) ; tout le reste en découle.
import { THREE, rad } from './core.js';
import { studio } from './studio.js';
import { tirage } from './rendu.js';
import { build } from './serrure.js';
import { panther, harmony, proxmox } from './maquettes.js';
import { decors } from './decor.js';
import { CHAPITRES, N, PARTITION, CAMERA, DECORS, CLAIRS, ETIQUETTES } from './recit.js';

const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), lerp = (a, b, k) => a + (b - a) * k;
const doux = x => { x = clamp(x); return x * x * x * (x * (x * 6 - 15) + 10); }, passe = (x, a, b) => doux((x - a) / (b - a));
const ANGLAIS = { 'Réseau': 'Network', 'Sécurité': 'Security', 'Identités': 'Identity', 'Automatisation': 'Automation' };
const TOUR = 2 * Math.PI, racine = document.documentElement;

export function demarrer(etat, surCadran, repli) {
  const fin = new AbortController(), ecoute = (cible, nom, f) => cible.addEventListener(nom, f, { signal: fin.signal });
  const calme = matchMedia('(prefers-reduced-motion: reduce)').matches, tactile = matchMedia('(pointer:coarse)').matches, etroit = Math.min(innerWidth, innerHeight) < 600;
  const cv = $('#scene'), toile = $('#decor'), voile = $('#voile'), D = decors(toile, DECORS.map(d => d[0]));
  let dd = Math.min(devicePixelRatio, etroit ? 1.25 : 1.3), dpr = Math.min(devicePixelRatio, etroit ? 1.75 : 2);
  const { renderer, scene, rig, key, rim, teinte, suivre } = studio(cv, { dpr }); if (etroit) key.shadow.mapSize.set(1024, 1024);
  const cam = new THREE.PerspectiveCamera(24, 1, 1, 1500), photo = tirage(renderer, { occlusion: !etroit });

  // la serrure : le châssis reste au mur, tout le reste est monté sur la porte
  const S = build(), coffre = new THREE.Group(), gond = new THREE.Group(), porte = new THREE.Group(), H = S.P.charniere, pieces = [];
  gond.position.set(H.x, 0, H.z); porte.position.set(-H.x, 0, -H.z); gond.add(porte); coffre.add(gond); scene.add(coffre);
  for (const [nom, [k, ordre]] of Object.entries(PARTITION)) { const o = S.parts[nom]; (nom === 'chassis' ? coffre : porte).add(o); pieces.push({ o, k, ordre }); }
  scene.fog = new THREE.Fog(0, 1e4, 1.1e4); scene.traverse(o => { if (o.material?.vertexColors) o.material.fog = false; });         // brume : les pièces qui reculent se fondent dans le décor
  const maquettes = [panther(), harmony(), proxmox()]; for (const m of maquettes) { scene.add(m.objet); m.objet.traverse(o => { if (o.material) o.material.fog = false; }); }

  /* ---------- défilement et temps du récit ---------- */
  const chap = CHAPITRES.map(id => document.getElementById(id)), textes = chap.map(s => $('.texte', s));
  const blocs = textes.map(x => [...x.children].filter(e => !e.classList.contains('fixe')).flatMap(e => e.classList.contains('pile') ? [...e.children] : [e]).flatMap(e => /^H\d$/.test(e.tagName) ? [...e.children].filter(c => !c.classList.contains('lu')) : [e]));
  let hauts = [], W = 0, HT = 0, portrait = false, t = 0;
  let vues = [];
  const mesurer = force => {
    const avant = W, ici = hauts.length ? t : null, vh = innerHeight, w = racine.clientWidth, h = cv.clientHeight || vh;
    hauts = chap.map(s => s.offsetTop + s.offsetHeight / 2 - vh / 2); hauts[0] = 0; hauts[N - 1] = racine.scrollHeight - vh;
    if (force === true || w !== W || h !== HT) { W = w; HT = h; portrait = W / HT < .8; renderer.setSize(W, HT, false); D.taille(W, HT, dd); cam.aspect = W / HT; }
    vues = CAMERA.map((c, i) => cadrer(c, i, vh)); if (ici !== null && (avant !== W || !tactile)) placer(ici);
  };
  /** Place l'objet dans l'espace que le texte laisse libre : à côté en paysage, au-dessus en portrait. */
  const cadrer = (c, i, vh) => {
    const vue = { dx: 0, dy: 0, ...c, ...(portrait ? { ...c.p, dx: 0 } : 0), voir: 1 }, ref = textes[i].getBoundingClientRect(), marge = Math.max(W * .042, 24), haut = $('header').offsetHeight;
    const zone = e => { const b = e.getBoundingClientRect(); return { g: b.left - ref.left, d: b.right - ref.left, h: b.top - ref.top, b: b.bottom - ref.top }; };
    const geant = i ? null : zone(geants[1].d), nom = i ? null : zone(geants[0].d);
    if (portrait) {
      const y1 = Math.min(...[...textes[i].children].filter(e => e.offsetParent !== null && !e.matches('.portrait')).map(e => zone(e).h)) - 10, y0 = i ? haut : $('.g-nom').offsetTop + $('.g-nom').offsetHeight * 1.12, part = (y1 - y0) / HT;
      vue.dy = .5 - (y0 + y1) / 2 / HT; vue.ph = Math.max(part, .12); vue.pl = .93; vue.voir = clamp((part - .1) / .1); if (i === 1) vue.dx = -.1;
    } else if (c.lib) {
      const z = blocs[i].filter(e => !e.matches('.portrait')).map(zone), photo = textes[i].querySelector('.portrait'), g = Math.min(...z.map(b => b.g)), d = i ? Math.max(...z.map(b => b.d)) : nom.d - W * .035;
      const x0 = g > W * .3 ? marge * .6 : d + W * .022, x1 = g > W * .3 ? g - W * .022 : photo ? zone(photo).g + W * .05 : W - marge * .8; vue.dx = (x0 + x1) / 2 / W - .5; vue.pl = Math.max((x1 - x0) / W, .16); vue.ph = i ? .84 : .8; vue.dy = i ? -.02 : -.01;
    } else { vue.ph = .84; vue.pl = 1 - Math.abs(vue.dx) * 1.15; }
    return vue;
  };
  const placer = (x, behavior = 'instant') => { const i = Math.min(Math.floor(x), N - 2); scrollTo({ top: lerp(hauts[i], hauts[i + 1], x - i), behavior }); };
  const lire = () => { const y = scrollY; let i = 0; while (i < N - 2 && y > hauts[i + 1]) i++; return clamp(i + (y - hauts[i]) / (hauts[i + 1] - hauts[i]), 0, N - 1); };
  /** Palier autour de chaque chapitre, sans jamais arrêter tout à fait le mouvement. */
  const palier = x => { const i = Math.min(Math.floor(x), N - 2), f = x - i; return i + lerp(f, doux((f - .17) / .66), .93); };
  // un voisin se rejoint en glissant ; plus loin, on saute, pour ne pas faire défiler toute la serrure
  etat.aller = x => { if (!calme && Math.abs(x - t) < 1.6) placer(x, 'smooth'); else { placer(x); t = lire(); eveil = Math.max(eveil, .4); } };

  const boite = $('#etiquettes'), etiq = ETIQUETTES.map(([nom, txt, r, large, haut]) => { const d = document.createElement('span'); d.textContent = racine.lang === 'en' ? ANGLAIS[txt] || txt : txt; boite.append(d); return { nom, r, large, haut: haut || large, d }; });
  const geants = $$('#geants>*').map(d => ({ d, j: +d.dataset.c, p: +d.dataset.p || 0, x: +d.dataset.x || 0 }));
  const survol = new Float32Array(10), vise = new Float32Array(10); $$('.certifs li').forEach((li, i) => { li.addEventListener('pointerenter', () => { vise.fill(-.75); vise[i] = 1; }); li.addEventListener('pointerleave', () => vise.fill(0)); });
  const v = new THREE.Vector3(), cible = new THREE.Vector3(), q = new THREE.Vector3(), axe = new THREE.Vector3(0, 0, 1), dirC = new THREE.Vector3(), perp = new THREE.Vector3(), souris = { x: 0, y: 0, X: 0, Y: 0 };
  const E = { cadran: 0, verrou: 1, disques: [0, 0, 0, 0], levier: 0, rouage: 0, rubis: new Array(10).fill(0) }, DEPART = [2.6, -3.9, 5.2, -7.1];
  let eveil = 0, temps = 0, iDecor = -1, actif = -1;

  function poser(T) {
    const i = Math.min(Math.floor(T), N - 2), f = T - i, k = doux(f) * .9 + f * .1;
    // pièces : on démonte de l'extérieur vers le coeur, on remonte dans l'autre sens
    for (const p of pieces) {
      const ordre = i < 6 ? 1 - p.ordre : p.ordre, e = i >= 1 && i <= 8 ? .32 : 0, kp = doux((f - ordre * e) / (1 - e)), a = p.k[i], b = p.k[i + 1];
      p.o.position.set(lerp(a[0], b[0], kp), lerp(a[1], b[1], kp), lerp(a[2], b[2], kp)); p.o.visible = p.o.position.z < 170 && p.o.position.z > -186;
    }
    // mécanisme
    E.cadran = -t * TOUR * .42 + (T > 13 ? passe(t, 13.1, 13.75) * TOUR * 1.2 : 0) + (calme ? 0 : Math.sin(temps * .22) * .05);
    E.verrou = 1 - passe(t, 2.15, 2.33) + passe(t, 2.74, 2.98) - passe(t, 13.52, 13.68);
    const ecart = (1 - passe(t, 3.55, 3.86)) * passe(t, 3.02, 3.4) + passe(t, 4.3, 4.6) * (1 - passe(t, 4.95, 5.05));
    for (let n = 0; n < 4; n++) { E.disques[n] = DEPART[n] * (1 - passe(t, 3.3 + n * .05, 3.82 + n * .055)); S.parts['disque' + (n + 1)].position.z += ecart * (11 - n * 7.4); }
    E.levier = passe(t, 4.03, 4.12) * (1 - passe(t, 4.26, 4.34)); S.parts.levier.position.z += ecart * 26;
    E.rouage = (t - 5) * 3.2 + temps * .1;
    for (let n = 0; n < 10; n++) { survol[n] += (vise[n] - survol[n]) * .12; E.rubis[n] = clamp(passe(t, 9.62 + n * .03, 9.7 + n * .03) * (1 - passe(t, 10.6, 10.8)) * (.8 + survol[n] * .8)); }
    // ouverture : la porte avance d'un rien, puis tourne sur son gond
    const ouv = passe(T, 13.72, 14), angle = -rad(104) * ouv; porte.position.z = -H.z + 3 * passe(ouv, 0, .12); gond.rotation.y = angle; S.parts.chassis.userData.gond.rotation.y = angle;
    S.update(E);
    // la serrure laisse la place aux maquettes : l'une sort quand l'autre entre
    const part = passe(T, 10.2, 10.92), rev = passe(T, 13.12, 13.84); coffre.position.y = T < 12 ? 165 * part : -165 * (1 - rev); coffre.visible = Math.abs(coffre.position.y) < 164;
    const c = T <= 11 ? passe(T, 10.14, 10.96) - 1 : T >= 13 ? 2 + passe(T, 13.04, 13.8) : Math.floor(T) - 11 + passe(T % 1, .04, .96);           // tapis roulant vertical
    maquettes.forEach((m, n) => { const w = c - n, o = m.objet; o.visible = Math.abs(w) < .97; if (!o.visible) return; o.position.y = w * (c < 0 || c > 2 ? 150 : 86); o.rotation.y = -w * 1.4; m.update(temps, clamp(t - 10.5 - n)); });

    // caméra
    const A = vues[i], B = vues[i + 1], m = c => lerp(A[c] || 0, B[c] || 0, k), geo = c => Math.exp(lerp(Math.log(A[c]), Math.log(B[c]), k));
    cible.set(lerp(A.c[0], B.c[0], k), lerp(A.c[1], B.c[1], k), lerp(A.c[2], B.c[2], k));
    const az = rad(m('az') + souris.x * 5), el = rad(m('el') + souris.y * 4), tg = Math.tan(rad(cam.fov / 2)), dx = m('dx'), dy = m('dy');
    const dist = Math.max(geo('r') / tg / geo('ph'), geo('l') / tg / cam.aspect / geo('pl')) + geo('r') * .5, brume = passe(T, 1.9, 2.15) * (1 - passe(T, 5.8, 6)); cv.style.opacity = m('voir').toFixed(3);
    scene.fog.near = dist + lerp(400, 62, brume); scene.fog.far = scene.fog.near + 85;
    v.set(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)); cam.position.copy(cible).addScaledVector(v, dist); cam.up.set(0, 1, 0); cam.lookAt(cible); cam.rotateZ(rad(m('roll')));
    cam.near = Math.max(1, dist * .06); cam.far = dist + 500; cam.setViewOffset(W, HT, -dx * W, dy * HT, W, HT); cam.updateMatrixWorld(); suivre(cam, rad(m('env'))); rig.position.copy(cible);
    // reflet des maquettes dans la table : l'ellipse du pied du socle, projetée à l'écran
    const maq = maquettes.find(m => m.objet.visible), U = photo.u; U.miroir.value = maq ? .5 * passe(1 - Math.abs(maq.objet.position.y) / 60, .3, 1) * (portrait ? .6 : 1) : 0; U.ombre.value = lerp(CLAIRS.has(i) ? .3 : .62, CLAIRS.has(i + 1) ? .3 : .62, k) * (maq ? .7 : 1);
    if (maq) { const o = maq.objet, y = o.position.y - 28.3, uv = (x, z) => q.set(x, y, z).project(cam) && [q.x * .5 + .5, q.y * .5 + .5]; v.set(cam.position.x, 0, cam.position.z).normalize().multiplyScalar(28.2); const p1 = uv(v.x, v.z), p2 = uv(-v.x, -v.z), p3 = uv(v.z, -v.x), p4 = uv(-v.z, v.x); U.sol.value.set((p3[0] + p4[0]) / 2, (p1[1] + p2[1]) / 2, Math.abs(p3[0] - p4[0]) / 2, Math.abs(p1[1] - p2[1]) / 2); }
    const eo = Math.min(76, geo('l') * 1.2 + 6), sc = key.shadow.camera; if (Math.abs(sc.right - eo) > .2) { sc.left = sc.bottom = -eo; sc.right = sc.top = eo; sc.updateProjectionMatrix(); }

    // décor : le suivant s'ouvre dans un diaphragme centré sur l'objet
    const iT = Math.min(Math.floor(t), N - 2), fT = t - iT, ms = calme ? +(fT > .5) : clamp((fT - .3) / .42), aspect = W / HT, O = [dx * aspect, dy, geo('r') / (2 * tg * dist)], cote = Math.hypot(aspect / 2 + Math.abs(O[0]), .5 + Math.abs(dy)) / .85, lu = doux(eveil);
    const fond = j => ({ nom: DECORS[j][0], u: calme ? 0 : t - j, A: j === 4 ? E.disques[0] * .3 + temps * .02 : j === 5 ? E.rouage * .25 : 0, O, lum: lu });
    D.rendre({ t: calme ? 20 : 20 + temps, sx: souris.x, sy: -souris.y, J: .5 }, fond(iT), ms > 0 ? { ...fond(iT + 1), m: ms, cote } : null);
    const ici = ms > .55 ? iT + 1 : iT; if (ici !== iDecor) { iDecor = ici; racine.classList.toggle('clair', CLAIRS.has(ici)); }
    const ta = DECORS[iT][1], tb = DECORS[iT + 1][1]; teinte.color.setRGB(lerp(ta[0], tb[0], ms), lerp(ta[1], tb[1], ms), lerp(ta[2], tb[2], ms));
    for (const [c, n] of [['--v', 'v'], ['--vg', 'vg'], ['--vd', 'vd']]) voile.style.setProperty(c, m(n).toFixed(3));
    scene.environmentIntensity = lu; key.intensity = 2.5 * lu; rim.intensity = 1.4 * doux(eveil * 1.6);

    // titres géants, entre le décor et l'objet
    for (const g of geants) { const w = t - g.j, o = (g.j ? passe(w, -.42, -.16) : 1) * (1 - passe(w, .16, .38)); g.d.style.opacity = (o * (g.j ? .22 : 1)).toFixed(3); g.d.style.visibility = o < .004 ? 'hidden' : ''; if (!calme) g.d.style.transform = `translate3d(${(w * g.x).toFixed(2)}vw,${(-w * g.p).toFixed(2)}vh,0)`; }
    // textes, ligne après ligne ; ils restent dans l'arbre d'accessibilité même invisibles
    blocs.forEach((l, j) => { const u = t - j; if (Math.abs(u) > .7 && l.cache) return; l.cache = Math.abs(u) > .7; l.forEach((b, n) => {
      const dec = Math.min(n, 5) * .024, o = (j ? passe(u, -.42 + dec, -.25 + dec) : 1) * (j === N - 1 ? 1 : 1 - passe(u, .24 + dec * .5, .4 + dec * .5));
      b.style.opacity = o.toFixed(3); if (!calme) b.style.transform = `translate3d(0,${((1 - o) * (u < 0 ? 24 : -16)).toFixed(1)}px,0)`; }); });
    const lu2 = Math.round(t); if (lu2 !== actif) { actif = etat.ici = lu2; textes.forEach((x, j) => x.classList.toggle('ici', j === lu2)); }
    surCadran((-t * 360 / N).toFixed(2));

    // étiquettes de la vue éclatée
    const vis = passe(t, 5.72, 5.86) * (1 - passe(t, 6.2, 6.34)); boite.style.opacity = vis.toFixed(3);
    if (vis > .01) { cam.getWorldDirection(dirC); perp.crossVectors(dirC, axe).normalize(); v.set(portrait ? 1 : 0, portrait ? 0 : 1, 0).applyQuaternion(cam.quaternion); if (perp.dot(v) < 0) perp.negate();
      for (const l of etiq) { l.s = portrait ? l.haut : l.large; q.set(0, 0, S.parts[l.nom].position.z + (l.nom === 'platine' ? -15 : l.nom === 'rouage' ? -11 : l.nom === 'couronne' ? 7 : 0)).addScaledVector(perp, l.r * l.s).project(cam); l.d.className = portrait ? (l.s > 0 ? 'd' : 'g') : (l.s > 0 ? 'h' : 'b'); l.d.style.transform = `translate(${((q.x * .5 + .5) * W).toFixed(1)}px,${Math.max(portrait || l.s < 0 ? 0 : 172, (.5 - q.y * .5) * HT).toFixed(1)}px)`; } }
  }

  let dernier = performance.now(), lent = 0, vivant = true, repos = 0, pair = false;
  /** Rend la page à sa version à lire : plus d'écoute, plus de style posé par la scène. */
  const nettoyer = () => { for (const e of [...blocs.flat(), ...geants.map(g => g.d)]) e.removeAttribute('style'); for (const l of blocs) l.cache = false; };
  const panne = () => { if (!vivant) return; const ou = chap[actif]; vivant = false; fin.abort(); nettoyer(); repli(); photo.vider(); renderer.dispose(); ou?.scrollIntoView({ behavior: 'instant' }); };
  function image(now) {
    if (!vivant) return; requestAnimationFrame(image); const brut = now - dernier, dt = Math.min(.05, brut / 1000);
    const but = lire(), bouge = Math.abs(but - t) > 1e-4 || Math.abs(souris.X - souris.x) + Math.abs(souris.Y - souris.y) > .01; repos = bouge ? 0 : repos + 1;
    if (repos > 240 && (pair = !pair)) return;                                             // au repos : une image sur deux suffit
    dernier = now; t = calme ? Math.round(but) : lerp(t, but, 1 - Math.exp(-dt * 7)); if (Math.abs(but - t) < 1e-4) t = but;
    eveil = calme ? 1 : Math.min(1, eveil + dt / 2.2); if (!calme) temps += dt; const s = 1 - Math.exp(-dt * 4); souris.x = lerp(souris.x, souris.X, s); souris.y = lerp(souris.y, souris.Y, s);
    if (index.open || document.hidden || !racine.classList.contains('scene')) { lent = 0; return; }
    poser(palier(t)); photo.rendre(scene, cam, temps);
    lent = repos > 240 ? 0 : brut > 37 && brut < 250 ? lent + 1 : Math.max(0, lent - .5);     // sous 27 images par seconde, on réduit la définition ; un écran bridé à 30 garde la sienne
    if (lent > 30) { lent = 0; if (photo.alleger()) return; if (dd > .8) { dd = Math.max(.75, dd - .35); D.taille(W, HT, dd); } else if (dpr > 1) { dpr = Math.max(1, dpr - .35); renderer.setPixelRatio(dpr); renderer.setSize(W, HT, false); } else if (dd > .5) { dd = .5; D.taille(W, HT, dd); } }
  }
  const index = $('#index'), chapitre = () => { let id = ''; try { id = decodeURIComponent(location.hash.slice(1)); } catch {} return CHAPITRES.indexOf(document.getElementById(id)?.closest('section')?.id); };
  ecoute(window, 'resize', mesurer); mesurer(true); document.fonts?.ready.then(() => vivant && mesurer()); ecoute(window, 'load', mesurer);
  if (matchMedia('(hover:hover)').matches && !calme) ecoute(window, 'pointermove', e => { souris.X = e.clientX / W * 2 - 1; souris.Y = e.clientY / HT * 2 - 1; });
  ecoute(document, 'focusin', e => { const j = chap.findIndex(s => s.contains(e.target) && s !== e.target); if (j >= 0 && Math.abs(lire() - j) > .22) placer(j); });   // au clavier, la scène suit le lien atteint
  ecoute(window, 'popstate', () => etat.aller(Math.max(0, chapitre())));
  ecoute(window, 'beforeprint', () => { racine.classList.remove('scene', 'clair'); nettoyer(); }); ecoute(window, 'afterprint', () => { racine.classList.add('scene'); iDecor = -1; mesurer(); });
  for (const c of [cv, toile]) ecoute(c, 'webglcontextlost', panne);
  const depart = chapitre(); if (depart > 0) placer(depart); if (scrollY > innerHeight) eveil = 1;
  D.prechauffer(); t = lire(); for (const o of [coffre, ...maquettes.map(m => m.objet)]) o.visible = true; renderer.compile(scene, cam); poser(palier(t)); photo.rendre(scene, cam, temps);
  racine.classList.add('pret'); requestAnimationFrame(n => { dernier = n; image(n); });
  // banc d'essai : fige la boucle et photographie une position du récit
  window.__banc = { pose: (x, s = 3) => { vivant = false; placer(x); t = calme ? Math.round(x) : x; temps = s; eveil = 1; poser(palier(t)); photo.rendre(scene, cam, temps); }, infos: () => ({ t, triangles: renderer.info.render.triangles, appels: renderer.info.render.calls }), scene, cam, S, renderer, photo };
}
