// Décors : un tableau peint par la carte graphique derrière chaque chapitre. On passe de l'un à l'autre à travers un diaphragme d'acier.
// Repère : p = position à l'écran, y de -.5 à .5, x au même pas. O = centre de l'objet, rayon approché en z. A = angle en radians.
const COMMUN = `#version 300 es
precision highp float; precision highp int; out vec4 sortie;
uniform vec2 R, S; uniform vec3 O; uniform float t, u, A, J, lum, m, cote; const float PI = 3.14159265;
float h1(float n){ return fract(sin(n * 127.1) * 43758.5453); }
float h2(vec2 q){ vec3 a = fract(vec3(q.xyx) * .1031); a += dot(a, a.yzx + 33.33); return fract((a.x + a.y) * a.z); }
float n1(float x){ float i = floor(x), f = x - i; f = f * f * (3. - 2. * f); return mix(h1(i), h1(i + 1.), f); }
float n2(vec2 q){ vec2 i = floor(q), f = q - i; f = f * f * (3. - 2. * f); return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x), mix(h2(i + vec2(0, 1)), h2(i + 1.), f.x), f.y); }
float fbm(vec2 q){ float a = .5, s = 0.; for (int i = 0; i < 5; i++) { s += a * n2(q); q = mat2(1.6, 1.2, -1.2, 1.6) * q + 7.3; a *= .5; } return s; }
mat2 rot(float a){ float c = cos(a), s = sin(a); return mat2(c, -s, s, c); }
float sat(float x){ return clamp(x, 0., 1.); }
/* ombre portée de l'objet sur le décor */
float ombre(vec2 p, float f){ vec2 q = (p - O.xy - vec2(.05, -.07)) / max(O.z, .05); return 1. - f * exp(-dot(q, q) * 1.1); }
/* cadre : les bords s'éteignent, comme sous une lampe */
float cadre(vec2 p, vec2 c, float r){ vec2 q = p - c; q.x *= .72; return exp(-dot(q, q) / (r * r)); }
vec3 decor(vec2 p);

/* diaphragme : huit lames d'acier qui se recouvrent dans une couronne. rgb = métal, a = 1 sur le métal ; ouv < 0 dans l'ouverture, bord < 0 dans la couronne */
vec4 iris(vec2 q, float ray, float px, out float ouv, out float bord){
  float ep = .020 + .165 * ray / (1. + ray), B = ray * mix(1.5, 1.9, m), r = length(q); bord = r - ray - ep; ouv = -1e3; if (bord > 2. * px) return vec4(0);
  q *= rot(-.95 * (1. - m)); float d[8]; for (int i = 0; i < 8; i++) { float a = float(i) * PI / 4.; d[i] = length(q + vec2(cos(a), sin(a)) * (B - ray)) - B; ouv = max(ouv, d[i]); }
  if (ouv < -2. * px) return vec4(0);
  int k = 0; float av = -1.; for (int i = 0; i < 8; i++) { int j = (i + 7) % 8; if (d[i] > -1.5 * px && d[j] <= -1.5 * px) { k = i; av = d[j]; } }          // la lame du dessus : celle qui couvre ici sans que la précédente la couvre
  float a = float(k) * PI / 4. + .95 * (1. - m), e = max(d[k], 0.), fin = max(ep * .10, 1.5 * px), lum1 = .5 + .5 * cos(a - 2.2 + S.x * .5);
  vec2 c = q + vec2(cos(float(k) * PI / 4.), sin(float(k) * PI / 4.)) * (B - ray); float strie = n1(length(c) * 900. + a * 9.) * .5 + n1(length(c) * 2600.) * .5;
  float voile = pow(.5 + .5 * cos(2. * (atan(q.y, q.x) - a) - .9 + S.x), 2.);                                                               // reflet qui file le long de la lame
  vec3 satin = vec3(.72, .79, .90) * (.075 + .34 * lum1 * lum1 + .30 * voile * (.25 + lum1) + .09 * strie * (.3 + lum1)), poli = vec3(.88, .93, 1.) * (.05 + 1.05 * pow(.5 + .5 * cos(a - 1.1 - S.x * .5), 4.));
  satin *= mix(.38, 1., sat(-av / (ep * .55)));                                                                                             // ombre de la lame voisine
  vec3 l = mix(poli, satin, smoothstep(fin - px, fin + px, e)) * mix(.12, 1., smoothstep(-.6 * px, 1.4 * px, d[k])) * mix(.35, 1., smoothstep(0., 1.8 * px, -av));
  float g = -bord / ep, w = px / ep, b = atan(q.y, q.x) + .95 * (1. - m); vec3 cour = vec3(.74, .80, .90) * (.05 + .36 * pow(abs(cos(b - 2.25 + S.x * .4)), 5.) + .16 * pow(abs(cos(b - .75)), 9.));
  l *= mix(.35, 1., smoothstep(.20, .42, g)); l = mix(cour, l, smoothstep(.20 - w, .20 + w, g)); l = mix(vec3(.9, .95, 1.) * (.06 + .95 * pow(.5 + .5 * cos(b - 2.1 + S.x * .5), 5.)), l, smoothstep(.05 - w, .05 + w, g));
  return vec4(pow(l, vec3(1. / 1.35)), smoothstep(-px, px, ouv) * smoothstep(px, -px, bord));
}
void main(){
  vec2 p = (gl_FragCoord.xy - .5 * R) / R.y; float px = 1. / R.y, al = 1.; vec4 fer = vec4(0); float ouv = -1., bord = -1., ray = 1.;
  if (m < 1.) { ray = cote * (m * m * .78 + m * .22); fer = iris(p - O.xy, ray, px, ouv, bord); }
  vec3 c = vec3(0);
  if (bord < px && fer.a < .999) { c = decor(p) * lum; c = 1. - exp(-c); c = pow(c, vec3(1. / 2.2)); c = mix(c, c * c * (3. - 2. * c), .62); }
  if (m < 1.) {
    float ep = .020 + .165 * ray / (1. + ray), n = smoothstep(0., .05, m); vec2 q = p - O.xy;
    float porte = -ouv + dot(q, vec2(.55, -.75)) / ray * ep * .55;                                 // l'ombre de l'acier, plus longue du côté de la lampe
    c *= mix(vec3(1), mix(mix(vec3(.30), vec3(.46, .50, .57), sat(c.g * 1.6 - .5)), vec3(1), smoothstep(-.1 * ep, ep * 1.5, porte)), n); c = mix(c, fer.rgb, fer.a); al = smoothstep(px, -px, bord);
    float d = max(length(q - vec2(.10, -.16) * ep) - ray - ep, 0.); float o = (.48 * exp(-d / (ep * .55)) + .15 * exp(-d / (ep * 2.4))) * n; c *= al * n; al = al * n; al += (1. - al) * o;
  }
  float g = h2(gl_FragCoord.xy + fract(t) * 61.) + h2(gl_FragCoord.yx + 17. + fract(t) * 43.) - 1.;         // grain très fin : aucun dégradé ne fait de marches
  sortie = vec4(max(c + g * .012 * al, 0.), al);
}
`;

