// Les blocs : une seule brique, de la bille au pavé, répétée des milliers de fois. Chaque figure dit où chacun se place ; ce module les fait passer de l'une à l'autre.
import * as THREE from '../vendor/three.min.js';

/** Un bloc tient en 15 nombres : position, demi-tailles, rayon des arêtes, orientation (quaternion), couleur, éclat. */
export const PAS = 15;
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), doux = x => x * x * x * (x * (x * 6 - 15) + 10);

/** Pavé aux arêtes rondes, calculé dans le shader : l'arrondi garde son rayon quelles que soient les proportions. k = finesse de l'arrondi. */
function brique(k) {
  const lignes = []; for (let i = k; i >= 0; i--) lignes.push([-i / k, -1]); for (let i = 0; i <= k; i++) lignes.push([i / k, 1]);
  const L = lignes.length, n = [], c = [], idx = [], v = new THREE.Vector3();
  for (let axe = 0; axe < 3; axe++) for (const s of [-1, 1]) {
    const base = n.length / 3, u = (axe + 1) % 3, w = (axe + 2) % 3;
    for (const [a, sa] of lignes) for (const [b, sb] of lignes) { const p = [0, 0, 0], q = [0, 0, 0]; p[axe] = s; p[u] = Math.tan(a * Math.PI / 4); p[w] = Math.tan(b * Math.PI / 4); q[axe] = s; q[u] = sa; q[w] = sb; v.fromArray(p).normalize(); n.push(v.x, v.y, v.z); c.push(...q); }
    for (let i = 0; i < L - 1; i++) for (let j = 0; j < L - 1; j++) { const a = base + i * L + j, b = a + L; s > 0 ? idx.push(a, b, a + 1, b, b + 1, a + 1) : idx.push(a, a + 1, b, b, a + 1, b + 1); }
  }
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('coin', new THREE.Float32BufferAttribute(c, 3)); g.setIndex(idx); return g;
}
const TETE = `#include <common>
attribute vec3 coin; attribute vec4 iLieu, iTaille, iTour, iTeinte; varying vec4 vTeinte; varying float vEclat; uniform float nuit;
vec3 tourner( vec3 v ){ return v + 2.0 * cross( iTour.xyz, cross( iTour.xyz, v ) + iTour.w * v ); }`;
const PLACE = `vec3 transformed = tourner( coin * max( iTaille.xyz - iLieu.w, 0.0 ) + position * min( vec3( iLieu.w ), iTaille.xyz ) ) + iLieu.xyz;`;
const nuit = { value: 0 }, patcher = s => { s.vertexShader = s.vertexShader.replace('#include <common>', TETE).replace('#include <beginnormal_vertex>', 'vec3 objectNormal = tourner( normal );').replace('#include <begin_vertex>', PLACE + '\nfloat clarte = max( iTeinte.r, max( iTeinte.g, iTeinte.b ) ); vTeinte = iTeinte; vTeinte.rgb += vec3( .092, .1, .114 ) * nuit * pow( 1.0 - min( clarte, 1.0 ), 2.0 ); vEclat = iTaille.w;');      // de nuit, les blocs noirs passent au graphite pour se détacher du fond
  s.uniforms.nuit = nuit; };

