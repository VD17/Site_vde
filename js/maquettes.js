// Trois maquettes d'exposition sur socle : chacune explique un projet par sa mécanique.
// Chaque fabrique renvoie { objet, update(t, p) } : t en secondes, p = avancement 0..1 du chapitre.
import { THREE, mergeGeometries, TAU, rad, M, rnd, crease, extrude, lathe, ring, disc, circlePath, brossage, sector, rounded, gear } from './core.js';
const V3 = THREE.Vector3, SOL = -22;                                     // SOL : dessus du socle
const doux = (x, a = 0, b = 1) => THREE.MathUtils.smoothstep(x, a, b);

/* ---------- matières propres aux maquettes ---------- */
const X = {
  laque:  new THREE.MeshPhysicalMaterial({ color: 0x050b1f, metalness: 0, roughness: .4, specularIntensity: .1, clearcoat: .19, clearcoatRoughness: .03 }),
  cobalt: new THREE.MeshPhysicalMaterial({ color: 0x1238b8, metalness: .25, roughness: .3, clearcoat: 1, clearcoatRoughness: .04 }),
  fil:    new THREE.MeshStandardMaterial({ color: 0xc9ccd0, metalness: 1, roughness: .2 }),
  bille:  new THREE.MeshStandardMaterial({ color: 0xeef0f2, metalness: 1, roughness: .05 }),
  gaine:  new THREE.MeshPhysicalMaterial({ vertexColors: true, metalness: 0, roughness: .48, sheen: .4, sheenRoughness: .5 }),
  graphite: Object.assign(M.satine.clone(), { bumpScale: .3 }),
  cercle: M.cercle.clone(), dore: M.dore.clone(),                        // brossage circulaire étendu au diamètre des grandes couronnes
  rubis: M.rubis.clone(),
  voyant: new THREE.MeshBasicMaterial({ color: 0xffffff }),
};

X.rubis.color.set(0x8c0532); X.rubis.emissiveIntensity = .12;
Object.assign(X.cercle, { anisotropy: .55, roughness: .36 }).color.set(0x9da2a9);
X.graphite.color.set(0x5b626d); X.cercle.anisotropyMap = X.dore.anisotropyMap = brossage(1, 64);

/* ---------- textes gravés : redessinés dès que la police du site est chargée ---------- */
const gravures = [];
const police = new FontFace('Maquette', `url(${new URL('../fonts/archivo.woff2', import.meta.url).href})`, { weight: '100 900', stretch: '62% 125%' });
export const pret = police.load().then(f => { document.fonts.add(f); gravures.forEach(g => g()); }).catch(() => {});
function gravure(w, h, dessin, srgb = true) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'), t = new THREE.CanvasTexture(c);
  t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  const trace = () => { g.clearRect(0, 0, w, h); dessin(g, w, h); t.needsUpdate = true; };
  trace(); gravures.push(trace); return t;
}
const ecrire = (g, txt, x, y, corps, { graisse = 500, espace = 0, align = 'center', large = 100 } = {}) => {
  g.font = `${graisse} ${corps}px Maquette, Archivo, sans-serif`; g.fontStretch = large > 110 ? 'expanded' : 'normal'; g.letterSpacing = espace + 'px'; g.textAlign = align; g.textBaseline = 'middle';
  g.fillText(txt, x + (align === 'center' ? espace / 2 : 0), y);
};