/* une table d'exposition sous une lampe : mur en fond perdu, horizon fondu, reflet du mur dans la table */
const VITRINE = `
vec3 vitrine(vec2 p, vec3 mur, vec3 lampe, vec2 foyer){
  float hz = -.20 + S.y * .006, y = p.y - hz, sol = smoothstep(.022, -.022, y); vec2 f = foyer + vec2(u * .16 + S.x * .07, S.y * .03), d = (p - f) * vec2(.86, 1.10); float r2 = dot(d, d);
  vec3 c = mur * (.018 + .92 * exp(-r2 * 7.) + .20 * exp(-r2 * 1.9)) + lampe * exp(-r2 * 20.) * .055; c *= mix(.62, 1., smoothstep(.0, .24, y));                           // le mur s'assombrit vers le pied
  float prof = sat(-y / .30), mir = hz - y * 1.25; vec2 dr = (vec2(p.x, mir) - f) * vec2(.95, .80); float refl = exp(-dot(dr, dr) * 6.5) * mix(.75, .25, prof);
  vec2 dt = vec2(p.x - f.x * .5 - O.x * .5, (y + .10) * 3.3); float nappe = exp(-dot(dt, dt) * 4.6), fil = .93 + .14 * n2(vec2(p.x * 3., y * 420. / (.35 + prof)));
  vec3 s = mur * (.016 + .62 * nappe * fil + .50 * refl) + lampe * (nappe * nappe * .030 + .006 * nappe);
  vec2 pied = (p - vec2(O.x + .02, max(O.y - O.z * .92, -.40))) / max(O.z, .05) * vec2(1., 4.6); s *= 1. - .82 * exp(-dot(pied, pied) * 1.1);                                // contact de l'objet
  c = mix(c * ombre(p, .30), s, sol); c += (mur * .5 + lampe * .012) * exp(-pow((y + .012) * 95., 2.)) * exp(-d.x * d.x * 5.) * .32;                                       // arête de la table
  return c; }`;

