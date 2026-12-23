// Les seize figures, une par chapitre. Chacune place les blocs au repos, puis les fait vivre (vie : tampon, temps en secondes, u = -0,5 à 0,5 dans le chapitre).
import { PAS } from './blocs.js';

const TOUR = Math.PI * 2, { sin, cos, sqrt, abs, max, min, floor, hypot, atan2, PI } = Math;
const clamp = (x, a = 0, b = 1) => min(b, max(a, x)), lisse = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); }, mel = (a, b, k) => a + (b - a) * k, frac = x => x - floor(x);
const lin = h => [16, 8, 0].map(s => { const c = (h >> s & 255) / 255; return c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4; });
export const C = { blanc: lin(0xf6f7f8), clair: lin(0xcdd1d5), gris: lin(0x8b9198), nuit: lin(0x1d1f23), encre: lin(0x101114), vif: lin(0xff4a0f) };
let g = 5; const al = () => (g = g * 48271 % 2147483647) / 2147483647, ar = a => (al() * 2 - 1) * a;

/** Atelier : on y pose les blocs un à un. b(x, y, z, hx, hy, hz, r, couleur, quaternion) ; rend le numéro du bloc. */
function atelier(n) {
  const t = new Float32Array(n * PAS); let c = 0;
  const b = (x, y, z, hx, hy, hz, r, col, q = [0, 0, 0, 1], e = 0) => { if (c >= n) return -1; t.set([x, y, z, hx, hy, hz, r, ...q, ...col, e], c * PAS); return c++; };
  return { t, b, get n() { return c; }, reste: () => n - c,
    /** Les blocs sans emploi se rangent, invisibles, dans ceux qui servent. */
    fin(vie, plus = {}) { const m = c; for (; c < n; c++) { const s = floor(al() * m) * PAS; t.copyWithin(c * PAS, s, s + PAS); t[c * PAS + 3] = t[c * PAS + 4] = t[c * PAS + 5] = t[c * PAS + 6] = 0; } return { repos: t, vie, ...plus }; } };
}
const qy = a => [0, sin(a / 2), 0, cos(a / 2)], qz = a => [0, 0, sin(a / 2), cos(a / 2)], qx = a => [sin(a / 2), 0, 0, cos(a / 2)];
const mul = (a, b) => [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]];
/** Quaternion qui amène l'axe z sur la direction d. */
const vers = (x, y, z) => { const w = 1 + z; if (w < 1e-4) return [1, 0, 0, 0]; const l = 1 / hypot(-y, x, w); return [-y * l, x * l, 0, w * l]; };
const teindre = (t, o, a, b, k) => { t[o + 11] = mel(a[0], b[0], k); t[o + 12] = mel(a[1], b[1], k); t[o + 13] = mel(a[2], b[2], k); };
const bruit = (x, y, z) => sin(x * 1.7 + 1.3 * sin(y * 1.1)) * sin(y * 1.9 + 1.7 * sin(z * .9)) * sin(z * 1.6 + 1.1 * sin(x * 1.3));

