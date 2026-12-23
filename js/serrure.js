// La serrure : porte de coffre ronde traitée comme un mouvement d'horlogerie. Avant = +Z, haut = +Y, millimètres.
// build() → { parts, update(e), P }. Chaque groupe de parts a son origine en (0,0,0), pièces assemblées.
import { THREE, mergeGeometries, M, T, TAU, rad, canvas, tex, brossage, extrude, lathe, disc, circlePath, circleShape, gear, screw } from './core.js';

const V2 = (x, y) => new THREE.Vector2(x, y), HAUT = Math.PI / 2;
const huit = Array.from({ length: 8 }, (_, i) => rad(22.5 + 45 * i));

/* ---------- cotes communes ---------- */
const PENE = { z: -3.2, r: 3, rentre: 44.6, course: 8.4, long: 20.6, ergot: 17.1 };            // ergot = distance du bout à l'ergot
const CAME = { angle: rad(22) };
const DISQUES = { r: 19.5, h: 1.6, z: [-1, -3.1, -5.2, -7.3], encoche: 1.8, fond: 16.1 };       // z = milieu de chaque disque
const LEVIER = { x: 24, y: 19.5, angle: rad(8.6) };
const NIVEAU = [-9.5, -11, -12.5], MOD = .5;
// Rouage : chaque mobile = roue + pignon éventuel, posé à la distance rho du centre, mené par un mobile précédent.
const MOBILES = [
  { roue: [72, 0], bras: 6 },
  { roue: [48, 1], pignon: [24, 0], mene: 0, par: 'roue', prise: 'pignon', angle: 205, bras: 5 },
  { roue: [44, 2], pignon: [20, 1], mene: 1, par: 'roue', prise: 'pignon', rho: 25, bras: 5 },
  { roue: [36, 2], pignon: [14, 1], mene: 2, par: 'roue', prise: 'roue', rho: 26, bras: 4, acier: true },
  { roue: [42, 1], mene: 3, par: 'pignon', prise: 'roue', rho: 26, bras: 5 },
  { roue: [26, 2], pignon: [16, 1], mene: 4, par: 'roue', prise: 'pignon', rho: 27, bras: 4, acier: true },
  { roue: [46, 2], pignon: [22, 0], mene: 0, par: 'roue', prise: 'pignon', angle: 115, bras: 5 },
];
{ // positions, rapports et phases
  const m0 = MOBILES[0]; Object.assign(m0, { x: 0, y: 0, k: 1, phase: 0 });
  for (const m of MOBILES.slice(1)) {
    const a = MOBILES[m.mene], Na = a[m.par][0], Nb = m[m.prise][0], d = (Na + Nb) * MOD / 2;
    let ang = rad(m.angle || 0);
    if (m.rho) { const ra = Math.hypot(a.x, a.y); ang = Math.atan2(a.y, a.x) + Math.acos((ra * ra + m.rho * m.rho - d * d) / (2 * ra * m.rho)); }
    const rho = m.rho || d; m.x = rho * Math.cos(ang); m.y = rho * Math.sin(ang);
    const phi = Math.atan2(m.y - a.y, m.x - a.x);                                       // direction de l'engrènement : dent contre creux
    m.k = -a.k * Na / Nb; m.phase = phi + Math.PI + Math.PI / Nb - Na / Nb * (a.phase - phi);
  }
}

/* ---------- matières propres à la serrure ---------- */
const clone = (m, o) => { const c = m.clone(); c.setValues(o); return c; };
/** Carte de relief (normales) à partir d'une hauteur h(x,y) en mm ; L = côté couvert. */
function relief(size, L, h, centre = true) {
  const c = canvas(size, (g, s) => {
    const H = new Float32Array(s * s), d = g.createImageData(s, s), p = L / s, o = centre ? L / 2 : 0;
    for (let j = 0; j < s; j++) for (let i = 0; i < s; i++) H[j * s + i] = h((i + .5) * p - o, (s - j - .5) * p - o);
    for (let j = 0; j < s; j++) for (let i = 0; i < s; i++) {
      const l = j * s, x = (H[l + (i + 1) % s] - H[l + (i + s - 1) % s]) / (2 * p), y = (H[((j + s - 1) % s) * s + i] - H[((j + 1) % s) * s + i]) / (2 * p), n = 127.5 / Math.hypot(x, y, 1), q = (l + i) * 4;
      d.data[q] = 127.5 - x * n; d.data[q + 1] = 127.5 - y * n; d.data[q + 2] = 127.5 + n; d.data[q + 3] = 255;
    }
    g.putImageData(d, 0, 0);
  });
  return tex(c, { repeat: [1 / L], offset: centre ? [.5] : [0] });
}
/** Perlage : petites pastilles brossées qui se recouvrent, données par la carte d'anisotropie. */
function perlage(pas = 2.2, n = 4) {
  const L = pas * n, c = canvas(512, (g, s) => {
    const d = g.createImageData(s, s), R = pas * .72;
    for (let j = 0; j < s; j++) for (let i = 0; i < s; i++) {
      const x = i / s * L, y = (1 - j / s) * L; let a = 0, f = 1;
      for (let v = -1; v <= n; v++) for (let u = -1; u <= n; u++) { const dx = x - (u + .5) * pas, dy = y - (v + .5) * pas, r = Math.hypot(dx, dy); if (r < R) { a = Math.atan2(dy, dx) + Math.PI / 2; f = Math.min(1, r / R * 3); } }
      const q = (j * s + i) * 4; d.data[q] = 127.5 + 127.5 * Math.cos(a); d.data[q + 1] = 127.5 + 127.5 * Math.sin(a); d.data[q + 2] = 255 * f; d.data[q + 3] = 255;
    }
    g.putImageData(d, 0, 0);
  });
  return tex(c, { repeat: [1 / L] });
}
/** Retouche de shader qui survit à clone() (Three ne copie pas onBeforeCompile). */
function retouche(mat, cle, f) {
  mat.onBeforeCompile = f; mat.customProgramCacheKey = () => cle;
  mat.clone = () => retouche(new mat.constructor().copy(mat), cle, f); return mat;
}
/** Famille : une seule matière, la couleur est portée par les sommets (attribut « teinte »), donc un seul appel de dessin par pièce. */
function famille(mat) {
  retouche(mat, 'teinte', s => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 teinte; varying vec3 vTeinte;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvTeinte = teinte;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vTeinte;').replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb *= vTeinte;');
  });
  return hex => ({ mat, teinte: new THREE.Color(hex) });
}
function matieres() {
  const tour = brossage(1, 128), sillons = canvas(2048, (g, s) => {                       // stries concentriques très fines
    g.fillStyle = '#808080'; g.fillRect(0, 0, s, s); let k = 5; const al = () => (k = k * 16807 % 2147483647) / 2147483647;
    for (let r = 1; r < s * .72; r += .8) { const v = 90 + al() * 76 | 0; g.strokeStyle = `rgb(${v},${v},${v})`; g.lineWidth = .9; g.beginPath(); g.arc(s / 2, s / 2, r, 0, TAU); g.stroke(); }
  }), strie = tex(sillons, { repeat: [1 / 128], offset: [.5] });
  const tour_ = famille(clone(M.cercle, { color: 0xffffff, roughness: .31, anisotropyMap: tour, anisotropy: .8, bumpMap: strie, bumpScale: .12 })), vif = famille(clone(M.poli, { color: 0xffffff, roughness: .15 }));
  const cotes = relief(256, 5.2, (x) => { const u = x / 5.2 - .5; return 1.5 * u * u; }, false); cotes.rotation = rad(28);
  return {
    acier: tour_(0xc9cbce), laiton: tour_(0xdcae5c), bleu: tour_(0x2c50ac),
    poli: vif(0xdcddde), orPoli: vif(0xe3b662), bleuPoli: vif(0x4a74d6), sombre: vif(0x3c3e43), grave: vif(0x16181c),
    rubis: clone(M.rubis, { color: 0x98063a, emissive: 0x30020e, emissiveIntensity: .3, roughness: .08 }),
    ardoise: clone(M.cercle, { color: 0x747981, roughness: .32, anisotropyMap: perlage(1.5), anisotropy: .3 }),
    perle: clone(M.cercle, { color: 0x63676f, roughness: .36, anisotropyMap: perlage(2.4), anisotropy: .5 }),
    geneve: clone(M.cercle, { color: 0xcfd1d4, roughness: .3, anisotropyMap: null, anisotropy: .55, anisotropyRotation: rad(62), normalMap: cotes, normalScale: V2(1.9, 1.9) }),
    mat: clone(M.satine, { bumpMap: tex(T.grain, { repeat: [.25] }), bumpScale: .15, roughness: .36, color: 0xa9acb1 }),
    blanc: new THREE.MeshStandardMaterial({ color: 0xf4f6fb, roughness: .45, metalness: 0, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }),
  };
}

