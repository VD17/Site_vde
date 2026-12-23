// Rendu final : l'image 3D est calculée en lumière linéaire, puis développée comme une photo.
// Ombres de contact entre les pièces, halo des reflets vifs, ombre portée de l'objet sur le décor, grain.
import { THREE } from './core.js';

const SOMMET = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4( position.xy, 0.0, 1.0 ); }';
const passe = (uniforms, fragmentShader, plus) => new THREE.ShaderMaterial({ uniforms, vertexShader: SOMMET, fragmentShader, depthTest: false, depthWrite: false, blending: THREE.NoBlending, toneMapped: false, ...plus });

/** Occlusion en espace écran : douze prises de profondeur en spirale autour de chaque point, rayon en millimètres. */
const OCCLUSION = `
varying vec2 vUv; uniform sampler2D prof; uniform mat4 inv; uniform vec2 pas; uniform float rayon, echelle;
vec3 lieu( vec2 u ){ vec4 p = inv * vec4( vec3( u, texture2D( prof, u ).r ) * 2.0 - 1.0, 1.0 ); return p.xyz / p.w; }
void main(){
  float d = texture2D( prof, vUv ).r; if( d >= 1.0 ){ gl_FragColor = vec4( 1.0 ); return; }
  vec3 p = lieu( vUv );
  vec3 g = lieu( vUv - vec2( pas.x, 0.0 ) ), r = lieu( vUv + vec2( pas.x, 0.0 ) ), b = lieu( vUv - vec2( 0.0, pas.y ) ), h = lieu( vUv + vec2( 0.0, pas.y ) );
  vec3 dx = abs( g.z - p.z ) < abs( r.z - p.z ) ? p - g : r - p, dy = abs( b.z - p.z ) < abs( h.z - p.z ) ? p - b : h - p;
  vec3 n = normalize( cross( dx, dy ) );
  float tour = 6.2832 * fract( 52.9829 * fract( dot( gl_FragCoord.xy, vec2( .06711, .00584 ) ) ) ), somme = 0.0;
  vec2 ech = vec2( echelle * pas.x / pas.y, echelle ) * rayon / -p.z;
  for( int i = 0; i < 12; i++ ){
    float k = ( float( i ) + .5 ) / 12.0, a = tour + k * 15.08; vec3 v = lieu( vUv + vec2( cos( a ), sin( a ) ) * k * ech ) - p;
    float l2 = dot( v, v ); somme += max( 0.0, dot( v, n ) - .03 * rayon ) / ( l2 + .06 * rayon * rayon ) * rayon * max( 0.0, 1.0 - l2 / ( rayon * rayon * 2.2 ) );
  }
  gl_FragColor = vec4( vec3( clamp( 1.0 - somme / 12.0 * 1.35, 0.0, 1.0 ) ), 1.0 );
}`;
/** Première réduction : ne garde que les reflets vifs (rvb) et la silhouette (a). */
const OUVRIR = 'vec3 ouvrir( vec3 z ){ return z / max( 1.0 - max( z.r, max( z.g, z.b ) ), .15 ); }';
const VIF = OUVRIR + `varying vec2 vUv; uniform sampler2D src; uniform vec2 pas;
void main(){ vec4 s = vec4( 0.0 ); for( int i = 0; i < 4; i++ ){ vec4 c = texture2D( src, vUv + ( vec2( i & 1, i >> 1 ) * 2.0 - 1.0 ) * pas ); c.rgb = ouvrir( c.rgb ); float m = max( c.r, max( c.g, c.b ) ); c.rgb *= smoothstep( 1.0, 2.2, m ); s += c; } gl_FragColor = s * .25; }`;
const FLOU = `varying vec2 vUv; uniform sampler2D src; uniform vec2 pas;
void main(){ vec4 s = texture2D( src, vUv ) * .1964; s += ( texture2D( src, vUv + pas * 1.4118 ) + texture2D( src, vUv - pas * 1.4118 ) ) * .2969; s += ( texture2D( src, vUv + pas * 3.2941 ) + texture2D( src, vUv - pas * 3.2941 ) ) * .0945; s += ( texture2D( src, vUv + pas * 5.1765 ) + texture2D( src, vUv - pas * 5.1765 ) ) * .0104; gl_FragColor = s; }`;
const TIRAGE = OUVRIR + `
varying vec2 vUv; uniform sampler2D src, occ, vif, large; uniform vec2 pas, dec; uniform float ombre, halo, avecOcc, temps; uniform vec3 encre; uniform vec4 sol; uniform float miroir;
float gris( vec2 p ){ return fract( sin( dot( p, vec2( 12.9898, 78.233 ) ) ) * 43758.5453 ); }
void main(){
  vec4 c = texture2D( src, vUv ); vec3 l = c.a > .003 ? ouvrir( c.rgb / c.a ) : vec3( 0.0 );
  if( avecOcc > 0.0 && c.a > .003 ){ float o = 0.0; for( int y = -1; y <= 2; y++ ) for( int x = -1; x <= 2; x++ ) o += texture2D( occ, vUv + ( vec2( x, y ) - .5 ) * pas ).r; o /= 16.0;
    float lum = dot( l, vec3( .2126, .7152, .0722 ) ); o = mix( o, 1.0, smoothstep( 1.2, 3.0, lum ) * .6 ); l *= mix( vec3( 1.0 ), pow( vec3( o ), vec3( 1.55, 1.7, 1.75 ) - .35 * clamp( l, 0.0, 1.0 ) ), avecOcc ); }
  gl_FragColor = vec4( l, 1.0 );
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  vec3 v = texture2D( vif, vUv ).rgb * .55 + texture2D( large, vUv ).rgb * .45; v = 1.0 - exp( -v * halo );
  float o = texture2D( large, vUv + dec ).a; o = ombre * o * ( 2.0 - o ) * .62 * ( 1.0 - c.a );                 // ombre portée, derrière l'objet
  vec3 rvb = gl_FragColor.rgb * c.a; rvb = rvb + v * ( 1.0 - rvb ) + encre * o; rvb += ( gris( gl_FragCoord.xy + temps ) - .5 ) * .014 * c.a;
  float x = ( vUv.x - sol.x ) / sol.z, m = 0.0; vec3 s = vec3( 0.0 );                                            // reflet du socle dans la table
  if( miroir > 0.0 && abs( x ) < 1.0 && c.a < 1.0 ){ float bord = sol.y - sol.w * sqrt( 1.0 - x * x ), d = bord - vUv.y;
    if( d > -.004 && d < .3 ){ vec4 t = vec4( 0.0 ); for( int i = 0; i < 9; i++ ){ float k = float( i ) - 4.0; t += texture2D( src, vec2( vUv.x + k * d * .006, bord + d + k * d * .022 ) ); } t /= 9.0; gl_FragColor = vec4( ouvrir( t.rgb / max( t.a, .01 ) ), 1.0 );
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      m = miroir * exp( -max( d, 0.0 ) * 11.0 ) * t.a * smoothstep( 1.0, .9, abs( x ) ) * ( 1.0 - c.a ); s = gl_FragColor.rgb * m; } }
  rvb += s;
  float a = clamp( c.a + o + m + max( v.r, max( v.g, v.b ) ) * ( 1.0 - c.a ), 0.0, 1.0 ); gl_FragColor = vec4( min( max( rvb, 0.0 ), a ), a );
}`;