/* 0. Accueil : une coque de blocs qui s'ouvre sur un noyau. Ce qu'on protège, et ce qui protège. */
function noyau(n) {
  const A = atelier(n), m = floor(n * .86), d = [], R = 27, axe = [-.44, .30, .85];
  for (let i = 0; i < m; i++) {
    const y = 1 - (i + .5) / m * 2, r = sqrt(1 - y * y), a = i * 2.39996323, x = cos(a) * r, z = sin(a) * r, ouvert = x * axe[0] + y * axe[1] + z * axe[2], bord = .60 + .13 * bruit(x * 3, y * 3, z * 3), fuit = lisse(bord - .035, bord + .16, ouvert), h = .5 + .5 * bruit(x * 2.2 + 3, y * 2.2, z * 2.2);
    if (ouvert > bord + .05 && al() < (ouvert > .86 ? .97 : .7)) continue;
    const s = sqrt(4 * PI * R * R / m) * .455, rr = R + fuit * (5 + al() * 17), k = 1 - fuit * .45; const j = A.b(x * rr + fuit * ar(5), y * rr + fuit * ar(5), z * rr + fuit * ar(5), s * k, s * k, (1.5 + h * 1.6) * mel(1, .34, fuit), .28 * k, al() < .06 ? C.blanc : C.nuit, fuit > .1 ? mul(vers(x, y, z), qx(ar(fuit))) : vers(x, y, z)); d.push([j, x, y, z, fuit, h]);
  }
  A.b(0, 0, 0, 12.5, 12.5, 12.5, 12.5, C.vif, undefined, 2.12);
  const p = A.n, q = min(A.reste(), 260); for (let i = 0; i < q; i++) { const y = 1 - (i + .5) / q * 2, r = sqrt(1 - y * y), a = i * 2.4; A.b(cos(a) * r * 17.6, y * 17.6, sin(a) * r * 17.6, .5, .5, .5, .5, C.blanc); }
  return A.fin((t, T) => {
    for (const [j, x, y, z, f, h] of d) { const o = j * PAS, v = bruit(x * 2.2 + T * .28, y * 2.2 - T * .2, z * 2.2 + 4) * (1 - f) * 1.9 + f * sin(T * .7 + h * 9) * 1.1; t[o] += x * v; t[o + 1] += y * v; t[o + 2] += z * v; }
    const c = cos(T * .22), s = sin(T * .22); for (let i = p; i < p + q; i++) { const o = i * PAS, x = t[o], z = t[o + 2]; t[o] = x * c + z * s; t[o + 2] = z * c - x * s; }
  });
}
/* 1. Profil : le portrait, une tuile par point de l'image. */
function portrait(n, photo) {
  const A = atelier(n), { l, h, px } = photo, s = 60 / h; const d = [];
  for (let j = 0; j < h; j++) for (let i = 0; i < l; i++) { const o = (j * l + i) * 4, c = [px[o], px[o + 1], px[o + 2]].map(v => { v /= 255; return v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }), lum = c[0] * .3 + c[1] * .6 + c[2] * .1; d.push(A.b((i - (l - 1) / 2) * s, ((h - 1) / 2 - j) * s, 0, s * .47, s * .47, .9, .12, c, undefined, .1), (1 - lum) * 1.4); }
  return A.fin((t, T, u) => { const e = lisse(.1, .42, abs(u)); for (let k = 0; k < d.length; k += 2) { const o = d[k] * PAS; t[o + 2] += d[k + 1] * 2 * e + sin(t[o] * .16 + T * .9 + t[o + 1] * .1) * (.25 + e * 2.4); } });
}
/* 2. Réseau : coeur, distribution, accès. Les paquets suivent les liens. */
function reseau(n) {
  const A = atelier(n), noeuds = [], liens = [], dalle = (x, y, z, c, s, col) => { const k = (c - 1) / 2; for (let i = 0; i < c; i++) for (let j = 0; j < c; j++) A.b(x + (i - k) * s, y, z + (j - k) * s, s * .46, .8, s * .46, .22, (i + j) % 7 === 3 ? C.clair : col); return noeuds.push([x, y, z]) - 1; };
  const coeur = dalle(0, 23, 0, 7, 2.5, C.nuit); A.b(0, 28.2, 0, 4.4, 4.4, 4.4, 1.2, C.vif); const dis = [], acc = [];
  for (let i = 0; i < 4; i++) { const a = (i + .5) / 4 * TOUR, x = cos(a) * 25, z = sin(a) * 25; dis.push(dalle(x, 0, z, 6, 2.2, C.nuit)); A.b(x, 3.2, z, 3.9, 2.4, 3.9, .7, C.blanc); }
  for (let i = 0; i < 8; i++) { const a = (i + .5) / 8 * TOUR, x = cos(a) * 43, z = sin(a) * 43; acc.push(dalle(x, -24, z, 5, 2, C.gris)); for (let k = 0; k < 4; k++) { const e = 1 + al() * 2.6; A.b(x + (k % 2 - .5) * 4.2, -23.2 + e, z + ((k >> 1) - .5) * 4.2, 1.6, e, 1.6, .4, C.blanc); } }
  dis.forEach((d, i) => { liens.push([coeur, d, -3], [d, dis[(i + 1) % 4], -5], [d, acc[2 * i], -2], [d, acc[2 * i + 1], -2], [d, acc[(2 * i + 2) % 8], -7]); });
  const pt = (l, k) => { const a = noeuds[l[0]], b = noeuds[l[1]]; const s = k * k * (3 - 2 * k), plat = a[1] === b[1]; return [mel(a[0], b[0], plat ? k : mel(k, s, .6)), mel(a[1], b[1], plat ? k : s) + (plat ? -sin(k * PI) * 5 : 0), mel(a[2], b[2], plat ? k : mel(k, s, .6))]; };
  const par = floor((A.reste() - 70) / liens.length); for (const l of liens) for (let i = 0; i < par; i++) A.b(...pt(l, (i + .5) / par), .34, .34, .34, .34, C.gris);
  const p = A.n; for (let i = 0; i < 60; i++) A.b(0, 0, 0, 1.05, 1.05, 1.05, 1.05, C.vif, undefined, .15);
  return A.fin((t, T) => { for (let i = 0; i < 60; i++) { const k = frac(T * (.16 + i % 5 * .013) + i * .377), l = liens[i % liens.length], q = pt(l, i % 3 ? k : 1 - k), o = (p + i) * PAS, e = 1.05 * lisse(0, .1, k) * lisse(1, .9, k); t[o] = q[0]; t[o + 1] = q[1]; t[o + 2] = q[2]; t[o + 3] = t[o + 4] = t[o + 5] = t[o + 6] = e + .03; } });
}
/* 3. Sécurité : le mur encaisse, se creuse et se referme. */
function mur(n) {
  const A = atelier(n), L = floor(sqrt(n * .82 * 1.9)), H = floor(n * .82 / L), R = 50, arc = 2.25, s = arc * R / L, d = [], q = min(60, floor(n * .02));
  const centre = -14; for (let j = 0; j < H; j++) for (let i = 0; i < L; i++) { const a = ((i + (j % 2) * .5 + .25) / L - .5) * arc, y = (j - (H - 1) / 2) * s, x = sin(a), z = cos(a); d.push([A.b(x * R, y, z * R - R + 18 + centre, s * .47, s * .47, 1.5 + (al() < .1 ? .9 : 0), .3, al() < .08 ? C.clair : C.nuit, qy(a)), a, y, x, z]); }
  for (let i = 0; i < 9; i++) for (let j = 0; j < 9; j++) { const x = (i - 4) * 4.6, z = (j - 4) * 4.6; if (hypot(x, z) > 20) continue; const h = 2 + 11 * (al() ** 2) * (1 - hypot(x, z) / 26); A.b(x, -H * s / 2 + h, z - 24 + centre, 1.9, h, 1.9, .4, C.blanc); }
  const p = A.n; for (let i = 0; i < q; i++) A.b(0, 0, 0, 1.3, 1.3, 1.3, 1.3, C.vif, undefined, .15);
  const tirs = Array.from({ length: q }, (_, i) => ({ v: .16 + al() * .1, ph: al() })), hh = H * s / 2;
  return A.fin((t, T) => {
    const choc = []; tirs.forEach((e, i) => {
      const c = T * e.v + e.ph, k = frac(c), nn = floor(c), h = x => frac(sin((nn * 7.3 + i * 13.7 + x) * 12.9898) * 43758.5453), a = (h(1) - .5) * arc * .8, y = (h(2) - .5) * hh * 1.5, x = sin(a), z = cos(a), av = k < .6 ? (1 - k / .6) * 40 : -0, re = k > .6 ? (k - .6) / .4 : 0, r = R + 2.6 + av + sin(re * PI * .5) * 20, o = (p + i) * PAS, g = 1.3 * lisse(0, .12, k) * (1 - re);
      t[o] = x * r + (h(3) - .5) * (av + re * 30) * .5; t[o + 1] = y + (h(4) - .5) * av * .4 - re * re * 22; t[o + 2] = z * r - R + 18 + centre; t[o + 3] = t[o + 4] = t[o + 5] = t[o + 6] = max(g, .021);
      if (k > .6) choc.push([a, y, re]);
    });
    for (const [j, a, y, x, z] of d) { let c = 0, v = 0; for (const e of choc) { const da = (a - e[0]) * R, dy = y - e[1], r2 = da * da + dy * dy; if (r2 > 190) continue; const r = sqrt(r2), f = 1 - e[2]; c += f * f * Math.exp(-r2 / 26); v += f * f * cos(r * .55 - e[2] * 9) * Math.exp(-r / 5.5) * 2.6; } if (c + abs(v) < .01) continue; const o = j * PAS; t[o] -= x * v; t[o + 2] -= z * v; c = min(1, c * 1.5); t[o + 11] = mel(t[o + 11], C.vif[0], c); t[o + 12] = mel(t[o + 12], C.vif[1], c); t[o + 13] = mel(t[o + 13], C.vif[2], c); }
  });
}
/* 4. Identités : une empreinte, lue ligne à ligne. */
function empreinte(n) {
  const A = atelier(n), crete = [], dans = (x, y, m = 0) => (x / (27 - m)) ** 2 + ((y - 1) / (35 - m)) ** 2 < 1;
  const poser = (pts, w) => { let i = 0; while (i < pts.length - 2) { const l = 3 + floor(al() * al() * 26), f = min(pts.length - 1, i + l); for (let k = i; k < f; k++) { const [x0, y0] = pts[k], [x1, y1] = pts[k + 1], x = (x0 + x1) / 2, y = (y0 + y1) / 2; if (!dans(x, y, 1.6)) continue; const L = hypot(x1 - x0, y1 - y0) / 2; crete.push(A.b(x, y, 1.6, L + w * .72, w, 1.3, w, C.nuit, qz(atan2(y1 - y0, x1 - x0))), y); } i = f + (al() < .5 ? 1 : 0); } };
  for (let k = 0; k < 15; k++) { const a = 1 + k * 2.02, pts = [], ev = .10 + k * .012, cy = 2 + k * .12; const bas = -36; for (let y = bas; y < cy; y += 1.5) pts.push([-a - ev * (cy - y) * (.6 + (cy - y) / 60) + sin(y * .22 + k) * .22, y]); const m = max(5, floor(PI * a * 1.1 / 1.5)); for (let i = 0; i <= m; i++) { const f = PI - i / m * PI; pts.push([cos(f) * a, cy + sin(f) * a * 1.14]); } for (let y = cy - 1.5; y > bas; y -= 1.5) pts.push([a + ev * (cy - y) * (.35 + (cy - y) / 90) - 1.2 * lisse(0, 20, cy - y) + sin(y * .2 + k * 2) * .22, y]); poser(pts, .66); }
  const s = 1.62, fond = []; for (let y = -38; y < 40 && A.reste(); y += s) for (let x = -30; x < 31; x += s) { if ((x / 29.5) ** 2 + ((y - 1) / 37.5) ** 2 > 1) continue; if (!A.reste()) break; fond.push(A.b(x, y, -1.4, s * .46, s * .46, 1, .2, C.blanc), x, y); }
  return A.fin((t, T, u) => {
    const l = 44 - frac(T * .115) * 96; for (let i = 0; i < crete.length; i += 2) { const o = crete[i] * PAS, d = crete[i + 1] - l, k = d > 0 ? Math.exp(-d / 13) : Math.exp(-d * d / 1.4); teindre(t, o, C.nuit, C.vif, k); t[o + 2] += k * 1.7; t[o + 14] = k * .12; }
    for (let i = 0; i < fond.length; i += 3) { const o = fond[i] * PAS, d = fond[i + 2] - l; t[o + 2] += Math.exp(-d * d / 9) * .9; }
  });
}
/* 5. Automatisation : la boucle. Le désordre entre dans le portique, l'ordre en sort. */
function boucle(n) {
  const A = atelier(n), W = 8, L = floor(n * .93 / W), al4 = Array.from({ length: L * W }, () => [ar(1), ar(1), ar(1), ar(1), al()]);
  const P = a => { const s = sin(a), c = cos(a), k = 43 / (1 + s * s); return [k * c, 7.5 * s * (1 - .0 * c), k * s * c * 1.25]; };
  for (let i = 0; i < L * W; i++) A.b(0, 0, 0, 1, .6, .6, .25, C.nuit); const m = L * W, por = A.n;
  const [gx, gy, gz] = P(PI / 2 * .0 + .0001); for (const [y, h, w] of [[-9, 9.5, 1.3], [9, 9.5, 1.3]]) A.b(gx, 1, gz + y, 2.2, h, w, .5, C.blanc); A.b(gx, 11.4, gz, 2.6, 1.6, 10.4, .6, C.blanc); A.b(gx, 13.6, gz, .9, .9, .9, .9, C.vif, undefined, .5);
  return A.fin((t, T, u) => {
    for (let i = 0; i < m; i++) {
      const r = floor(i / W), w = i % W - (W - 1) / 2, s = frac((r + .5) / L + T * .022 + u * .22), a = s * TOUR, p = P(a), q = P(a + .012), dx = q[0] - p[0], dy = q[1] - p[1], dz = q[2] - p[2], l = hypot(dx, dy, dz), hz = hypot(dx, dz), nx = -dz / hz, nz = dx / hz, o = i * PAS, e = al4[i], d = lisse(.55, .97, s) * (1 - lisse(.985, 1, s)), g = 1.42, v = 1 - lisse(.0, .12, s) * 0, fr = lisse(0, .02, s) * (1 - lisse(.18, .5, s));
      t[o] = p[0] + nx * w * g + e[0] * d * 5; t[o + 1] = p[1] + e[1] * d * 5.5 + d * 1.5; t[o + 2] = p[2] + nz * w * g + e[2] * d * 5;
      const c = qy(atan2(-dz, dx)), c2 = mul(c, qz(atan2(dy, hz))), z = d > .001 ? mul(c2, vers2(e, d)) : c2; t[o + 7] = z[0]; t[o + 8] = z[1]; t[o + 9] = z[2]; t[o + 10] = z[3];
      const lon = l / .012 * TOUR / L * .46; t[o + 3] = mel(lon, .75, d); t[o + 4] = mel(.62, .75, d); t[o + 5] = mel(.62, .75, d); t[o + 6] = .24; teindre(t, o, d > 0 ? (e[4] < .5 ? C.gris : C.clair) : C.nuit, d > 0 ? C.nuit : C.vif, d > 0 ? (1 - d) : fr);
    }
  });
}
const vers2 = (e, d) => { const x = e[1] * d * 1.4, y = e[2] * d * 1.4, z = e[3] * d * 1.4, l = 1 / hypot(x, y, z, 1); return [x * l, y * l, z * l, l]; };
/* 6. IA : un processeur. La surface ondule quand il réfléchit, les signaux filent le long des pistes. */
function puce(n) {
  const A = atelier(n), m = n > 3000 ? 27 : 19, s = 31 / m, die = [], pistes = [], k0 = (m - 1) / 2;
  for (let i = 0; i < 15; i++) for (let j = 0; j < 15; j++) { const bord = i === 0 || j === 0 || i === 14 || j === 14; if (bord || (i + j) % 2 === 0 && n > 3000) A.b((i - 7) * 2.5, -2.6, (j - 7) * 2.5, 1.17, bord ? 1.9 : 1, 1.17, .3, bord ? C.blanc : C.clair); }
  for (let i = 0; i < m; i++) for (let j = 0; j < m; j++) { const x = (i - k0) * s, z = (j - k0) * s; if (max(abs(x), abs(z)) < 5.2) continue; die.push([A.b(x, .6, z, s * .46, 1.5, s * .46, .2, C.nuit), x, z]); }
  A.b(0, 2.2, 0, 4.7, 3.4, 4.7, 1.2, C.vif);
  // neuf pistes par côté : droites, puis en biais, puis droites jusqu'à leur pastille
  const pas = n > 3000 ? 1.05 : 1.5, L = 27;
  for (let c = 0; c < 4; c++) for (let p = -4; p <= 4; p++) {
    const y0 = p * 3.5, y1 = p * 6.3, d0 = 3 + (4 - abs(p)) * 1.5, l = L - (abs(p) % 2) * 5 - abs(p) * .8, dev = abs(y1 - y0), co = [1, 0, -1, 0][c], si = [0, 1, 0, -1][c], pts = [];
    for (let d = 0; d < l; d += pas) { const f = clamp((d - d0) / max(dev, .01)), x = 19.6 + d, z = mel(y0, y1, f), biais = d > d0 && d < d0 + dev ? -.785 * Math.sign(p) : 0; pts.push(A.b(x * co - z * si, -3.6, x * si + z * co, pas * (biais ? .68 : .47), .55, .5, .2, C.gris, qy(biais - atan2(si, co))), d / l); }
    const x = 19.6 + l + .9, z = mel(y0, y1, clamp((l - d0) / max(dev, .01))); pts.push(A.b(x * co - z * si, -3.2, x * si + z * co, 1.35, 1, 1.35, .35, (p + c) % 3 ? C.nuit : C.blanc), 1); pistes.push(pts);
  }
  return A.fin((t, T) => {
    for (const [j, x, z] of die) { const o = j * PAS, r = hypot(x, z), v = max(0, bruit(x * .13 + T * .22, z * .13 - T * .17, T * .16 + 2)) * 1.5, w = max(0, sin(r * .34 - T * 1.9)) ** 8 * Math.exp(-r / 15), e = min(1, v * v * 1.5 + w); t[o + 1] += e * 3.4 + .35 * sin(x * .5 + T) * sin(z * .5 - T * .8); teindre(t, o, C.nuit, C.vif, min(1, e * 1.25)); }
    pistes.forEach((pts, i) => { const sens = i % 3 ? 1 : -1, tete = frac(T * (.2 + i % 5 * .025) + i * .381) * 1.7 - .2; for (let k = 0; k < pts.length; k += 2) { const o = pts[k] * PAS, q = tete - (sens > 0 ? pts[k + 1] : 1 - pts[k + 1]), e = q < 0 ? Math.exp(-q * q * 900) : Math.exp(-q * 7) * (q < .7 ? 1 : 0); if (e < .01) continue; t[o + 1] += e * .7; teindre(t, o, [t[o + 11], t[o + 12], t[o + 13]], C.vif, e); } });
  });
}
/* 7. Cloud : un nuage posé sur ses couches de serveurs. */
function nuage(n, gros) {
  const A = atelier(n), lobes = [[-24, 1, 0, 11.5], [-11, 8, 2, 15.5], [7, 12, -2, 18], [22, 4, 1, 13.5], [33, -1, 0, 8.5], [2, 1, 9, 12.5], [-6, 2, -10, 11.5], [15, 1, -10, 10.5]], B = [], m = min(gros - 40, floor(n * .2));
  let i = 0, k = 0; while (B.length < m && k++ < 60000) { const l = lobes[floor(al() * 8)], y = ar(1), a = al() * TOUR, r = sqrt(1 - y * y), R = l[3] * (.9 + al() * .12), p = [l[0] + cos(a) * r * R, l[1] + y * R * .9 + 8, l[2] + sin(a) * r * R]; if (p[1] < 3 || lobes.some(q => q !== l && hypot(p[0] - q[0], (p[1] - 8 - q[1]) / .9, p[2] - q[2]) < q[3] * .82)) continue; const s = 1.7 + al() * al() * 3.4; if (B.some(b => hypot(b[0] - p[0], b[1] - p[1], b[2] - p[2]) < (b[3] + s) * .52)) continue; B.push([...p, s]); A.b(...p, s, s, s, s, C.blanc); }
  for (const l of lobes) A.b(l[0], l[1] + 8, l[2], l[3] * .93, l[3] * .84, l[3] * .93, l[3] * .84, C.blanc);
  const nb = A.n, dal = []; for (let c = 0; c < 3; c++) for (let x = 0; x < 24; x++) for (let z = 0; z < 11; z++) { if (A.reste() < 80) break; dal.push(A.b((x - 11.5) * 2.5, -16 - c * 7, (z - 5) * 2.5, 1.16, 1.3, 1.16, .3, c === 1 && (x * 7 + z * 3) % 11 === 0 ? C.vif : c === 2 ? C.gris : C.nuit), c); }
  const p = A.n, q = min(A.reste(), 80), mont = Array.from({ length: q }, () => [(floor(al() * 24) - 11.5) * 2.5, (floor(al() * 11) - 5) * 2.5, al(), .1 + al() * .12]); for (let j = 0; j < q; j++) A.b(0, 0, 0, .7, .7, .7, .3, C.vif, undefined, .1);
  return A.fin((t, T) => { for (let j = 0; j < nb; j++) { const o = j * PAS; t[o + 1] += sin(T * .6 + t[o] * .09) * .9; } mont.forEach((e, j) => { const k = frac(T * e[3] + e[2]), o = (p + j) * PAS, s = .75 * lisse(0, .1, k) * lisse(1, .85, k) + .021; t[o] = e[0]; t[o + 1] = mel(-29, 6, k); t[o + 2] = e[1]; t[o + 3] = t[o + 4] = t[o + 5] = s; }); });
}
/* 8. Lutessa : trois anneaux pris l'un dans l'autre. */
function anneaux(n) {
  const A = atelier(n), S = 9, N = floor(n / 3 / S), R = 19, r = 5.2, d = []; const an = [[[-22, 0, 0], qx(1.1)], [[0, 1, 0], qx(-.55)], [[22, 0, 0], qx(1.1)]];
  an.forEach(([c, q], k) => { for (let i = 0; i < N; i++) for (let j = 0; j < S; j++) d.push([A.b(0, 0, 0, 1, 1, 1, .3, k === 1 ? C.vif : k ? C.blanc : C.nuit), i / N * TOUR, (j + (i % 2) * .5) / S * TOUR, c, q]); });
  const lo = TOUR * R / N * .47, la = TOUR * r / S * .46;
  return A.fin((t, T, u) => { d.forEach(([j, a, b, c, q], e) => { const w = a + (e < N * S || e >= 2 * N * S ? 1 : -1) * (T * .09 + u * .9), g = b + w, h = r + .5 * sin(w * 6 + T), x = (R + cos(g) * h) * cos(w), y = (R + cos(g) * h) * sin(w), z = sin(g) * h, p = rot(q, x, y, z), o = j * PAS, k = mul(q, mul(qz(w), qy(-g))); t[o] = p[0] + c[0]; t[o + 1] = p[1] + c[1]; t[o + 2] = p[2] + c[2]; t[o + 3] = .75; t[o + 4] = lo * (1 + r / R * cos(g)); t[o + 5] = la; t[o + 6] = .24; t[o + 7] = k[0]; t[o + 8] = k[1]; t[o + 9] = k[2]; t[o + 10] = k[3]; }); });
}
const rot = (q, x, y, z) => { const [a, b, c, w] = q, u = b * z - c * y + w * x, v = c * x - a * z + w * y, s = a * y - b * x + w * z; return [x + 2 * (b * s - c * v), y + 2 * (c * u - a * s), z + 2 * (a * v - b * u)]; };
/* 9. Saycurit : sept produits, sept tours. */
function tours(n) {
  const A = atelier(n), H = floor(n / 7 / 12), d = []; const s = 60 / H;
  for (let k = 0; k < 7; k++) { const a = (k - 3) * .40, x = sin(a) * 44, z = cos(a) * 44 - 42; for (let j = 0; j < H; j++) for (let i = 0; i < 12; i++) { const [u, v] = [[-1.5, -1.5], [-.5, -1.5], [.5, -1.5], [1.5, -1.5], [1.5, -.5], [1.5, .5], [1.5, 1.5], [.5, 1.5], [-.5, 1.5], [-1.5, 1.5], [-1.5, .5], [-1.5, -.5]][i]; d.push([A.b(x, -30 + (j + .5) * s, z, 1.12, s * .45, 1.12, .24, C.nuit), k, j / H, u * 2.4, v * 2.4, x, z, a]); } }
  return A.fin((t, T, u) => { const v = frac(T * .07) * 7; for (const [j, k, h, x, z, cx, cz, a] of d) { let e = abs(v - k - .5); e = min(e, 7 - e); const on = lisse(1.1, .35, e), w = a + h * (.5 + u * 2.4) + sin(T * .3 + k) * .12, c = cos(w), s = sin(w), o = j * PAS, g = 1 + .10 * sin(h * 9 - T * 1.1 + k); t[o] = cx + (x * c + z * s) * g; t[o + 2] = cz + (z * c - x * s) * g; const q = qy(w); t[o + 8] = q[1]; t[o + 10] = q[3]; teindre(t, o, k % 2 ? C.blanc : C.nuit, C.vif, on * lisse(0, .12, on * 1.15 - h)); } });
}
/* 10. Formateur : l'amphithéâtre. */
function amphi(n) {
  const A = atelier(n), d = [], arc = 3.7; const T0 = 10, tot = Array.from({ length: T0 }, (_, i) => 15 + i * 3.7).reduce((a, b) => a + b, 0), dens = min(2.6, (n - 260) / tot / 2);
  for (let k = 0; k < T0; k++) { const R = 15 + k * 3.7, m = floor(R * dens), y = -20 + k * 2.7; for (let i = 0; i < m; i++) { const a = PI * 1.5 + ((i + .5) / m - .5) * arc, w = R * arc / m * .46, h = 1.35 + k * 1.35; A.b(cos(a) * R, y - h, sin(a) * R, 1.75, h, w, .3, C.clair, qy(-a)); d.push([A.b(cos(a) * (R + .5), y + 1.1, sin(a) * (R + .5), .9, 1.0, w * .82, .35, k % 3 === 1 ? C.nuit : C.blanc, qy(-a)), R, a]); } }
  for (let x = -5; x <= 5; x++) for (let z = -5; z <= 5; z++) if (hypot(x, z) < 5.4) A.b(x * 2, -22, z * 2 + 1, .94, .8, .94, .22, C.nuit);
  const p = A.n; A.b(0, -16.6, 1, 2.7, 4.6, 2.7, 1.3, C.vif); A.b(0, -8.6, 1, 2.6, 2.6, 2.6, 2.6, C.vif);
  return A.fin((t, T) => { for (const [j, R, a] of d) { const o = j * PAS, v = max(0, sin(R * .24 - T * 1.7 + sin(a * 2) * .4)) ** 6; t[o + 1] += v * 2.2; teindre(t, o, [t[o + 11], t[o + 12], t[o + 13]], C.vif, v * .85); } t[(p + 1) * PAS + 1] += abs(sin(T * 1.7)) * .6; });
}
/* 11. Certifications : dix marches. */
function marches(n) {
  const A = atelier(n), d = [], P = max(4, floor(sqrt(n * .9 / 10 / 2 / 2.4))), Q = floor(P * 2.4);
  for (let k = 0; k < 10; k++) { const a = -k * .62 + .6, y = -27 + k * 5.9; for (let c = 0; c < 2; c++) for (let i = 0; i < Q; i++) for (let j = 0; j < P; j++) { const R = 6.5 + (i + .5) / Q * 25, l = R * .60 / P, b = a + ((j + .5) / P - .5) * .60; d.push([A.b(cos(b) * R, y + c * 1.7, sin(b) * R, 25 / Q * .47, .8, l * .47, .2, c ? C.nuit : C.gris, qy(-b)), k, b, i / Q]); } }
  for (let y = 0; y < 34 && A.reste(); y++) A.b(0, -29 + y * 1.85, 0, 4.4, .82, 4.4, .82, y % 2 ? C.blanc : C.clair);
  const lum = new Float32Array(10);
  return A.fin((t, T, u) => { for (let k = 0; k < 10; k++) lum[k] = max(clamp(1 - abs(frac(T * .09) * 13 - 1 - k) * .8), survol[k]); for (const [j, k, b, r] of d) { const o = j * PAS, e = lum[k]; if (e > .001) { t[o + 1] += e * 1.5; teindre(t, o, [t[o + 11], t[o + 12], t[o + 13]], C.vif, e); } } });
}
export const survol = new Float32Array(10);
/* 12. Panther : le radar du SOC. */
function radar(n) {
  const A = atelier(n), d = [], c = 24; let tot = 0; for (let k = 1; k <= c; k++) tot += k; const dens = (n - 60) / tot;
  for (let k = 1; k <= c; k++) { if (k % 6 === 0) { const m = floor(k * dens * .5); for (let i = 0; i < m; i++) { const a = i / m * TOUR; A.b(cos(a) * k * 1.72, -2.2, sin(a) * k * 1.72, .5, .5, k * 1.72 * TOUR / m * .47, .2, C.clair, qy(-a)); } continue; } const m = max(5, floor(k * dens)), R = k * 1.72; for (let i = 0; i < m; i++) { const a = (i + k * .37) / m * TOUR; d.push([A.b(cos(a) * R, 0, sin(a) * R, .78, 1.7, R * TOUR / m * .46, .22, C.nuit, qy(-a)), a, R]); } }
  A.b(0, 1.5, 0, 1.9, 4, 1.9, 1.9, C.vif, undefined, .1); const al5 = [[.8, 15, 13], [2.6, 27, 17], [3.9, 20, 10], [5.3, 34, 15], [1.7, 36, 9], [4.7, 9, 8]];
  return A.fin((t, T) => { const w = T * .62; for (const [j, a, R] of d) { const o = j * PAS, q = frac((w - a) / TOUR), b = Math.exp(-q * 7), h = b * 2.6 + .7 * sin(R * .32 - T * .9); let p = 0; for (const e of al5) { const da = a - e[0], dx = R * R + e[1] * e[1] - 2 * R * e[1] * cos(da); if (dx < 30) p += Math.exp(-dx / 3.2) * e[2] * Math.exp(-frac((w - e[0]) / TOUR) * 2.6); } t[o + 1] += h + p; t[o + 4] += p * .5; t[o + 1] -= p * .5; teindre(t, o, C.nuit, C.vif, clamp(b * 1.1 + p * .22)); } });
}
/* 13. Harmony : une file, quatre serveurs, la charge partagée. */
function harmonie(n) {
  const A = atelier(n), q = min(420, floor(n * .12)), sv = [-30, -10, 10, 30], par = floor((n - q - 170) / 4), H = max(6, floor(par / 25)), s = 26 / H;
  for (const [k, x] of sv.entries()) for (let j = 0; j < H; j++) for (let i = 0; i < 25; i++) { const u = i % 5 - 2, v = floor(i / 5) - 2; A.b(x + u * 2.6, -33 + (j + .5) * s, v * 2.6, 1.2, s * .45, 1.2, .25, j % 4 === 3 && v === 2 ? C.clair : k % 2 ? C.gris : C.nuit); }
  for (let i = 0; i < 150 && A.reste() > q; i++) { const y = 1 - (i + .5) / 75; if (i < 150) { const a = i * 2.4, r = sqrt(max(0, 1 - ((i + .5) / 150 * 2 - 1) ** 2)), yy = (i + .5) / 150 * 2 - 1; A.b(cos(a) * r * 6.4, 14 + yy * 6.4, sin(a) * r * 6.4, .95, .95, 1, .3, C.blanc, vers(cos(a) * r, yy, sin(a) * r)); } }
  A.b(0, 14, 0, 5.4, 5.4, 5.4, 5.4, C.vif, undefined, .1); const p = A.n, m = min(q, A.reste()); for (let i = 0; i < m; i++) A.b(0, 0, 0, .8, .8, .8, .8, i % 6 ? C.nuit : C.vif);
  return A.fin((t, T) => { for (let i = 0; i < m; i++) { const k = frac(i / m * 1 + T * .085), c = floor(i / m + T * .085), x = sv[(i * 1 + c) % 4], z = ((i * 7) % 5 - 2) * 1.9, o = (p + i) * PAS; let X, Y, Z, e = lisse(0, .03, k) * lisse(1, .97, k); if (k < .3) { const f = k / .3; X = sin(f * 14 + i) * 1.6 * (1 - f) + ((i * 13) % 7 - 3) * .5; Y = mel(46, 19, f); Z = cos(f * 14 + i) * 1.6 * (1 - f) + ((i * 5) % 7 - 3) * .5; } else { const f = (k - .3) / .7, g = f * f * (3 - 2 * f); X = mel(0, x + ((i * 3) % 5 - 2) * 1.8, min(1, g * 1.15)); Y = mel(10, -5.4, f * f) + sin(f * PI) * 7; Z = mel(0, z * 1.6, g); } t[o] = X; t[o + 1] = Y; t[o + 2] = Z; t[o + 3] = t[o + 4] = t[o + 5] = t[o + 6] = .8 * e + .021; } });
}
/* 14. Proxmox : trois nœuds. L'un tombe, les autres reprennent ses machines. */
function grappe(n) {
  const A = atelier(n), X = [-28, 0, 28], nv = 9, d = [[], [], []], vm = []; const ng = max(5, floor(sqrt((n - 40) / 3 / 7 / 1.4)));
  const nx = floor(ng * 1.4), s = 19 / nx;
  X.forEach((x, k) => { for (let e = 0; e < 7; e++) for (let i = 0; i < nx; i++) for (let j = 0; j < ng; j++) { const bord = i === 0 || j === 0 || i === nx - 1 || j === ng - 1; d[k].push(A.b(x + (i - (nx - 1) / 2) * s, -30 + e * 7.2, (j - (ng - 1) / 2) * s, s * .46, bord ? 1.15 : .6, s * .46, .22, e === 6 ? C.clair : C.nuit)); } });
  for (let k = 0; k < 3; k++) for (let i = 0; i < nv; i++) vm.push([A.b(0, 0, 0, 2.1, 2.1, 2.1, .5, i % 3 ? C.blanc : C.vif), k, i]);
  const lieu = (k, i) => [X[k] + (i % 3 - 1) * 5.6, -30 + 3.6 + floor(i / 3) * 7.2 * 2, 1.5];
  const relais = (k, i, chute) => { const autres = [0, 1, 2].filter(a => a !== chute), c = autres[i % 2]; return [X[c] + (floor(i / 2) % 3 - 1) * 5.6, -30 + 3.6 + (1 + 2 * (floor(i / 6))) * 7.2, 1.5]; };
  return A.fin((t, T) => {
    const c = T / 9, chute = [1, 2, 0][floor(c) % 3], k = frac(c), bas = lisse(.16, .26, k) * lisse(.92, .80, k), va = lisse(.24, .42, k) * lisse(.98, .84, k);
    for (const j of d[chute]) { const o = j * PAS; teindre(t, o, [t[o + 11], t[o + 12], t[o + 13]], C.gris, bas * .9); t[o + 1] = mel(t[o + 1], -30 + (t[o + 1] + 30) * .36, bas); }
    for (const [j, n0, i] of vm) { const o = j * PAS, a = lieu(n0, i); let p = a; if (n0 === chute) { const b = relais(n0, i, chute), r = clamp(va * 1.5 - i * .055), g = r * r * (3 - 2 * r); p = [mel(a[0], b[0], g), mel(a[1], b[1], g) + sin(g * PI) * 9, mel(a[2], b[2], g) + sin(g * PI) * 17]; } t[o] = p[0]; t[o + 1] = p[1] + .0; t[o + 2] = p[2]; }
  });
}
/* 15. Contact : une arobase. */
function arobase(n, trame) {
  const A = atelier(n), { c, px } = trame, plein = []; for (let j = 0; j < c; j++) for (let i = 0; i < c; i++) { const v = px[(j * c + i) * 4 + 3]; if (v > 110) plein.push([i, j]); }
  const s = 66 / c, couches = max(1, min(4, floor(n / plein.length))), d = []; for (let k = 0; k < couches; k++) for (const [i, j] of plein) d.push([A.b((i - (c - 1) / 2) * s, ((c - 1) / 2 - j) * s, (k - (couches - 1) / 2) * s * 1.25, s * .46, s * .46, s * .6, .24, C.blanc), i, j]);
  return A.fin((t, T) => { for (const [j, x, y] of d) { const o = j * PAS, w = sin(x / c * 5 + y / c * 4 - T * 1.1); t[o + 2] += w * 1.5; } });
}
/* Avant le début : les blocs épars, d'où sort la première figure. */
function epars(n) { const A = atelier(n); for (let i = 0; i < n; i++) { const y = ar(1), a = al() * TOUR, r = sqrt(1 - y * y), R = 46 + al() * 60; A.b(cos(a) * r * R, y * R, sin(a) * r * R, .5, .5, .5, .2, i % 9 ? C.nuit : C.vif, vers(cos(a) * r, y, sin(a) * r)); } return A.fin(); }