/* ---------- outils de géométrie ---------- */
const mat4 = (x = 0, y = 0, z = 0, a = 0) => new THREE.Matrix4().makeRotationZ(a).setPosition(x, y, z);
/** Lot : accumule les géométries d'une pièce et les fusionne par matière. */
class Lot {
  constructor(t) { this.t = t; this.m = new Map(); }
  add(mat, g, M4) {
    g = g.index ? g.toNonIndexed() : g; for (const k of Object.keys(g.attributes)) if (!/^(position|normal|uv)$/.test(k)) g.deleteAttribute(k); if (M4) g.applyMatrix4(M4);
    if (mat.teinte) { const c = mat.teinte, n = g.attributes.position.count, t = new Float32Array(n * 3); for (let i = 0; i < n * 3; i += 3) { t[i] = c.r; t[i + 1] = c.g; t[i + 2] = c.b; } g.setAttribute('teinte', new THREE.BufferAttribute(t, 3)); mat = mat.mat; }
    this.m.has(mat) ? this.m.get(mat).push(g) : this.m.set(mat, [g]); return this;
  }
  /** Répartit les triangles : faces planes, chanfreins, flancs. C'est ce qui donne les anglages polis sur fond satiné. */
  tri(g, plat, biais, flanc = biais, M4, envers = plat) {
    const P = g.attributes.position, a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), l = [[], [], [], []];
    for (let i = 0; i < P.count; i += 3) { a.fromBufferAttribute(P, i); b.fromBufferAttribute(P, i + 1).sub(a); c.fromBufferAttribute(P, i + 2).sub(a); b.cross(c); if (b.lengthSq() < 1e-14) continue; const s = b.normalize().z, z = Math.abs(s); l[z > .97 ? (s > 0 ? 0 : 3) : z > .15 ? 1 : 2].push(i); }
    l.forEach((ids, k) => { if (!ids.length) return; const n = new THREE.BufferGeometry();
      for (const nom of ['position', 'normal', 'uv']) { const A = g.attributes[nom], t = A.itemSize, o = new Float32Array(ids.length * 3 * t); ids.forEach((i, j) => o.set(A.array.subarray(i * t, (i + 3) * t), j * 3 * t)); n.setAttribute(nom, new THREE.BufferAttribute(o, t)); }
      this.add([plat, biais, flanc, envers][k], n, M4); });
    return this;
  }
  /** Vis du socle, dessus en z ; dos = tournée vers -Z. */
  vis(x, y, z, r, a = 0, dos = false, tete = this.t.poli, creux = this.t.sombre) {
    const s = screw(r, .7, a); s.position.set(x, y, z); if (dos) s.rotation.set(0, Math.PI, a); s.updateMatrixWorld(true);
    s.children.forEach((o, i) => this.add(i < 2 ? tete : creux, o.geometry, o.matrixWorld)); return this;
  }
  fondre(g = new THREE.Group(), ombre = []) {
    ombre = ombre.map(x => x.mat || x);
    for (const [mat, l] of this.m) { const o = new THREE.Mesh(mergeGeometries(l), mat); o.receiveShadow = true; o.castShadow = ombre.includes(mat); g.add(o); }
    return g;
  }
}
/** Petit perçage rond : n côtés seulement, quelle que soit la finesse du contour extérieur. */
const percage = (r, x, y, n = 36) => new THREE.Path(Array.from({ length: n }, (_, i) => V2(x + r * Math.cos(i / n * TAU), y + r * Math.sin(i / n * TAU))));
/** Contour d'un ruban de largeur variable autour d'une ligne [[x,y]...], bouts ronds. */
function ruban(pts, l, Cls = THREE.Path) {
  const n = pts.length, G = [], D = [], nor = i => { const a = pts[Math.max(i - 1, 0)], b = pts[Math.min(i + 1, n - 1)], x = b[0] - a[0], y = b[1] - a[1], q = Math.hypot(x, y); return [-y / q, x / q]; }, L = t => typeof l === 'number' ? l / 2 : l(t) / 2;
  for (let i = 0; i < n; i++) { const [u, v] = nor(i), w = L(i / (n - 1)); G.push(V2(pts[i][0] + u * w, pts[i][1] + v * w)); D.push(V2(pts[i][0] - u * w, pts[i][1] - v * w)); }
  const bout = (i, s) => { const [u, v] = nor(i), w = L(i / (n - 1)), a = Math.atan2(v, u), o = []; for (let k = 1; k < 10; k++) { const b = a - Math.PI * k / 10 + (s < 0 ? Math.PI : 0); o.push(V2(pts[i][0] + w * Math.cos(b), pts[i][1] + w * Math.sin(b))); } return o; };
  return new Cls([...G, ...bout(n - 1, 1), ...D.reverse(), ...bout(0, -1)]);
}
/** Adoucit les angles vifs d'un contour dense : chaque coin est remplacé par une courbe de recul q. */
function arrondir(pts, coins, q) {
  const n = pts.length, o = [];
  const recul = (i, s) => { let r = q, j = i; for (let k = 0; k < n; k++) { const a = pts[j], b = pts[(j + s + n) % n], d = a.distanceTo(b); if (d >= r) return [a.clone().lerp(b, r / d), k]; r -= d; j = (j + s + n) % n; } };
  const mort = new Set(), R = coins.map(i => { const [A, na] = recul(i, -1), [B, nb] = recul(i, 1); for (let k = 1; k <= na; k++) mort.add((i - k + n) % n); for (let k = 1; k <= nb; k++) mort.add((i + k) % n); return [A, B]; });
  for (let i = 0; i < n; i++) { const c = coins.indexOf(i); if (c >= 0) { const [A, B] = R[c]; for (let k = 0; k <= 8; k++) { const t = k / 8; o.push(V2((1 - t) ** 2 * A.x + 2 * t * (1 - t) * pts[i].x + t * t * B.x, (1 - t) ** 2 * A.y + 2 * t * (1 - t) * pts[i].y + t * t * B.y)); } } else if (!mort.has(i)) o.push(pts[i]); }
  return o;
}
/** Fenêtre entre deux bras rayonnants d'épaisseur l (bords parallèles aux bras), angles adoucis. */
function fenetre(a0, a1, r0, r1, l, q = 1.6) {
  const p = [], d = r => Math.asin(l / 2 / r), arc = (r, a, b) => { const n = Math.max(6, Math.ceil(Math.abs(b - a) * r / 1.2)); for (let i = 0; i <= n; i++) p.push(V2(r * Math.cos(a + (b - a) * i / n), r * Math.sin(a + (b - a) * i / n))); return p.length - 1; };
  const c0 = 0, c1 = arc(r1, a0 + d(r1), a1 - d(r1)), c2 = c1 + 1, c3 = arc(r0, a1 - d(r0), a0 + d(r0));
  return new THREE.Path(arrondir(p, [c0, c1, c2, c3], q));
}
/** Traits de graduation à plat (z), de r0 à r0+long(i) : null = pas de trait. */
function traits(n, z, f) {
  const P = [], N = [], U = [];
  for (let i = 0; i < n; i++) { const t = f(i); if (!t) continue; const [r0, r1, e] = t, a = HAUT - i / n * TAU, c = Math.cos(a), s = Math.sin(a), pt = (r, w) => [r * c - w * s, r * s + w * c, z], A = pt(r0, -e / 2), B = pt(r1, -e / 2), C = pt(r1, e / 2), D = pt(r0, e / 2);
    for (const q of [A, B, C, A, C, D]) { P.push(...q); N.push(0, 0, 1); U.push(q[0], q[1]); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); return g;
}
/** Facettes planes : liste de triangles [a,b,c]. */
function facettes(T3) {
  const P = [], N = [], U = [], a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
  for (const t of T3) { a.set(...t[0]); b.set(...t[1]).sub(a); c.set(...t[2]).sub(a); b.cross(c).normalize(); for (const q of t) { P.push(...q); N.push(b.x, b.y, b.z); U.push(q[0], q[1]); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); return g;
}
/** Moletage losangé : pyramides taillées sur un cylindre de rayon r, n losanges, de z0 à z1. */
function losanges(r, n, z0, z1, creux = .42) {
  const rangs = Math.round((z1 - z0) / (TAU * r / n) * .82), dz = (z1 - z0) / rangs / 2, da = TAU / n / 2, L = [], pt = (R, a, z) => [R * Math.cos(a), R * Math.sin(a), z];
  for (let j = 0; j <= rangs * 2; j++) for (let i = 0; i < n; i++) {
    const a = (2 * i + j % 2) * da, z = z0 + j * dz, s = pt(r, a, z), G = pt(r - creux, a - da, z), D = pt(r - creux, a + da, z), B = pt(r - creux, a, z - dz), H = pt(r - creux, a, z + dz);
    if (j > 0) L.push([s, B, D], [s, G, B]); if (j < rangs * 2) L.push([s, D, H], [s, H, G]);
  }
  return facettes(L);
}
/** Paroi intérieure du châssis percée de huit alésages. */
function paroi(R, z0, z1, zc, rt) {
  const P = [], N = [], U = [], demi = Math.PI / 8 * R, K = 6, ang = [];
  for (let i = 0; i < 64; i++) ang.push(i / 64 * TAU); for (const [x, y] of [[demi, z1 - zc], [-demi, z1 - zc], [-demi, z0 - zc], [demi, z0 - zc]]) ang.push((Math.atan2(y, x) + TAU) % TAU); ang.sort((a, b) => a - b);
  const pt = (t, k) => { const c = Math.cos(t), s = Math.sin(t), L = Math.min(demi / Math.max(Math.abs(c), 1e-6), (s > 0 ? z1 - zc : zc - z0) / Math.max(Math.abs(s), 1e-6)), q = rt + (L - rt) * k; return [q * c, zc + q * s]; };
  for (const f of huit) for (let i = 0; i < ang.length; i++) for (let k = 0; k < K; k++) {
    const t0 = ang[i], t1 = ang[(i + 1) % ang.length], a = pt(t0, k / K), b = pt(t0, (k + 1) / K), c = pt(t1, (k + 1) / K), d = pt(t1, k / K);
    for (const [u, z] of [a, c, b, a, d, c]) { const w = f + u / R; P.push(R * Math.cos(w), R * Math.sin(w), z); N.push(-Math.cos(w), -Math.sin(w), 0); U.push(u, z); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); return g;
}
const radial = (f, r, z = 0, sens = 1) => new THREE.Matrix4().makeBasis(new THREE.Vector3(-Math.sin(f), Math.cos(f), 0).multiplyScalar(sens), new THREE.Vector3(0, 0, 1), new THREE.Vector3(Math.cos(f), Math.sin(f), 0).multiplyScalar(sens)).setPosition(r * Math.cos(f), r * Math.sin(f), z); // Z local → rayon

/* ---------- pièces ---------- */
function chassis(m) {
  const L = new Lot(m), S = 192, c = PENE.z;
  L.add(m.acier, lathe([[48.3, -14], [50.4, -14]], S)).add(m.acier, lathe([[51.1, -13.3], [56.8, -13.3]], S)).add(m.poli, lathe([[50.4, -14], [51.1, -13.3]], S)).add(m.acier, lathe([[50.4, 5], [48.1, 5]], S)).add(m.acier, lathe([[56.9, 3.9], [51.1, 3.9]], S));   // faces satinées
  L.add(m.poli, lathe([[56.8, -13.3], [58, -12.1]], S)).add(m.poli, lathe([[58, 2.8], [56.9, 3.9]], S)).add(m.poli, lathe([[51.1, 3.9], [51.1, 4.3], [50.4, 5]], S)).add(m.poli, lathe([[48.1, 5], [47, 3.9], [47.06, 3.4]], S)).add(m.poli, lathe([[47.06, -12.2], [47, -12.7], [48.3, -14]], S));
  L.add(m.mat, lathe([[58, -12.1], [58, -5.6], [57.6, -5.2], [57.6, -4.6], [58, -4.2], [58, 2.8]], S));
  L.add(m.mat, paroi(47, -12.7, 3.9, c, 3.8));
  for (const f of huit) {
    const A = radial(f, 47, c, -1);
    L.add(m.poli, lathe([[4.5, -.3], [4.5, .15], [4.3, .35], [3.5, .35], [3.25, .1], [3.25, -.9]], 48), A).add(m.sombre, lathe([[3.25, -.9], [3.25, -8.6], [0, -8.6]], 40), A);
  }
  for (let i = 0; i < 16; i++) { const a = rad(11.25 + 22.5 * i), x = 54.1 * Math.cos(a), y = 54.1 * Math.sin(a); if (Math.abs(a - Math.PI) < .21) continue; L.vis(x, y, 4.12, 1.2, a + 1.1); L.vis(x, y, -13.5, 1.2, a, true); }
  // charnière : trois charnons fixes, deux mobiles (sous-groupe « gond », à faire tourner avec la porte)
  const hx = -62.6, hz = 4.4, G = new Lot(m), debout = z => new THREE.Matrix4().makeRotationX(-HAUT).setPosition(hx, z, hz), H = 4.2, y0 = -10.5;
  for (let i = 0; i < 5; i++) {
    const z0 = y0 + i * H + .1, z1 = y0 + (i + 1) * H - .1, l = i % 2 ? G : L;
    l.add(m.mat, lathe([[2.7, z0 + .35], [2.7, z1 - .35]], 48), debout(0)).add(m.poli, lathe([[1, z0], [2.35, z0], [2.7, z0 + .35]], 48), debout(0)).add(m.poli, lathe([[2.7, z1 - .35], [2.35, z1], [1, z1]], 48), debout(0));
    if (!(i % 2)) L.tri(extrude(new THREE.Shape([V2(-62.6, z0 + .1), V2(-57.2, z0 + .1), V2(-57.2, z1 - .1), V2(-62.6, z1 - .1)]), 4.4, .3), m.mat, m.poli, m.mat, mat4(0, 0, .1));
  }
  for (const s of [-1, 1]) L.add(m.poli, lathe([[0, 0], [1.9, 0], [1.9, .5], [1.2, 1.2], [0, 1.4]], 40), s > 0 ? debout(10.45) : new THREE.Matrix4().makeRotationX(HAUT).setPosition(hx, -10.45, hz));
  const pl = [V2(hx, -6.2), V2(-57.6, -6.2), V2(-51.5, -8.4)]; for (let i = 0; i <= 12; i++) { const a = Math.PI + .185 - i / 12 * .37; pl.push(V2(46.95 * Math.cos(a), 46.95 * Math.sin(a))); }
  pl.push(V2(-51.5, 8.4), V2(-57.6, 6.2), V2(hx, 6.2), V2(hx, 2.2), V2(-59.4, 2.2), V2(-59.4, -2.2), V2(hx, -2.2)); const pat = new THREE.Shape(pl); pat.holes.push(ruban([[-54, -2.6], [-54, 2.6]], 2.2));
  G.tri(extrude(pat, 1.5, .28), m.mat, m.poli, m.poli, mat4(0, 0, 5.95));
  G.vis(-49.6, 4.8, 6.85, 1.2, .5).vis(-49.6, -4.8, 6.85, 1.2, -.7);
  const g = L.fondre(new THREE.Group(), [m.acier, m.mat]), gond = G.fondre(new THREE.Group(), [m.mat]); gond.name = 'gond';
  gond.children.forEach(o => o.geometry.translate(-hx, 0, -hz)); gond.position.set(hx, 0, hz); g.add(gond); g.userData.gond = gond; return g;
}
const VIS_C = Array.from({ length: 12 }, (_, i) => rad(15 + 30 * i)), R_VIS = 41.2;
function couronne(m) {
  const L = new Lot(m), S = 192, f = circleShape(44.7); f.holes.push(circlePath(34.1));
  VIS_C.forEach(a => f.holes.push(percage(2.25, R_VIS * Math.cos(a), R_VIS * Math.sin(a))));
  const face = extrude(f, .9, .14, { curve: 96 }); L.tri(face, m.acier, m.poli, m.poli, mat4(0, 0, 8.55));
  L.add(m.poli, lathe([[46.5, 7.2], [44.65, 8.9]], S)).add(m.poli, lathe([[34.15, 8.9], [33, 7.7]], S));   // chanfreins
  L.add(m.acier, lathe([[33, 7.7], [33, 7.1], [30.6, 7.1], [30.6, 4.2], [46.1, 4.2]], S)).add(m.mat, lathe([[46.1, 4.2], [46.85, 4.2], [46.85, 4.7], [46.5, 4.9], [46.5, 7.2]], S)).add(m.sombre, lathe([[44.5, 8.11], [34.2, 8.11]], 96));
  L.add(m.grave, traits(200, 9.03, i => (i < 4 || i > 196) ? null : [35.1, i % 10 ? i % 5 ? 36 : 36.4 : 37.2, i % 10 ? .1 : .17]));
  for (const q of [38.25, 34.75]) L.add(m.grave, lathe([[q + .06, 9.03], [q - .06, 9.03]], S));
  return L.fondre(new THREE.Group(), [m.acier]);
}
function visCouronne(m) {
  const L = new Lot(m); VIS_C.forEach(a => { const x = R_VIS * Math.cos(a), y = R_VIS * Math.sin(a); L.vis(x, y, 9.12, 1.95, a + HAUT); L.add(m.poli, disc(1.1, 5, 8.5, .15, 24), mat4(x, y)); });
  return L.fondre(new THREE.Group());
}
function index(m) {
  const z = 9.02, A = [0, 33.7, z + .35], B = [-2, 38.6, z + .35], C = [2, 38.6, z + .35], S = [0, 37.2, z + 1.25], b = p => [p[0], p[1], z - .1];
  const L = new Lot(m).add(m.poli, facettes([[A, C, S], [C, B, S], [B, A, S], [b(A), b(C), C], [b(A), C, A], [b(C), b(B), B], [b(C), B, C], [b(B), b(A), A], [b(B), A, B]]));
  return L.fondre();
}
function cadran(m) {
  const g = new THREE.Group(), L = new Lot(m), R1 = 24.6, R = 65;
  // guilloché flammé : rayons ondés, gravés sous l'émail translucide ; l'anneau chiffré reste lisse
  const onde = (x, y) => { const r = Math.hypot(x, y); if (r > R1 || r < 5) return 0; const a = Math.atan2(y, x), v = Math.sin(48 * a + 1.7 * Math.sin(r * 1.05)); return .0085 * r * (1 - Math.abs(v)) * Math.min(1, (R1 - r) * 2); };
  const carte = tex(canvas(1024, (c, s) => {
    const e = s / R, d = c.createRadialGradient(s / 2, s / 2, 8 * e, s / 2, s / 2, 32 * e); d.addColorStop(0, '#4a78dc'); d.addColorStop(.45, '#2a58b8'); d.addColorStop(.69, '#1b3f88'); d.addColorStop(.7, '#14306c'); d.addColorStop(1, '#0a1a40'); c.fillStyle = d; c.fillRect(0, 0, s, s);
  }), { srgb: true, repeat: [1 / R], offset: [.5] });
  const email = new THREE.MeshPhysicalMaterial({ map: carte, metalness: .5, roughness: .36, normalMap: relief(1536, R, onde), clearcoat: 1, clearcoatRoughness: .025, envMapIntensity: 1.25 });
  L.add(email, lathe([[31.6, 10.4], [0, 10.4]], 160));
  L.add(m.poli, lathe([[R1 + .22, 10.4], [R1 + .14, 10.55], [R1 - .14, 10.55], [R1 - .22, 10.4]], 160));                       // filet
  L.add(m.poli, lathe([[32.1, 11], [31.85, 11], [31.55, 10.4]], 160)).add(m.poli, lathe([[32.3, 10.8], [32.1, 11]], 160)).add(m.acier, lathe([[2.2, 7.5], [32, 7.5]], 128));
  const dents = new THREE.Shape(), n = 220; for (let i = 0; i < n; i++) for (const [r, k] of [[32.5, -.2], [32.5, .2], [32.2, .5]]) { const a = (i + k) / n * TAU; i || k > -.2 ? dents.lineTo(r * Math.cos(a), r * Math.sin(a)) : dents.moveTo(r * Math.cos(a), r * Math.sin(a)); }
  dents.closePath(); dents.holes.push(circlePath(31.9)); L.tri(extrude(dents, 3.3, .12, { curve: 64, creaseDeg: 15 }), m.poli, m.poli, m.poli, mat4(0, 0, 9.15));
  // arbre des disques, trois cannelures
  L.add(m.poli, lathe([[0, -8.6], [1.8, -8.6], [2.2, -8.2], [2.2, 5.4], [3.4, 5.4], [3.4, 7.5]], 48));
  L.add(m.blanc, traits(100, 10.425, i => i % 10 ? i % 5 ? [30, 31.05, .13] : [29.6, 31.05, .17] : [29.1, 31.05, .3]));
  L.fondre(g, [m.acier]);
  // chiffres : planche de dix étiquettes, redessinée quand la police arrive
  const c = canvas(1024, () => { }), t = tex(c, { srgb: true, wrap: false }), dessine = () => { const q = c.getContext('2d'); q.clearRect(0, 0, 1024, 1024); q.fillStyle = '#fff'; q.textAlign = 'center'; q.textBaseline = 'alphabetic'; q.font = '300 128px Archivo, "Helvetica Neue", Helvetica, Arial, sans-serif';
    for (let i = 0; i < 10; i++) q.fillText(String(i * 10), 128 + i % 4 * 256, 174 + Math.floor(i / 4) * 256); t.needsUpdate = true; };
  dessine(); try { document.fonts?.load('300 128px Archivo').then(dessine, () => { }); } catch { /* police absente */ }
  const F = []; for (let i = 0; i < 10; i++) { const w = 4.9, p = new THREE.PlaneGeometry(w, w), U = p.attributes.uv; for (let k = 0; k < 4; k++) U.setXY(k, (i % 4 + U.getX(k)) / 4, 1 - (Math.floor(i / 4) + 1 - U.getY(k)) / 4); p.translate(0, 27.05, 10.43); p.rotateZ(-i / 10 * TAU); F.push(p); }
  const ch = new THREE.Mesh(mergeGeometries(F), new THREE.MeshStandardMaterial({ map: t, color: 0xf4f6fb, transparent: true, roughness: .45, metalness: 0, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })); g.add(ch);
  return g;
}
function bouton(m) {
  const L = new Lot(m), S = 128;
  L.add(m.poli, lathe([[0, 11], [10.5, 11], [11, 11.4], [11, 12], [10.55, 12.4]], S)).add(m.poli, losanges(11, 68, 12.35, 18.05));
  L.add(m.poli, lathe([[10.55, 18], [11, 18.35], [11, 18.7], [9.1, 20.75], [8.8, 20.75], [8.6, 20.5]], S));
  // monogramme taillé dans la platine du bouton, fond émaillé
  const f = circleShape(8.6), e = .22, h = 1.8, v = new THREE.Path([V2(-3.65, h), V2(-3.15, h), V2(-1.95, -h + .95), V2(-.75, h), V2(-.25, h), V2(-1.7, -h), V2(-2.2, -h)]);
  const D = (x, k, Cls) => { const p = new Cls(), H = h - k, r = 1.8 - k; p.moveTo(x + k, -H); p.lineTo(x + 1.2, -H); p.absellipse(x + 1.2, 0, r, H, -HAUT, HAUT, false); p.lineTo(x + k, H); p.closePath(); return p; };
  f.holes.push(v, D(.55, 0, THREE.Path)); const o = { curve: 48 };
  L.tri(extrude(f, .5, .07, o), m.acier, m.poli, m.poli, mat4(0, 0, 20.75)).tri(extrude(D(.55, 2 * e, THREE.Shape), .5, .07, o), m.acier, m.poli, m.poli, mat4(0, 0, 20.75));
  L.add(m.bleuPoli, lathe([[6, 20.72], [0, 20.72]], 32));
  return L.fondre(new THREE.Group(), [m.poli]);
}
function came(m) {
  const L = new Lot(m), s = circleShape(45), r0 = PENE.rentre - PENE.ergot; s.holes.push(circlePath(21.5));
  const spire = (f, ra, rb, a, l) => ruban(Array.from({ length: 25 }, (_, i) => { const k = i / 24, r = ra + (rb - ra) * k, t = f - k * a; return [r * Math.cos(t), r * Math.sin(t)]; }), l);
  for (const f of huit) {
    s.holes.push(spire(f, r0 - .15, r0 + PENE.course + .15, CAME.angle, 2.5));                       // rainure motrice
    s.holes.push(spire(f + rad(21), 26.6, 39.6, rad(31), t => 1.5 + 3.9 * Math.sin(Math.PI * (.12 + .8 * t)) ** 1.2));    // ajour en flamme
  }
  L.tri(extrude(s, 2.2, .32, { curve: 128 }), m.laiton, m.orPoli, m.orPoli, mat4(0, 0, 2.3));
  for (const f of huit) { const a = f - rad(7.5); L.add(m.bleuPoli, disc(.85, 3.3, 3.55, .1, 28), mat4(42.2 * Math.cos(a), 42.2 * Math.sin(a))); }
  L.add(m.poli, lathe([[23.4, 3.4], [23.4, 3.62], [23.2, 3.72], [22.4, 3.72], [22.2, 3.62], [22.2, 3.4]], 160));
  return L.fondre(new THREE.Group(), [m.laiton]);
}
function penes(m) {
  const g = new THREE.Group(), l = PENE.long, r = PENE.r, X = new THREE.Matrix4().makeRotationY(HAUT), e = -PENE.ergot;     // bout du pêne à x = 0, corps vers -x
  const C = new Lot(m).add(m.mat, lathe([[r - .15, 1.2 - l], [r - .15, -5.4]], 64), X);
  const B = new Lot(m).add(m.poli, lathe([[r - .15, -5.4], [r - .5, -5.4], [r - .5, -4.9], [r, -4.9], [r, -.9], [r - .9, 0], [0, 0]], 72), X).add(m.poli, lathe([[0, -l], [r - .9, -l], [r - .15, 1.2 - l]], 64), X)
    .add(m.poli, lathe([[1.1, -.4 - PENE.z - r + .2], [1.1, 3.45 - PENE.z], [1.65, 3.45 - PENE.z], [1.65, 3.7 - PENE.z], [1.5, 3.85 - PENE.z], [0, 3.85 - PENE.z]], 36), mat4(e)).add(m.poli, lathe([[2, 2.4], [2, 3.15], [1.8, 3.3], [1, 3.3]], 36), mat4(e));
  const inst = [C, B].map(L => { const [[mat, gs]] = L.m, o = new THREE.InstancedMesh(mergeGeometries(gs), mat, 8); o.castShadow = o.receiveShadow = true; o.frustumCulled = false; g.add(o); return o; });
  g.userData.inst = inst; return g;
}
function disque(k, m) {
  const D = DISQUES, r = D.r, e = D.encoche, s = new THREE.Shape(), a = Math.asin(e / r), L = new Lot(m), z = D.z[k], haut = z + D.h / 2;
  s.absarc(0, 0, r, HAUT + a, HAUT - a + TAU, false); s.lineTo(e, D.fond); s.lineTo(-e, D.fond); s.closePath(); s.holes.push(circlePath(2.6));
  const style = [
    { plat: m.acier, bord: m.poli, bague: m.bleu, vis: m.poli }, { plat: m.laiton, bord: m.orPoli, bague: m.poli, vis: m.bleuPoli },
    { plat: m.bleu, bord: m.bleuPoli, bague: m.poli, vis: m.bleuPoli }, { plat: m.ardoise, bord: m.poli, bague: m.orPoli, vis: m.bleuPoli }][k];
  const F = (n, l, r0, r1, dec = 0) => { for (let i = 0; i < n; i++) s.holes.push(fenetre(HAUT + (i + dec) / n * TAU, HAUT + (i + 1 + dec) / n * TAU, r0, r1, l, 1.1)); };
  if (k === 0) F(3, 5, 8, 13.6, .5);
  if (k === 1) for (let i = 0; i < 9; i++) { const b = HAUT + (i + .5) / 9 * TAU; s.holes.push(percage(1.9, 11 * Math.cos(b), 11 * Math.sin(b))); }
  if (k === 2) F(6, 2.2, 7.4, 14, .5);
  if (k === 3) for (let i = 0; i < 12; i++) { const b = HAUT + (i + .5) / 12 * TAU; s.holes.push(ruban(Array.from({ length: 7 }, (_, j) => { const q = 8.4 + j * .85, t = b + (j - 3) * .05; return [q * Math.cos(t), q * Math.sin(t)]; }), 1.5)); }
  L.tri(extrude(s, D.h, .2, { curve: 128 }), style.plat, style.bord, style.bord, mat4(0, 0, z));
  L.add(style.bague, lathe([[6, haut - .1], [6, haut + .1], [5.85, haut + .2], [2.75, haut + .2], [2.6, haut + .1], [2.6, haut - 1.4]], 96));   // bague de moyeu
  for (let i = 0; i < 3; i++) { const b = HAUT + (i + .5) / 3 * TAU; L.vis(4.4 * Math.cos(b), 4.4 * Math.sin(b), haut + .27, .62, b, false, style.vis); }
  L.add(m.grave, traits(100, haut + .03, i => i < 3 || i > 97 ? null : [i % 10 ? i % 5 ? 18.2 : 17.7 : 17, 18.9, i % 10 ? .09 : .15]));
  return L.fondre(new THREE.Group(), [style.plat]);
}
function levier(m) {
  const g = new THREE.Group(), bras = new THREE.Group(), L = new Lot(m), F = new Lot(m), { x, y } = LEVIER;
  bras.position.set(x, y, 0); g.add(bras);                                                         // dessiné tombé, repère au pivot
  const col = Array.from({ length: 21 }, (_, i) => { const k = i / 20; return [-25 * k, -.6 * k + 2.2 * Math.sin(Math.PI * k) * (1 - k * .4)]; });
  const s = ruban(col, t => 4.6 - 3.4 * Math.sin(Math.PI * Math.min(1, t * .62 + .12)) ** 1.4 + (t > .8 ? (t - .8) * 6 : 0), THREE.Shape); s.holes.push(circlePath(1.25));
  L.tri(extrude(s, .95, .22), m.mat, m.poli, m.poli, mat4(0, 0, .5));
  const q = ruban([[1.5, .4], [4, 1.8], [6.2, 4.2]], t => 2.2 - t * .8, THREE.Shape); L.tri(extrude(q, .8, .2), m.mat, m.poli, m.poli, mat4(0, 0, .45));     // queue
  const w = 1.45, b = new THREE.Shape([V2(-w, -1.1), V2(-w + .45, -1.5), V2(w - .45, -1.5), V2(w, -1.1), V2(w, 1.5), V2(-w, 1.5)]);
  L.tri(extrude(b, 9.1, .22), m.poli, m.poli, m.poli, mat4(-x, 18.1 - y, -3.6));                                                                     // pêne-fourchette : tombe dans les encoches
  L.add(m.poli, lathe([[1.9, -1.4], [1.9, .1], [1.25, .1]], 40)).add(m.poli, lathe([[1.25, -1.4], [1.9, -1.4]], 40));
  L.fondre(bras, [m.mat, m.poli]);
  F.add(m.poli, lathe([[0, -14.4], [1.1, -14.4], [1.1, -11], [2.4, -11], [2.4, -10.4], [1.2, -9.8], [1.2, .9], [0, .9]], 40), mat4(x, y)).vis(x, y, 1.12, 1.05, .6, false, m.bleuPoli);
  const res = []; for (let i = 0; i <= 90; i++) { const a = i / 90 * TAU * 3.2; res.push(new THREE.Vector3(1.75 * Math.cos(a), 1.75 * Math.sin(a), -8.9 + i / 90 * 3.2)); } for (let i = 1; i < 12; i++) res.push(new THREE.Vector3(1.75 * Math.cos(TAU * .2) - i * .75, 1.75 * Math.sin(TAU * .2) + i * .22, -5.7));
  F.add(m.poli, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(res), 260, .2, 8), mat4(x, y));                                                       // ressort de rappel
  F.fondre(g); g.userData.bras = bras; return g;
}
function rouage(m) {
  const g = new THREE.Group(), fixe = new Lot(m), axes = [];
  MOBILES.forEach((b, i) => {
    const L = new Lot(m), [N, n] = b.roue, R = N * MOD / 2, plat = b.acier ? m.acier : m.laiton, vif = b.acier ? m.poli : m.orPoli, moyeu = b.pignon ? Math.max(2.6, Math.min(R * .3, 4)) : R * .27;
    L.tri(gear({ N, m: MOD, h: .8, bore: .9, arms: b.bras, rim: R * .13 + .4, hub: moyeu, armW: R * .1 + .45, b: .1 }), plat, vif, vif, mat4(0, 0, NIVEAU[n]));
    if (b.pignon) L.tri(gear({ N: b.pignon[0], m: MOD, h: 1.1, bore: .9, b: .1 }), m.acier, m.poli, m.poli, mat4(0, 0, NIVEAU[b.pignon[1]]));
    const o = L.fondre(new THREE.Group(), [plat]); o.position.set(b.x, b.y, 0); g.add(o); axes.push(o);
    const A = mat4(b.x, b.y); fixe.add(m.poli, lathe([[0, -14.4], [.5, -14.4], [.5, -13.6], [.95, -13.4], [.95, -8.95], [0, -8.95]], 28), A);
    fixe.add(m.orPoli, lathe([[1.75, -8.98], [1.75, -8.75], [1.65, -8.65], [1.2, -8.65], [1.1, -8.75], [0, -8.75]], 40), A).add(m.poli, lathe([[.95, -9.02], [1.75, -8.98]], 32), A).add(m.rubis, lathe([[1.1, -8.72], [.9, -8.55], [.4, -8.5], [.2, -8.6], [0, -8.6]], 32), A);
  });
  fixe.fondre(g); g.userData.axes = axes; return g;
}
const RUBIS = Array.from({ length: 10 }, (_, i) => HAUT + i / 10 * TAU);        // vu de l'arrière : sens horaire à partir du haut
function platine(m) {
  const L = new Lot(m), g = new THREE.Group(), dos = -17;
  const an = [...MOBILES.slice(1).map(b => Math.atan2(b.y, b.x)), rad(65), rad(160)].map(a => (a + TAU) % TAU).sort((a, b) => a - b);
  const base = circleShape(45.5), pont = circleShape(44.6);
  an.forEach((a, i) => { const b = an[(i + 1) % an.length] + (i === an.length - 1 ? TAU : 0); if (b - a < .45) return; const r0 = (l, q) => (l + 2.8 * q) / (b - a);
    pont.holes.push(fenetre(a, b, Math.max(10.2, r0(6.6, 2)), 30.6, 6.6, 2)); base.holes.push(fenetre(a, b, Math.max(11.4, r0(8.6, 1.6)), 29.6, 8.6, 1.6)); });
  const trou = (a, r, t) => pont.holes.push(percage(t, r * Math.cos(a), r * Math.sin(a)));
  RUBIS.forEach(a => { trou(a, 36, 2.85); trou(a + TAU / 20, 40.6, 1.5); });
  MOBILES.forEach(b => pont.holes.push(percage(b.x || b.y ? 2.1 : 3, b.x, b.y)));
  const vp = [0, 1, 2].map(i => HAUT + (i + .5) / 3 * TAU); vp.forEach(a => trou(a, 6.6, 1.35));
  L.tri(extrude(base, 1.3, .25, { curve: 96 }), m.perle, m.poli, m.poli, mat4(0, 0, -15.15), m.mat);
  L.tri(extrude(pont, 1.2, .36, { curve: 96 }), m.geneve, m.poli, m.poli, mat4(0, 0, dos + .6));
  const envers = (x, y, z) => new THREE.Matrix4().makeRotationY(Math.PI).setPosition(x, y, z);     // Z local vers l'arrière
  const chaton = (r, R) => lathe([[R, -.9], [R, -.1], [R - .12, .06], [r + .25, .06], [r, -.16], [r, -.7]], 56);
  RUBIS.forEach(a => { const x = 36 * Math.cos(a), y = 36 * Math.sin(a); L.add(m.orPoli, chaton(1.75, 2.45), envers(x, y, dos)); const b = a + TAU / 20; L.vis(40.6 * Math.cos(b), 40.6 * Math.sin(b), dos - .02, 1.2, b * 3, true, m.bleuPoli); });
  vp.forEach(a => L.vis(6.6 * Math.cos(a), 6.6 * Math.sin(a), dos - .02, 1.1, a, true, m.bleuPoli));
  MOBILES.forEach(b => { const c = !(b.x || b.y), r = c ? 1.6 : 1; L.add(m.orPoli, chaton(r, c ? 2.7 : 1.8), envers(b.x, b.y, dos)).add(m.rubis, lathe([[r, -.4], [r * .85, -.16], [r * .45, -.12], [r * .25, -.3], [0, -.3]], 36), envers(b.x, b.y, dos));
    L.add(m.orPoli, lathe([[2, -14.5], [2, -14.3], [1.85, -14.18], [.7, -14.18], [.5, -14.4]], 36), mat4(b.x, b.y)); });
  L.add(m.mat, lathe([[45.1, -15.79], [45.1, -15.81], [44.5, -15.81]], 96));
  L.add(m.mat, lathe([[45.5, -14.6], [45.5, -7.6]], 160)).add(m.poli, lathe([[45.5, -7.6], [45.1, -7.2], [44.2, -7.2], [43.8, -7.6]], 160)).add(m.mat, lathe([[43.8, -7.6], [43.8, -14.5]], 160));   // cuvette
  // berceaux des pênes, face avant
  const h = PENE.z + 14.5, B = new THREE.Shape(); B.moveTo(-5.4, -h); B.lineTo(5.4, -h); B.lineTo(5.4, -h + 1.6); B.quadraticCurveTo(4.7, -h + 2.4, 4.7, -h + 3.6); B.lineTo(4.7, .2); B.lineTo(3.12, .2); B.lineTo(3.12, 0); B.absarc(0, 0, 3.12, 0, Math.PI, true); B.lineTo(-3.12, .2); B.lineTo(-4.7, .2); B.lineTo(-4.7, -h + 3.6); B.quadraticCurveTo(-4.7, -h + 2.4, -5.4, -h + 1.6); B.closePath();
  B.holes.push(percage(1.5, 0, -h + 4.3));
  huit.forEach(f => L.tri(extrude(B, 3.2, .3), m.mat, m.poli, m.poli, radial(f, 41, PENE.z)));
  for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; L.vis(41.3 * Math.cos(a), 41.3 * Math.sin(a), -14.3, 1.2, a + .4); }
  L.fondre(g, [m.geneve, m.mat]);
  // les dix rubis : lueur propre à chacun, un seul appel de dessin
  const lueur = new THREE.InstancedBufferAttribute(new Float32Array(10), 1), rg = lathe([[1.75, -.6], [1.75, -.12], [1.45, .12], [.95, .24], [0, .26]], 44, 18); rg.setAttribute('lueur', lueur);
  const rm = clone(M.rubis, { color: 0x6e0424, emissive: 0xe8001c, emissiveIntensity: 1, roughness: .08 });
  retouche(rm, 'lueur', s => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float lueur; varying float vLueur; varying vec2 vPos;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvLueur = lueur; vPos = position.xy;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vLueur; varying vec2 vPos;').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance *= .03 + vLueur * mix( 1.15, .16, smoothstep( .0, 1.75, length( vPos ) ) );');
  });
  const ri = new THREE.InstancedMesh(rg, rm, 10); RUBIS.forEach((a, i) => ri.setMatrixAt(i, envers(36 * Math.cos(a), 36 * Math.sin(a), dos))); ri.frustumCulled = false; g.add(ri);
  g.userData.lueur = lueur; return g;
}
function fond(m) {
  const L = new Lot(m), S = 192, s = circleShape(45.2); s.holes.push(circlePath(42.6)); for (let i = 0; i < 10; i++) { const a = HAUT + (i + .5) / 10 * TAU; s.holes.push(percage(.95, 43.95 * Math.cos(a), 43.95 * Math.sin(a))); }
  L.tri(extrude(s, .8, .12, { curve: 96 }), m.acier, m.poli, m.poli, mat4(0, 0, -20.1));
  L.add(m.poli, lathe([[45.16, -20.42], [46, -19.6]], S)).add(m.poli, lathe([[41.8, -19.7], [42.65, -20.43]], S)).add(m.mat, lathe([[46, -19.6], [46, -18.2], [45.8, -18], [41.8, -18], [41.8, -19.7]], S)).add(m.sombre, lathe([[42.7, -19.72], [45.1, -19.72]], 96));
  for (let i = 0; i < 10; i++) { const a = HAUT + (i + .5) / 10 * TAU; L.vis(43.95 * Math.cos(a), 43.95 * Math.sin(a), -20.52, .8, a, true); }
  const g = L.fondre(new THREE.Group(), [m.acier]);
  // glace : seulement des reflets, ajoutés à l'image sans toucher à la transparence de la page
  const glace = new THREE.Mesh(lathe([[0, -19.45], [41.4, -19.45], [41.8, -19.1], [41.4, -18.7], [0, -18.7]], 128), new THREE.MeshPhysicalMaterial({ color: 0, metalness: 0, roughness: .03, envMapIntensity: .55, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor }));
  glace.renderOrder = 5; g.add(glace); return g;
}

