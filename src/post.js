import * as THREE from 'three';

const VS = `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }`;
const HASH = `float hash(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(hash(i), hash(i+vec2(1,0)), f.x), mix(hash(i+vec2(0,1)), hash(i+vec2(1,1)), f.x), f.y); }
float fbm(vec2 p){ float a=.5, s=0.; for(int i=0;i<4;i++){ s += a*vn(p); p = p*2.03+17.; a*=.5; } return s; }`;
export const GLSL_NOISE = HASH;

// 색과 흐림 반경을 한 텍스처에 모은다. 샘플마다 두 번 읽던 것을 한 번으로 줄인다
const PREP = `varying vec2 vUv; uniform sampler2D tCol, tDepth; uniform float near, far, focus, ap, maxR, ao, seed; uniform vec2 px, view;
${HASH}
float dist(vec2 u){ float z = texture2D(tDepth, u).x * 2. - 1.; return 2.*near*far/(far+near-z*(far-near)); }
vec3 at(vec2 u){ float d = dist(u); return vec3((u*2.-1.)*view*d, -d); }
// 물체가 맞닿은 구석을 어둡게 한다. 깊이만으로 면의 방향을 되찾아 둘레를 살핀다
float contact(float d){
  vec3 P = at(vUv), r = at(vUv+vec2(px.x,0.))-P, l = P-at(vUv-vec2(px.x,0.)), u = at(vUv+vec2(0.,px.y))-P, b = P-at(vUv-vec2(0.,px.y));
  vec3 N = normalize(cross(abs(r.z)<abs(l.z)?r:l, abs(u.z)<abs(b.z)?u:b)); float R = 1.7, s = min(R/(d*view.y)*.5, .11), a0 = hash(gl_FragCoord.xy+seed*37.)*6.2831, o = 0.;
  for(int i=0;i<10;i++){ float k = (float(i)+.5)/10., a = a0+float(i)*2.39996; vec3 v = at(vUv+vec2(cos(a)*view.y/view.x, sin(a))*k*s)-P; float q = dot(v,v); o += q > R*R*2.5 ? 0. : max(0., dot(v,N)-.0016*d)/(q+.06); }
  return max(.3, 1.-o*.15); }
void main(){ float d = dist(vUv); vec3 c = min(texture2D(tCol, vUv).rgb, vec3(64.)); if(ao > 0. && d < 90.) c *= mix(1., contact(d), ao); gl_FragColor = vec4(c, clamp(ap*(d-focus)/d, -1., 1.)*maxR); }`;
// 16픽셀 타일마다 가장 큰 흐림 반경. 흐릴 것이 없는 자리는 건너뛰고, 있는 자리는 그 반경 안에만 샘플을 모은다
const TILE = `varying vec2 vUv; uniform sampler2D t; uniform vec2 px; void main(){ float m = 0.; for(int y=0;y<8;y++) for(int x=0;x<8;x++) m = max(m, abs(texture2D(t, vUv+(vec2(x,y)-3.5)*2.*px).a)); gl_FragColor = vec4(m); }`;
const SPREAD = `varying vec2 vUv; uniform sampler2D t; uniform vec2 px; void main(){ float m = 0.; for(int y=-2;y<=2;y++) for(int x=-2;x<=2;x++) m = max(m, texture2D(t, vUv+vec2(x,y)*px).r); gl_FragColor = vec4(m); }`;
// 조리개 보케: 황금각 나선 샘플링. 겹쳐 그릴 때마다 나선을 어긋나게 놓아 적은 샘플로 고르게 채운다
const DOF = `varying vec2 vUv; uniform sampler2D t, tMax; uniform vec2 px; uniform float ap, maxR, rot, seq, weight, taps;
${HASH}
void main(){
  vec4 c = texture2D(t, vUv); float R = ap <= 0. ? 0. : min(maxR, texture2D(tMax, vUv).r + 1.);
  if(R < 1.6){ gl_FragColor = vec4(c.rgb*weight, 1.); return; }
  float n = taps > 99. ? taps : floor(min(taps, 5. + R*2.7)), cs = abs(c.a), tot = 1., a0 = hash(gl_FragCoord.xy + rot*91.)*6.2831, j = fract(hash(gl_FragCoord.yx + 17.) + seq*.618034); vec3 s = c.rgb; vec2 off = (vUv-.5)*${TALL ? 'vec2(1.,1.78)' : 'vec2(1.78,1.)'}*.62;
  for(int i=0;i<400;i++){ if(float(i) >= n) break;
    float r = sqrt((float(i)+j)/n)*R, a = a0 + float(i)*2.39996; vec4 q = texture2D(t, vUv + vec2(cos(a), sin(a))*r*px); float z = abs(q.a);
    if(q.a > c.a) z = min(z, cs*2.);
    float cat = 1.-smoothstep(1., 1.14, length(vec2(cos(a), sin(a))*r/max(z, 1.) + off)); // 화면 가장자리의 빛망울은 렌즈 통에 가려 레몬 모양이 된다
    s += mix(s/tot, min(q.rgb, vec3(24.)), smoothstep(r-1., r+1., z)*cat); tot += 1.;
  }
  gl_FragColor = vec4(s/tot*weight, 1.);
}`;
// 흐림이 없는 장면은 그대로 더하기만 한다
const COPY = `varying vec2 vUv; uniform sampler2D t; uniform float weight; void main(){ gl_FragColor = vec4(min(texture2D(t, vUv).rgb, vec3(64.))*weight, 1.); }`;
const DOWN = `varying vec2 vUv; uniform sampler2D t; uniform vec2 px; uniform float first;
void main(){ vec3 s = vec3(0.); float w = 0.;
 for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ vec3 c = texture2D(t, vUv+vec2(x,y)*px).rgb; float k = (x==0?2.:1.)*(y==0?2.:1.);
  if(first>.5){ float l = max(c.r,max(c.g,c.b)); c *= smoothstep(.55, 1.5, l); k /= 1.+l*.25; } s += c*k; w += k; }
 gl_FragColor = vec4(s/w, 1.); }`;
