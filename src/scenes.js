import * as THREE from 'three';
import { mk, tex, rng, TAU, BEAT, clamp, lerp, sm, lin, outCubic, outExpo, inOut, outBack, wob, coverUV, drawCover, F, spaced, spacedL, fitFont } from './util.js';
import { script } from './glyph.js';
import * as P from './props.js';
import { GLSL_NOISE } from './post.js';

// 화면은 가로 16:9. 화각 35도에서 거리 d의 화면 크기는 폭 1.121d, 높이 0.631d
export const V = (...a) => new THREE.Vector3(...a);
export const mixV = (a, b, k) => a.map((v, i) => lerp(v, b[i], k));
export const tall = p => p.aspect < 1.05;
// 물결이 모은 빛의 그물 무늬
export const CAUSTIC = `float caustic(vec2 u, float t){ vec2 p = mod(u*6.28318, 6.28318)-250., i = p; float c = 1.; for(int n=0;n<4;n++){ float T = t*(1.-3.5/float(n+1)); i = p+vec2(cos(T-i.x)+sin(T+i.y), sin(T-i.y)+cos(T+i.x)); c += 1./length(vec2(p.x/(sin(i.x+T)/.005), p.y/(cos(i.y+T)/.005))); } return clamp(pow(abs(1.17-pow(c/4., 1.4)), 8.), 0., 1.); }`;
export const SKY_VS = `varying vec2 v; void main(){ v=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`;
export function base(ctx, { fov = 35, clear = '#070405', envK = .5 } = {}) {
  const scene = new THREE.Scene(); scene.userData.clear = new THREE.Color(clear); scene.environment = ctx.env; scene.environmentIntensity = envK;
  return { scene, cam: new THREE.PerspectiveCamera(fov, TALL ? 9 / 16 : 16 / 9, 1, 420) };
}
export function look(cam, pos, at, t, amt = 1, roll = 0) {
  const d = Math.hypot(pos[0] - at[0], pos[1] - at[1], pos[2] - at[2]) * .0042 * amt;
  cam.position.set(pos[0] + wob(t * .7, 1) * d, pos[1] + wob(t * .8, 2) * d, pos[2]); cam.up.set(0, 1, 0);
  if (Math.abs(pos[0] - at[0]) + Math.abs(pos[2] - at[2]) < Math.abs(pos[1] - at[1]) * .3) cam.up.set(0, 0, -1);
  cam.lookAt(at[0] + wob(t * .9, 3) * d, at[1] + wob(t * .6, 4) * d, at[2]); cam.rotateZ(roll + wob(t * .5, 5) * .004 * amt);
}
export function bokeh(scene, n, seed, box, at, colors, size = [.25, .7], k = 7) {
  const m = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 12, 8), new THREE.MeshBasicMaterial(), n), r = rng(seed), o = new THREE.Object3D(), c = new THREE.Color();
  for (let i = 0; i < n; i++) { o.position.set(at[0] + (r() - .5) * box[0], at[1] + (r() - .5) * box[1], at[2] + (r() - .5) * box[2]); o.scale.setScalar(lerp(size[0], size[1], r())); o.updateMatrix(); m.setMatrixAt(i, o.matrix); m.setColorAt(i, c.set(colors[r() * colors.length | 0]).multiplyScalar(k * lerp(.3, 1, r()))); }
  m.frustumCulled = false; scene.add(m); return m;
}
export const plane = (w, h, mat) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat); m.receiveShadow = true; return m; };
export const photoTex = p => p.tex ??= tex(p.canvas);
export const table = (scene, y = 0) => { const w = plane(260, 260, P.woodMat()); w.rotation.x = -Math.PI / 2; w.position.y = y; scene.add(w); return w; };
export const setAll = (m, n, f) => { const o = new THREE.Object3D(); for (let i = 0; i < n; i++) { f(o, i); o.updateMatrix(); m.setMatrixAt(i, o.matrix); } m.instanceMatrix.needsUpdate = true; };
// 인화지 한 장. ppt 정보는 PPT로 내보낼 때 같은 자리에 사진과 글자를 따로 놓는 데 쓴다
export function print(p, w, { style = 'print', caption = '', stamp = '', W, seed = 1, curl = .5 } = {}) { const m = P.printMesh(P.printCanvas(p, { style, caption, stamp, ...(W && { W }) }), w, { seed, curl }); m.userData.ppt = { p, style, caption }; return m; }
// 사진을 3:2 필름 한 칸씩 나눈다. 세로 사진은 하프 카메라처럼 두 장을 한 칸에 넣는다
function cells(ctx, n, slots) {
  const all = [...Array(slots)].map((_, i) => ctx.pick(i)), out = []; let q = 0; const put = (...ix) => { const c = ix.map(i => all[i % slots]); c.slots = ix.map(i => i % slots); out.push(c); };
  for (let i = 0; i < n; i++) { const a = q++; if (!tall(all[a % slots])) { put(a); continue; } let j = 0; while (j < slots && !tall(all[(q + j) % slots])) j++; put(a, q + j); if (j === 0) q++; } return out;
}
const softTex = p => { const [c, g] = mk(192, 108); g.filter = 'blur(7px)'; drawCover(g, p, -14, -8, 220, 124); return tex(c); };

// 화면에서 눌러 바꿀 수 있는 자리. m의 로컬 좌표에서 [x, y, w, h] 영역이 사진 slot번 또는 글자 key다
const CAP = { x: 0, y: -.42, w: .92, h: .14 };
export const tag = (m, slot, key) => { const { w, h } = m.userData, o = [{ m, slot, w, h }]; if (key) o.push({ m, key, x: 0, y: CAP.y * h, w: w * CAP.w, h: h * CAP.h }); return o; };