export function build() {
  const m = matieres(), parts = {
    chassis: chassis(m), couronne: couronne(m), visCouronne: visCouronne(m), index: index(m), cadran: cadran(m), bouton: bouton(m), came: came(m), penes: penes(m),
    disque1: disque(0, m), disque2: disque(1, m), disque3: disque(2, m), disque4: disque(3, m), levier: levier(m), rouage: rouage(m), platine: platine(m), fond: fond(m),
  };
  // la rotation propre vit sur un enfant : l'appelant garde la main sur le groupe
  const pivot = {}; for (const n of ['cadran', 'bouton', 'came', 'disque1', 'disque2', 'disque3', 'disque4']) { const i = new THREE.Group(); i.add(...parts[n].children); parts[n].add(i); pivot[n] = i; }
  for (const [n, o] of Object.entries(parts)) o.name = n;
  const D = [pivot.disque1, pivot.disque2, pivot.disque3, pivot.disque4], axes = parts.rouage.userData.axes, bras = parts.levier.userData.bras, lueur = parts.platine.userData.lueur, inst = parts.penes.userData.inst;
  const M4 = new THREE.Matrix4(); let vAvant = NaN;
  function update(e) {
    if (e.cadran !== undefined) pivot.cadran.rotation.z = pivot.bouton.rotation.z = e.cadran;
    if (e.verrou !== undefined && e.verrou !== vAvant) {
      const v = vAvant = e.verrou, r = PENE.rentre + PENE.course * v; pivot.came.rotation.z = CAME.angle * v;
      for (let i = 0; i < 8; i++) { const f = huit[i]; M4.makeRotationZ(f).setPosition(r * Math.cos(f), r * Math.sin(f), PENE.z); inst[0].setMatrixAt(i, M4); inst[1].setMatrixAt(i, M4); }
      inst[0].instanceMatrix.needsUpdate = inst[1].instanceMatrix.needsUpdate = true;
    }
    if (e.disques) for (let i = 0; i < 4; i++) D[i].rotation.z = e.disques[i];
    if (e.levier !== undefined) bras.rotation.z = -LEVIER.angle * (1 - e.levier);
    if (e.rouage !== undefined) for (let i = 0; i < axes.length; i++) axes[i].rotation.z = MOBILES[i].phase + MOBILES[i].k * e.rouage;
    if (e.rubis) { for (let i = 0; i < 10; i++) lueur.array[i] = e.rubis[i]; lueur.needsUpdate = true; }
  }
  update({ cadran: 0, verrou: 1, disques: [0, 0, 0, 0], levier: 1, rouage: 0, rubis: new Array(10).fill(0) });
  const V3 = (r, a, z) => new THREE.Vector3(r * Math.cos(a), r * Math.sin(a), z);
  const P = {
    rubis: RUBIS.map(a => V3(36, a, -17.2)), encoche: V3(17.8, HAUT, 0), disques: DISQUES.z.map(z => new THREE.Vector3(0, 0, z)), pivotLevier: new THREE.Vector3(LEVIER.x, LEVIER.y, .5),
    penes: huit.map(a => V3(47, a, PENE.z)), rouage: MOBILES.map(b => new THREE.Vector3(b.x, b.y, NIVEAU[b.roue[1]])), index: V3(36, HAUT, 9.4), visCouronne: VIS_C.map(a => V3(R_VIS, a, 9)),
    charniere: new THREE.Vector3(-62.6, 0, 4.4),                                                    // axe vertical ; parts.chassis.userData.gond tourne avec la porte
  };
  return { parts, update, P };
}
