// Socle commun : unités = millimètres. Axe du mécanisme = Z, face avant vers +Z, haut vers +Y.
import * as THREE from '../vendor/three.min.js';
import { toCreasedNormals, mergeGeometries } from '../vendor/three.min.js';
export { THREE, mergeGeometries };
export const TAU = Math.PI * 2;
export const rad = d => d * Math.PI / 180;
export const polar = (r, a) => new THREE.Vector2(r * Math.cos(a), r * Math.sin(a));

/* ---------- textures procédurales ---------- */
export function canvas(size, draw) {
  const c = document.createElement('canvas'); c.width = c.height = size;
  draw(c.getContext('2d'), size); return c;
}
export function tex(c, { srgb = false, repeat, offset, wrap = true } = {}) {
  const t = new THREE.CanvasTexture(c);
  if (wrap) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  if (repeat) t.repeat.set(repeat[0], repeat[1] ?? repeat[0]);
  if (offset) t.offset.set(offset[0], offset[1] ?? offset[0]);
  t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
let seed = 7; export const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const grain = canvas(256, (g, s) => {                       // sablage : bruit fin
  const d = g.createImageData(s, s);
  for (let i = 0; i < d.data.length; i += 4) { const v = 150 + rnd() * 70; d.data[i] = d.data[i + 1] = d.data[i + 2] = v; d.data[i + 3] = 255; }
  g.putImageData(d, 0, 0);
});
const brush = canvas(512, (g, s) => {                       // satinage : traits horizontaux (le long de U)
  g.fillStyle = '#808080'; g.fillRect(0, 0, s, s);
  for (let i = 0; i < 2600; i++) { const v = 70 + rnd() * 130 | 0; g.fillStyle = `rgba(${v},${v},${v},.35)`; g.fillRect(rnd() * s - 80, rnd() * s, 60 + rnd() * s, .5 + rnd()); }
});
export const T = { grain, brush };
/** Carte d'anisotropie : brossage circulaire (tan=1) ou rayonnant (tan=0) autour de l'origine UV ; L = côté couvert en mm. */
export function brossage(tan, L = 32, force = 1) {
  const c = canvas(256, (g, s) => { const d = g.createImageData(s, s);
    for (let y = 0; y < s; y++) for (let x = 0; x < s; x++) { const a = Math.atan2(s / 2 - y - .5, x + .5 - s / 2) + (tan ? Math.PI / 2 : 0), o = (y * s + x) * 4;
      d.data[o] = 127.5 + 127.5 * Math.cos(a); d.data[o + 1] = 127.5 + 127.5 * Math.sin(a); d.data[o + 2] = 255 * force; d.data[o + 3] = 255; }
    g.putImageData(d, 0, 0); });
  return tex(c, { repeat: [1 / L], offset: [.5] });
}

/* ---------- matières (partagées : ne pas les modifier, cloner si besoin) ---------- */
const phy = o => new THREE.MeshPhysicalMaterial({ metalness: 1, ...o });
const std = o => new THREE.MeshStandardMaterial({ metalness: 1, envMapIntensity: 1, ...o });
export const M = {
  poli:      std({ color: 0xdcddde, roughness: .13 }),                                   // acier poli miroir
  satine:    std({ metalness: .9, color: 0xc2c4c6, roughness: .34, bumpMap: tex(brush, { repeat: [.05, .12] }), bumpScale: .35 }), // acier satiné (UV en mm, traits selon X)
  sable:     std({ metalness: .72, color: 0xb4b6b9, roughness: .5, bumpMap: tex(grain, { repeat: [.3] }), bumpScale: .35 }),   // ponts sablés
  sombre:    std({ color: 0x4a4c50, roughness: .42 }),                                   // acier foncé
  dore:      phy({ color: 0xe6b862, roughness: .3, anisotropy: .85, anisotropyMap: brossage(1, 16) }),                                   // roues, balancier
  doreMat:   std({ color: 0xd2a650, roughness: .42, bumpMap: tex(grain, { repeat: [.6] }), bumpScale: .3 }),
  cercle:    phy({ color: 0xd0d2d4, roughness: .3, anisotropy: .85, anisotropyMap: brossage(1, 32) }),             // acier brossé circulaire
  tungstene: std({ color: 0xa3a5a8, roughness: .36 }),
  rubis:     new THREE.MeshPhysicalMaterial({ color: 0xb0084a, metalness: 0, roughness: .06, clearcoat: 1, clearcoatRoughness: .03, emissive: 0x5a0418, emissiveIntensity: .25 }),
  silicium:  new THREE.MeshPhysicalMaterial({ color: 0x4c5fae, metalness: .85, roughness: .2, iridescence: 1, iridescenceIOR: 1.9, iridescenceThicknessMinimum: 180, iridescenceThicknessMaximum: 320, side: THREE.DoubleSide }),
  ressort:   std({ color: 0x8d9096, roughness: .22, side: THREE.DoubleSide }),
  noir:      std({ color: 0x0b0b0c, roughness: .5, metalness: .2 }),
};

/* ---------- géométrie ---------- */
export const crease = (g, deg = 32) => {
  const c = toCreasedNormals(g, rad(deg)), P = c.attributes.position, N = c.attributes.normal, a = new THREE.Vector3(), b = new THREE.Vector3(), d = new THREE.Vector3();
  for (let i = 0; i < P.count; i += 3) {                      // les faces planes (perpendiculaires à Z) restent parfaitement planes
    a.fromBufferAttribute(P, i); b.fromBufferAttribute(P, i + 1).sub(a); d.fromBufferAttribute(P, i + 2).sub(a); b.cross(d).normalize();
    if (Math.abs(b.z) > .9995) for (let k = 0; k < 3; k++) N.setXYZ(i + k, 0, 0, Math.sign(b.z));
  }
  return c;
};
/** Extrusion d'une THREE.Shape, centrée en z (de -h/2 à +h/2), avec chanfrein b. UV des faces = coordonnées x,y en mm. */
export function extrude(shape, h, b = .04, { seg = 1, curve = 24, creaseDeg = 32 } = {}) {
  const bb = Math.min(b, h / 2 - .001);
  const g = new THREE.ExtrudeGeometry(shape, { depth: h - 2 * bb, bevelEnabled: bb > 0, bevelThickness: bb, bevelSize: bb, bevelOffset: -bb, bevelSegments: seg, curveSegments: curve });
  g.translate(0, 0, -h / 2 + bb); const P = g.attributes.position, U = g.attributes.uv; for (let i = 0; i < P.count; i++) U.setXY(i, P.getX(i), P.getY(i));
  return crease(g, creaseDeg);
}
/** Révolution autour de Z. pts = [[rayon, z], ...] dans l'ordre extérieur vu de l'intérieur du profil. */
export function lathe(pts, seg = 128, creaseDeg = 28) {
  const g = new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(Math.max(p[0], 0), p[1])), seg);
  g.rotateX(Math.PI / 2); const P = g.attributes.position, U = g.attributes.uv; for (let i = 0; i < P.count; i++) U.setXY(i, P.getX(i), P.getY(i));   // UV = x,y en mm, comme extrude
  return crease(g, creaseDeg);
}
/** Anneau / tube plein : profil fermé r0..r1 sur z0..z1, chanfrein c. */
export const ring = (r0, r1, z0, z1, c = .05, seg = 128) => lathe([
  [r0 + c, z0], [r1 - c, z0], [r1, z0 + c], [r1, z1 - c], [r1 - c, z1], [r0 + c, z1], [r0, z1 - c], [r0, z0 + c], [r0 + c, z0]], seg);