/* ---------- atelier : les pièces d'une même matière sont soudées en un seul maillage ---------- */
const E = new THREE.Euler(), Q = new THREE.Quaternion(), UN = new V3(1, 1, 1);
/** Matrice : position, rotation d'Euler (degrés, ordre XYZ). */
const pos = (x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => new THREE.Matrix4().compose(new V3(x, y, z), Q.setFromEuler(E.set(rad(rx), rad(ry), rad(rz))), UN);
const DEBOUT = pos(0, 0, 0, -90);                                        // pièce tournée autour de Z, dressée selon Y
class Atelier {
  bacs = new Map();
  add(mat, geo, ...m) {
    const g = geo.index ? geo.toNonIndexed() : geo.clone();
    for (let i = m.length - 1; i >= 0; i--) g.applyMatrix4(m[i]);        // la dernière matrice s'applique en premier
    if (!this.bacs.has(mat)) this.bacs.set(mat, []); this.bacs.get(mat).push(g); return this;
  }
  fin(g = new THREE.Group()) {
    for (const [mat, l] of this.bacs) { const o = new THREE.Mesh(mergeGeometries(l), mat); o.castShadow = !mat.transparent; o.receiveShadow = true; g.add(o); }
    return g;
  }
}
/** Bloc à arêtes chanfreinées, centré ; satinage selon X. */
const bloc = (l, h, p, b = .12, r = .02) => extrude(rounded([[-l / 2, -h / 2], [l / 2, -h / 2], [l / 2, h / 2], [-l / 2, h / 2]], r), p, b, { curve: 3 });
const tige = (r, l, seg = 20, c = .06) => disc(r, -l / 2, l / 2, c, seg);
/** Tige entre deux points. */
const entre = (a, b) => new THREE.Matrix4().compose(a.clone().add(b).multiplyScalar(.5), new THREE.Quaternion().setFromUnitVectors(new V3(0, 0, 1), b.clone().sub(a).normalize()), UN);
class Trace extends THREE.Curve {                                        // courbe passant par des points réguliers
  constructor(p) { super(); this.p = p; this.arcLengthDivisions = p.length * 2; }
  getPoint(u, o = new V3()) { const x = u * (this.p.length - 1), i = Math.min(x | 0, this.p.length - 2); return o.lerpVectors(this.p[i], this.p[i + 1], x - i); }
}
const fil = (pts, r = .2, seg = pts.length, rad = 8) => new THREE.TubeGeometry(new Trace(pts), seg, r, rad);
const lisse = (pts, n = 40, t = .5) => new THREE.CatmullRomCurve3(pts, false, 'centripetal', t).getSpacedPoints(n);

/** Vis à tête fendue, dessus en z = 0 : version à souder. */
const teteVis = (a, r, m) => { const w = r * .14, k = Math.asin(w / r), q = new THREE.Shape(); q.absarc(0, 0, r, k, Math.PI - k, false); q.closePath(); const g = extrude(q, r * .5, r * .08, { curve: 10 });
  a.add(M.poli, g, m, pos(0, 0, -r * .25)); a.add(M.poli, g, m, pos(0, 0, -r * .25, 0, 0, 180)); a.add(M.sombre, disc(r * .96, -r * .5, -r * .3, .01, 20), m); };

/* ---------- socle commun ---------- */
function socle(nom) {
  const a = new Atelier();
  a.add(X.laque, lathe([[0, -3], [28.7, -3], [28.7, -.16], [28.5, 0], [0, 0]], 160), pos(0, SOL), DEBOUT);                  // plateau laqué
  a.add(X.laque, lathe([[27.9, -5.6], [28.9, -5.2], [28.9, -2.4], [27.9, -2.4]], 160), pos(0, SOL), DEBOUT);
  const g = a.fin();
  const metal = new Atelier();
  metal.add(M.poli, lathe([[29.3, -2.6], [29.75, -2.25], [30, -2.1], [30, -.62], [29.45, .1], [28.95, .1], [28.68, -.12]], 200, 18), pos(0, SOL), DEBOUT);
  metal.add(M.poli, ring(26.2, 28.2, -6.3, -5.5, .2, 160), pos(0, SOL), DEBOUT);
  metal.add(X.cercle, ring(29.6, 30.12, -1.95, -.78, .06, 200), pos(0, SOL), DEBOUT);                                      // filet satiné sur la tranche
  // plaque inclinée, posée sur deux entretoises
  const incl = pos(0, SOL + 1.75, 25.1, -38), L = 20, H = 4.1;
  metal.add(M.poli, extrude(rounded([[-L / 2, -H / 2], [L / 2, -H / 2], [L / 2, H / 2], [-L / 2, H / 2]], .35), .7, .16, { seg: 2, curve: 6 }), incl);
  metal.add(M.poli, bloc(1.1, 1.5, 1.6), pos(-6.5, SOL + .65, 24.4)); metal.add(M.poli, bloc(1.1, 1.5, 1.6), pos(6.5, SOL + .65, 24.4));
  for (const s of [-1, 1]) teteVis(metal, .42, new THREE.Matrix4().multiplyMatrices(incl, pos(s * (L / 2 - 1.15), 0, .56, 0, 0, 35 * s)));
  metal.fin(g);
  const l = 1536, h = 320, corps = nom.length > 9 ? 132 : 150, traits = Array.from({ length: 900 }, () => [rnd(), rnd(), rnd(), rnd()]);
  const face = gravure(l, h, (c, w, q) => {
    c.fillStyle = '#b9bcc0'; c.fillRect(0, 0, w, q);
    for (const [x, y, e, v] of traits) { c.fillStyle = `rgba(${v > .5 ? '255,255,255' : '70,74,82'},.10)`; c.fillRect(x * w - 200, y * q, 200 + e * w * .6, 1.4); }
    c.fillStyle = '#10151f'; ecrire(c, nom, w / 2, q / 2 + 6, corps, { graisse: 460, espace: 4, large: 100 });
  });
  const creux = gravure(l, h, (c, w, q) => { c.fillStyle = '#fff'; c.fillRect(0, 0, w, q); c.fillStyle = '#000'; ecrire(c, nom, w / 2, q / 2 + 6, corps, { graisse: 460, espace: 4, large: 100 }); }, false);
  const f = new THREE.Mesh(new THREE.PlaneGeometry(L - .5, H - .5), new THREE.MeshStandardMaterial({ map: face, bumpMap: creux, bumpScale: .5, metalness: .85, roughness: .36 }));
  f.applyMatrix4(new THREE.Matrix4().multiplyMatrices(incl, pos(0, 0, .365))); f.receiveShadow = true; g.add(f);
  return g;
}

/* =====================================================================================
   PANTHER ASOC : instrument armillaire. Quatre anneaux (les quatre outils) montés sur cardans autour d'un noyau de rubis.
   ===================================================================================== */
export function panther() {
  const objet = new THREE.Group(); objet.add(socle('Panther ASOC'));
  const Yc = 7.2, INCL = 20;                                             // centre de la sphère, inclinaison du berceau
  const EP = 1.7, R = [[19.5, 21.6], [16.8, 18.6], [14.4, 15.9], [12.1, 13.4]];
  const noms = [['WAZUH', 'SIEM'], ['SURICATA', 'IDS / IPS'], ['THEHIVE', 'INCIDENTS'], ['PFSENSE', 'PARE-FEU']];
  // bande gravée : une ligne par anneau, lue deux fois par tour
  const bande = gravure(4096, 512, (g, w) => noms.forEach(([n, role], i) => {
    const y = i * 128, clair = i === 1; g.fillStyle = clair ? '#f2f5fb' : '#0c111b';
    const nb = 90;                                                       // graduation fine, interrompue sous les textes
    for (let k = 0; k < nb; k++) { const x = (k + .5) / nb * w; if (Math.abs(x - w * .25) < 470 || Math.abs(x - w * .75) < 390) continue; const l = k % 5 === 2 ? 58 : 32; g.fillRect(x - 2.5, y + 14, 5, l); }
    ecrire(g, n, w * .25, y + 67, 78, { graisse: 560, espace: 26, large: 120 }); ecrire(g, role, w * .75, y + 67, 62, { graisse: 440, espace: 22, large: 120 });
  }));
  const encre = new THREE.MeshStandardMaterial({ map: bande, transparent: true, metalness: .3, roughness: .5, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, depthWrite: false });
  const cadran = (i, z, sens) => {                                       // couronne plane, UV déroulées sur la ligne i
    const [r0, r1] = R[i], n = 160, P = [], U = [], N = [], I = [];
    for (let k = 0; k <= n; k++) { const a = -k / n * TAU * sens + Math.PI; for (const [r, v] of [[r0 + .16, 0], [r1 - .16, 1]]) { P.push(r * Math.cos(a), r * Math.sin(a), z); N.push(0, 0, sens); U.push(k / n * 2, 1 - (i + 1 - v) / 4); } if (k < n) { const o = k * 2; I.push(o, o + 2, o + 1, o + 1, o + 2, o + 3); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); return g;
  };
  bande.wrapS = THREE.RepeatWrapping;

  // berceau fixe : demi-couronne inclinée sur un pied tourné
  const berceau = new THREE.Group(); berceau.position.y = Yc; berceau.rotation.z = rad(INCL); objet.add(berceau);
  const b = new Atelier(), ouv = rad(3);
  b.add(X.cercle, extrude(sector(23.1, 24.9, Math.PI - ouv, TAU + ouv, THREE.Shape), 2.3, .22, { seg: 2, curve: 90 }));
  for (const s of [-1, 1]) {                                             // paliers
    b.add(M.poli, ring(.75, 1.75, -1.25, 1.25, .2, 48), pos(s * 24, 0, 0, 0, 90));
    b.add(X.rubis, ring(.42, .78, -1.12, 1.12, .1, 32), pos(s * 24, 0, 0, 0, 90));
  }
  const m = .17, N1 = 44, N2 = 12, dx = m * (N1 + N2) / 2, ap = rad(-68), px = dx * Math.cos(ap), py = dx * Math.sin(ap);  // pignon d'entraînement
  b.add(M.satine, extrude(rounded([[px - .9, py - .9], [px + .9, py - .9], [px + .9, py + .9], [px - .9, py + .9]], .5), 1.2, .15, { curve: 6 }), pos(24.0, 0, 0, 0, 90));
  berceau.add(b.fin());
  // pied
  const pied = new Atelier();
  pied.add(M.poli, lathe([[0, 0], [8.4, 0], [8.6, .2], [8.6, .55], [8.1, 1.05], [7.2, 1.15], [4.4, 1.6], [2.5, 2.7], [1.9, 3.9], [1.85, 4.6], [0, 4.6]], 120, 24), pos(0, SOL), DEBOUT);
  pied.add(X.dore, ring(1.5, 2.45, 3.55, 4.05, .14, 80), pos(0, SOL), DEBOUT);
  pied.add(X.cercle, bloc(4.4, 1.9, 3.5, .25, .3), pos(0, SOL + 5.15, 0));
  for (const s of [-1, 1]) teteVis(pied, .5, pos(s * 1.35, SOL + 5.15, 1.95, 0, 0, 40 * s));
  for (let i = 0; i < 6; i++) teteVis(pied, .45, new THREE.Matrix4().multiplyMatrices(pos(0, SOL + 1.42, 0, 0, 30 + i * 60), pos(6.4, 0, 0, -90, 0, i * 50)));
  pied.fin(objet);

  // anneaux emboîtés : chacun pivote dans le précédent, à angle droit
  const metal = [X.cercle, X.cobalt, X.dore, M.poli], cardans = [];
  let parent = berceau;
  R.forEach(([r0, r1], i) => {
    const g = new THREE.Group(), a = new Atelier(); parent.add(g); parent = g; cardans.push(g);
    a.add(metal[i], ring(r0, r1, -EP / 2, EP / 2, .2, 180));
    if (i === 1) for (const r of [r0, r1]) a.add(M.poli, ring(r - .07, r + .07, -.35, .35, .05, 160));                      // filets d'acier de l'émail
    if (i === 2) { const den = new THREE.Shape(), n = 132; for (let k = 0; k < n; k++) for (const [q, r] of [[-.3, r1 - .1], [-.12, r1 + .32], [.12, r1 + .32], [.3, r1 - .1]]) { const an = (k + q) / n * TAU; k || q > -.3 ? den.lineTo(r * Math.cos(an), r * Math.sin(an)) : den.moveTo(r * Math.cos(an), r * Math.sin(an)); } den.closePath(); den.holes.push(circlePath(r1 - .5)); a.add(X.dore, extrude(den, .8, .06, { curve: 80 })); }
    a.add(encre, cadran(i, EP / 2 + .012, 1)); a.add(encre, cadran(i, -EP / 2 - .012, -1));
    // axe porteur (selon X pour 1 et 3, selon Y pour 2 et 4)
    const ext = i ? R[i - 1][0] : 23.1, axe = i % 2 ? 90 : 0;
    for (const s of [0, 180]) {
      const T = pos(0, 0, 0, 0, 0, axe + s);
      a.add(M.poli, tige(.36, ext - r1 + .9, 20), T, pos((ext + r1) / 2 + .1, 0, 0, 0, 90));
      a.add(M.poli, tige(.72, .34, 32, .1), T, pos(r1 + .12, 0, 0, 0, 90));
    }
    // paliers à rubis pour l'anneau suivant
    const suiv = i % 2 ? 0 : 90;
    for (const s of [0, 180]) {
      const T = pos(0, 0, 0, 0, 0, suiv + s), w = r1 - r0 + .5;
      a.add(M.poli, ring(.62, 1.22, -w / 2, w / 2, .16, 40), T, pos((r0 + r1) / 2, 0, 0, 0, 90));
      a.add(X.rubis, lathe([[0, -w / 2 + .1], [.64, -w / 2 + .1], [.64, w / 2 - .12], [.42, w / 2 - .02], [0, w / 2 + .02]], 32), T, pos((r0 + r1) / 2, 0, 0, 0, 90));
    }
    if (!i) {                                                            // roue menée, solidaire du premier anneau
      a.add(X.dore, gear({ N: N1, m, h: .5, bore: .5, arms: 5, rim: .55, hub: 1, armW: .42, b: .05 }), pos(26.1, 0, 0, 0, 90));
      a.add(M.poli, tige(.4, 3.2, 24), pos(25.6, 0, 0, 0, 90)); a.add(M.poli, ring(.4, .95, -.45, .45, .1, 32), pos(26.1, 0, 0, 0, 90));
    }
    a.fin(g);
  });
  const pignon = new THREE.Group(), pa = new Atelier(); pignon.position.set(26.1, py, -px); berceau.add(pignon);
  pa.add(M.poli, gear({ N: N2, m, h: .9, bore: .2, b: .04 }), pos(0, 0, 0, 0, 90)); pa.add(M.poli, tige(.32, 3), pos(-.7, 0, 0, 0, 90)); pa.fin(pignon);

  // noyau : rubis cerclé, porté par un axe fin en travers du dernier anneau
  const noyau = new THREE.Group(), n = new Atelier(); parent.add(noyau);
  const rubis = M.rubis.clone(); rubis.color.set(0x6e0220); rubis.emissiveIntensity = .22;
  n.add(rubis, new THREE.SphereGeometry(3.7, 64, 40));
  n.add(M.poli, ring(3.62, 4.25, -.42, .42, .14, 120), pos(0, 0, 0, 0, 90)); n.add(X.dore, ring(3.6, 4.02, -.2, .2, .06, 120));
  for (const s of [-1, 1]) {
    n.add(M.poli, tige(.26, 8.6, 20), pos(s * 7.9, 0, 0, 0, 90)); n.add(M.poli, lathe([[0, 3.35], [1.5, 3.35], [1.35, 3.75], [.6, 4.1], [.42, 5.1], [0, 5.1]], 40), pos(0, 0, 0, 0, 90 * s));
  }
  n.fin(noyau);
  // bras de balayage : aiguille ajourée, contrepoids, saphir au bout
  const bras = new THREE.Group(), q = new Atelier(); noyau.add(bras);
  const ai = new THREE.Shape(); ai.moveTo(4.6, -.42); ai.lineTo(10.6, -.13); ai.lineTo(10.6, .13); ai.lineTo(4.6, .42); ai.closePath(); const jour = new THREE.Path(); jour.moveTo(5.3, -.2); jour.lineTo(5.3, .2); jour.lineTo(9, .07); jour.lineTo(9, -.07); jour.closePath(); ai.holes.push(jour);
  const plan = pos(0, 0, 0, 0, 90);                                      // l'aiguille balaie le plan perpendiculaire à l'axe
  q.add(M.poli, extrude(ai, .26, .05), plan); q.add(M.poli, ring(4.27, 4.85, -.3, .3, .08, 100), plan);
  q.add(M.poli, bloc(2, .34, .24, .05), plan, pos(-5.7)); q.add(X.dore, ring(.32, 1, -.24, .24, .08, 36), plan, pos(-7.3)); q.add(X.cobalt, new THREE.SphereGeometry(.42, 24, 16), plan, pos(10.8));
  q.fin(bras);

  const W = [.13, -.19, .26, -.36], A0 = [-1.0, .95, 1.05, -1.0], DP = [.8, -.9, 1.1, -1.3];
  const cadence = a => a + .32 * Math.sin(2 * a);                         // l'anneau s'attarde ouvert et passe vite à plat : la sphère reste lisible
  return { objet, update(t, p = 0) {
    for (let i = 0; i < 4; i++) { const a = cadence(A0[i] + W[i] * t + DP[i] * p); i % 2 ? cardans[i].rotation.y = a : cardans[i].rotation.x = a; }
    pignon.rotation.x = ap + Math.PI - Math.PI / N2 + (ap - cardans[0].rotation.x) * N1 / N2;
    bras.rotation.x = t * .9 + p * 3;
  } };
}

/* =====================================================================================
   HARMONY : distributeur à billes. Vis d'Archimède, rail d'arrivée, goulotte tournante, quatre hélices.
   Tout est réglé sur T : une bille par période, un quart de tour de goulotte, un tour de vis.
   ===================================================================================== */
export function harmony() {
  const objet = new THREE.Group(); objet.add(socle('Harmony'));
  const T = .8, NB = 24, r = 1.2, rf = .2, W = TAU / 4 / T;               // période, billes, rayon de bille, rayon de fil, vitesse de goulotte
  const H0 = 14.6, H1 = SOL + r + 2 * rf + .5, R0 = 10.6, R1 = 18, SW = rad(450), kR = (R1 - R0) / SW;                  // hélices coniques
  const cyl = (R, a, y, o = new V3()) => o.set(R * Math.cos(a), y, -R * Math.sin(a));
  const aV = rad(38), m = .32, Np = 20, Nc = 80, Ni = 26, RV = m * (Nc + 2 * Ni + Np) / 2, rN = .75, rBV = rN + r, e0 = .16, HV = 25.2, pasV = 4;          // vis élévatrice
  const vis0 = cyl(RV, aV, 0), pied = cyl(RV - rBV, aV, 0), vers = cyl(1, aV, 0).negate();                                  // vers : du haut de la vis au centre
  const lat = new V3(-vers.z, 0, vers.x);
  /* tracé du rail d'arrivée */
  const pt = (d, l, y) => pied.clone().addScaledVector(vers, d).addScaledVector(lat, l).setY(y);
  const D = RV - rBV, YC = H0 + 1.75;                                    // D : distance à parcourir ; YC : bille au creux de la goulotte
  const rail = new THREE.CatmullRomCurve3([pt(0, 0, HV - 1.6), pt(.35, 0, HV - .35), pt(1.7, .3, HV), pt(5, 2.2, HV - .6), pt(9, 4.1, HV - 1.7), pt(13.5, 4.1, HV - 3.1), pt(17.5, 2.2, HV - 4.3), pt(D - 1.9, .45, HV - 5), pt(D - .9, .1, HV - 5.5), pt(D - .25, 0, HV - 6.7), pt(D, 0, YC)], false, 'centripetal');
  rail.arcLengthDivisions = 600; const Lr = rail.getLength();
  /* horaire d'une bille */
  const vL = pasV / T, yB = SOL - 3.5, tA = (HV - 1.6 - yB) / vL, vR = 17, tB = 2 * Lr / (vL + vR), tC = .95, vH = W * R0, LH = R0 * SW + kR * SW * SW / 2, tD = LH / vH, tE = .42;
  const tExit = tA + tB + tC, dt = .02, NT = Math.round(NB * T / dt), tables = [];
  for (let c = 0; c < 4; c++) {
    const a0 = c * TAU / 4, F = new Float32Array((NT + 1) * 3), v = new V3(), v2 = new V3();
    for (let i = 0; i <= NT; i++) {
      const s = i * dt;
      if (s < tA) v.copy(pied).setY(yB + vL * s);
      else if (s < tA + tB) { const q = s - tA; rail.getPointAt(Math.min((vL * q + (vR - vL) * q * q / (2 * tB)) / Lr, 1), v); }
      else if (s < tExit) { const x = (s - tA - tB) / tC, e = x * x * (3 - 2 * x); cyl(R0 * e, a0 + W * (s - tExit), YC + (H0 - YC) * e, v); }
      else if (s < tExit + tD) { const f = (Math.sqrt(R0 * R0 + 2 * kR * vH * (s - tExit)) - R0) / kR; cyl(R0 + kR * f, a0 + f, H0 + (H1 - H0) * f / SW, v); }
      else { const q = Math.min(s - tExit - tD, tE), a = a0 + SW; cyl(R1, a, H1, v); v2.set(-Math.sin(a), 0, -Math.cos(a)); v.addScaledVector(v2, 9 * (1 - Math.exp(-q * 2.2)) * .9).y -= 34 * q * q + 1.5 * q; }   // plongée dans le puits
      F.set([v.x, v.y, v.z], i * 3);
    }
    tables.push(F);
  }

  const a = new Atelier();
  /* rails déduits de la trajectoire : chaque fil est exactement à r + rf du centre de la bille */
  const HAUT = new V3(0, 1, 0);
  const fils = (C, angles, devers = 0) => {
    const n = C.length, out = angles.map(() => []), t = new V3(), L = new V3(), d = new V3();
    for (let i = 0; i < n; i++) { t.subVectors(C[Math.min(i + 1, n - 1)], C[Math.max(i - 1, 0)]).normalize(); L.crossVectors(t, HAUT).normalize(); d.crossVectors(t, L).normalize(); if (d.y > 0) d.negate();
      angles.forEach((an, k) => { const x = rad(an) + devers; out[k].push(C[i].clone().addScaledVector(d, (r + rf) * Math.cos(x)).addScaledVector(L, (r + rf) * Math.sin(x))); }); }
    return out;
  };
  const etrier = (C, i, a0, a1, devers = 0, rr = r + 2 * rf + .1) => {   // attache cintrée sous les fils ; renvoie son point le plus à l'extérieur
    const t = new V3().subVectors(C[Math.min(i + 1, C.length - 1)], C[Math.max(i - 1, 0)]).normalize(), L = new V3().crossVectors(t, HAUT).normalize(), d = new V3().crossVectors(t, L).normalize(); if (d.y > 0) d.negate();
    const P = []; for (let k = 0; k <= 12; k++) { const x = rad(a0 + (a1 - a0) * k / 12) + devers; P.push(C[i].clone().addScaledVector(d, rr * Math.cos(x)).addScaledVector(L, rr * Math.sin(x))); }
    a.add(X.fil, fil(P, .17, 12, 7)); for (const e of [P[0], P[12]]) a.add(X.fil, new THREE.SphereGeometry(.17, 8, 6), pos(e.x, e.y, e.z));
    return ang => { const x = rad(ang) + devers; return C[i].clone().addScaledVector(d, rr * Math.cos(x)).addScaledVector(L, rr * Math.sin(x)); };
  };
  const boule = (p, q = rf) => a.add(X.fil, new THREE.SphereGeometry(q, 10, 8), pos(p.x, p.y, p.z));
  /* quatre hélices */
  const DEV = rad(12), NP = 200, montants = [0, 1, 2, 3].map(k => k * TAU / 4 + rad(55)), RM = 2.75, yR = f => H0 + (H1 - H0) * f / SW;
  for (let c = 0; c < 4; c++) {
    const a0 = c * TAU / 4, C = []; for (let i = 0; i <= NP; i++) { const f = i / NP * SW; C.push(cyl(R0 + kR * f, a0 + f, yR(f))); }
    fils(C, [-46, 46, 104], DEV).forEach((P, k) => { a.add(X.fil, fil(P, rf, 190, 8)); boule(P[0]); boule(P[NP]); });
    for (let k = 0; k < 4; k++) for (let tour = 0; tour < 2; tour++) {   // une attache à chaque croisement avec un montant
      let f = montants[k] - a0; f = ((f % TAU) + TAU) % TAU + tour * TAU; if (f > SW - .12) continue;
      const i = Math.round(f / SW * NP), P = etrier(C, i, -58, 112, DEV), p0 = P(70), mt = cyl(R0 + kR * f + RM, montants[k], p0.y - .25);
      a.add(X.fil, tige(.17, p0.distanceTo(mt) + .1, 10, .02), entre(p0, mt)); a.add(M.poli, tige(.52, .75, 20, .12), pos(mt.x, mt.y, mt.z), DEBOUT);
    }
    for (const f of [.22, SW - .3]) etrier(C, Math.round(f / SW * NP), -58, 112, DEV);
    // puits : margelle d'acier autour d'un orifice sombre
    const k = a0 + SW, q = cyl(R1, k, SOL).add(new V3(-Math.sin(k), 0, -Math.cos(k)).multiplyScalar(3.3));
    a.add(M.poli, lathe([[1.62, .02], [2.5, .02], [2.5, .22], [2.35, .36], [1.95, .36], [1.62, .05]], 56), pos(q.x, SOL, q.z), DEBOUT); a.add(X.cobalt, ring(2.5, 3.15, .02, .2, .05, 56), pos(q.x, SOL, q.z), DEBOUT); a.add(M.noir, disc(1.66, 0, .03, .005, 40), pos(q.x, SOL, q.z), DEBOUT);
  }
  /* montants parallèles au cône, couronne haute */
  const yT = YC + 1.85, fT = (yT - H0) / (H1 - H0) * SW, Rt = R0 + kR * fT + RM, fB = (SOL - H0) / (H1 - H0) * SW, Rb = R0 + kR * fB + RM;
  for (const an of montants) { const h = cyl(Rt, an, yT), l = cyl(Rb, an, SOL); a.add(M.poli, tige(.33, h.distanceTo(l), 20, .02), entre(l, h));
    a.add(M.poli, lathe([[0, 0], [1.5, 0], [1.5, .3], [1.3, .5], [.75, .6], [.5, 1.3], [0, 1.3]], 40), pos(l.x, SOL, l.z), DEBOUT); a.add(M.poli, lathe([[0, -.7], [.62, -.7], [.72, -.5], [.72, .45], [.5, .7], [0, .75]], 32), pos(h.x, h.y, h.z), DEBOUT); }
  a.add(X.cercle, ring(Rt - .28, Rt + .28, -.28, .28, .1, 140), pos(0, yT), DEBOUT);
  /* rail d'arrivée : deux fils puis entonnoir */
  { const n = 150, C = []; for (let i = 0; i <= n; i++) C.push(rail.getPointAt((2.4 + (Lr - 2.4 - 5.2) * i / n) / Lr));
    fils(C, [-46, 46, 100, -100]).forEach(P => { a.add(X.fil, fil(P, rf, 110, 8)); boule(P[0]); boule(P[n]); });
    for (const i of [6, 34, 110, 144]) etrier(C, i, -112, 112);
    // une chandelle prend le rail là où il survole la couronne
    let ic = 0; C.forEach((c, i) => { if (Math.abs(Math.hypot(c.x, c.z) - Rt) < Math.abs(Math.hypot(C[ic].x, C[ic].z) - Rt)) ic = i; });
    const P = etrier(C, ic, -112, 112)(0), an0 = Math.atan2(-C[ic].z, C[ic].x), b = cyl(Rt, an0, yT); a.add(M.poli, tige(.26, P.distanceTo(b), 16, .02), entre(b, P)); a.add(M.poli, tige(.55, .9, 24, .12), pos(b.x, b.y, b.z), DEBOUT);
    a.add(X.dore, lathe([[1.5, 1.1], [1.7, 1.05], [2.5, 1.7], [2.5, 2.0], [2.3, 2.0], [1.5, 1.35], [1.5, 1.1]], 64), pos(0, YC + .1), DEBOUT);
    for (let k = 0; k < 3; k++) { const an = an0 + k * TAU / 3; a.add(M.poli, tige(.2, Rt - 2.4, 14, .02), entre(cyl(2.4, an, yT), cyl(Rt, an, yT))); } }
  /* bâti de la vis : semelle, deux guides, chapeau */
  const cote = lat.clone().multiplyScalar(1), g1 = 46;
  for (const s of [-1, 1]) {                                            // guides au contact de la bille
    const dir = vers.clone().multiplyScalar(Math.cos(rad(g1))).addScaledVector(lat, s * Math.sin(rad(g1))), b = pied.clone().addScaledVector(dir, r + .28);
    a.add(M.poli, tige(.28, HV - 2.2 - SOL, 18), pos(b.x, (HV - 2.2 + SOL) / 2, b.z), DEBOUT);
    const e = vis0.clone().addScaledVector(vers, -1.3).addScaledVector(cote, s * 2.9); a.add(M.poli, tige(.42, HV + 1.8 - SOL, 24), pos(e.x, (HV + 1.8 + SOL) / 2, e.z), DEBOUT);
    for (const y of [-12, 1, 14]) { const P = b.clone().setY(y), Z = e.clone().setY(y), mi = P.clone().add(Z).multiplyScalar(.5).addScaledVector(lat, s * .9); a.add(X.fil, fil(lisse([P, mi, Z], 14), .18, 14, 7)); a.add(M.poli, tige(.62, .7, 24, .12), pos(e.x, y, e.z), DEBOUT); }
  }
  const lacet = 38 + 180;                                               // repère local : +X vers le centre
  const plat = rounded([[-2.6, -3.9], [.9, -3.9], [3.9, -2], [3.9, 2], [.9, 3.9], [-2.6, 3.9]], 1.1); plat.holes.push(circlePath(rBV + r + .02 > 0 ? r + .35 : 1, rBV, 0));
  a.add(M.satine, extrude(plat, .4, .12, { seg: 2, curve: 16 }), pos(vis0.x, SOL + .2, vis0.z, 0, lacet), DEBOUT); a.add(M.noir, disc(r + .36, 0, .06, .01, 32), pos(pied.x, SOL, pied.z), DEBOUT);
  const chap = rounded([[-2.5, -3.7], [.5, -3.7], [1.3, -1.4], [1.3, 1.4], [.5, 3.7], [-2.5, 3.7]], .8); a.add(M.satine, extrude(chap, .8, .14, { seg: 2, curve: 10 }), pos(vis0.x, HV + 1.9, vis0.z, 0, lacet), DEBOUT);
  for (const s of [-1, 1]) for (const y of [HV + 2.45]) { const e = vis0.clone().addScaledVector(vers, -1.3).addScaledVector(lat, s * 2.9); teteVis(a, .62, new THREE.Matrix4().multiplyMatrices(pos(e.x, y, e.z), pos(0, 0, 0, -90, 0, 30 * s))); }
  a.add(X.rubis, lathe([[.3, 0], [.85, 0], [.85, .12], [.65, .24], [.3, .1]], 32), pos(vis0.x, HV + 2.28, vis0.z), DEBOUT);
  a.fin(objet);

  /* vis d'Archimède : filet d'acier sur une âme polie */
  const vis = new THREE.Group(), v = new Atelier(); vis.position.set(vis0.x, 0, vis0.z); objet.add(vis);
  v.add(M.poli, tige(rN, HV + 1.9 - SOL, 24), pos(0, (HV + 1.9 + SOL) / 2, 0), DEBOUT);
  { const re = 2.35, tours = (HV - 1.9 - SOL - .9) / pasV, n = Math.round(tours * 32), P = [], I = [], e = .13;     // section du filet : lame effilée
    for (let i = 0; i <= n; i++) { const w = i / 32 * TAU, y = SOL + .9 + i / 32 * pasV; for (const [R, dy] of [[rN - .05, e * 1.6], [re, e], [re, -e], [rN - .05, -e * 1.6]]) P.push(R * Math.cos(w), y + dy, R * Math.sin(w)); }
    for (let i = 0; i < n; i++) for (let k = 0; k < 4; k++) { const o = i * 4 + k, s = i * 4 + (k + 1) % 4; I.push(o, o + 4, s, s, o + 4, s + 4); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(P.length / 3 * 2), 2)); g.setIndex(I); v.add(M.poli, crease(g, 40)); }
  /* transmission : roue centrale, renvoi, pignon de vis (rapport 4) */
  const yG = SOL + 1.15;
  const phV = Math.atan2(-vers.z, vers.x), rotVis = s => phV + (yB + vL * s - r * 1.05 - e0 - SOL - .9) / pasV * TAU;
  const angG = s => W * (s - tExit), angI = s => aV + Math.PI - Math.PI / Ni + (aV - angG(s)) * Nc / Ni, angP = aV + Math.PI - Math.PI / Np + (aV - angI(0)) * Ni / Np;
  v.add(X.dore, gear({ N: Np, m, h: .8, bore: .3, b: .06 }), pos(0, yG), DEBOUT, pos(0, 0, 0, 0, 0, (angP - rotVis(0)) / Math.PI * 180));
  v.fin(vis);
  return finHarmony();

  function finHarmony() {
    /* goulotte tournante sur son arbre */
    const gou = new THREE.Group(), g = new Atelier(); objet.add(gou);
    g.add(M.poli, tige(.62, YC - 2.6 - SOL, 32), pos(0, (YC - 2.6 + SOL) / 2, 0), DEBOUT);
    g.add(M.poli, lathe([[0, -3.6], [.9, -3.6], [1.15, -3.2], [1.15, -2.6], [2, -1.95], [2, -1.5], [0, -1.5]], 56), pos(0, YC), DEBOUT);
    g.add(X.dore, gear({ N: Nc, m, h: .7, bore: .62, arms: 6, rim: 1.1, hub: 2, armW: .9, b: .08 }), pos(0, yG), DEBOUT); g.add(M.poli, ring(.6, 1.6, -.6, .75, .15, 48), pos(0, yG), DEBOUT);
    const n = 40, C = []; for (let i = 0; i <= n; i++) { const e = i / n * (R0 - 1.55) / R0; C.push(new V3(R0 * e, YC + (H0 - YC) * e, 0)); }
    const d = [-46, 46, 98, -98].map(x => C.map(c => new V3(c.x, c.y - (r + rf) * Math.cos(rad(x)), (r + rf) * Math.sin(rad(x)))));
    d.forEach(P => { g.add(X.fil, fil(P, rf, 40, 8)); for (const e of [P[0], P[n]]) g.add(X.fil, new THREE.SphereGeometry(rf, 10, 8), pos(e.x, e.y, e.z)); });
    for (const i of [7, 20, 33, 39]) { const P = []; for (let k = 0; k <= 14; k++) { const x = rad(-108 + 216 * k / 14); P.push(new V3(C[i].x, C[i].y - (r + 2 * rf + .1) * Math.cos(x), (r + 2 * rf + .1) * Math.sin(x))); } g.add(X.fil, fil(P, .18, 14, 7)); }
    g.add(M.poli, fil([new V3(1, YC - 2.9, 0), new V3(C[33].x, C[33].y - r - .65, 0)], .24, 4, 10));                      // jambe de force
    g.add(M.poli, tige(.3, 5.4, 16), pos(-3.4, YC - 2.3, 0, 0, 90)); g.add(X.dore, disc(1.35, -.6, .6, .2, 48), pos(-6, YC - 2.3, 0, 0, 90)); g.add(M.poli, disc(.55, -.8, .8, .15, 32), pos(-6, YC - 2.3, 0, 0, 90));
    g.fin(gou);
    const Ri = m * Ni / 2, dI = m * (Nc + Ni) / 2, ren = new THREE.Group(), z = new Atelier(), pI = cyl(dI, aV, yG); ren.position.copy(pI); objet.add(ren);
    z.add(X.dore, gear({ N: Ni, m, h: .7, bore: .4, arms: 5, rim: .7, hub: 1, armW: .5, b: .07 }), DEBOUT); z.add(M.poli, ring(.3, .85, -1.1, .6, .12, 32), DEBOUT); z.add(X.rubis, disc(.42, .4, .72, .1, 24), DEBOUT); z.fin(ren);
    /* billes */
    const billes = new THREE.InstancedMesh(new THREE.SphereGeometry(r, 36, 24), X.bille, NB); billes.castShadow = billes.receiveShadow = true; billes.frustumCulled = false; objet.add(billes);
    const mat = billes.instanceMatrix.array, cycle = NB * T; for (let i = 0; i < NB; i++) mat[i * 16] = mat[i * 16 + 5] = mat[i * 16 + 10] = mat[i * 16 + 15] = 1;
    return { objet, update(t, p = 0) {
      const S = t + p * 4, s = (S % cycle + cycle) % cycle;              // les billes bouclent ; les roues, elles, ne sautent jamais
      for (let i = 0; i < NB; i++) {
        let x = (s - i * T) / dt; if (x < 0) x += NT; const k = Math.min(x | 0, NT - 1), f = x - k, F = tables[i % 4], o = k * 3, q = i * 16 + 12;
        for (let j = 0; j < 3; j++) mat[q + j] = F[o + j] + (F[o + 3 + j] - F[o + j]) * f;
      }
      billes.instanceMatrix.needsUpdate = true;
      gou.rotation.y = angG(S); ren.rotation.y = angI(S); vis.rotation.y = rotVis(S);
    } };
  }
}

/* =====================================================================================
   PROXMOX : baie ouverte, trois noeuds en haute disponibilité. p sort les tiroirs l'un après l'autre ; les voyants passent la main.
   ===================================================================================== */
export function proxmox() {
  const objet = new THREE.Group(); objet.add(socle('Proxmox'));
  const a = new Atelier(), L = 31, P = 23, Y0 = SOL + 1.1, Y1 = 24.6, zA = P / 2, HN = 10.4, PAS = 11.35, YN = i => Y0 + 2.1 + HN / 2 + (2 - i) * PAS;   // noeud 0 en haut
  /* fond et toit : tôles épaisses, le toit percé d'ouïes */
  const tole = (l, p, trous) => { const s = rounded([[-l / 2, -p / 2], [l / 2, -p / 2], [l / 2, p / 2], [-l / 2, p / 2]], 1); if (trous) for (let i = 0; i < 19; i++) for (const [y0, y1] of [[-7.5, -1], [1, 7.5]]) { const x = -10.8 + i * 1.2; s.holes.push(rounded([[x - .3, y0], [x - .3, y1], [x + .3, y1], [x + .3, y0]], .28, THREE.Path)); } return s; };
  a.add(X.graphite, extrude(tole(L, P), 1.5, .25, { seg: 2, curve: 6 }), pos(0, Y0 + .75), DEBOUT);
  a.add(X.graphite, extrude(tole(L, P, true), 1.3, .22, { seg: 2, curve: 4 }), pos(0, Y1), DEBOUT);
  for (const x of [-1, 1]) for (const z of [-1, 1]) {
    a.add(M.poli, disc(1.25, 0, 1.15, .2, 40), pos(x * (L / 2 - 2.6), SOL, z * (P / 2 - 2.6)), DEBOUT);                    // pieds
    teteVis(a, .62, new THREE.Matrix4().multiplyMatrices(pos(x * (L / 2 - 1.5), Y1 + .8, z * (P / 2 - 1.5)), pos(0, 0, 0, -90, 0, 25 * x + 40 * z)));
  }
  /* montants en équerre, percés au pas des baies */
  const yb = Y0 + 1.5, yh = Y1 - .65, Hm = yh - yb, lm = 1.9;
  const aile = (l, trous) => { const s = new THREE.Shape([[-l / 2, -Hm / 2], [l / 2, -Hm / 2], [l / 2, Hm / 2], [-l / 2, Hm / 2]].map(q => new THREE.Vector2(...q))); if (trous) for (let i = 0; i < 28; i++) { const y = -Hm / 2 + 1.25 + i * (Hm - 2.5) / 27, d = .33; s.holes.push(rounded([[-d, y - d], [-d, y + d], [d, y + d], [d, y - d]], .06, THREE.Path)); } return extrude(s, .5, .07, { curve: 1 }); };
  const face = aile(lm, true), flanc = aile(2.6, true);
  for (const x of [-1, 1]) for (const z of [-1, 1]) {
    a.add(X.graphite, face, pos(x * (L / 2 - lm / 2 - .15), (yb + yh) / 2, z * (P / 2 - .55)));
    a.add(X.graphite, flanc, pos(x * (L / 2 - .4), (yb + yh) / 2, z * (P / 2 - .82 - 1.3), 0, 90));
  }
  /* glissières fixes */
  for (let i = 0; i < 3; i++) for (const x of [-1, 1]) { a.add(M.poli, bloc(.35, 1, P - 3, .08), pos(x * 13.05, YN(i) - 2.6, 0)); a.add(M.sombre, bloc(1.9, .45, P - 3.4, .06), pos(x * 13.9, YN(i) - 3.3, 0)); }
  /* petit commutateur en haut */
  const yS = Y1 - 3.15, LF = L - 2 * lm - .9, sw = rounded([[-LF / 2, -1.75], [LF / 2, -1.75], [LF / 2, 1.75], [-LF / 2, 1.75]], .2), ports = [];
  for (let i = 0; i < 12; i++) { const x = -9.6 + i * 1.62 + (i > 5 ? .7 : 0); ports.push(x); sw.holes.push(rounded([[x - .55, -.75], [x - .55, .35], [x - .28, .35], [x - .28, .62], [x + .28, .62], [x + .28, .35], [x + .55, .35], [x + .55, -.75]], .04, THREE.Path)); }
  a.add(M.satine, extrude(sw, .6, .1, { curve: 2 }), pos(0, yS, zA - .5)); a.add(M.sombre, bloc(LF - .4, 3.1, 14), pos(0, yS, zA - 8.6)); a.add(M.noir, bloc(LF - 1, 2.6, .2, .02), pos(0, yS, zA - 1.4));
  /* câbles peignés : du commutateur au flanc droit, puis vers chaque noeud par l'arrière */
  const teintes = [0x16337f, 0xb9bfc9, 0x23272f].map(c => new THREE.Color(c)), xF = L / 2 + 1.15;
  for (let k = 0; k < 9; k++) {
    const n = k / 3 | 0, c = k % 3, x = ports[11 - k], rang = k, col = teintes[c], zb = 8.2 - rang * .72, xx = xF, yd = yS - .1 - .0 * k, zf = zA + 1.15 + .34 * (8 - k) * .55, yv = yS - 2.35 - 0 * k, yn = YN(n) - .6 - c * .0;
    const C = lisse([new V3(x, yS - .1, zA - .7), new V3(x, yS - .12, zA + .5), new V3(x + .25, yS - .5 - .12 * (8 - k), zf), new V3(x + 1.6, yS - 1.0 - .17 * (8 - k), zf + .1), new V3(L / 2 - 1.5, yS - 1.25 - .19 * (8 - k), zf), new V3(L / 2 + .75, yS - 1.7 - .2 * (8 - k), zA - .1 - .3 * k), new V3(xx, yS - 4.2 - .1 * (8 - k), zb), new V3(xx, yS - 7, zb), new V3(xx, yn + 3.2, zb), new V3(xx - .12, yn + .9, zb - .25), new V3(xx - .9, yn, zb - .5), new V3(L / 2 - 2.2, yn, zb - .5)], 110, .5);
    const g = fil(C, .25, 110, 8), q = new Float32Array(g.attributes.position.count * 3); for (let i = 0; i < q.length; i += 3) q.set([col.r, col.g, col.b], i); g.setAttribute('color', new THREE.BufferAttribute(q, 3)); a.add(X.gaine, g);
    a.add(M.poli, bloc(.92, .85, 1.2, .08), pos(x, yS - .12, zA + .15));                                                  // fiche
  }
  for (const y of [yS - 7.3, YN(1) + 3.4, YN(2) + 3.6]) { const nb = y > YN(0) - 1 ? 9 : y > YN(1) - 1 ? 6 : 3, z1 = 8.2 - (9 - nb) * .72 + .5, z0 = 8.2 - 8 * .72 - .5; a.add(M.poli, bloc(.22, .7, z1 - z0, .05), pos(xF + .36, y, (z0 + z1) / 2)); a.add(M.poli, bloc(1, .7, .22, .05), pos(xF - .05, y, z1)); a.add(M.poli, bloc(1, .7, .22, .05), pos(xF - .05, y, z0)); }
  a.fin(objet);

  /* noeud : façade alvéolée, bandeau satiné, poignées, capot ouvert sur ventilateurs et dissipateurs */
  const Fl = LF, x0 = -Fl / 2, bandeau = 5.6, facade = rounded([[-Fl / 2, -HN / 2], [Fl / 2, -HN / 2], [Fl / 2, HN / 2], [-Fl / 2, HN / 2]], .35);
  const grille = rounded([[x0 + 2.4, -HN / 2 + 1], [Fl / 2 - bandeau - .7, -HN / 2 + 1], [Fl / 2 - bandeau - .7, HN / 2 - 1], [x0 + 2.4, HN / 2 - 1]], .5, THREE.Path); facade.holes.push(grille);
  const nid = rounded([[x0 + 2.2, -HN / 2 + .8], [Fl / 2 - bandeau - .5, -HN / 2 + .8], [Fl / 2 - bandeau - .5, HN / 2 - .8], [x0 + 2.2, HN / 2 - .8]], .2);
  { const p = .98, d = .43; for (let j = -4; j <= 4; j++) for (let i = 0; i < 24; i++) { const x = x0 + 3.05 + i * p + (j & 1 ? p / 2 : 0), y = j * p * .866; if (x > Fl / 2 - bandeau - 1.2) continue; const h = new THREE.Path(); for (let k = 0; k < 6; k++) { const an = -k * TAU / 6 + TAU / 12, u = x + d * Math.cos(an), w = y + d * Math.sin(an); k ? h.lineTo(u, w) : h.moveTo(u, w); } h.closePath(); nid.holes.push(h); } }
  const n = new Atelier(), zF = zA - .1, prof = 20.5, xD = Fl / 2 - 3.2;
  n.add(M.satine, extrude(facade, .9, .16, { seg: 2, curve: 6 }), pos(0, 0, zF)); n.add(M.tungstene, extrude(nid, .3, .03, { curve: 1 }), pos(0, 0, zF - .12)); n.add(M.noir, bloc(Fl - 6, HN - 1.4, .1, .01), pos(-1.5, 0, zF - 1.6));
  n.add(M.satine, bloc(Fl - .7, .4, prof, .06), pos(0, -HN / 2 + .5, zF - .5 - prof / 2));
  for (const s of [-1, 1]) { n.add(M.satine, extrude(rounded([[-prof / 2, -HN / 2 + .4], [prof / 2, -HN / 2 + .4], [prof / 2, HN / 2 - .5], [-prof / 2, HN / 2 - .5]], .3), .4, .06), pos(s * (Fl / 2 - .45), 0, zF - .4 - prof / 2, 0, 90));
    const xh = s < 0 ? x0 + 1.15 : Fl / 2 - 1.05, hh = 3; n.add(M.poli, fil(lisse([new V3(xh, -hh, zF), new V3(xh, -hh, zF + 1.5), new V3(xh, -hh + .55, zF + 2.05), new V3(xh, 0, zF + 2.05), new V3(xh, hh - .55, zF + 2.05), new V3(xh, hh, zF + 1.5), new V3(xh, hh, zF)], 60), .36, 60, 12));
    for (const y of [-1, 1]) { n.add(M.poli, ring(.36, .72, 0, .3, .08, 28), pos(xh, y * hh, zF + .42)); teteVis(n, .36, pos(xh, y * 4.35, zF + .56, 0, 0, 30 * y + 50 * s)); } }
  /* capot : tôle à l'arrière, ouverture à l'avant sur les ailettes */
  n.add(M.satine, bloc(Fl - .7, .35, 8.6, .06), pos(0, HN / 2 - .55, zF - .5 - prof + 4.3));
  for (let k = 0; k < 4; k++) { const x = -8.7 + k * 5.8; n.add(M.sombre, extrude((() => { const s = rounded([[-2.7, -4.1], [2.7, -4.1], [2.7, 4.1], [-2.7, 4.1]], .4); s.holes.push(circlePath(2.45)); return s; })(), 2.2, .1, { curve: 16 }), pos(x, -.35, zF - 3)); n.add(M.poli, bloc(4.6, .3, 1.7, .05), pos(x, 3.95, zF - 3)); }
  for (const [x, l] of [[-6.8, 9], [5.2, 9]]) { for (let k = 0; k < 17; k++) n.add(M.poli, bloc(.17, 5.6, 5.4, .03), pos(x - l / 2 + k * l / 16, .75, zF - 8.4)); for (const z of [-6.6, -8.4, -10.2]) n.add(X.dore, tige(.36, l + 1.3, 16), pos(x, 3.0, zF + z, 0, 90)); n.add(X.dore, bloc(l + .8, .7, 5.8, .1), pos(x, -2.3, zF - 8.4)); }
  for (const x of [-12.0, -.8, 11.0]) for (const q of [-.45, .45]) n.add(M.noir, bloc(.28, 5.4, 6.4, .03), pos(x + q, 0, zF - 8.4));
  /* bandeau : bouton, deux prises, gravure */
  n.add(M.poli, ring(.62, .92, 0, .28, .08, 40), pos(xD - .5, -2.9, zF + .42)); n.add(M.satine, disc(.6, 0, .2, .06, 36), pos(xD - .5, -2.9, zF + .42));
  n.add(M.noir, bloc(1.5, .55, .1, .02), pos(xD - .5, -1.2, zF + .43));
  const modele = n.fin(), noeuds = [], lum = new THREE.SphereGeometry(.23, 12, 8), NV = 7, H = new THREE.Matrix4(), cobalt = new THREE.Color(0x3f74ff), blanc = new THREE.Color(0xdfe8ff);
  for (let i = 0; i < 3; i++) {
    const g = modele.clone(); g.position.y = YN(i); objet.add(g);
    const tx = gravure(256, 128, (c, w) => { c.fillStyle = '#10151f'; ecrire(c, 'pve-0' + (i + 1), w / 2, 66, 66, { graisse: 520, espace: 3 }); });
    const e = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 1.8), new THREE.MeshStandardMaterial({ map: tx, transparent: true, depthWrite: false, metalness: .3, roughness: .5, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })); e.position.set(xD - .5, 3.55, zF + .465); g.add(e);
    const v = new THREE.InstancedMesh(lum, X.voyant, NV); for (let k = 0; k < NV; k++) { v.setMatrixAt(k, k ? H.makeTranslation(xD - 1.75 + ((k - 1) % 3) * .85 + .4 - .0, 1.5 - ((k - 1) / 3 | 0) * .85, zF + .42) : H.makeTranslation(xD - .5, -2.9, zF + .6)); v.setColorAt(k, blanc); }
    g.add(v); noeuds.push({ g, v, c: v.instanceColor.array });
  }
  const act = new THREE.InstancedMesh(lum, X.voyant, 12); for (let k = 0; k < 12; k++) { act.setMatrixAt(k, H.makeScale(.6, .6, .6).setPosition(ports[k], yS + 1.12, zA - .2)); act.setColorAt(k, blanc); } objet.add(act);
  const ac = act.instanceColor.array, ton = (t, i, c, f) => { t[i * 3] = c.r * f; t[i * 3 + 1] = c.g * f; t[i * 3 + 2] = c.b * f; };
  return { objet, update(t, p = 0) {
    const chef = Math.min(p * 3 | 0, 2);
    for (let i = 0; i < 3; i++) {
      const o = noeuds[i], s = doux(p, .06 + i * .28, .34 + i * .28); o.g.position.z = 7.5 * s;
      // un noeud sorti s'assoupit, son voisin reprend la charge
      ton(o.c, 0, cobalt, .55 + .35 * Math.sin(t * 1.5 + i * 2.1));
      for (let k = 1; k < NV; k++) ton(o.c, k, k < 4 ? blanc : cobalt, i === chef ? .5 + .4 * Math.sin(t * (2.1 + k * .37) + k * 1.9) : .16 + .1 * Math.sin(t * .9 + k + i));
      o.v.instanceColor.needsUpdate = true;
    }
    for (let k = 0; k < 12; k++) ton(ac, k, k % 3 ? blanc : cobalt, k < 3 ? .05 : .35 + .3 * Math.sin(t * (1.7 + k * .23) + k * 2.4)); act.instanceColor.needsUpdate = true;
  } };
}
