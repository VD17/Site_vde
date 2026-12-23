// Le récit : d'où l'on regarde chaque figure et sur quel fond, chapitre par chapitre.
export const CHAPITRES = ['home', 'about', 'skills', 'securite', 'identites', 'automatisation', 'ia', 'cloud', 'experience', 'saycurit', 'formateur', 'certifications', 'projects', 'harmony', 'proxmox', 'contact'];
export const N = CHAPITRES.length;
// az/el : angles de vue en degrés ; r, l : demi-hauteur et demi-largeur de la figure ; c : point visé ; tour : rotation de la figure pendant le chapitre (radians)
// lib = 1 : la figure se centre dans la place laissée par le texte, sinon dx/dy ; sol : hauteur du sol qui reçoit l'ombre ; p : réglages en portrait
export const CAMERA = [
  { az: 0, el: 6, r: 35, l: 38, c: [0, 0, 0], lib: 1, tour: .7, ph: .9 },
  { az: 0, el: 0, r: 30, l: 24, c: [0, 0, 0], photo: 1, tour: 0 },
  { az: -24, el: 27, r: 48, l: 54, c: [0, -1, 0], dx: -.062, dy: .055, ph: .76, tour: .8, sol: -25.4, p: { r: 40 } },
  { az: 50, el: 15, r: 34, l: 47, c: [-2, 0, -4], lib: 1, tour: .25, sol: -30.6 },
  { az: -26, el: 5, r: 39, l: 31, c: [0, 1, 0], lib: 1, tour: .5 },
  { az: -26, el: 32, r: 30, l: 45, c: [0, 0, 0], lib: 1, tour: .3, sol: -19 },
  { az: -32, el: 36, r: 33, l: 47, c: [0, -1, 0], lib: 1, tour: .5, sol: -7 },
  { az: -24, el: 13, r: 36, l: 45, c: [2, -2, 0], dx: -.055, dy: .02, ph: .7, tour: .4, sol: -32.6 },
  { az: 10, el: 14, r: 29, l: 47, c: [0, 0, 0], lib: 1, tour: .5, sol: -36 },
  { az: -14, el: 15, r: 34, l: 46, c: [0, 0, -12], lib: 1, tour: .3, sol: -30.2 },
  { az: -20, el: 27, r: 34, l: 50, c: [2, -8, -10], lib: 1, tour: .4, sol: -23 },
  { az: -18, el: 20, r: 38, l: 33, c: [0, 0, 0], lib: 1, tour: .9, sol: -29.6 },
  { az: -20, el: 38, r: 30, l: 42, c: [0, 2, 0], lib: 1, tour: .3, sol: -3 },
  { az: -22, el: 12, r: 41, l: 38, c: [0, 4, 0], dx: -.16, dy: 0, tour: .4, sol: -33.4 },
  { az: 24, el: 17, r: 31, l: 41, c: [0, -6, 0], dx: .16, dy: 0, tour: .4, sol: -31.2 },
  { az: -26, el: 6, r: 36, l: 35, c: [0, 0, 0], lib: 1, tour: .6 },
];
export const NUIT = ['#111215', '#15161a', '#0f1114', '#131417', '#101216', '#14151a', '#101215', '#0f1217', '#131417', '#111317', '#15161a', '#0f1114', '#131418', '#15161a', '#101216', '#ff4a1c'];
export const FONDS = ['#e8eaec', '#f1f2f3', '#e1e4e7', '#eceded', '#dfe2e5', '#eceeef', '#e3e6e9', '#d9dee3', '#eceded', '#e3e5e8', '#eff0f1', '#e1e4e7', '#e9ebec', '#eff0f1', '#e1e4e7', '#ff4a1c'];