export const disc = (r, z0, z1, c = .05, seg = 96) => lathe([[0, z0], [r - c, z0], [r, z0 + c], [r, z1 - c], [r - c, z1], [0, z1]], seg);
export function circlePath(r, x = 0, y = 0) { const p = new THREE.Path(); p.absarc(x, y, r, 0, TAU, true); return p; }
export function circleShape(r, x = 0, y = 0) { const p = new THREE.Shape(); p.absarc(x, y, r, 0, TAU, false); return p; }
/** Secteur annulaire (contour fermé) pour ajours ou plaques. */
export function sector(r0, r1, a0, a1, Cls = THREE.Path) {
  const p = new Cls(); p.absarc(0, 0, r1, a0, a1, false); p.absarc(0, 0, r0, a1, a0, true); p.closePath(); return p;
}
/** Polygone à coins arrondis. pts = [[x,y],...], r = rayon (nombre ou tableau). */
export function rounded(pts, r = .4, Cls = THREE.Shape) {
  const s = new Cls(), n = pts.length, V = (a) => new THREE.Vector2(...a);
  for (let i = 0; i < n; i++) {
    const p = V(pts[i]), a = V(pts[(i + n - 1) % n]).sub(p), b = V(pts[(i + 1) % n]).sub(p);
    const q = Math.min(Array.isArray(r) ? r[i] : r, a.length() / 2.05, b.length() / 2.05);
    const A = p.clone().add(a.setLength(q)), B = p.clone().add(b.setLength(q));
    i ? s.lineTo(A.x, A.y) : s.moveTo(A.x, A.y); s.quadraticCurveTo(p.x, p.y, B.x, B.y);
  }
  s.closePath(); return s;
}
/** Roue dentée. N dents, module m (rayon primitif = N*m/2), une dent centrée sur l'angle 0. */
export function gear({ N, m, h = .18, bore = .2, arms = 0, rim = .55, hub = .7, armW = .42, b = .015 }) {
  const rp = N * m / 2, ra = rp + m * .95, rf = rp - m * 1.15, s = new THREE.Shape(), p = TAU / N;
  for (let i = 0; i < N; i++) {
    const a = i * p;
    [[rf, -.30], [rp - m * .2, -.245], [rp + m * .35, -.19], [ra, -.07], [ra, .07], [rp + m * .35, .19], [rp - m * .2, .245], [rf, .30]]
      .forEach(([r, k], j) => { const v = polar(r, a + k * p); i || j ? s.lineTo(v.x, v.y) : s.moveTo(v.x, v.y); });
  }
  s.closePath();
  if (bore) s.holes.push(circlePath(bore));
  if (arms) {
    const r1 = rf - rim, r0 = hub;
    for (let i = 0; i < arms; i++) {
      const c = i / arms * TAU, half = Math.PI / arms, d1 = half - armW / 2 / r1, d0 = half - armW / 2 / r0;
      const o = new THREE.Path(); o.absarc(0, 0, r1, c - d1, c + d1, false); o.absarc(0, 0, r0, c + d0, c - d0, true); o.closePath(); s.holes.push(o);
    }
  }
  return extrude(s, h, b, { curve: 40, creaseDeg: 25 });
}
export const mesh = (g, m, name) => { const o = new THREE.Mesh(g, m); o.castShadow = o.receiveShadow = true; if (name) o.name = name; return o; };
export const at = (o, x = 0, y = 0, z = 0) => { o.position.set(x, y, z); return o; };
export const group = (...c) => { const g = new THREE.Group(); c.flat(3).forEach(o => o && g.add(o)); return g; };