const UP = `varying vec2 vUv; uniform sampler2D t, tBase; uniform vec2 px; uniform float mixk;
void main(){ vec3 s = vec3(0.); for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++) s += texture2D(t, vUv+vec2(x,y)*px).rgb*(x==0?2.:1.)*(y==0?2.:1.);
 gl_FragColor = vec4(mix(texture2D(tBase, vUv).rgb, s/16., mixk), 1.); }`;
// 해에서 뻗는 빛줄기. 해를 가린 물체가 그대로 그늘을 만든다
const RAYS = `varying vec2 vUv; uniform sampler2D t; uniform vec2 sun; uniform float seed;
${HASH}
void main(){ vec2 d = (sun-vUv)*.94/44., p = vUv + d*hash(gl_FragCoord.xy+seed); vec3 s = vec3(0.); float w = 1.;
 for(int i=0;i<44;i++){ vec2 e = step(vec2(0.), p)*step(p, vec2(1.)); s += min(max(texture2D(t, p).rgb-1.7, 0.), vec3(7.))*w*e.x*e.y; w *= .975; p += d; }
 gl_FragColor = vec4(s/44., 1.); }`;
// 필름 에뮬레이션: 할레이션, 색분산, 입자, 먼지, 스크래치, 빛샘, 게이트 흔들림
const FINAL = `varying vec2 vUv; uniform sampler2D tCol, tBloom, tHal, tText, tRay;
uniform float time, frame, exposure, bloom, hal, leak, leakSeed, burn, flash, fade, grain, dust, sat, warm, vig, ca, textOn, scale, rays, flare; uniform vec2 weave, sun; uniform vec3 tint;
${HASH}
float speck(vec2 p, float s){ float r = 0.; for(int i=0;i<4;i++){ float k = float(i)+s*7.13; vec2 c = ${TALL ? 'vec2(hash(vec2(k,1.3)), hash(vec2(k,4.7))*1.78)' : 'vec2(hash(vec2(k,1.3))*1.78, hash(vec2(k,4.7)))'}; float on = step(.55, hash(vec2(k,9.1))); vec2 d = p-c; float a = hash(vec2(k,2.2))*6.28;
  d = mat2(cos(a),-sin(a),sin(a),cos(a))*d; d.y += sin(d.x*40.+k)*.004; float L = hash(vec2(k,3.3)); float sz = .0008+.002*hash(vec2(k,5.5));
  r += on*(1.-smoothstep(sz*.5, sz, length(d*vec2(L>.75?.09:.8,1.)))); } return r; }
void main(){
  vec2 uv = (vUv-.5)*.985+.5 + weave; vec2 c = uv-.5; float r2 = dot(c,c);
  vec2 o = c*ca*(.0012+r2*.006);
  vec3 col = vec3(texture2D(tCol, uv+o).r, texture2D(tCol, uv).g, texture2D(tCol, uv-o).b);
  float veil = 1.; if(textOn > .5){ vec4 tx = texture2D(tText, uv); col = mix(col, tx.rgb*1.15, tx.a); veil = 1.-.88*tx.a; }
  vec3 b = texture2D(tBloom, uv).rgb, h = texture2D(tHal, uv).rgb;
  col += (b*bloom + vec3(1.,.27,.07)*dot(h, vec3(.5,.35,.15))*hal)*veil;
  if(rays > .001) col += texture2D(tRay, uv).rgb*rays*veil;
  if(flare > .001){ float on = smoothstep(.8, 3.5, dot(texture2D(tHal, sun).rgb, vec3(.333)))*flare; vec2 as = ${TALL ? 'vec2(1.,1.78)' : 'vec2(1.78,1.)'};
    for(int i=0;i<5;i++){ float k = float(i), R = .022+.06*hash(vec2(k,7.3)), e = length((uv-mix(sun, 1.-sun, .42+k*.24))*as)/R; col += on*.07*(1.-smoothstep(.86,1.,e))*(.3+.7*e*e)*mix(vec3(1.,.5,.2), vec3(.45,.75,1.), hash(vec2(k,2.9))); }
    col += on*vec3(1.,.62,.3)*.4*exp(-abs(uv.y-sun.y)*150.)*exp(-abs(uv.x-sun.x)*3.2); }
  col *= exposure*tint;
  vec2 q = ${TALL ? 'vec2(vUv.x, vUv.y*1.78)' : 'vec2(vUv.x*1.78, vUv.y)'};
  if(leak > .001){ float n = fbm(q*1.3+vec2(time*.35+leakSeed*9., leakSeed*5.-time*.2)), e = smoothstep(.75, 0., abs(vUv.x-(leakSeed<.5?-.05:1.05))*1.45+.35*n-.1);
    float n2 = fbm(q*.9-vec2(time*.25, leakSeed*3.)); col += leak*(vec3(1.5,.42,.08)*e*e*1.5 + vec3(1.2,.75,.3)*pow(e,5.)*2. + vec3(.9,.12,.12)*smoothstep(.55,.9,n2)*.5); }
  if(burn > .001){ float n = fbm(q*2.6+leakSeed*20.) + .35*(1.-vUv.y); float k = smoothstep(1.25-burn*1.6, 1.05-burn*1.6+.0, 1.-n); k = clamp(k,0.,1.); float ed = smoothstep(1.55-burn*1.6, .85-burn*1.6, 1.-n);
    col = mix(col, col+vec3(3.,.7,.08), ed*burn); col = mix(col, vec3(5.,3.6,2.1), k*smoothstep(.1,.6,burn)); }
  col += flash*vec3(4.,3.7,3.2);
  col *= 1. - vig*smoothstep(.08,.62,r2*1.25);
  float l = dot(col, vec3(.2126,.7152,.0722)); col = max(mix(vec3(l), col, sat), 0.);
  col = mix(col, vec3(l), .3*smoothstep(1.1, 4.5, max(col.r, max(col.g, col.b)))); // 아주 밝은 빛은 필름처럼 색이 빠진다
  col = 1.-exp(-col*1.55);
  col = pow(col, vec3(1./2.2));
  col = mix(col, col*col*(3.-2.*col), .38);
  l = dot(col, vec3(.2126,.7152,.0722));
  col += warm*mix(vec3(-.018,.004,.026), vec3(.035,.012,-.045), smoothstep(.1,.85,l));
  col = col*.955 + vec3(.026,.021,.027);
  vec2 g = gl_FragCoord.xy/scale; float fr = mod(frame, 997.);
  vec3 n = vec3(vn(g*.62+fr*vec2(13.7,7.1)), vn(g*.62+fr*vec2(5.3,17.9)+40.), vn(g*.62+fr*vec2(11.1,3.7)+90.)) + .6*vec3(hash(g+fr*3.1)) - .8;
  col += mix(vec3(dot(n,vec3(.333))), n, .35)*grain*.105*(1.15-abs(l-.42)*1.25);
  float d = speck(q, floor(fr/2.)); float dk = step(.5, hash(vec2(floor(fr/2.),8.)));
  col = mix(col, vec3(dk*.95), clamp(d,0.,1.)*dust*.75);
  float sx = hash(vec2(floor(fr/9.),2.)); col += dust*.13*step(.6,hash(vec2(floor(fr/9.),6.)))*(1.-smoothstep(.0004,.0014,abs(vUv.x-sx-.002*sin(vUv.y*9.+fr))))*vn(vec2(vUv.y*30.,fr));
  col *= 1.+ .018*(hash(vec2(fr,4.))-.5)*2.;
  gl_FragColor = vec4(clamp(col*fade,0.,1.), 1.);
}`;