/** Image réduite à l x h points, ou lettre dessinée. */
async function points(url, l, h) { const i = new Image(); i.src = url; await i.decode(); const c = document.createElement('canvas'); c.width = l; c.height = h; const g = c.getContext('2d', { willReadFrequently: true }); g.imageSmoothingQuality = 'high'; g.drawImage(i, 0, 0, l, h); return { l, h, px: g.getImageData(0, 0, l, h).data }; }
function lettre(txt, c) { const e = document.createElement('canvas'); e.width = e.height = c * 8; const g = e.getContext('2d'); g.font = `600 ${c * 8 * .98}px "Host Grotesk", Arial, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'alphabetic'; const m = g.measureText(txt); g.fillText(txt, c * 4 - (m.actualBoundingBoxRight - m.actualBoundingBoxLeft) / 2, c * 4 + (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2); const r = document.createElement('canvas'); r.width = r.height = c; const q = r.getContext('2d', { willReadFrequently: true }); q.imageSmoothingQuality = 'high'; q.drawImage(e, 0, 0, c, c); return { c, px: q.getImageData(0, 0, c, c).data }; }

export async function figures(n, gros) {
  const h = floor(sqrt(n / .769)), l = floor(h * .769), [photo] = await Promise.all([points('images/portrait.webp', l, h), document.fonts?.load('600 40px "Host Grotesk"', '@')]);
  return { depart: epars(n), liste: [noyau(n), portrait(n, photo), reseau(n), mur(n), empreinte(n), boucle(n), puce(n), nuage(n, gros), anneaux(n), tours(n), amphi(n), marches(n), radar(n), harmonie(n), grappe(n), arobase(n, lettre('@', n > 3000 ? 58 : 44))] };
}