/** Vis à fente, tête vers +Z, dessus en z=0. */
export function screw(r = .8, h = .35, a = 0) {
  const s = circleShape(r), w = r * .13, L = r * .99;
  const slot = new THREE.Shape([new THREE.Vector2(-L, -w), new THREE.Vector2(L, -w), new THREE.Vector2(L, w), new THREE.Vector2(-L, w)]);
  const half = sg => { const q = new THREE.Shape(); const k = Math.asin(w / r); sg > 0 ? q.absarc(0, 0, r, k, Math.PI - k, false) : q.absarc(0, 0, r, Math.PI + k, TAU - k, false); q.closePath(); return extrude(q, h * .5, .03); };
  const g = group(at(mesh(half(1), M.poli), 0, 0, -h * .25), at(mesh(half(-1), M.poli), 0, 0, -h * .25), at(mesh(extrude(s, h * .5, .01), M.sombre), 0, 0, -h * .75));
  g.rotation.z = a; return g;
}
/** Rubis percé, dessus en z=0 tourné vers +Z. */
export function jewel(r = .45, h = .22) {
  return group(mesh(lathe([[r * .22, -h], [r, -h], [r, -r * .12], [r * .9, 0], [r * .55, 0], [r * .22, -r * .18], [r * .22, -h]], 40), M.rubis),
    mesh(disc(r * .2, -h, -r * .05, .01, 20), M.poli));
}
