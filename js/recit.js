// Le récit : où se trouve chaque pièce, où se tient la caméra et quel décor l'entoure, chapitre par chapitre.
export const CHAPITRES = ['home', 'about', 'skills', 'securite', 'identites', 'automatisation', 'cloud', 'experience', 'saycurit', 'formateur', 'certifications', 'projects', 'harmony', 'proxmox', 'contact'];
export const N = CHAPITRES.length, LOIN = 190;

// Vue éclatée : rang de chaque pièce sur l'axe, du fond (-) vers l'avant (+)
const RANG = { fond: -104, platine: -86, rouage: -66, levier: -50, disque4: -38, disque3: -30, disque2: -22, disque1: -14, penes: 2, came: 14, chassis: -4, couronne: 44, visCouronne: 60, index: 52, cadran: 80, bouton: 98 };
// Partition : décalages par chapitre (nombre = axe Z, tableau = x, y, z). Ce qui n'est pas cité vaut 0 : pièce à sa place.
const suite = (nom, o) => { const r = RANG[nom]; return Array.from({ length: N }, (_, i) => { const v = o[i] ?? (i === 6 ? r : i === 7 ? r * .52 : i === 8 ? r * .26 : 0); return Array.isArray(v) ? v : [0, 0, v]; }); };
const devant = z2 => ({ 2: z2, 3: LOIN + z2, 4: LOIN + z2, 5: LOIN + z2 });
export const PARTITION = {                                                  // [décalages, ordre de départ : 0 = coeur, 1 = extérieur]
  bouton: [suite('bouton', devant(66)), 1], cadran: [suite('cadran', devant(52)), .92], index: [suite('index', devant(36)), .8], visCouronne: [suite('visCouronne', devant(40)), .86], couronne: [suite('couronne', devant(22)), .7],
  chassis: [suite('chassis', { 3: -LOIN, 4: -LOIN, 5: -LOIN }), .5], came: [suite('came', { 3: 0, 4: LOIN, 5: LOIN }), .55], penes: [suite('penes', { 4: LOIN, 5: LOIN }), .45],
  disque1: [suite('disque1', { 5: LOIN }), .4], disque2: [suite('disque2', { 5: LOIN }), .36], disque3: [suite('disque3', { 5: LOIN }), .32], disque4: [suite('disque4', { 5: LOIN }), .28], levier: [suite('levier', { 5: LOIN }), .42],
  rouage: [suite('rouage', { 4: -LOIN }), .2], platine: [suite('platine', { 4: -LOIN }), .15], fond: [suite('fond', { 3: 0, 4: -LOIN, 5: -LOIN }), .1],
};

// Caméra : az/el en degrés, r = demi-hauteur à cadrer (mm), l = demi-largeur, c = point visé, roll,
// dx/dy = place de l'objet dans l'écran (+ : à droite, + : en haut), v/vg/vd = voiles derrière le texte, p = réglages en portrait
export const CAMERA = [
  { az: -24, el: 12, r: 62, l: 66, c: [0, 0, 0], roll: 0, dx: .215, dy: -.01, env: -20, v: .7, p: { l: 62, dy: .03 } },
  { az: 38, el: 8, r: 78, l: 60, c: [0, 0, 0], roll: 0, dx: .1, dy: 0, v: 0, p: { r: 90, l: 86, dy: .24 } },
  { az: -56, el: 14, r: 66, l: 84, c: [0, 0, 26], roll: 0, dx: 0, dy: .06, v: 1, p: { l: 76 } },
  { az: -24, el: 14, r: 58, l: 58, c: [0, 0, 0], roll: 0, dx: .2, dy: 0, vg: .8, v: .6 },
  { az: 26, el: 16, r: 27, l: 30, c: [3, 3, -3], roll: 0, dx: -.2, dy: 0, vd: .8, v: .6 },
  { az: -22, el: 26, r: 46, l: 48, c: [2, -2, -12], roll: 12, dx: .22, dy: -.02, vg: .5, v: .8 },
  { az: 58, el: 13, r: 74, l: 128, c: [0, 0, 0], roll: -8, dx: .035, dy: -.01, env: -40, v: .9, p: { az: 56, el: 12, r: 112, l: 66, c: [0, 0, 0], roll: 82, dy: .15 } },
  { az: 132, el: 14, r: 80, l: 90, c: [0, 0, 0], roll: 0, dx: .225, dy: 0, vg: .7, v: .5, p: { l: 96, dy: .27 } },
  { az: 226, el: 12, r: 74, l: 84, c: [0, 0, 0], roll: 0, dx: -.275, dy: 0, vd: .8, v: .5, p: { r: 118, l: 110, dy: .31 } },
  { az: 322, el: 16, r: 62, l: 70, c: [0, 0, 0], roll: 0, dx: .24, dy: 0, vg: .7, v: .5 },
  { az: 530, el: 6, r: 60, l: 66, c: [0, 0, 0], roll: 0, dx: .22, dy: -.02, vg: .6, v: .5, p: { r: 78, l: 78, dy: .28 } },
  { az: 692, el: 14, r: 38, l: 40, c: [0, 1, 0], roll: 0, dx: .2, dy: 0, vg: .5, v: .6 },
  { az: 690, el: 16, r: 37, l: 38, c: [0, 0, 0], roll: 0, dx: -.12, dy: 0, vd: .4, v: .8 },
  { az: 746, el: 15, r: 38, l: 40, c: [0, 0, 0], roll: 0, dx: .14, dy: 0, v: .9 },
  { az: 738, el: 9, r: 92, l: 104, c: [-34, 0, 14], roll: 0, dx: .21, dy: 0, v: 0, p: { r: 84, l: 100 } },
];
// Décor (decor.js), teinte que le métal en reçoit
export const DECORS = [
  ['email', [.70, .82, 1.08]], ['porcelaine', [1, 1.01, 1.03]], ['maille', [.80, .88, 1]], ['moletage', [.82, .88, .97]], ['sillons', [.94, .80, .62]], ['denture', [.72, .90, .96]], ['nuee', [.86, .87, 1.06]],
  ['velours', [.70, .80, 1.08]], ['graphite', [.90, .92, .96]], ['terre', [1, .80, .70]], ['rubis', [1.02, .80, .84]], ['vitrine1', [.76, .96, .87]], ['vitrine2', [1, .85, .66]], ['vitrine3', [.74, .84, 1.06]], ['aube', [1.04, 1.01, .98]]];
export const CLAIRS = new Set([1, 14]);
export const ETIQUETTES = [                                                 // vue éclatée : pièce, nom, rayon du bord, côté (1 = haut ou droite), côté en portrait
  ['couronne', 'Réseau', 46, -1], ['penes', 'Sécurité', 60, 1], ['disque2', 'Identités', 62, 1, -1], ['rouage', 'Automatisation', 34, -1], ['platine', 'Cloud', 46, 1]];