export const DEFAULT_FX = { focus: 50, ap: 0, exposure: 1, bloom: .16, hal: .22, leak: 0, leakSeed: .2, burn: 0, flash: 0, fade: 1, grain: 1, dust: 1, sat: 1.06, warm: 1, vig: .5, ca: 1, weave: 1, ao: 0, rays: 0, flare: 0, sun: null, tint: [1, 1, 1] };

export class Post {
  constructor(r) {
    this.r = r; this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); this.scene = new THREE.Scene();
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), null); this.quad.frustumCulled = false; this.scene.add(this.quad);
    const m = (fs, u, extra = {}) => new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: fs, uniforms: Object.fromEntries(Object.entries(u).map(([k, v]) => [k, { value: v }])), depthTest: false, depthWrite: false, toneMapped: false, ...extra });
    const V = () => new THREE.Vector2();
    this.prep = m(PREP, { tCol: null, tDepth: null, near: 1, far: 100, focus: 1, ap: 0, maxR: 1, ao: 0, seed: 0, px: V(), view: V() }); this.ray = m(RAYS, { t: null, sun: V(), seed: 0 }); this.tile = m(TILE, { t: null, px: V() }); this.spread = m(SPREAD, { t: null, px: V() });
    const add = { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, transparent: true }; this.sets = new Map();
    this.dof = m(DOF, { t: null, tMax: null, px: V(), ap: 0, maxR: 1, rot: 0, seq: 0, weight: 1, taps: 32 }, add); this.copy = m(COPY, { t: null, weight: 1 }, add);
    this.down = m(DOWN, { t: null, px: V(), first: 0 }); this.up = m(UP, { t: null, tBase: null, px: V(), mixk: .6 });
    this.final = m(FINAL, { tCol: null, tBloom: null, tHal: null, tText: null, tRay: null, rays: 0, flare: 0, sun: V(), time: 0, frame: 0, exposure: 1, bloom: 0, hal: 0, leak: 0, leakSeed: 0, burn: 0, flash: 0, fade: 1, grain: 1, dust: 1, sat: 1, warm: 1, vig: 0, ca: 1, textOn: 0, scale: 1, weave: V(), tint: new THREE.Vector3(1, 1, 1) });
    // 후처리 셰이더는 사진을 준비하는 동안 미리 컴파일해 둔다
    this.probe = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType }); r.setRenderTarget(this.probe); for (const x of [this.prep, this.ray, this.tile, this.spread, this.dof, this.copy, this.down, this.up]) { this.quad.material = x; r.compile(this.scene, this.cam); } r.setRenderTarget(null); this.quad.material = this.final; r.compile(this.scene, this.cam);
  }
  // 화면 크기마다 버퍼를 한 벌씩 두고 다시 쓴다. 미리보기와 작은 장면 그림을 오갈 때 새로 만들지 않는다
  setSize(w, h, taps, sub) {
    this.dof.uniforms.taps.value = taps; const samples = this.msaa ?? (sub >= 4 ? 0 : sub > 1 ? 2 : 4), key = `${w}x${h}x${samples}`; if (this.key === key) return;
    let s = this.sets.get(key); this.sets.delete(key); this.key = key;
    if (!s) {
      const o = { type: THREE.HalfFloatType, depthBuffer: false }, near = { ...o, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }, T = (a, b, x) => new THREE.WebGLRenderTarget(a, b, x), tw = Math.ceil(w / 16), th = Math.ceil(h / 16);
      s = { w, h, rt: T(w, h, { type: THREE.HalfFloatType, samples, depthTexture: new THREE.DepthTexture(w, h, THREE.UnsignedIntType) }), acc: T(w, h, o), pk: T(w, h, near), t1: T(tw, th, { ...near, format: THREE.RedFormat }), t2: T(tw, th, { ...near, format: THREE.RedFormat }), ry: T(w >> 2, h >> 2, o), d: [], u: [] };
      for (let i = 1; i <= 6; i++) { const a = Math.max(2, w >> i), b = Math.max(2, h >> i); s.d.push(T(a, b, o)); s.u.push(T(a, b, o)); }
    } this.sets.set(key, s); Object.assign(this, s);
    for (const [k, x] of this.sets) { if (this.sets.size <= 3) break; this.sets.delete(k); this.free(x); }
  }
  free(s) { s.rt.depthTexture.dispose(); [s.rt, s.acc, s.pk, s.t1, s.t2, s.ry, ...s.d, ...s.u].forEach(x => x.dispose()); }
  pass(mat, target) { this.quad.material = mat; this.r.setRenderTarget(target); this.r.render(this.scene, this.cam); }
  begin() { this.r.setRenderTarget(this.acc); this.r.setClearColor(0, 0); this.r.clear(); }
  // 서브프레임을 누적해 실제 셔터 같은 모션블러를 만든다
  add(scene, cam, fx, k, n) {
    // 서브프레임마다 픽셀 안에서 자리를 조금씩 옮겨 그려 계단 현상을 없앤다
    const r = this.r, e = cam.projectionMatrix.elements, x0 = e[8], y0 = e[9], persp = cam.isPerspectiveCamera; if (n > 1 && persp) { e[8] += ((k * .754878 + .5) % 1 - .5) * 2 / this.w; e[9] += ((k * .56984 + .5) % 1 - .5) * 2 / this.h; }
    r.setRenderTarget(this.rt); r.setClearColor(scene.userData.clear ?? 0, 1); r.clear(); r.render(scene, cam); e[8] = x0; e[9] = y0;
    const ap = persp ? fx.ap : 0, maxR = (TALL ? this.w : this.h) * .021, P = this.prep.uniforms, u = this.dof.uniforms, ac = r.autoClear;
    if (!(ap > 0)) { const c = this.copy.uniforms; c.t.value = this.rt.texture; c.weight.value = 1 / n; r.autoClear = false; this.pass(this.copy, this.acc); r.autoClear = ac; return; }
    P.tCol.value = this.rt.texture; P.tDepth.value = this.rt.depthTexture; P.near.value = cam.near; P.far.value = cam.far; P.focus.value = fx.focus; P.ap.value = ap; P.maxR.value = maxR; P.ao.value = fx.ao; P.seed.value = k + fx.frame % 61; P.px.value.set(1 / this.w, 1 / this.h); { const y = Math.tan(cam.fov * Math.PI / 360); P.view.value.set(y * cam.aspect, y); } this.pass(this.prep, this.pk);
    const a = this.tile.uniforms, b = this.spread.uniforms; a.t.value = this.pk.texture; a.px.value.set(1 / this.w, 1 / this.h); this.pass(this.tile, this.t1); b.t.value = this.t1.texture; b.px.value.set(1 / this.t1.width, 1 / this.t1.height); this.pass(this.spread, this.t2);
    u.t.value = this.pk.texture; u.tMax.value = this.t2.texture; u.px.value.set(1 / this.w, 1 / this.h); u.ap.value = ap; u.maxR.value = maxR; u.rot.value = k + fx.frame % 61; u.seq.value = k; u.weight.value = 1 / n;
    r.autoClear = false; this.pass(this.dof, this.acc); r.autoClear = ac;
  }
  end(fx, textTex, textOn) {
    let src = this.acc; const D = this.down.uniforms, U = this.up.uniforms;
    this.d.forEach((t, i) => { D.t.value = src.texture; D.px.value.set(1 / src.width, 1 / src.height); D.first.value = i ? 0 : 1; this.pass(this.down, t); src = t; });
    let up = this.d[5]; for (let i = 4; i >= 0; i--) { U.t.value = up.texture; U.tBase.value = this.d[i].texture; U.px.value.set(1 / up.width, 1 / up.height); U.mixk.value = .62; this.pass(this.up, this.u[i]); up = this.u[i]; }
    const f = this.final.uniforms, sun = fx.sunAt; f.rays.value = sun ? fx.rays : 0; f.flare.value = sun ? fx.flare : 0;
    if (sun) { f.sun.value.set(...sun); const y = this.ray.uniforms; y.t.value = this.d[1].texture; y.sun.value.set(...sun); y.seed.value = fx.frame % 61; this.pass(this.ray, this.ry); f.tRay.value = this.ry.texture; }
    f.tCol.value = this.acc.texture; f.tBloom.value = this.u[0].texture; f.tHal.value = this.u[2].texture; f.tText.value = textTex; f.textOn.value = textOn ? 1 : 0;
    for (const k of ['time', 'frame', 'exposure', 'bloom', 'hal', 'leak', 'leakSeed', 'burn', 'flash', 'fade', 'grain', 'dust', 'sat', 'warm', 'vig', 'ca']) f[k].value = fx[k];
    f.tint.value.set(...fx.tint); f.scale.value = (TALL ? this.w : this.h) / 1080; const n = Math.floor(fx.frame), R = s => { const q = Math.sin(n * s) * 43758.5453; return q - Math.floor(q) - .5; };
    f.weave.value.set((R(12.98) * .0009 + Math.sin(fx.time * 2.1) * .0007) * fx.weave, (R(78.23) * .0011 + Math.sin(fx.time * 1.3) * .0005) * fx.weave);
    this.pass(this.final, null);
  }
}