const TABLEAUX = {
  /* émail translucide sur guilloché ondé : les rayons partent de l'objet, la lampe tourne avec le défilement */
  email: `vec3 decor(vec2 p){
    vec2 q = p - O.xy; float r = length(q), a = atan(q.y, q.x); const float N = 192., K = 22.; float on = K * log(r + .12), ph = N * a + 3.1 * sin(on);
    float pente = 3.1 * K * cos(on) * smoothstep(.05, .24, r) * r / (r + .12) / N, dir = a + atan(pente * .80), net = smoothstep(1.6, 4.5, 6.283 * r / N * R.y) * smoothstep(.02, .10, r);           // dir : orientation locale du trait gravé
    float an = 2.2 + u * 1.2 + S.x * .6, cr = cos(ph), si = sin(ph), b = dir - an; float creux = mix(.5, .5 + .5 * si, net), pan = clamp(cr * 1.7, -1., 1.) * net * sin(b), b0 = a - an;                       // chaque trait a un pan au jour, un pan à l'ombre
    float eventail = .50 * pow(abs(cos(b)), 6.) + .56 * pow(abs(cos(b0)), 4.) + .30 * pow(abs(cos(b - 1.75)), 12.) + .22 * pow(abs(cos(b0 - 1.75)), 10.);                                                                                         // et l'ensemble s'ouvre en éventail
    vec2 W = (p - vec2(-.10 + u * .34 + S.x * .12, .17 + S.y * .08)) * vec2(.74, 1.); float lampe = exp(-dot(W, W) * 2.7);
    float l = sat(.12 + .50 * eventail + (.10 + .26 * eventail) * pan + .17 * creux); vec3 c = mix(vec3(.0018, .009, .066), vec3(.026, .115, .84), l * l * (.6 + .6 * l)) * (.09 + 1.75 * lampe);
    c += vec3(.12, .30, .95) * pow(sat(eventail * .72 + pan * .30 - .05), 4.) * lampe * (.35 + .65 * creux) * .62;
    vec2 v = rot(-.38) * (p - vec2(-.30 + u * .55 + S.x * .2, .32)); c += vec3(.20, .34, .70) * smoothstep(.30, .0, abs(v.x)) * smoothstep(.80, .0, abs(v.y)) * .07;      // la fenêtre dans l'émail poli
    return c * ombre(p, .76); }`,

  /* porcelaine : studio clair, courbes de niveau gravées, lumière de fenêtre */
  porcelaine: `float relief(vec2 q){ return n2(q * 1.25 + 4.) * .62 + n2(rot(.6) * q * 2.3 + 11.) * .26; }
  vec3 decor(vec2 p){
    vec2 q = p + vec2(u * .10, u * -.06); float e = .004, h = relief(q); vec2 g = vec2(relief(q + vec2(e, 0)) - h, relief(q + vec2(0, e)) - h) / e; float K = 21., gl = max(length(g) * K, .6);
    float d = (fract(h * K) - .5) / gl, w = .0011 + .4 / R.y, creux = smoothstep(w * 1.8, 0., abs(d)), cote2 = dot(g, vec2(-.6, .8)) / max(length(g), 1e-3), lisere = smoothstep(w * 2., 0., abs(d - w * 1.9 * sign(cote2 + 1e-4)));
    vec2 f = rot(.30) * (p - vec2(-.10 + u * .24 + S.x * .08, .10 + S.y * .04)); f.x += f.y * .25; float bat = .055;                                 // la fenêtre : deux battants très adoucis
    float fen = smoothstep(.58, .34, abs(f.x)) * smoothstep(.46, .22, abs(f.y)) * (1. - .20 * smoothstep(bat, 0., abs(f.x + .02)));
    vec3 c = mix(vec3(.815, .880, .985), vec3(1.88, 1.93, 2.00), fen); c *= 1. + .16 * dot(g, vec2(-.5, .6));
    c *= 1. - creux * (.13 + .10 * fen); c *= 1. + lisere * .16 * abs(cote2); vec2 o = (p - O.xy - vec2(.07, -.09)) / max(O.z, .05); c *= mix(vec3(1), vec3(.55, .60, .70), .62 * exp(-dot(o, o) * .95)); return c; }`,

  /* maille milanaise : fils d'acier tressés, vus de près, flous au loin */
  maille: `vec3 fil(vec2 q){                                                                  // xy = pente du fil, z = hauteur
    float i = floor(q.x), s = mod(i, 2.) * 2. - 1., x = q.x - i - .5, y = q.y * 1.75 + s * x * 1.15, f = fract(y) - .5, bout = smoothstep(.30, .5, abs(x)); float h = sqrt(max(1. - f * f * 4.2, 0.)) * (1. - .75 * bout * bout);
    return vec3(sign(x) * bout * .9 + s * f * .8, f * 2., h); }
  vec3 decor(vec2 p){
    vec2 z = rot(-.30) * (p - vec2(.05, .0)); float k = 1. / (1. + .62 * z.y - .20 * z.x), flou = min(abs(k - 1.02) * .60, .36) + .02; vec2 q = z * k * 31. + vec2(u * 1.8, u * -3.8); vec3 c = vec3(0); float a0 = fract(52.98 * fract(dot(gl_FragCoord.xy, vec2(.0671, .00584)))) * 6.283;
    vec2 L = normalize(vec2(-.55 + S.x * .4, .8 + S.y * .3)); float l = 0., sp = 0.; const int E = 8;
    for (int i = 0; i < E; i++) { float r = sqrt((float(i) + .5) / float(E)), a = a0 + float(i) * 2.4; vec3 f = fil(q + vec2(cos(a), sin(a)) * r * (flou + 19. / R.y * k)); float dr = dot(f.xy, L); l += f.z * (.34 + .50 * dr); sp += pow(sat(dr * .72 + f.z * .55), 9.) * f.z; }
    l /= float(E); sp /= float(E); float g = z.x * .9 + z.y * .6 - u * .9 - S.x * .4; float nappe = exp(-pow(g - .05, 2.) * 5.5) + .25 * exp(-pow(g + .85, 2.) * 9.);
    c = vec3(.19, .275, .43) * sat(l) * (.16 + 1.25 * nappe) + vec3(.58, .74, 1.) * sp * (.05 + .95 * nappe) * 1.5; return c * (.10 + 1.0 * cadre(p, vec2(.08, .10), .72)) * ombre(p, .70); }`,

  /* moletage : pointes de diamant sur un gros barreau, lumière rasante */
  moletage: `vec3 decor(vec2 p){
    vec2 z = rot(.20) * (p - vec2(0., .02)); float Ray = .74, s = clamp(z.y / Ray, -.999, .999), th = asin(s), c0 = sqrt(1. - s * s); vec2 q = vec2(z.x + u * .05, (th + u * .30) * Ray) * 11.; vec2 d = vec2(q.x + q.y * .66, q.x - q.y * .66); vec2 i = floor(d), f = d - i - .5, a = abs(f);
    float w = .012 + 11. / R.y / c0 * .9, m0 = max(a.x, a.y), x = smoothstep(-w * 1.5, w * 1.5, a.x - a.y); vec2 face = vec2(sign(f.x) * x, sign(f.y) * (1. - x)); vec2 n = vec2(face.x + face.y, (face.x - face.y) * .66);           // quatre pans par pointe
    float plat = smoothstep(.085 + w, .085 - w, m0), fond = smoothstep(.462 - w, .462 + w, m0); vec2 L = normalize(vec2(-.80 + S.x * .4, .62 + S.y * .3)); float dr = dot(n, L) * (1. - plat);
    float strie = .84 + .32 * n1((f.x + f.y) * 60. + h2(i) * 40.), tour = exp(-pow(th - .34 - S.y * .12, 2.) * 5.5) + .10; float l = mix(.10 + .95 * pow(sat(dr * .72 + .22), 1.7) * strie, .55, plat); l = mix(l, .015, fond);
    float arete = smoothstep(w * 2.2, 0., abs(a.x - a.y)) * (1. - fond) * (1. - plat) * sat(.4 + n.y);
    float g = z.x - .02 - u * .7 - S.x * .3; float nappe = tour * (.14 + .95 * exp(-g * g * 2.4)); vec3 c = mix(vec3(.115, .165, .255), vec3(.47, .58, .74), sat(l * 1.05)) * l * nappe * .50 + vec3(.6, .7, .85) * arete * nappe * .10;
    return c * ombre(p, .72); }`,

  /* sillons : laiton tourné autour de l'objet, reflets en papillon */
  sillons: `vec3 decor(vec2 p){
    vec2 q = p - O.xy; float r = length(q), a = atan(q.y, q.x), pas = 15., i = floor(r * pas), f = r * pas - i, id = h1(i + 3.), w = pas / R.y; float b = a - A - S.x * .5 - u * .9 + (id - .5) * .16;
    float fin = n1(r * 520.) * .5 + n1(r * 210. + 7.) * .3 + n1(r * 1100.) * .2; fin = mix(.5, fin, .85); float bombe = (f - .5) * 2.;                       // chaque gorge est un peu bombée
    float l = pow(abs(cos(b - 2.2)), 9.) * .95 + .42 * pow(abs(cos(b - .95)), 22.) + .16 * pow(abs(cos(b - 3.0)), 4.) + .035; l *= .50 + 1.0 * fin; l *= 1. + .30 * bombe * cos(b - 2.2);
    float gorge = smoothstep(.055 + w, .0, min(f, 1. - f)), lis = smoothstep(.05 + w, .0, abs(f - .10)) ; l = l * (1. - .82 * gorge) + lis * .22 * pow(.5 + .5 * cos(a - 2.2 - S.x), 3.);
    vec3 c = mix(vec3(.30, .092, .018), vec3(1.02, .585, .235), sat(l * 1.15)) * l; return c * (.045 + .47 * exp(-r * r * 2.1)) * (.45 + .75 * cadre(p, vec2(-.05 + u * .2, .20), .75)) * ombre(p, .76); }`,

  /* denture : roues hors d'échelle, engrenées, en trois étages */
  denture: `float roue(vec2 q, float N, float M, float th, float bras, float ajour){
    float Rp = N * M * .5, r = length(q), a = atan(q.y, q.x) - th, pas = 2. * PI / N, x = abs(mod(a + pas * .5, pas) - pas * .5) * min(r, Rp * 1.1), y = r - Rp;
    float d = min(y + M * 1.12, max((x - PI * .235 * M + y * .40) * .93, y - M * .86)); if (bras < 1.) return d;
    float b = 2. * PI / bras, lat = r * sin(min(abs(mod(a, b) - b * .5), 1.5)), hub = Rp * .26, jante = Rp - M * 2.9, mi = (hub + jante) * .5; float v = max(abs(r - mi) - (jante - hub) * .5, ajour - lat); return max(d, -v); }
  vec3 acier(vec2 q, float d, float dl, float ton, float ang){
    float r = length(q), a = atan(q.y, q.x), px = 1. / R.y, l = .13 + .62 * pow(abs(cos(a - ang)), 7.) + .22 * pow(abs(cos(a - ang + 1.15)), 16.); l *= .72 + .56 * (n1(r * 430.) * .6 + n1(r * 1100.) * .4);
    vec3 c = mix(vec3(.018, .062, .092), vec3(.13, .30, .39), sat(l)) * l * ton; float ch = smoothstep(-.0075 - px, -.0075 + px, d); return mix(c, vec3(.36, .60, .72) * (.03 + .85 * pow(sat(dl * .5 + .5), 5.)) * ton, ch); }
  vec3 decor(vec2 p){
    const float M = .046; float px = 1. / R.y, T = A * .5 + u * .55; vec2 L = normalize(vec2(-.62 + S.x * .3, .78)) * .004, dec = vec2(.030, -.042); vec2 pl = p + S * .006;
    vec2 c1 = vec2(-.66, .36), c2 = c1 + (44. + 30.) * M * .5 * vec2(cos(-.36), sin(-.36)), c3 = vec2(.60, .54), c0 = vec2(-.52, -.66); float N1 = 44., N2 = 30., phi = -.36, t1 = T * .6, t2 = phi + PI - (PI - N1 * (phi - t1)) / N2;
    float ang = 2.2 + S.x * .4 + u * .7; vec3 c = vec3(.006, .018, .026) * (1. + 1.4 * cadre(p, vec2(.1, .1), .6));
    vec2 q = pl * .985 - c0; float d = roue(q, 40., M * .82, -T * .8, 6., .040); float s1 = roue(p - dec * 1.4 - c1, N1, M, t1, 5., .062), s2 = roue(p - dec * 1.4 - c2, N2, M, t2, 0., 0.);
    vec3 a = acier(q, d, (roue(q + L, 40., M * .82, -T * .8, 6., .040) - d) / .004, .34, ang + .5); c = mix(c * mix(.4, 1., smoothstep(-.02, .06, roue(q - dec, 40., M * .82, -T * .8, 6., .040))), a, smoothstep(px, -px, d)); c *= mix(.16, 1., smoothstep(-.045, .045, min(s1, s2)));
    float d1 = roue(p - c1, N1, M, t1, 5., .062), d2 = roue(p - c2, N2, M, t2, 0., 0.); vec2 q3 = p * 1.015 + S * .008 - c3; float o3 = roue(q3 - dec, 26., M * 1.25, T * 1.1, 0., 0.), o = mix(.20, 1., smoothstep(-.035, .045, o3));
    c = mix(c, acier(p - c1, d1, (roue(p + L - c1, N1, M, t1, 5., .062) - d1) / .004, .95, ang), smoothstep(px, -px, d1)); c = mix(c, acier(p - c2, d2, (roue(p + L - c2, N2, M, t2, 0., 0.) - d2) / .004, .85, ang - .55), smoothstep(px, -px, d2)); c *= o;
    float d3 = roue(q3, 26., M * 1.25, T * 1.1, 0., 0.); c = mix(c, acier(q3, d3, (roue(q3 + L, 26., M * 1.25, T * 1.1, 0., 0.) - d3) / .004, 1.05, ang + .3), smoothstep(px, -px, d3));
    return c * (.12 + 1.05 * cadre(p, vec2(-.02 + u * .2 + S.x * .1, .14), .62)) * ombre(p, .74) * 1.25; }`,

  /* nuée : mer de nuages au crépuscule, vue d'altitude */
  nuee: `vec3 decor(vec2 p){
    float hz = .02 - u * .05 + S.y * .006, y = p.y - hz; vec2 so = p - vec2(.06 + S.x * .02, hz + .03); float feu = exp(-dot(so * vec2(.85, 2.6), so * vec2(.85, 2.6)) * 4.);
    vec3 c = mix(vec3(.13, .19, .43), vec3(.006, .024, .112), pow(sat(y / .50), .55)) + vec3(.62, .31, .24) * feu * .34; float ci = fbm(vec2(p.x * 1.0 + t * .003, p.y * 5.) + 2.); c = mix(c, vec3(.25, .24, .44), smoothstep(.42, .85, ci) * .32 * sat(1. - y * 1.7));
    vec2 L = normalize(vec2(-.72 + S.x * .2, .70));
    for (int i = 0; i < 5; i++) { float f = float(i), k = f / 4., e = mix(.060, .250, k * k * .4 + k * .6), base = hz + mix(-.015, -.40, pow(k, .9)); vec2 g = p / e, dr = vec2(t * .006 + u * (.35 + .25 * k) + S.x * .05 + f * 17.3, f * 5.);        // cinq bancs, du lointain au premier plan
      vec2 w = (g + dr) * 1.15; vec2 tr = vec2(fbm(w * 1.3), fbm(w * 1.3 + 31.)) - .48; float x = g.x + dr.x + tr.x * .75, yy = (p.y - base) / e + tr.y * .95, i0 = floor(x), som = 0.; vec2 no = vec2(0);                          // des bouffées rondes, fondues entre elles
      for (int j = -2; j <= 2; j++) { float id = i0 + float(j), a = h1(id + f * 41.), b = h1(id * 1.7 + 9. + f * 13.), r = .62 + .75 * b; vec2 d = vec2(x - id - .5 - (a - .5) * .8, yy - (n1(id * .31 + f * 7.) - .5) * 1.5 - .25 * b) / r; float q = exp((1. - dot(d, d)) * 3.2); som += q; no += d * q; }
      no /= som; float H = log(som) / 3.2, pied = sat(-yy * .42 + .10), v = max(smoothstep(-.05, .62, H), smoothstep(.0, .55, pied)), jour = sat(.46 + .50 * dot(no, L) + (tr.y - tr.x) * .55); jour *= mix(1., .38, pied);
      vec3 cl = mix(vec3(.014, .034, .125), vec3(.21, .285, .56), jour * jour * (1.6 - .6 * jour)); cl += vec3(.66, .29, .22) * pow(jour, 3.) * (.04 + .50 * exp(-pow(p.x - .06, 2.) * 3.)) * mix(1., .55, k);
      cl = mix(cl, vec3(.13, .18, .40) + vec3(.30, .14, .11) * feu, (1. - k) * .55); cl *= mix(1., .62, k); c = mix(c, cl, v * .97); }
    return c * mix(1., .62, smoothstep(.3, 1., length(p * vec2(.7, 1.)))) * ombre(p, .30) * .98; }`,

  /* velours : cobalt uni, cyclo de studio, une nappe de lumière */
  velours: `vec3 decor(vec2 p){
    float pli = -.21 + .035 * p.x * p.x, mur = smoothstep(-.13, .13, p.y - pli); vec2 q = rot(.42) * (p - vec2(-.16 + u * .30 + S.x * .10, .19 + S.y * .06)); float nappe = smoothstep(.40, .0, abs(q.y)) * exp(-q.x * q.x * 1.5), large = exp(-dot(q, q) * 1.5);      // le cyclo : un mur, un congé, un sol
    vec2 s = (p - vec2(-.02 + u * .22 + S.x * .06, -.44)) * vec2(.85, 3.1); float sol = exp(-dot(s, s) * 1.7), l = mix(.05 + .40 * sol, .045 + .36 * large + .44 * nappe, mur);
    vec3 c = mix(vec3(.0025, .010, .070), vec3(.024, .098, .74), sat(l * 1.12)) * (.16 + 1.18 * l); c += vec3(.04, .09, .26) * nappe * nappe * mur * .30; return c * (1. + (n2(p * 420.) - .5) * .05) * ombre(p, .42); }`,

  /* graphite : la même nappe sur de très larges côtes */
  graphite: `vec3 decor(vec2 p){
    vec2 z = rot(-.96) * (p + vec2(u * .07, 0)); float s = z.x / .30 + .15, i = floor(s), f = s - i, x = f * 2. - 1.; float g = .5 + .5 * cos(x * 1.35 - .95 + z.y * .8 + u * 1.1 + S.x * .7), strie = n2(vec2(f * 60., z.y * 5.) + i * 7.) * .5 + n2(vec2(f * 210., z.y * 9.)) * .5;
    float l = .27 + .30 * pow(g, 2.); l *= .91 + .18 * strie; float w = 4. / R.y; l *= mix(.62, 1., smoothstep(0., .07 + w, f)); l += .07 * smoothstep(.965 - w, .985, f) * smoothstep(1., .99, f);
    return mix(vec3(.095, .112, .148), vec3(.40, .435, .49), sat(l)) * l * (.09 + 1.45 * cadre(p, vec2(-.10 + u * .25 + S.x * .1, .18 + S.y * .05), .56)) * ombre(p, .50); }`,

  /* terre : terre cuite brûlée, enduit mat */
  terre: `vec3 decor(vec2 p){
    float pli = -.21 + .035 * p.x * p.x, mur = smoothstep(-.13, .13, p.y - pli); vec2 q = rot(-.36) * (p - vec2(.02 + u * .30 + S.x * .10, .19 + S.y * .06)); float nappe = smoothstep(.42, .0, abs(q.y)) * exp(-q.x * q.x * 1.5), large = exp(-dot(q, q) * 1.5);
    vec2 z = rot(.5) * p * vec2(2.2, 5.) + 3.; float e = .05, r0 = fbm(z), r1 = fbm(z + vec2(-e, e)); vec2 s = (p - vec2(.02 + u * .22 + S.x * .06, -.44)) * vec2(.85, 3.1); float l = mix(.04 + .34 * exp(-dot(s, s) * 1.7), .035 + .28 * large + .44 * nappe, mur);
    l *= 1. + (r0 - r1) * .85 + (r0 - .5) * .30 + (n2(p * 380.) - .5) * .07; vec3 c = mix(vec3(.026, .0050, .0032), vec3(.43, .088, .034), sat(l * 1.12)) * (.17 + 1.15 * l); c += vec3(.24, .08, .035) * nappe * nappe * mur * .14; return c * ombre(p, .42); }`,

  /* au coeur d'un rubis : facettes et lumière qui traverse */
  rubis: `vec3 decor(vec2 p){
    vec2 z = rot(.3 + u * .10) * (p * 1.5 + vec2(.10 + S.x * .02, .04 + u * .05 + S.y * .02)); float l = 0., e = 0., id = 1., k = 1.;
    for (int i = 0; i < 6; i++) { float f = float(i), a = .55 + f * 2.17 + u * .03; vec2 n = vec2(cos(a), sin(a)); float d = dot(z, n) - .07 - .05 * sin(f * 2.4); id += step(d, 0.) * exp2(f); z -= 2. * min(d, 0.) * n; z = z * 1.10 - vec2(.10, .055); k *= 1.10; e = max(e, exp(-abs(d) * k * 90.) * (1. - f * .12)); l += .5 + .5 * sin(dot(z, vec2(3.1, 2.2)) + f * 1.3 + t * .05 + S.x * .5); }
    float g = h1(id * 1.37); l = pow(sat(l / 6. * .72 + (g - .5) * .50 + .03), 2.5); vec3 c = mix(vec3(.030, .0004, .007), vec3(.72, .008, .060), l); c += vec3(1., .10, .18) * pow(l, 4.) * .5; c += vec3(1., .14, .24) * e * l * .50; return c * (.10 + 1.30 * cadre(p, vec2(-.10 + u * .2, .16), .66)) * ombre(p, .50); }`,

  vitrine1: VITRINE + `vec3 decor(vec2 p){ return vitrine(p, vec3(.010, .150, .092), vec3(.62, 1., .80), vec2(-.02, .15)); }`,
  vitrine2: VITRINE + `vec3 decor(vec2 p){ return vitrine(p, vec3(.300, .125, .026), vec3(1., .70, .36), vec2(.08, .14)); }`,
  vitrine3: VITRINE + `vec3 decor(vec2 p){ return vitrine(p, vec3(.013, .058, .255), vec3(.50, .70, 1.), vec2(-.08, .17)); }`,

  /* aube : la porte est ouverte, la lumière déborde */
  aube: `vec3 decor(vec2 p){
    vec2 q = p - O.xy; float r = length(q), R0 = max(O.z, .05), x = r / R0, ouvre = .94 + .14 * u, dh = max(x - ouvre, 0.); vec2 d = q / max(r, 1e-3); vec3 c = mix(vec3(.56, .76, 1.08), vec3(.92, 1.08, 1.30), exp(-r * r * 1.8)) * (1. + .16 * p.y);
    float rais = n2(d * 4. + vec2(t * .03, S.x * .4)) * .6 + n2(d * 11. - t * .02) * .4, br = fbm(vec2(p.x * 1.1 + t * .008 + u * .1, p.y * 3.6 - 2.)), br2 = fbm(vec2(p.x * 1.7 - t * .006 + 5., p.y * 6. + br));
    c = mix(c, vec3(1.28, 1.34, 1.46), .70 * smoothstep(.34, .74, br) * sat(.72 - p.y * 1.3)); c *= 1. - .10 * smoothstep(.40, .75, br2) * sat(.5 - p.y);
    c = mix(c, vec3(1.95, 1.50, 1.14), exp(-dh * (1.25 - .5 * (rais - .5))) * (.70 + .22 * rais));                                                                       // la lumière déborde, chaude, en rais à peine sensibles
    return mix(c, vec3(4.4, 3.9, 3.3), exp(-1.7 * pow(max(x / ouvre - .30, 0.), 1.6))); }`,
};
const SOMMET = `#version 300 es
void main(){ gl_Position = vec4(vec2(gl_VertexID == 1 ? 3 : -1, gl_VertexID == 2 ? 3 : -1), 0, 1); }`;
export function decors(cv, noms) {
  const g = cv.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false, powerPreference: 'high-performance' }); if (!g) throw new Error('WebGL2 indisponible');
  const sh = (type, src) => { const s = g.createShader(type); g.shaderSource(s, src); g.compileShader(s); return s; }, som = sh(g.VERTEX_SHADER, SOMMET), progs = {};
  for (const n of new Set(noms)) { const p = g.createProgram(), f = sh(g.FRAGMENT_SHADER, COMMUN + TABLEAUX[n]); g.attachShader(p, som); g.attachShader(p, f); g.linkProgram(p); progs[n] = { p, f, u: null }; }   // compilés de front, vérifiés au premier usage
  g.bindVertexArray(g.createVertexArray()); g.enable(g.BLEND); g.blendFunc(g.ONE, g.ONE_MINUS_SRC_ALPHA);
  const actif = n => { const q = progs[n]; if (!q.u) { if (!g.getProgramParameter(q.p, g.LINK_STATUS)) throw new Error('décor ' + n + ' : ' + g.getShaderInfoLog(q.f)); q.u = Object.fromEntries(['R', 'S', 'O', 't', 'u', 'A', 'J', 'lum', 'm', 'cote'].map(k => [k, g.getUniformLocation(q.p, k)])); } g.useProgram(q.p); return q.u; };
  const peindre = (n, e, o) => { const q = actif(n); g.uniform2f(q.R, cv.width, cv.height); g.uniform2f(q.S, e.sx, e.sy); g.uniform3f(q.O, ...o.O); g.uniform1f(q.t, e.t); g.uniform1f(q.u, o.u); g.uniform1f(q.A, o.A || 0); g.uniform1f(q.J, e.J); g.uniform1f(q.lum, o.lum ?? 1); g.uniform1f(q.m, o.m ?? 1); g.uniform1f(q.cote, o.cote || 1); g.drawArrays(g.TRIANGLES, 0, 3); };
  return {
    prechauffer: () => Object.keys(progs).forEach(actif),
    taille: (w, h, d) => { cv.width = Math.round(w * d); cv.height = Math.round(h * d); g.viewport(0, 0, cv.width, cv.height); },
    /** a = tableau en place, b = tableau qui arrive dans le diaphragme (ou null) */
    rendre: (e, a, b) => { if (!(b && b.m >= 1)) peindre(a.nom, e, a); if (b && b.m > 0) peindre(b.nom, e, b); },
  };
}