export function blocs(n, gros) {
  const mat = new THREE.MeshPhysicalMaterial({ color: 0xffffff, metalness: 0, roughness: .42, clearcoat: .55, clearcoatRoughness: .22 });
  mat.onBeforeCompile = s => { patcher(s); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec4 vTeinte; varying float vEclat;').replace('#include <color_fragment>', 'diffuseColor.rgb *= vTeinte.rgb;')
    .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix( roughness, .16, vEclat );').replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += vTeinte.rgb * vTeinte.a;'); };
  const prof = new THREE.MeshDepthMaterial(); prof.onBeforeCompile = patcher;
  const groupe = new THREE.Group(), lots = [[brique(1), n], [brique(4), gros]].map(([g, max]) => {
    const at = ['iLieu', 'iTaille', 'iTour', 'iTeinte'].map(nom => { const a = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4).setUsage(THREE.DynamicDrawUsage); g.setAttribute(nom, a); return a; });
    const m = new THREE.Mesh(g, mat); m.customDepthMaterial = prof; m.frustumCulled = false; m.castShadow = m.receiveShadow = true; groupe.add(m); return { g, at, max };
  });
  // caractère propre à chaque bloc : son retard, son écart de route, son axe de culbute
  const car = new Float32Array(n * 8); let h = 11; const al = () => (h = h * 16807 % 2147483647) / 2147483647;
  for (let i = 0; i < n * 8; i++) car[i] = al() * 2 - 1;
  const A = { t: new Float32Array(n * PAS) }, B = { t: new Float32Array(n * PAS) };
  const lire = (f, tampon, temps, u) => { tampon.set(f.repos); f.vie?.(tampon, temps, u); };

  /** Ordonne deux figures selon un même balayage (sens : 0 de bas en haut, 1 de gauche à droite, 2 en tournant, 3 de haut en bas). Le passage avance alors comme un front, et chaque bloc va vers la même tranche. */
  const TRANCHES = 60, apparier = (a, b, sens) => [a, b].map(({ repos: x }) => {
    const an = o => Math.atan2(x[o + 2], x[o]), s = [o => x[o + 1], o => x[o] + x[o + 1] * .35, o => Math.atan2(x[o + 1] + .01, x[o]), o => -x[o + 1]][sens], id = Array.from({ length: n }, (_, e) => [s(e * PAS), an(e * PAS), e]).sort((p, q) => p[0] - q[0]), t = Math.ceil(n / TRANCHES), r = [];
    for (let i = 0; i < n; i += t) r.push(...id.slice(i, i + t).sort((p, q) => p[1] - q[1])); return Uint32Array.from(r, e => e[2]);
  });
  return {
    groupe, mat, apparier, nuit,
    /** Compose l'image : f = 0 figure a, 1 figure b. ua, ub : avance de chacune dans son chapitre ; ra, rb : rotation propre. */
    poser(a, b, places, f, temps, ua, ub, ra = 0, rb = 0, ampleur = 1) {
      lire(a, A.t, temps, ua); const mele = f > .0005 && b; if (mele) lire(b, B.t, temps, ub);
      const seul = f >= .9995, X = seul ? B.t : A.t, Y = B.t; let p0 = 0, p1 = 0; const [l0, l1] = lots, [L0, T0, Q0, C0] = l0.at.map(x => x.array), [L1, T1, Q1, C1] = l1.at.map(x => x.array);
      const ca = Math.cos(seul ? rb : ra), sa = Math.sin(seul ? rb : ra), cb = Math.cos(rb), sb = Math.sin(rb), ha = Math.sin((seul ? rb : ra) / 2), wa = Math.cos((seul ? rb : ra) / 2), hb = Math.sin(rb / 2), wb = Math.cos(rb / 2);
      const pa = places[seul ? 1 : 0], pb = places[1];
      for (let r = 0; r < n; r++) {
        const o = pa[r] * PAS; let x = X[o] * ca + X[o + 2] * sa, y = X[o + 1], z = X[o + 2] * ca - X[o] * sa, hx = X[o + 3], hy = X[o + 4], hz = X[o + 5], ry = X[o + 6];
        let qx = wa * X[o + 7] + ha * X[o + 9], qy = wa * X[o + 8] + ha * X[o + 10], qz = wa * X[o + 9] - ha * X[o + 7], qw = wa * X[o + 10] - ha * X[o + 8], cr = X[o + 11], cg = X[o + 12], cc = X[o + 13], ec = X[o + 14];
        if (mele && !seul) {
          const w = pb[r] * PAS, c = r * 8, av = r / n, k = doux(clamp(f * 2.3 - av * 1.12 - (car[c] * .5 + .5) * .18));
          if (k > 0) {
            const X2 = Y[w] * cb + Y[w + 2] * sb, Y2 = Y[w + 1], Z2 = Y[w + 2] * cb - Y[w] * sb, bosse = Math.sin(k * Math.PI), d = bosse * (4 + Math.hypot(X2 - x, Y2 - y, Z2 - z) * .2) * ampleur, g = av * 21;      // les voisins prennent la même route : le flux se lit comme un ruban
            x += (X2 - x) * k + (Math.sin(g) * .9 + car[c + 1] * .32) * d; y += (Y2 - y) * k + (Math.sin(g * .7 + 1) * .6 + car[c + 2] * .32 + .2) * d; z += (Z2 - z) * k + (Math.cos(g) * .9 + car[c + 3] * .32) * d;
            let bx = wb * Y[w + 7] + hb * Y[w + 9], by = wb * Y[w + 8] + hb * Y[w + 10], bz = wb * Y[w + 9] - hb * Y[w + 7], bw = wb * Y[w + 10] - hb * Y[w + 8]; if (qx * bx + qy * by + qz * bz + qw * bw < 0) { bx = -bx; by = -by; bz = -bz; bw = -bw; }
            qx += (bx - qx) * k; qy += (by - qy) * k; qz += (bz - qz) * k; qw += (bw - qw) * k;
            const cul = bosse * .7; qx += car[c + 4] * cul; qy += car[c + 5] * cul; qz += car[c + 6] * cul; const l = 1 / (Math.hypot(qx, qy, qz, qw) || 1); qx *= l; qy *= l; qz *= l; qw *= l;
            hx += (Y[w + 3] - hx) * k; hy += (Y[w + 4] - hy) * k; hz += (Y[w + 5] - hz) * k; ry += (Y[w + 6] - ry) * k; const m = 1 - bosse * .22; hx *= m; hy *= m; hz *= m; ry *= m;
            cr += (Y[w + 11] - cr) * k; cg += (Y[w + 12] - cg) * k; cc += (Y[w + 13] - cc) * k; ec += (Y[w + 14] - ec) * k;
          }
        }
        const t = Math.min(hx, hy, hz); if (t < .02) continue; if (ry > t) ry = t;
        const fin = ry > 1.05 && p1 < l1.max, e = (fin ? p1++ : p0++) * 4, L = fin ? L1 : L0, T = fin ? T1 : T0, Q = fin ? Q1 : Q0, C = fin ? C1 : C0;
        L[e] = x; L[e + 1] = y; L[e + 2] = z; L[e + 3] = ry; T[e] = hx; T[e + 1] = hy; T[e + 2] = hz; T[e + 3] = ec > 1 ? 1 : 0; Q[e] = qx; Q[e + 1] = qy; Q[e + 2] = qz; Q[e + 3] = qw; C[e] = cr; C[e + 1] = cg; C[e + 2] = cc; C[e + 3] = ec > 1 ? ec - 2 : ec;
      }
      lots.forEach((l, i) => { l.g.instanceCount = i ? p1 : p0; for (const x of l.at) { x.clearUpdateRanges(); x.addUpdateRange(0, l.g.instanceCount * 4); x.needsUpdate = true; } });
    },
  };
}