// 1. 창가의 필름카메라 → 셔터
function camera(ctx) {
  const { scene, cam } = base(ctx, { clear: '#0b0605', envK: .62 }), c = P.filmCamera(ctx.data.year); scene.add(c.G); table(scene, -3.42);
  P.sunLight(scene, { pos: [-40, 38, 34], k: 5.2, angle: .5 }); const rim = new THREE.DirectionalLight('#ff9a50', 2.2); rim.position.set(24, 14, -30); scene.add(rim);
  bokeh(scene, 90, 5, [190, 50, 30], [0, 14, -85], ['#ffb460', '#ff8040', '#ffe0a8', '#7aa0e0'], [.5, 1.5], 5);
  const can = P.filmCan(ctx.data.year); can.position.set(-11.2, -3.3, 4.6); can.rotation.y = -.7; scene.add(can); const can2 = P.filmCan(ctx.data.year); can2.rotation.set(0, 1.1, Math.PI / 2); can2.position.set(-12.6, -2.1, -3); scene.add(can2);
  const cap = P.gradCap(); cap.scale.setScalar(.95); cap.position.set(15.5, -2.7, -8); cap.rotation.y = .55; scene.add(cap);
  const pr = print(ctx.pick(0), 7.4, { stamp: ctx.data.date, seed: 4 }); pr.rotation.set(-Math.PI / 2, 0, .42); pr.position.set(11.4, -3.35, 6.4); scene.add(pr);
  const dust = P.dustPoints(420, [74, 34, 46], 2, .2, '#ffd9a0', 1.6); scene.add(dust); const beam = P.shafts(120, 62, { k: .42 }); beam.position.set(6, 8, -20); scene.add(beam); c.pupilMat.map = photoTex(ctx.hero);
  return {
    scene, cam, spots: tag(pr, 0), update(t, T) {
      const k = inOut(lin(.2, 5.2, t)), k2 = sm(5.4, 7.5, t);
      const pos = mixV(mixV([-5.2, 1.0, 12.5], [6.4, 4.4, 30.5], k), [-.2, .1, 14.4], k2 * k2), at = mixV(mixV([-1.4, .1, 4], [.5, .1, 0], k), [-.2, -.1, 4], k2);
      look(cam, pos, at, T, 1, lerp(-.05, .012, k)); dust.position.set(t * .35, Math.sin(t * .3), 0); dust.rotation.y = t * .012; beam.userData.tick(t);
      const cock = sm(3.75, 4.3, t) * (1 - sm(4.4, 4.85, t)); c.lever.rotation.y = -cock * 1.9; c.L.rotation.z = -.5 * (1 - sm(.4, 3.2, t));
      const press = sm(6.7, 7.1, t); c.button.position.y = 4.75 - press * .16; c.iris(lerp(.95, .25, sm(1.2, 3, t)) + .7 * sm(5, 6.2, t) - .85 * sm(7.08, 7.22, t));
      c.pupilMat.color.setScalar(.1 + .5 * sm(5, 7, t));
      return { focus: cam.position.distanceTo(V(-.2, 0, 4.6)), ap: lerp(3.2, 3.8, k) * (1 - k2 * .4), fade: sm(0, 1.1, t), leak: .32 * sm(.2, 2, t) * (1 - sm(2, 4.4, t)), leakSeed: .15, exposure: 1.12, ao: .9 };
    },
  };
}
// 2. 첫 사진 + 타이틀
function title(ctx) {
  const { scene, cam } = base(ctx), p = ctx.pick(0), port = tall(p), w = port ? 25.5 : 66, h = port ? 38 : 37.2, d = ctx.data;
  const m = new THREE.Mesh(coverUV(new THREE.PlaneGeometry(w, h), p, w / h), new THREE.MeshBasicMaterial({ map: photoTex(p) })); m.position.x = port ? 15.6 : 0; scene.add(m); m.userData.ppt = { p, flat: true }; m.userData.w = w; m.userData.h = h;
  if (port) { const b = new THREE.Mesh(new THREE.PlaneGeometry(74, 41.6), new THREE.MeshBasicMaterial({ map: softTex(p), color: new THREE.Color(.34, .3, .28) })); b.position.z = -5; scene.add(b); }
  const dust = P.dustPoints(190, [58, 30, 22], 8, .22, '#ffe2b0', 1.6); dust.position.z = 18; scene.add(dust); const X = 150;
  return {
    scene, cam, prints: [m], spots: tag(m, 0), textAt: 1.6, update(t, T) { look(cam, [lerp(-.5, .5, t / 5), lerp(-.6, .4, t / 5), lerp(53, 47.5, outCubic(t / 5))], [0, lerp(-.6, .4, t / 5), 0], T, .8, lerp(.01, -.004, t / 5)); dust.position.y = t * .5; m.material.color.setScalar(lerp(1, port ? .94 : .82, sm(.4, 1.4, t))); return { focus: cam.position.z, ap: 3, leak: .5 * (1 - sm(.2, 2.6, t)) + .12, leakSeed: port ? .1 : .8, hal: .32 }; },
    shade(g, k) { const s = g.createLinearGradient(0, 0, 1240, 0); s.addColorStop(0, `rgba(18,8,6,${(port ? .66 : .8) * k})`); s.addColorStop(.55, `rgba(18,8,6,${(port ? .5 : .5) * k})`); s.addColorStop(1, 'rgba(18,8,6,0)'); g.fillStyle = s; g.fillRect(0, 0, 1240, 1080); },
    text(g, t) {
      const a = (s, e = .9) => sm(s, s + e, t); this.shade(g, sm(.2, 1.2, t)); g.fillStyle = '#fff4dd'; g.textAlign = 'left';
      g.globalAlpha = a(.35); g.font = F.sans(33); spacedL(g, `CLASS OF ${d.year}`, X + 6, 318, lerp(24, 13, outCubic(a(.35, 2.2))));
      const z = fitFont(g, d.big, F.serif, 310, 850, -.03); let x = X - z * .04; [...d.big].forEach((c, i) => { g.font = F.serif(z); const cw = g.measureText(c).width - z * .03, k = outExpo(lin(.6 + i * .24, 1.9 + i * .24, t)); g.globalAlpha = k; g.fillText(c, x + (1 - k) * 70, 638); x += cw; });
      g.globalAlpha = a(1.4); g.fillRect(X + 4, 708, 560 * outCubic(a(1.4, 1.2)), 2.5);
      if (d.name) { fitFont(g, d.name, F.pen, 126, 860); g.fillText(d.name, X, 842); } g.globalAlpha = a(1.9); if (d.school) { const q = fitFont(g, d.school, F.serif, 38, 840, .14); spacedL(g, d.school, X + 4, 922, q * .14); }
      g.globalAlpha = a(2.3, .1) * (.88 + .12 * Math.sin(t * 40)); g.font = F.sans(37); g.textAlign = 'right'; g.fillStyle = '#ff9a45'; g.fillText(d.date, 1826, 1010);
    },
    ppt: () => [{ k: 'date', s: `CLASS OF ${d.year}`, x: X, y: 270, w: 860, h: 70, font: 'sans', size: 33, gap: 13, color: 'FFF4DD' }, { k: 'big', s: d.big, x: X, y: 340, w: 880, h: 350, font: 'serif', size: 300, fit: 850, color: 'FFF4DD' }, { rule: 1, x: X + 4, y: 708, w: 560, color: 'FFF4DD' }, { k: 'name', s: d.name, x: X, y: 735, w: 880, h: 140, font: 'pen', size: 126, fit: 860, color: 'FFF4DD' }, { k: 'school', s: d.school, x: X, y: 880, w: 880, h: 64, font: 'serif', size: 38, fit: 780, gap: 5, color: 'FFF4DD' }, { k: 'date', s: d.date, x: 1420, y: 965, w: 410, h: 64, font: 'sans', size: 37, align: 'right', color: 'FF9A45' }],
  };
}
// 3. 끝없이 흐르는 필름
const SW = 17, PITCH = SW * 38 / 35;
const stripAt = s => { const a = .34 * Math.sin(s * .055 + .4); return { p: V(s, Math.sin(s * .05) * 1.4, Math.sin(s * .08) * 3.4), r: V(.04 * Math.sin(s * .1), Math.cos(a), Math.sin(a)) }; };
export function stripFrame(ps, n, holes = false) {
  const W = 1216, H = 1120, [c, g] = mk(W, H); g.fillStyle = '#1c0d07'; g.fillRect(0, 0, W, H); const w = ps.length > 1 ? 554 : 1152, cut = f => { g.save(); g.globalCompositeOperation = 'destination-out'; g.beginPath(); f(); g.fill(); g.restore(); };
  ps.forEach((p, i) => { const x = 32 + i * 598; if (holes) return cut(() => g.roundRect(x, 176, w, 768, 14)); g.save(); g.beginPath(); g.roundRect(x, 176, w, 768, 14); g.clip(); drawCover(g, p, x, 176, w, 768); g.restore(); });
  for (let i = 0; i < 8; i++) for (const y of [62, H - 152]) cut(() => g.roundRect(44 + i * 152, y, 64, 90, 15));
  g.fillStyle = '#ffab3d'; g.font = F.sans(34); g.textAlign = 'left'; g.fillText(`GRAD 400     ${n}`, 60, 42); g.fillText(`▸ ${n}A`, 820, 42); g.fillText(`SAFETY FILM     ${n}`, 420, H - 14); return c;
}
function strip(ctx) {
  const { scene, cam } = base(ctx, { clear: '#080304', envK: .75 }), N = 10, list = cells(ctx, N, 8);
  const ribbon = (s0, s1) => { const g = new THREE.PlaneGeometry(1, 1, 26, 8), q = g.attributes.position; for (let i = 0; i < q.count; i++) { const v = q.getY(i), { p, r } = stripAt(lerp(s0, s1, .5 + q.getX(i))); q.setXYZ(i, p.x + r.x * v * SW, p.y + r.y * v * SW, p.z + r.z * v * SW + (v * v - .1) * 1.4); } g.computeVertexNormals(); return g; };
  const main = new THREE.Group(), mats = list.map((ps, i) => new THREE.MeshPhysicalMaterial({ map: tex(stripFrame(ps, i + 1)), color: '#0c0806', emissive: '#fff', emissiveIntensity: .95, alphaTest: .5, side: 2, roughness: .22, clearcoat: .8, clearcoatRoughness: .1, iridescence: .35, iridescenceIOR: 1.5, iridescenceThicknessMinimum: 240, iridescenceThicknessMaximum: 520 })); mats.forEach((m, i) => { m.emissiveMap = m.map; main.add(new THREE.Mesh(ribbon((i - 1.5) * PITCH, (i - .5) * PITCH), m)); }); scene.add(main);
  for (const [y, z, rz, x0, k] of [[17, -36, .1, -30, 1], [-20, -52, -.13, -50, 1.1], [-8.6, 15, .05, 0, .42]]) { const G = new THREE.Group(); G.position.set(x0, y, z); G.rotation.z = rz; G.scale.setScalar(k); for (let i = 0; i < 16; i++) G.add(new THREE.Mesh(ribbon((i - 2.5) * PITCH, (i - 1.5) * PITCH), mats[(i * 3 + 2) % N])); scene.add(G); }
  bokeh(scene, 190, 9, [300, 110, 40], [60, 0, -100], ['#ff9a3c', '#ffcf7a', '#ff5a2a', '#ffe8c0'], [.5, 1.8], 5); const sun = new THREE.DirectionalLight('#ffbf80', 2.5); sun.position.set(-20, 20, 30); scene.add(sun);
  const lamp = new THREE.Mesh(new THREE.SphereGeometry(3.4, 24, 16), new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffd49a').multiplyScalar(11) })); scene.add(lamp); // 필름 뒤의 영사기 불빛. 구멍을 지날 때마다 빛줄기가 샌다
  const pos = t => { const b = t / (BEAT * 2), i = Math.floor(b); return (i + inOut(clamp((b - i) * 1.35))) * PITCH; };
  const spots = list.flatMap((c, i) => c.slots.map((slot, j) => { const n = c.length, w = n > 1 ? 554 : 1152, u0 = (32 + j * 598) / 1216, u1 = u0 + w / 1216, at = (u, v) => { const { p, r } = stripAt(lerp((i - 1.5) * PITCH, (i - .5) * PITCH, u)); return [p.x + r.x * v * SW, p.y + r.y * v * SW, p.z + r.z * v * SW + (v * v - .1) * 1.4]; }, a = .5 - 176 / 1120, b = .5 - 944 / 1120; return { m: main, slot, pts: [at(u0, a), at(u1, a), at(u1, b), at(u0, b)] }; }));
  return { scene, cam, cells: list, hide: [main], spots, update(t, T) { const s = pos(t) + lerp(-5, 0, outCubic(lin(0, 1.6, t))), { p } = stripAt(s), z = lerp(29.5, 34.5, .5 - .5 * Math.cos(t * .8)), a = Math.sin(t * .55 + .6) * .3; look(cam, [p.x + Math.sin(a) * z, p.y + 2.6 * Math.sin(t * .5), p.z + Math.cos(a) * z], [p.x, p.y, p.z], T, 1.4, .06 * Math.sin(t * .7)); lamp.position.set(p.x + 16 - t * 3, p.y + 20, -72); return { sun: lamp.position.toArray(), rays: .12, flare: .3, focus: cam.position.distanceTo(p), ap: 3.4, hal: .42, bloom: .2, leak: .2 + .18 * Math.sin(t * 1.3) ** 2, leakSeed: .1, ca: 1.7 }; } };
}
// 4. 암실: 하얀 인화지 위로 사진이 떠오른다
function darkroom(ctx) {
  const { scene, cam } = base(ctx, { clear: '#050001', envK: .05 }), first = ctx.pick(0), ps = tall(first) ? [first, ctx.pick(1)] : [first], w = ps.length > 1 ? 11 : 22.4;
  const bench = plane(240, 200, new THREE.MeshStandardMaterial({ color: '#2a2220', roughness: .7 })); bench.rotation.x = -Math.PI / 2; bench.position.y = -1.2; scene.add(bench);
  const tm = new THREE.MeshPhysicalMaterial({ color: '#d9d2c8', roughness: .35, clearcoat: .5 }), box = (a, b, c, x, y, z) => { const m = new THREE.Mesh(new THREE.BoxGeometry(a, b, c), tm); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; scene.add(m); };
  box(33, .4, 21, 0, -1, 0); for (const s of [-1, 1]) { box(.6, 2.6, 21.6, s * 16.5, 0, 0); box(33.6, 2.6, .6, 0, 0, s * 10.6); }
  const steel = new THREE.MeshStandardMaterial({ color: '#cfcac2', metalness: 1, roughness: .28 }); for (const s of [-1, 1]) { const o = new THREE.Mesh(new THREE.BoxGeometry(.5, .16, 15), steel); o.position.set(20.6 + s * .5, -.6, 1); o.rotation.y = .28 + s * .035; o.castShadow = true; scene.add(o); }
  const frag = `varying vec2 v; uniform sampler2D map; uniform float dev, light, time; ${GLSL_NOISE} ${CAUSTIC}
    void main(){ vec2 w = vec2(vn(v*7.+time*.5), vn(v*7.+30.-time*.45))-.5; vec3 c = texture2D(map, v+w*.007).rgb; float l = dot(c, vec3(.3,.59,.11));
    float n = fbm(v*3.+4.)*.45; float k = smoothstep(0., .5, dev*1.7 - n - l*.55); vec3 paper = vec3(.86,.82,.76); vec3 im = mix(paper, c, k);
    float ca = caustic(v*vec2(1.5,1.)*1.6+w*.12, time*.55); float g = dot(im, vec3(.3,.59,.11));
    vec3 red = vec3(1.35,.075,.03)*g*(.75+.35*(1.-length(v-.5))); gl_FragColor = vec4(mix(red, im*1.02, light) + ca*mix(vec3(.5,.035,.012), vec3(.2,.19,.17), light), 1.); }`;
  const sheets = ps.map((p, i) => { const cv = P.printCanvas(p, { W: ps.length > 1 ? 1000 : 1400 }), h = w * cv.height / cv.width, U = { map: { value: tex(cv) }, dev: { value: 0 }, light: { value: 0 }, time: { value: 0 } }, m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.ShaderMaterial({ uniforms: U, vertexShader: SKY_VS, fragmentShader: frag })); m.userData = { w, h, U, x: ps.length > 1 ? (i ? 7.1 : -7.1) : 0, ppt: { p, style: 'print', caption: '' } }; scene.add(m); return m; });
  const glow = { time: { value: 0 }, light: { value: 0 } }, floor = new THREE.Mesh(new THREE.PlaneGeometry(32.4, 20.6), new THREE.ShaderMaterial({ uniforms: glow, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: SKY_VS, fragmentShader: `varying vec2 v; uniform float time, light; ${CAUSTIC}
    void main(){ vec2 e = smoothstep(vec2(0.), vec2(.08), v)*smoothstep(vec2(0.), vec2(.08), 1.-v); gl_FragColor = vec4(caustic(v*vec2(3.1,2.), time*.5)*mix(vec3(.42,.03,.01), vec3(.3,.27,.22), light)*e.x*e.y, 1.); }` })); floor.rotation.x = -Math.PI / 2; floor.position.y = -.76; scene.add(floor); // 쟁반 바닥에 일렁이는 물빛
  const wn = ripple ??= pixelsNormal(), water = plane(32.4, 20.6, new THREE.MeshPhysicalMaterial({ color: '#1a0505', transparent: true, opacity: .13, roughness: .05, normalMap: wn, normalScale: new THREE.Vector2(.35, .35), clearcoat: 1, clearcoatRoughness: .04, depthWrite: false })); water.rotation.x = -Math.PI / 2; water.position.y = .75; scene.add(water);
  const red = new THREE.SpotLight('#ff1c08', 9000, 0, .95, .7, 2); red.position.set(-13, 34, -18); red.castShadow = true; red.shadow.mapSize.set(1024, 1024); red.shadow.radius = 5; scene.add(red, red.target); const white = new THREE.DirectionalLight('#ffe6c4', 0); white.position.set(20, 40, 10); scene.add(white);
  const hang = [0, 1, 0, 1].map((i, j) => { const o = P.printMesh(P.printCanvas(ctx.pick(i + 1)), 7.4, { seed: j, curl: .8 }), x = [-20, -7, 7.5, 20.5][j]; o.position.set(x, 5, -18 - (j % 2) * 3); o.rotation.set(-.35, -x * .014, (j % 2 ? -.06 : .05)); scene.add(o); return o; });
  return {
    scene, cam, prints: sheets, spots: [...sheets.flatMap((m, i) => tag(m, i)), ...hang.flatMap((m, j) => tag(m, (j + 1) % 2))], update(t, T) {
      const k = inOut(lin(0, 6.6, t)); look(cam, mixV([-15, 21, 27], [0, 38, 8.5], k), mixV([-2, 0, 0], [0, 0, 0], k), T, 1.2, lerp(-.1, .012, k)); wn.offset.set(t * .025, t * .018); hang.forEach((o, i) => { o.rotation.z = (i % 2 ? -.06 : .05) + Math.sin(t * 1.1 + i) * .02; });
      const on = sm(6.45, 6.9, t); sheets.forEach((m, i) => { const q = i * 2.1; m.rotation.set(-Math.PI / 2 + Math.sin(t * 1.2 + q) * .012, Math.sin(t * .9 + q) * .018, (i ? -.045 : .035) + Math.sin(t * .6 + q) * .02); m.position.set(m.userData.x + Math.sin(t * .7 + q) * .22, .3 + Math.sin(t * 1.4 + q) * .06, Math.cos(t * .6 + q) * .22); const U = m.userData.U; U.dev.value = sm(.7 + i * .5, 5.2 + i * .6, t) * 1.05; U.time.value = t + q; U.light.value = on; });
      glow.time.value = t; glow.light.value = on; red.intensity = 9000 * (1 - on); white.intensity = 3 * on; scene.environmentIntensity = lerp(.05, .7, on);
      return { focus: cam.position.distanceTo(V(0, .3, 0)), ap: 3.2, hal: .3 + .25 * (1 - on), warm: on, sat: 1.1, vig: .72, exposure: 1.1 - .12 * on, ao: .75 };
    },
  };
}
let ripple = null; export const forgetScenes = () => { ripple = null; }; // 물결 무늬는 한 번만 만든다
export function pixelsNormal() { const S = 256, [c, g] = mk(S, S), d = g.createImageData(S, S), H = (x, y) => { let s = 0; for (const [a, b, p, k] of [[1, 2, 0, 1], [3, -1, 1, .7], [-2, 4, 2, .5], [5, 3, 4, .3], [-4, -6, 5, .22]]) s += k * Math.sin((a * x + b * y) / S * TAU + p); return s; }; for (let y = 0, i = 0; y < S; y++) for (let x = 0; x < S; x++) { d.data[i++] = 128 + (H(x + 1, y) - H(x - 1, y)) * 480; d.data[i++] = 128 + (H(x, y + 1) - H(x, y - 1)) * 480; d.data[i++] = 255; d.data[i++] = 255; } g.putImageData(d, 0, 0); return tex(c, { srgb: false, repeat: [3.4, 2.2] }); }
// 5. 셔터 박자에 맞춘 연속 컷
function cuts(ctx) {
  const { scene, cam } = base(ctx, { clear: '#0a0605' }), H = 32.2, W = 57.2, shots = []; let n = 0; const all = [...Array(12)].map((_, i) => ctx.pick(i)), ports = all.filter(tall);
  const spots = [], pl = (p, slot, w, h, x = 0, y = 0, dim = 1) => { const m = new THREE.Mesh(coverUV(new THREE.PlaneGeometry(w, h), p, w / h), new THREE.MeshBasicMaterial({ map: photoTex(p), color: new THREE.Color(dim, dim, dim) })); m.position.set(x, y, 0); spots.push({ m, slot, w, h }); return m; };
  const shot = (b0, b1, list, anim) => { const G = new THREE.Group(); list.forEach(m => G.add(m)); G.visible = false; scene.add(G); shots.push({ a: b0 * BEAT, b: b1 * BEAT, G, anim }); };
  const single = (b0, b1, dir) => {
    const i = n++, p = ctx.pick(i);
    if (!tall(p)) return shot(b0, b1, [pl(p, i % 12, W * 1.08, H * 1.08)], (G, k) => { const e = outExpo(k); G.scale.setScalar(lerp(dir > 0 ? 1.2 : 1.0, dir > 0 ? 1.02 : 1.12, e) + k * .015); G.position.x = lerp(-.8, .8, k) * dir; G.rotation.z = (1 - e) * .03 * dir; });
    const at = ports.indexOf(p), C = 23.4, S = (W - C) / 2 - .4, ms = [pl(p, i % 12, C, H * 1.06), ...[-1, 1].map((s, j) => pl(ports[(at + j + 1) % ports.length], all.indexOf(ports[(at + j + 1) % ports.length]), S + 1, H * 1.06, s * (C / 2 + .4 + S / 2 + .5), 0, .4))]; // 세로 사진은 삼면 구성으로
    shot(b0, b1, ms, (G, k) => { const e = outExpo(k); ms[0].scale.setScalar(1 + k * .02); ms[1].position.y = (1 - e) * 9 * dir; ms[2].position.y = -(1 - e) * 9 * dir; G.scale.setScalar(lerp(1.1, 1.01, e)); G.rotation.z = (1 - e) * .02 * dir; });
  };
  const triple = (b0, b1) => { const w = W / 3 - .3, ms = [0, 1, 2].map(i => pl(ctx.pick(n), n++ % 12, w, H * 1.04, (i - 1) * W / 3)); shot(b0, b1, ms, (G, k, t) => ms.forEach((m, i) => { m.position.y = (i % 2 ? -1 : 1) * H * 1.06 * (1 - outExpo(lin(i * .16, i * .16 + .5, t))); m.scale.setScalar(1 + k * .02); })); };
  const grid = (b0, b1) => { const ms = [], cw = W / 4, ch = cw / 1.5, cs = cells(ctx, 12, 12); for (let y = -2; y <= 2; y++) for (let x = -3; x <= 3; x++) { const c = cs[(Math.abs(y * 5 + x * 3 + 41)) % 12], w = c.length > 1 ? cw / 2 : cw; c.forEach((p, i) => ms.push(pl(p, c.slots[i], w - .28, ch - .28, x * cw + (c.length > 1 ? (i - .5) * w : 0), y * ch))); } shot(b0, b1, ms, (G, k) => { const e = inOut(k); G.scale.setScalar(lerp(1.02, 3.9, e * e)); G.rotation.z = lerp(-.08, 0, e); G.position.x = (1 - e) * 3; }); };
  single(0, 1, 1); single(1, 2, -1); triple(2, 4); single(4, 5, 1); single(5, 6, -1); grid(6, 8); single(8, 8.5, 1); single(8.5, 9, -1); single(9, 9.5, 1); single(9.5, 10, -1); single(10, 12, 1);
  return {
    scene, cam, mosaic: all, spots, textAt: 0, ppt: () => [{ k: 'date', s: ctx.data.date, x: 1500, y: 944, w: 330, h: 60, font: 'sans', size: 32, align: 'right', color: 'FF9A45' }], update(t, T) { let hit = 0; for (const s of shots) { s.G.visible = t >= s.a - 1e-4 && t < s.b - 1e-4; if (s.G.visible) { s.anim(s.G, (t - s.a) / (s.b - s.a), t - s.a); hit = Math.exp(-(t - s.a) * 16); } } look(cam, [0, 0, 50], [0, 0, 0], T, 1.2); return { focus: 50, ap: 0, flash: hit * .3, ca: 1 + hit * 7, leak: .14 + hit * .25, leakSeed: Math.floor(t / BEAT) % 2 ? .1 : .9, hal: .3 }; },
    text(g, t) { const i = Math.floor(t / BEAT); g.strokeStyle = 'rgba(255,244,221,.85)'; g.lineWidth = 3.5; for (const [x, y, a, b] of [[72, 72, 1, 1], [1848, 72, -1, 1], [72, 1008, 1, -1], [1848, 1008, -1, -1]]) { g.beginPath(); g.moveTo(x + a * 70, y); g.lineTo(x, y); g.lineTo(x, y + b * 70); g.stroke(); } g.font = F.sans(32); g.fillStyle = '#ff9a45'; g.shadowColor = 'rgba(0,0,0,.6)'; g.shadowBlur = 10; g.textAlign = 'left'; g.fillText(`${String(i + 7).padStart(2, '0')}A   GRAD 400`, 100, 984); g.textAlign = 'right'; g.fillText(ctx.data.date, 1820, 984); },
  };
}
// 6. 책상 위로 쏟아지는 인화지
function tableScene(ctx) {
  const { scene, cam } = base(ctx, { clear: '#100805', envK: .42 }), caps = ctx.data.caps; table(scene); P.sunLight(scene, { pos: [-46, 58, -26], k: 5.6, angle: .46 });
  const spots = [[-17.4, -3.4, .15, 10.4], [-6.6, -5.6, -.1, 9.4], [6.2, -5.2, .07, 10.6], [17.2, -3.6, -.15, 9.8], [-11.2, 6, -.09, 10.2], [12.4, 6.4, .11, 10], [.6, 2.4, -.045, 11.8]];
  const items = spots.map(([x, z, r, w], i) => { const p = ctx.pick(i), pol = i % 2 === 1 || i === 6, m = print(p, pol ? w * .92 : tall(p) ? w * .84 : w * 1.18, { style: pol ? 'polaroid' : 'print', caption: pol ? caps[i === 6 ? 3 : i >> 1] : '', stamp: ctx.data.date, seed: i + 3, curl: .55 }); scene.add(m); return { m, i, key: pol ? 'cap' + (i === 6 ? 3 : i >> 1) : '', x, z, r, y: .06 + i * .13, at: [0, 1, 2, 3, 4, 5, 7][i] * BEAT }; });
  const dust = P.dustPoints(240, [56, 26, 34], 21, .16, '#ffdca8', 1.3); dust.position.y = 16; scene.add(dust);
  const pn = 230, pet = P.petals(pn, 4), r = rng(8), pd = [...Array(pn)].map(() => [(r() - .5) * 62, (r() - .5) * 36, r() * TAU, lerp(.35, .8, r()), r() * 6.5, r()]); scene.add(pet);
  const cap = P.gradCap(); cap.scale.setScalar(.8); cap.position.set(-23, 1.1, 9.4); cap.rotation.set(.05, .5, .05); scene.add(cap); const can = P.filmCan(ctx.data.year); can.rotation.set(0, .4, Math.PI / 2); can.position.set(24, 1.35, 7.4); scene.add(can);
  return { scene, cam, prints: items.map(o => o.m), spots: items.flatMap(o => tag(o.m, o.i, o.key)), update(t, T) {
    for (const o of items) { const k = lin(o.at - .42, o.at, t), e = k * k, s = Math.exp(-Math.max(0, t - o.at) * 11) * Math.sin(Math.max(0, t - o.at) * 34) * .12; o.m.visible = k > 0; o.m.position.set(o.x + (1 - e) * 5, o.y + (1 - e) * 24, o.z + (1 - e) * 7); o.m.rotation.set(-Math.PI / 2 + (1 - e) * .9 + s * .12, (1 - e) * -.5, o.r + (1 - e) * 1.1); }
    setAll(pet, pn, (o, i) => { const [x, z, a, s, d, q] = pd[i], h = Math.max(1.05 + q * .1, 26 - Math.max(0, t + 3.2 - d) * 6.5), f = h > 1.2 ? 1 : 0; o.position.set(x + f * Math.sin(t * 2 + a) * 1.2, h, z); o.rotation.set(-Math.PI / 2 + f * Math.sin(t * 3 + a), f * Math.cos(t * 2.4 + a) * .8, a + f * t); o.scale.setScalar(s); });
    dust.position.set(t * .3, 16 - t * .25, 0); const k = inOut(t / 7.5); look(cam, mixV([9, 34, 15], [-.6, 41.5, 4], k), mixV([5, 0, 1], [0, 0, .4], k), T, 1.2, lerp(.16, -.03, k)); return { focus: cam.position.distanceTo(V(lerp(5, 0, k), .5, .5)), ap: 3.2, leak: .12, leakSeed: .1, exposure: .9, ao: 1 }; } };
}
// 7. 줄에 걸린 사진과 전구
function line(ctx) {
  const { scene, cam } = base(ctx, { clear: '#1b0d12', envK: .55 }), sky = plane(420, 260, new THREE.ShaderMaterial({ vertexShader: SKY_VS, fragmentShader: `varying vec2 v; ${GLSL_NOISE}
    void main(){ vec3 a=vec3(.85,.3,.1), b=vec3(.16,.07,.16), c=vec3(.03,.03,.09); vec3 k = mix(mix(a,b,smoothstep(.3,.55,v.y)), c, smoothstep(.5,.85,v.y)); k += vec3(1.6,.75,.25)*exp(-length((v-vec2(.62,.36))*vec2(3.6,4.4))*2.6); vec2 p = vec2(v.x*5., v.y*17.); float n = fbm(p+fbm(p*1.6)*.8), m = fbm(p+vec2(.1,-.45)), d = smoothstep(.45,.72,n)*smoothstep(.2,.36,v.y)*smoothstep(.95,.6,v.y); k = mix(k, k*.5+vec3(1.15,.42,.24)*clamp(.35+(n-m)*2.6,0.,1.)*exp(-abs(v.y-.4)*3.6), d*.8); gl_FragColor=vec4(k,1.); }` })); sky.position.set(10, 0, -160); scene.add(sky);
  bokeh(scene, 130, 12, [270, 60, 40], [12, -24, -110], ['#ffb050', '#ffd890', '#ff7038'], [.6, 1.8], 5); const yAt = x => 8.2 + .0011 * (x - 11) ** 2 + .35 * Math.cos(x * .59), wire = new THREE.CatmullRomCurve3([...Array(40)].map((_, i) => V(-52 + i * 3.4, yAt(-52 + i * 3.4), 0)));
  scene.add(new THREE.Mesh(new THREE.TubeGeometry(wire, 220, .06, 6), new THREE.MeshStandardMaterial({ color: '#c7a77c', roughness: .9 }))); const bulbY = i => yAt(-48 + i * 4.2) + 3.6 + Math.sin(i * 1.7) * .9, bulbs = new THREE.InstancedMesh(new THREE.SphereGeometry(.42, 16, 12), new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffbf66').multiplyScalar(6) }), 30); setAll(bulbs, 30, (o, i) => { const x = -48 + i * 4.2; o.position.set(x, bulbY(i), -5); }); scene.add(bulbs);
  const metal = new THREE.MeshStandardMaterial({ color: '#2a1d16', roughness: .6 }), caps = new THREE.InstancedMesh(new THREE.CylinderGeometry(.17, .22, .5, 14), metal, 30); setAll(caps, 30, (o, i) => o.position.set(-48 + i * 4.2, bulbY(i) + .58, -5)); scene.add(caps); // 전구는 늘어진 전선에 달린다
  scene.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([...Array(59)].map((_, j) => V(-48 + j * 2.1, j % 2 ? (bulbY(j >> 1) + bulbY((j >> 1) + 1)) / 2 + .42 : bulbY(j / 2) + .84, -5))), 290, .05, 5), metal));
  const pin = new THREE.MeshStandardMaterial({ color: '#c89a62', roughness: .7 }), prints = [], items = [...Array(8)].map((_, i) => { const x = -26 + i * 10.6, G = new THREE.Group(), pol = i % 2 === 0, m = print(ctx.pick(i), 9.2, { style: pol ? 'polaroid' : 'print', caption: pol ? ctx.data.lineCaps[i >> 1] : '', seed: i + 20, curl: .7 }); m.position.y = -m.userData.h / 2 + .4; G.add(m); prints.push(m); for (const s of [-1, 1]) { const q = new THREE.Mesh(new THREE.BoxGeometry(.42, 1.7, .5), pin); q.position.set(s * 2.9, .1, .12); G.add(q); } G.position.set(x, yAt(x), 0); scene.add(G); return G; });
  const key = new THREE.DirectionalLight('#ffd0a0', 2.6); key.position.set(-14, 16, 30); const back = new THREE.DirectionalLight('#ff8a3a', 3); back.position.set(20, 4, -30); scene.add(key, back);
  return { scene, cam, prints, spots: prints.flatMap((m, i) => tag(m, i, i % 2 ? '' : 'line' + (i >> 1))), update(t, T) { items.forEach((G, i) => { G.rotation.x = Math.sin(t * 1.5 + i * .9) * .07; G.rotation.y = Math.sin(t * .9 + i) * .08; }); const x = lerp(-2, 24, .5 - .5 * Math.cos(Math.PI * clamp(t / 5 * .92 + .04))); look(cam, [x - 6, 2.4, 35], [x, 2.9, 0], T, 1.6, .02 * Math.sin(t)); return { focus: 35.5, ap: 4.6, bloom: .24, hal: .42, leak: .16, leakSeed: .9, sun: [60.4, -36.4, -159], rays: .9, flare: .5 }; } };
}
// 8. 손편지
function letter(ctx) {
  const { scene, cam } = base(ctx, { clear: '#100805', envK: .3 }); table(scene); P.sunLight(scene, { pos: [-46, 56, -22], k: 3.9, angle: .42 });
  const W = 1600, H = 1120, PW = 26, PH = PW * H / W, OX = -5.4, GAP = 420, TW = 1330, [cv, g] = mk(W, H), [bg, b] = mk(W, H), r = rng(5); b.fillStyle = '#f7eedb'; b.fillRect(0, 0, W, H); for (let i = 0; i < 3400; i++) { b.fillStyle = `rgba(130,95,50,${r() * .05})`; b.fillRect(r() * W, r() * H, r() * 5, 1.5); }
  const { message, name, from } = ctx.data, wrap = z => { g.font = F.pen(z); const out = []; for (const para of message.split('\n')) { let l = ''; for (const w of para.split(/(\s+)/)) { if (g.measureText(l + w).width <= TW) { l += w; continue; } if (l.trim()) out.push(l.trim()); l = ''; for (const ch of w.trim()) { if (g.measureText(l + ch).width > TW) { out.push(l); l = ''; } l += ch; } } out.push(l.trim()); } return out; };
  let z = 104, lines = wrap(z); while (lines.length * z * 1.24 > 640 && z > 26) { z *= .95; lines = wrap(z); } const gap = z * 1.24, y0 = 330 + Math.max(0, (640 - lines.length * gap) * .4);
  b.strokeStyle = 'rgba(120,80,40,.2)'; b.lineWidth = 2; for (let y = y0 + z * .28; y < 1040; y += gap) { b.beginPath(); b.moveTo(120, y); b.lineTo(W - 120, y); b.stroke(); }
  const to = name ? `${name}에게` : '졸업하는 너에게', rows = [{ s: to, x: 130, y: 200, z: 96 }, ...lines.map((s, i) => ({ s, x: 130, y: y0 + i * gap, z })), ...(from ? [{ s: `${from} 씀`, x: 0, y: 1040, z: 82 }] : [])].filter(o => o.s); let tot = 0;
  rows.forEach((o, i) => { let q = o.z; g.font = F.pen(q); while (g.measureText(o.s).width > W - 220 && q > 24) { q *= .94; g.font = F.pen(q); } o.z = q; o.w = g.measureText(o.s).width; if (!o.x) o.x = W - 130 - o.w; o.sc = script(g, o.s, q); o.len = o.sc.total * q; o.a = tot; tot += o.len + (i < rows.length - 1 ? GAP : 0); });
  const map = tex(cv), paper = new THREE.Mesh(new THREE.PlaneGeometry(PW, PH, 18, 12), P.paperMat(map)), q = paper.geometry.attributes.position; for (let i = 0; i < q.count; i++) q.setZ(i, .1 + (q.getX(i) / (PW / 2)) ** 4 * .5 * (q.getY(i) < 0 ? 1 : .4)); paper.geometry.computeVertexNormals(); paper.rotation.x = -Math.PI / 2; paper.position.x = OX; paper.castShadow = paper.receiveShadow = true; scene.add(paper);
  let last = -1; const ink = p => { const d = p * tot; if (Math.abs(d - last) <= .5) return; if (d < last || last < 0) { g.drawImage(bg, 0, 0); last = 0; } g.fillStyle = '#1b2442'; for (const o of rows) if (d > o.a && last < o.a + o.len) o.sc.draw(g, o.x, o.y, (last - o.a) / o.z, (d - o.a) / o.z); map.needsUpdate = true; last = d; }; // 획 순서대로 이어 긋는다
  const wx = px => (px / W - .5) * PW + OX, wz = py => (py / H - .5) * PH; // 종이 좌표 → 책상 좌표
  const raw = d => { let i = rows.length - 1; while (i > 0 && d < rows[i].a) i--; const o = rows[i], k = d - o.a, at = (o, d) => { const [x, y] = o.sc.at(d / o.z); return [o.x + x, o.y + y]; }; if (k <= o.len || i === rows.length - 1) return [...at(o, clamp(k, 0, o.len)), 0]; const n = rows[i + 1], e = sm(0, GAP, k - o.len), p = at(o, o.len), q = at(n, 0); return [lerp(p[0], q[0], e), lerp(p[1], q[1], e), Math.sin(Math.PI * e)]; };
  const tipAt = d => { let x = 0, y = 0, u = 0; for (let i = -3; i <= 3; i++) { const p = raw(clamp(d + i / 3 * tot * .0045, 0, tot)); x += p[0] / 7; y += p[1] / 7; u += p[2] / 7; } return [wx(x), wz(y), u]; }; // 한 프레임 동안의 평균. 빠른 획도 떨리지 않는다
  const pen = new THREE.Group(), pp = (pts, m) => { const o = new THREE.Mesh(new THREE.LatheGeometry(pts.map(a => new THREE.Vector2(...a)), 40), m); o.castShadow = true; pen.add(o); }, gold = new THREE.MeshStandardMaterial({ color: '#d9a548', metalness: 1, roughness: .22 }), body = new THREE.MeshPhysicalMaterial({ color: '#14182c', roughness: .2, clearcoat: 1 }); pp([[0, 0], [.06, .15], [.3, 1.5], [.34, 1.7]], gold); pp([[.4, 1.6], [.52, 3.6], [.56, 3.7]], body); pp([[.6, 3.7], [.6, 4]], gold); pp([[.6, 4], [.68, 8], [.55, 13], [.3, 13.7], [0, 13.8]], body); scene.add(pen);
  const pr = print(ctx.pick(0), 11, { style: 'polaroid', caption: ctx.data.date, seed: 9, W: 1000 }); pr.position.set(14.6, .25, -.6); pr.rotation.set(-Math.PI / 2, 0, -.085); scene.add(pr);
  const N = 80, pet = P.petals(N, 14), rp = rng(3), pd = [...Array(N)].map(() => { let x, y; do { x = (rp() - .5) * 60; y = (rp() - .5) * 34; } while (Math.abs(x - OX) < PW / 2 + .4 && Math.abs(y) < PH / 2 + .4 || Math.abs(x - 14.6) < 6.4 && Math.abs(y + .6) < 7.6); return [x, y, rp() * TAU, lerp(.4, .85, rp())]; }); setAll(pet, N, (o, i) => { const [x, y, a, s] = pd[i]; o.position.set(x, .2, y); o.rotation.set(-Math.PI / 2, .15, a); o.scale.setScalar(s); }); scene.add(pet);
  return {
    scene, cam, prints: [pr], spots: tag(pr, 0, 'date'), textAt: 0, update(t, T, plate) {
      const p = lin(.5, 7.1, t), d = p * tot, [x, y, air] = tipAt(d), up = sm(7.1, 7.9, t), wr = p > 0 && p < 1 ? 1 - air : 0; ink(plate ? 0 : p); let cx = 0, cy = 0; for (let i = -8; i <= 8; i++) { const a = tipAt(clamp(d + i / 8 * tot * .09, 0, tot)); cx += a[0] / 17; cy += a[1] / 17; }
      pen.position.set(x + Math.sin(t * 31) * .02 * wr + up * 22, .22 + (Math.abs(Math.sin(t * 17)) * .1 * wr) + air * 1.3 + up * 9, y + Math.sin(t * 43) * .02 * wr + up * 9); pen.rotation.set(.62, 0, -.62 + Math.sin(t * 13) * .02 * wr); pen.visible = up < 1;
      const k = inOut(lin(5.4, 8.8, t)), nx = lerp(OX, cx, .55), ny = cy * .8; look(cam, mixV([nx + 1, 21.5, ny + 6.4], [0, 37, 4.6], k), mixV([nx + .6, 0, ny + .5], [0, 0, 0], k), T, 1.2, lerp(-.05, .008, k));
      return { focus: cam.position.distanceTo(V(lerp(x, 0, k), .2, lerp(y, 0, k))), ap: lerp(4.2, 1.8, k), leak: .1, leakSeed: .1, exposure: 1.04, ao: 1 };
    },
    ppt(proj) { const at = (px, py) => proj(wx(px), .15, wz(py)), [ax, ay] = at(130, 200), s = (at(1470, 200)[0] - ax) / 1340, box = (str, px, py, w, h, z, more) => { const [x, y] = at(px, py); return { s: str, x, y, w: w * s, h: h * s, font: 'pen', size: z * s, color: '1B2442', ...more }; }; return [box(to, 116, 95, 1380, 140, rows[0].z, { k: 'name' }), box(lines.join('\n'), 116, y0 - z * 1.02, 1400, lines.length * gap + 20, z, { k: 'message', lead: gap * s, valign: 'top' }), ...(from ? [box(`${from} 씀`, 500, 950, 984, 130, rows.at(-1).z, { k: 'from', align: 'right' })] : [])]; },
  };
}
// 9. 학사모가 날아오르는 하늘
function finale(ctx) {
  const { scene, cam } = base(ctx, { clear: '#f0a060', envK: .75 }), d0 = ctx.data, U = { time: { value: 0 } }, sky = plane(360, 420, new THREE.ShaderMaterial({ uniforms: U, vertexShader: SKY_VS, fragmentShader: `varying vec2 v; uniform float time; ${GLSL_NOISE}
    void main(){ vec3 c = mix(vec3(1.25,.62,.24), vec3(.8,.34,.25), smoothstep(.25,.5,v.y)); c = mix(c, vec3(.13,.2,.42), smoothstep(.42,.8,v.y)); vec2 p = vec2(v.x*3.4, v.y*8.)+vec2(time*.02,0.); float n = fbm(p+fbm(p*1.7)*.9), k = smoothstep(.42,.75,n); vec2 S = vec2(.4,.37); float m = fbm(p+normalize(S-v)*vec2(.34,.5)), lit = clamp(.42+(n-m)*2.2, 0., 1.); float s = exp(-length((v-S)*vec2(2.6,3.3))*2.3); c = mix(c, mix(vec3(.46,.23,.32), vec3(1.5,.82,.44), lit*(.6+.4*s))+vec3(1.1,.6,.26)*s*(1.-k)*k*2., k*.82); gl_FragColor = vec4(c + vec3(2.5,1.3,.52)*s*s + vec3(9.,6.5,3.6)*smoothstep(.024,.016,length((v-S)*vec2(360./420.,1.))), 1.); }` })); sky.position.z = -190; scene.add(sky);
  const N = 54, [ma, mb] = P.capMats(), A = new THREE.InstancedMesh(P.capGeometry(), ma, N), B = new THREE.InstancedMesh(P.tasselGeometry(), mb, N), r = rng(77), d = [...Array(N)].map((_, i) => { const z = lerp(-62, 12, i / N); return { x: (r() - .5) * lerp(110, 46, i / N), z, v: lerp(19, 26, r()), a: r() * TAU, w: [(r() - .5) * 3, (r() - .5) * 2.4, (r() - .5) * 3], d: r() * .5, vx: (r() - .5) * 3, s: lerp(.5, .66, r()) }; }); A.frustumCulled = B.frustumCulled = false; scene.add(A, B);
  const back = new THREE.DirectionalLight('#ffb060', 5); back.position.set(-18, -4, -40); const key = new THREE.DirectionalLight('#ffe2c0', 2.2); key.position.set(16, 20, 30); scene.add(back, key);
  const pn = 420, pet = P.petals(pn, 41, ['#ffc9d3', '#fff0e0', '#ffd27a', '#ffb3c2']), pd = [...Array(pn)].map(() => [(r() - .5) * 96, r() * 50, lerp(-50, 24, r()), r() * TAU, lerp(.25, .6, r()), lerp(1.6, 4, r())]); scene.add(pet);
  const fn = 150, fo = P.foil(fn, 63), rf = rng(29), fd = [...Array(fn)].map(() => [(rf() - .5) * 84, rf() * 50, lerp(-36, 18, rf()), rf() * TAU, lerp(.45, 1, rf()), lerp(2.2, 5, rf()), lerp(2, 6, rf())]); scene.add(fo);
  const pol = print(ctx.pick(0), 16.4, { style: 'polaroid', caption: d0.school || `CLASS OF ${d0.year}`, W: 1100, seed: 2, curl: .5 }); scene.add(pol); const CX = 1322;
  // 번지는 빛까지 넣은 글자를 한 번만 그려 두고 매 프레임 옮겨 놓기만 한다
  let art = null; const lit = (w, h, f) => { const [c, g] = mk(Math.ceil(w), Math.ceil(h)); g.fillStyle = '#fff6e2'; g.shadowColor = 'rgba(60,16,4,.6)'; g.shadowBlur = 28; f(g); return c; };
  const make = () => { const [, m] = mk(8, 8), z = fitFont(m, d0.end, F.pen, 208, 960); let x = CX - m.measureText(d0.end).width / 2; const end = [...d0.end].map(ch => { const w = m.measureText(ch).width, o = { x: x - 60, y: 540 - z * 1.2, c: lit(w + 120, z * 1.75, g => { g.font = F.pen(z); g.fillText(ch, 60, z * 1.2); }) }; x += w; return o; }); return { end, name: d0.name && lit(1100, 150, g => { const q = fitFont(g, d0.name, F.serif, 54, 880, .14); spaced(g, d0.name, 550, 100, q * .14); }), date: lit(1100, 150, g => { g.font = F.sans(38); spaced(g, `CLASS OF ${d0.year}   ·   ${d0.date}`, 550, 100, 7); }) }; };
  return {
    scene, cam, prints: [pol], spots: tag(pol, 0, 'school'), textAt: 6.2, textFrom: 5, textKey: t => t > 8.15 ? 'end' : '', update(t, T) {
      U.time.value = t; const st = t * .62 + .25, f = (o, i) => { const q = d[i], s = Math.max(0, st - q.d); o.position.set(q.x + q.vx * s, -27 + q.v * s - 4.6 * s * s, q.z); o.rotation.set(.5 + q.w[0] * s, q.a + q.w[1] * s, q.w[2] * s); o.scale.setScalar(q.s); }; setAll(A, N, f); setAll(B, N, f);
      setAll(pet, pn, (o, i) => { const [x, y, z, a, s, v] = pd[i]; o.position.set(x + Math.sin(t * 1.1 + a) * 2, ((y - t * v) % 50 + 50) % 50 - 25, z); o.rotation.set(t * 1.6 + a, t * 1.1 + a * 2, a); o.scale.setScalar(s); });
      setAll(fo, fn, (o, i) => { const [x, y, z, a, s, v, w] = fd[i]; o.position.set(x + Math.sin(t * 1.7 + a) * 1.4, ((y - t * v) % 50 + 50) % 50 - 25, z); o.rotation.set(t * w + a, a * 3, t * w * .4); o.scale.setScalar(s); });
      const k = outExpo(lin(4.4, 6.4, t)); pol.visible = t > 4.4; pol.position.set(-13, lerp(-34, .2, k), 4); pol.rotation.set(lerp(-.9, -.02, k) + Math.sin(t * .9) * .02, lerp(1.2, .06, k) + Math.sin(t * .7) * .04, lerp(-.5, .045, k) + Math.sin(t * .8) * .01);
      look(cam, [Math.sin(t * .2) * 2, lerp(-5, 0, sm(0, 4, t)), lerp(54, 50, t / 10)], [0, lerp(3, 0, sm(0, 4.5, t)), 0], T, 1.1, lerp(-.04, 0, sm(0, 5, t))); return { focus: lerp(56, cam.position.z - 4, sm(3.8, 5, t)), ap: lerp(2.4, 4.6, sm(4, 5.4, t)), bloom: .2, hal: .34, leak: .2 * (1 - sm(1, 3, t)) + .08, leakSeed: .9, exposure: lerp(1, .8, sm(4.6, 6, t)), fade: 1 - sm(9, 9.9, t), sun: [-36, -54.6, -189], rays: lerp(.85, .4, sm(4.6, 6, t)), flare: 1 - .6 * sm(4.6, 6, t) };
    },
    shade(g, k) { g.save(); g.translate(CX, 610); g.scale(1, .6); const s = g.createRadialGradient(0, 0, 60, 0, 0, 860); s.addColorStop(0, `rgba(46,14,12,${.95 * k})`); s.addColorStop(.5, `rgba(46,14,12,${.88 * k})`); s.addColorStop(1, 'rgba(62,20,16,0)'); g.fillStyle = s; g.fillRect(-CX, -1100, 1920, 2200); g.restore(); },
    text(g, t) {
      this.shade(g, sm(5, 6.6, t)); art ??= make(); const a = (s, e = .9) => sm(s, s + e, t);
      art.end.forEach((o, i) => { const k = outBack(lin(5.7 + i * .09, 6.25 + i * .09, t)); g.globalAlpha = clamp(k); g.drawImage(o.c, o.x, o.y + (1 - k) * 50); });
      g.globalAlpha = a(6.8); if (art.name) g.drawImage(art.name, CX - 550, 556); g.globalAlpha = a(7.2); g.drawImage(art.date, CX - 550, 634);
    },
    ppt: () => [{ k: 'end', s: d0.end, x: CX - 520, y: 350, w: 1040, h: 240, font: 'pen', size: 208, fit: 940, align: 'center', color: 'FFF6E2', glow: 1 }, { k: 'name', s: d0.name, x: CX - 470, y: 604, w: 940, h: 76, font: 'serif', size: 54, fit: 820, gap: 7, align: 'center', color: 'FFF6E2', glow: 1 }, { k: 'date', s: `CLASS OF ${d0.year}   ·   ${d0.date}`, x: CX - 470, y: 694, w: 940, h: 58, font: 'sans', size: 38, gap: 7, align: 'center', color: 'FFF6E2', glow: 1 }],
  };
}
export const BUILD = { camera, title, strip, darkroom, cuts, table: tableScene, line, letter, finale };
