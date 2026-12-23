// Studio : renderer, réflexions (boîtes à lumière) et éclairage. Partagé par la page et le banc d'essai.
import { THREE } from './core.js';
// Retouches de Three.js : la brume et le bracelet se fondent dans le décor (transparence) au lieu du noir ; la lumière d'ambiance teinte les reflets du métal.
const K = THREE.ShaderChunk;
K.color_fragment = K.color_fragment.replace('diffuseColor *= vColor;', '#ifndef USE_FOG\n diffuseColor *= vColor;\n#endif');
K.fog_fragment = `#ifdef USE_FOG
  float fondu = 1.0 - smoothstep( fogNear, fogFar, vFogDepth );
  #ifdef USE_COLOR
    fondu *= vColor.r;
  #endif
  #ifdef OPAQUE
    gl_FragColor *= fondu;
  #else
    gl_FragColor.a *= fondu;
  #endif
#endif`;
K.lights_pars_begin = K.lights_pars_begin.replace('vec3 irradiance = ambientLightColor;', 'vec3 irradiance = vec3( 0.0 );');
K.lights_fragment_maps += `
#if defined( USE_ENVMAP ) && defined( RE_IndirectSpecular )
  radiance *= ambientLightColor;
  #ifdef USE_CLEARCOAT
    clearcoatRadiance *= ambientLightColor;
  #endif
#endif
`;
/** La lumière est compressée avant le lissage des bords, puis rouverte au tirage (rendu.js) : sans cela, un reflet vif crénelle. */
const compresser = '\n{ vec3 z = min( gl_FragColor.rgb, vec3( 4.0 ) ); gl_FragColor.rgb = z / ( 1.0 + max( z.r, max( z.g, z.b ) ) ); }', opaque = K.opaque_fragment;
export function studio(canvas, { alpha = true, dpr = Math.min(devicePixelRatio, 2), shadows = true } = {}) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha, powerPreference: 'high-performance' });
  renderer.setPixelRatio(dpr);
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.0;
  renderer.shadowMap.enabled = shadows; renderer.shadowMap.type = THREE.PCFShadowMap;
  const scene = new THREE.Scene();
  // plateau photo : panneaux émissifs autour d'une pièce sombre
  K.opaque_fragment = opaque; const salle = o => { const m = new THREE.MeshBasicMaterial({ vertexColors: true, ...o }); m.customProgramCacheKey = () => 'salle'; return m; };
  const room = new THREE.Scene(), add = (w, h, x, y, z, i, c = 0xffffff) => {
    const g = new THREE.PlaneGeometry(w, h, 8, 8), u = g.attributes.uv, k = new Float32Array(u.count * 3), t = new THREE.Color(c);     // boîte plus vive au centre : le reflet s'éteint en douceur vers ses bords
    for (let n = 0; n < u.count; n++) { const d = Math.max(Math.abs(u.getX(n) * 2 - 1), Math.abs(u.getY(n) * 2 - 1)), f = i * .55 * (1.25 - .8 * d * d); k.set([t.r * f, t.g * f, t.b * f], n * 3); }
    g.setAttribute('color', new THREE.BufferAttribute(k, 3)); const m = new THREE.Mesh(g, salle({ side: THREE.DoubleSide }));
    m.position.set(x, y, z); m.lookAt(0, 0, 0); room.add(m);
  };
  const ciel = new THREE.SphereGeometry(30, 48, 32), pc = ciel.attributes.position, col = new Float32Array(pc.count * 3);
  const sm = THREE.MathUtils.smoothstep;
  for (let i = 0; i < pc.count; i++) {                                   // dégradé marqué autour de l'axe de prise de vue : une face plane n'est jamais unie
    const x = pc.getX(i) / 30, y = pc.getY(i) / 30, z = pc.getZ(i) / 30, v = .010 + .50 * sm(y + x * -.2 + z * .14, -.62, .5) * sm(z, -.75, .35) + .1 * sm(-y, .35, .9);
    col.set([v * .985, v * .99, v], i * 3);
  }
  ciel.setAttribute('color', new THREE.BufferAttribute(col, 3));
  room.add(new THREE.Mesh(ciel, salle({ side: THREE.BackSide })));
  add(12, 6, -3, 14, 7, 9);            // grande boîte haute, côté caméra
  add(2, 17, -14, 2, 5, 11);           // bande gauche
  add(1.2, 17, 14, 0, 3, 9, 0xe6eeff); // filet droit froid
  add(5, 9, 11, 3, 9, 1.5, 0xf2f6ff);  // drap droit, doux
  add(15, 1.4, 0, -13, 6, 2.2);        // liseré bas
  add(10, 4, 3, 8, -13, 6);            // contre-jour
  add(4.5, 3.2, -4.5, 6.5, 15, 2.4);   // petit débouchage frontal : accroche les faces polies
  const pm = new THREE.PMREMGenerator(renderer);
  scene.environment = pm.fromScene(room, .006, .1, 100, { size: 512 }).texture; scene.environmentIntensity = 1; K.opaque_fragment = opaque + compresser;
  // lumières : montées sur un pied qui suit la caméra
  const rig = new THREE.Group(); scene.add(rig);
  const key = new THREE.DirectionalLight(0xfffaf3, 2.5); key.position.set(-28, 46, 52); key.castShadow = shadows;
  key.shadow.mapSize.set(2048, 2048); key.shadow.radius = 7; key.shadow.intensity = .6; key.shadow.bias = -.0004; key.shadow.normalBias = .06;
  Object.assign(key.shadow.camera, { left: -30, right: 30, top: 30, bottom: -30, near: 1, far: 220 });
  const rim = new THREE.DirectionalLight(0xdfe9ff, 1.4); rim.position.set(50, 12, -30);
  rig.add(key, key.target, rim, rim.target); const teinte = new THREE.AmbientLight(0xffffff, 1); scene.add(teinte);
  /** Les boîtes à lumière suivent la caméra : les faces planes ne tombent jamais au noir. */
  const q = new THREE.Quaternion(), lacet = new THREE.Quaternion(), haut = new THREE.Vector3(0, 1, 0);
  const avant = new THREE.Vector3(0, 0, 1);
  const suivre = (cam, env = 0, tourne = 0) => { rig.quaternion.copy(cam.quaternion).multiply(lacet.setFromAxisAngle(avant, -tourne)); scene.environmentRotation.setFromQuaternion(q.copy(rig.quaternion).multiply(lacet.setFromAxisAngle(haut, env))); };
  return { renderer, scene, rig, key, rim, teinte, suivre };
}