export function tirage(renderer, { echantillons = 4, occlusion = true } = {}) {
  const cible = (o = {}) => new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: false, ...o });
  const image = cible({ depthBuffer: true, samples: echantillons }), occ = cible({ type: THREE.UnsignedByteType }), q = [cible(), cible()], s = [cible(), cible()];
  image.depthTexture = new THREE.DepthTexture(4, 4, THREE.UnsignedIntType);
  const U = v => ({ value: v }), plan = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)), scene = new THREE.Scene(), cam = new THREE.Camera(); plan.frustumCulled = false; scene.add(plan);
  const mOcc = passe({ prof: U(image.depthTexture), inv: U(new THREE.Matrix4()), pas: U(new THREE.Vector2()), rayon: U(5), echelle: U(1) }, OCCLUSION);
  const mVif = passe({ src: U(image.texture), pas: U(new THREE.Vector2()) }, VIF), mFlou = passe({ src: U(null), pas: U(new THREE.Vector2()) }, FLOU);
  const mFin = passe({ src: U(image.texture), occ: U(occ.texture), vif: U(q[0].texture), large: U(s[0].texture), pas: U(new THREE.Vector2()), dec: U(new THREE.Vector2(-.016, .034)), ombre: U(.6), halo: U(.5), avecOcc: U(+occlusion), temps: U(0), encre: U(new THREE.Vector3()), sol: U(new THREE.Vector4()), miroir: U(0) }, TIRAGE, { toneMapped: true });
  const taille = new THREE.Vector2(); let L = 0, H = 0;
  const vers = (m, c) => { plan.material = m; renderer.setRenderTarget(c); renderer.render(scene, cam); };
  const flouter = (a, b, src, k = 1) => { mFlou.uniforms.src.value = src.texture; mFlou.uniforms.pas.value.set(k / a.width, 0); vers(mFlou, b); mFlou.uniforms.src.value = b.texture; mFlou.uniforms.pas.value.set(0, k / a.height); vers(mFlou, a); };
  return {
    u: mFin.uniforms, rayon: mOcc.uniforms.rayon,
    /** Sans occlusion, pour les machines trop justes. */
    alleger() { const o = mFin.uniforms.avecOcc; if (!o.value) return false; o.value = 0; return true; },
    rendre(scene3d, camera, temps = 0) {
      renderer.getDrawingBufferSize(taille);
      if (taille.x !== L || taille.y !== H) { L = taille.x; H = taille.y; const d = (c, n) => c.setSize(Math.max(2, Math.round(L / n)), Math.max(2, Math.round(H / n))); d(image, 1); d(occ, 2); q.forEach(c => d(c, 4)); s.forEach(c => d(c, 16)); }
      renderer.setRenderTarget(image); renderer.clear(); renderer.render(scene3d, camera);
      if (mFin.uniforms.avecOcc.value) { mOcc.uniforms.inv.value.copy(camera.projectionMatrixInverse); mOcc.uniforms.pas.value.set(1 / L, 1 / H); mOcc.uniforms.echelle.value = camera.projectionMatrix.elements[5] / 2; vers(mOcc, occ); }
      mVif.uniforms.pas.value.set(1 / L, 1 / H); vers(mVif, q[0]); flouter(q[0], q[1], q[0]); flouter(s[0], s[1], q[0]); flouter(s[0], s[1], s[0]); flouter(s[0], s[1], s[0], 1.6);
      mFin.uniforms.pas.value.set(2 / L, 2 / H); mFin.uniforms.temps.value = temps % 7; vers(mFin, null);
    },
    vider() { for (const c of [image, occ, ...q, ...s]) c.dispose(); },
  };
}
