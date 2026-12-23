import * as THREE from 'three';
import { mk, tex, rng, TAU, BEAT, clamp, lerp, sm, lin, outCubic, outExpo, inOut, outBack, coverUV, drawCover, F, spaced, spacedL, fitFont } from './util.js';
import { script } from './glyph.js';
import * as P from './props.js';
import { GLSL_NOISE } from './post.js';
import { V, mixV, tall, CAUSTIC, SKY_VS, base as base0, look, bokeh, plane, photoTex, table, setAll, print, tag, pixelsNormal } from './scenes.js';

// 세로 9:16. 가로판과 같은 소품·빛·이야기를 위아래로 긴 화면에 맞춰 새로 찍는다
// 화각 42도에서 거리 d의 화면 크기는 폭 .432d, 높이 .768d. 글자는 1080×1920 좌표에 그린다
const base = (ctx, o) => base0(ctx, { fov: 42, ...o });
const softTex = p => { const [c, g] = mk(108, 192); g.filter = 'blur(7px)'; drawCover(g, p, -8, -14, 124, 220); return tex(c); };
let ripple = null; export const forgetScenes = () => { ripple = null; };

// 1. 아래에서 올려다본 필름카메라 → 렌즈 속으로
function camera(ctx) {
  const { scene, cam } = base(ctx, { clear: '#0b0605', envK: .62 }), c = P.filmCamera(ctx.data.year); scene.add(c.G); table(scene, -3.42);
  P.sunLight(scene, { pos: [-40, 38, 34], k: 5.2, angle: .5 }); const rim = new THREE.DirectionalLight('#ff9a50', 2.4); rim.position.set(24, 14, -30); scene.add(rim);
  bokeh(scene, 120, 5, [110, 110, 30], [0, 34, -85], ['#ffb460', '#ff8040', '#ffe0a8', '#7aa0e0'], [.5, 1.6], 5);
  const cap = P.gradCap(); cap.scale.setScalar(.86); cap.position.set(-1.5, 5.6, -.3); cap.rotation.set(.1, .62, -.07); scene.add(cap); // 카메라 위에 얹은 학사모
  const can = P.filmCan(ctx.data.year); can.position.set(-5.3, -3.3, 6.2); can.rotation.y = -.5; scene.add(can); const can2 = P.filmCan(ctx.data.year); can2.rotation.set(0, .9, Math.PI / 2); can2.position.set(-3.1, -2.1, 9.6); scene.add(can2);
  const p = ctx.pick(0), pr = print(p, tall(p) ? 4.9 : 6.4, { stamp: ctx.data.date, seed: 4, curl: .3 }); pr.rotation.set(-.24, -.16, -.05); pr.position.set(5.1, -3.34 + pr.userData.h * .485, 5.3); scene.add(pr); // 카메라에 기대어 세운 사진
  const dust = P.dustPoints(420, [40, 60, 40], 2, .2, '#ffd9a0', 1.6); dust.position.y = 14; scene.add(dust); const beam = P.shafts(80, 90, { k: .46 }); beam.position.set(6, 22, -20); scene.add(beam);
  const [hc, hg] = mk(640, 640); drawCover(hg, ctx.hero, 0, 0, 640, 640); c.pupilMat.map = tex(hc);
  return {
    scene, cam, spots: tag(pr, 0), update(t, T) {
      const k = inOut(lin(0, 2.7, t)), k2 = sm(3.05, 5, t) ** 2.2;
      const pos = mixV(mixV([-4.8, -1.9, 11.4], [4.2, -2.1, 32], k), [-.2, -.1, 6.5], k2), at = mixV(mixV([-1.2, .9, 3], [.1, 3.3, 0], k), [-.2, -.1, 2], sm(3, 4.3, t));
      look(cam, pos, at, T, 1, lerp(-.12, .02, k) + k2 * .22); dust.position.set(t * .35, 14 + Math.sin(t * .3), 0); dust.rotation.y = t * .012; beam.userData.tick(t);
      const cock = sm(1.9, 2.35, t) * (1 - sm(2.4, 2.8, t)); c.lever.rotation.y = -cock * 1.9; c.L.rotation.z = -.9 * (1 - sm(.1, 2.2, t));
      c.button.position.y = 4.75 - sm(4.5, 4.8, t) * .16; c.iris(lerp(.95, .25, sm(.5, 1.7, t)) + .75 * sm(2.7, 3.7, t) - .9 * sm(4.86, 4.97, t)); c.pupilMat.color.setScalar(.1 + .9 * sm(3, 4.6, t));
      return { focus: cam.position.distanceTo(V(-.2, 0, lerp(4.6, 3, k2))), ap: lerp(3.4, 3.6, k) * (1 - k2 * .7), fade: sm(0, .5, t), leak: .32 * sm(.1, 1, t) * (1 - sm(1, 2.8, t)), leakSeed: .15, exposure: 1.14, ao: .9, ca: 1 + k2 * 5 };
    },
  };
}
// 2. 화면을 채운 주인공 + 큰 글자
function title(ctx) {
  const { scene, cam } = base(ctx), p = ctx.pick(0), port = tall(p), w = 24.6, h = port ? 43.8 : 31.5, d = ctx.data, X = 64;
  const m = new THREE.Mesh(coverUV(new THREE.PlaneGeometry(w, h), p, w / h), new THREE.MeshBasicMaterial({ map: photoTex(p) })); m.position.y = port ? 0 : 6.4; scene.add(m); m.userData = { w, h };
  if (!port) { const b = new THREE.Mesh(new THREE.PlaneGeometry(28, 50), new THREE.MeshBasicMaterial({ map: softTex(p), color: new THREE.Color(.4, .34, .3) })); b.position.z = -4; scene.add(b); }
  const dust = P.dustPoints(190, [26, 52, 22], 8, .22, '#ffe2b0', 1.6); dust.position.z = 16; scene.add(dust);
  return {
    scene, cam, prints: [m], spots: tag(m, 0), textAt: 1.7, update(t, T) {
      const hit = [.45, .8].reduce((n, a) => n + (t > a ? Math.exp(-(t - a) * 9) : 0), 0), z = lerp(42, 48.5, outExpo(lin(0, 2.2, t))) + t * .25;
      look(cam, [lerp(-.3, .3, t / 5), lerp(.9, .1, outCubic(t / 5)) - hit * .22, z], [0, lerp(.9, .1, outCubic(t / 5)), 0], T, .8, lerp(.035, -.004, outExpo(lin(0, 2.4, t)))); dust.position.y = t * .6; m.material.color.setScalar(lerp(1, .93, sm(.3, 1.2, t)));
      return { focus: cam.position.z, ap: 3, leak: .55 * (1 - sm(.2, 2.6, t)) + .1, leakSeed: .1, hal: .32, ca: 1 + hit * 5 };
    },
    shade(g, k) { const s = g.createLinearGradient(0, 700, 0, 1920); s.addColorStop(0, 'rgba(18,8,6,0)'); s.addColorStop(.36, `rgba(18,8,6,${.6 * k})`); s.addColorStop(.7, `rgba(18,8,6,${.86 * k})`); s.addColorStop(1, `rgba(18,8,6,${.9 * k})`); g.fillStyle = s; g.fillRect(0, 700, 1080, 1220); },
    text(g, t) {
      const a = (s, e = .7) => sm(s, s + e, t); this.shade(g, sm(.1, .7, t)); g.fillStyle = '#fff4dd'; g.textAlign = 'left';
      g.globalAlpha = a(.95); g.font = F.sans(36); spacedL(g, `CLASS OF ${d.year}`, X + 6, 1010, lerp(24, 11, outCubic(a(.95, 1.6)))); g.globalAlpha = a(1.6, .1) * (.88 + .12 * Math.sin(t * 40)); g.textAlign = 'right'; g.fillStyle = '#ff9a45'; g.fillText(d.date, 1012, 1010); g.fillStyle = '#fff4dd'; g.textAlign = 'left';
      const z = fitFont(g, d.big, F.serif, 540, 950, -.03); g.font = F.serif(z); const ws = [...d.big].map(c => g.measureText(c).width - z * .03), y = 1040 + z * .87; let x = 540 - ws.reduce((n, v) => n + v, 0) / 2 - z * .015;
      [...d.big].forEach((c, i) => { const s = .32 + i * .35 * Math.min(1, 2 / d.big.length), k = outExpo(lin(s, s + .75, t)), q = 1 + (1 - k) * 1.7; if (k > 0) { g.save(); g.globalAlpha = Math.min(1, k * 1.15); g.translate(x + ws[i] / 2, y - z * .36); g.scale(q, q); g.rotate((1 - k) * (i % 2 ? .12 : -.12)); g.fillText(c, -ws[i] / 2, z * .36); g.restore(); } x += ws[i]; });
      const b = 1560; g.globalAlpha = a(1.25); g.fillRect(X + 4, b, 944 * outCubic(a(1.25, 1)), 3); if (d.name) { fitFont(g, d.name, F.pen, 150, 940); g.fillText(d.name, X, b + 148); } g.globalAlpha = a(1.6); if (d.school) { const q = fitFont(g, d.school, F.serif, 45, 930, .12); spacedL(g, d.school, X + 4, b + 234, q * .12); }
    },
    ppt: () => [{ k: 'date', s: `CLASS OF ${d.year}`, x: X, y: 960, w: 560, h: 76, font: 'sans', size: 36, gap: 11 }, { k: 'date', s: d.date, x: 652, y: 960, w: 370, h: 76, font: 'sans', size: 36, align: 'right' }, { k: 'big', s: d.big, x: 54, y: 1050, w: 972, h: 490, font: 'serif', size: 540, fit: 950, align: 'center' }, { k: 'name', s: d.name, x: X, y: 1580, w: 940, h: 160, font: 'pen', size: 150, fit: 940 }, { k: 'school', s: d.school, x: X, y: 1745, w: 940, h: 72, font: 'serif', size: 45, fit: 860, gap: 5 }],
  };
}
// 3. 쏟아져 내리는 영화 필름. 사진이 바로 서도록 구멍은 양옆에 뚫고, 칸 길이는 사진 모양을 따른다
const SW = 17, FW = 1120, IX = 134, PX = SW / FW;
const stripAt = s => { const a = .3 * Math.sin(s * .05 + .4); return { p: V(Math.sin(s * .045) * 1.5, -s, Math.sin(s * .07) * 3.2), r: V(Math.cos(a), .05 * Math.sin(s * .09), Math.sin(a)) }; };
function stripFrame(p, n) {
  const H = 152 * (tall(p) ? 8 : 4), [c, g] = mk(FW, H); g.fillStyle = '#1c0d07'; g.fillRect(0, 0, FW, H); g.save(); g.beginPath(); g.roundRect(IX, 26, FW - IX * 2, H - 52, 14); g.clip(); drawCover(g, p, IX, 26, FW - IX * 2, H - 52); g.restore();
  g.save(); g.globalCompositeOperation = 'destination-out'; for (let y = 44; y < H; y += 152) for (const x of [24, FW - 88]) { g.beginPath(); g.roundRect(x, y, 64, 64, 14); g.fill(); } g.restore();
  g.fillStyle = '#ffab3d'; g.font = F.sans(27); g.textAlign = 'center'; for (const [s, x, y] of [[`GRAD 400   ${n}A`, 119, H / 2], [`▸ ${n}`, FW - 105, H / 2]]) { g.save(); g.translate(x, y); g.rotate(-Math.PI / 2); g.fillText(s, 0, 0); g.restore(); } return c;
}
function strip(ctx) {
  const { scene, cam } = base(ctx, { clear: '#080304', envK: .75 }), N = 8, ps = [...Array(N)].map((_, i) => ctx.pick(i)), len = ps.map(p => 152 * (tall(p) ? 8 : 4) * PX), cum = [0]; len.forEach(l => cum.push(cum.at(-1) + l)); const all = cum[N], from = i => Math.floor(i / N) * all + cum[((i % N) + N) % N], size = i => len[((i % N) + N) % N], mid = i => from(i) + size(i) / 2;
  const point = (s, v) => { const { p, r } = stripAt(s); return [p.x + r.x * v * SW, p.y + r.y * v * SW, p.z + r.z * v * SW + (v * v - .1) * 1.4]; };
  const ribbon = (s0, s1) => { const g = new THREE.PlaneGeometry(1, 1, 8, 26), q = g.attributes.position; for (let i = 0; i < q.count; i++) q.setXYZ(i, ...point(lerp(s1, s0, .5 + q.getY(i)), q.getX(i))); g.computeVertexNormals(); return g; };
  const main = new THREE.Group(), mats = ps.map((p, i) => { const m = new THREE.MeshPhysicalMaterial({ map: tex(stripFrame(p, i + 1)), color: '#0c0806', emissive: '#fff', emissiveIntensity: .95, alphaTest: .5, side: 2, roughness: .22, clearcoat: .8, clearcoatRoughness: .1, iridescence: .35, iridescenceIOR: 1.5, iridescenceThicknessMinimum: 240, iridescenceThicknessMaximum: 520 }); m.emissiveMap = m.map; return m; });
  const put = (G, i, j = i) => G.add(new THREE.Mesh(ribbon(from(i), from(i) + size(i)), mats[((j % N) + N) % N])); for (let i = -3; i < N + 4; i++) put(main, i); scene.add(main);
  const rain = [[-19, -46, .1, .85, 9], [18, -58, -.12, 1, 14], [3, -88, .05, 1.2, 6], [-12.6, 13, -.1, .34, 22]].map(([x, z, rz, k, v]) => { const G = new THREE.Group(); G.rotation.z = rz; G.scale.setScalar(k); for (let i = -7; i < N + 9; i++) put(G, i); scene.add(G); G.position.set(x, 0, z); return { G, v, y: 0, x }; });
  bokeh(scene, 200, 9, [150, 340, 40], [0, -90, -110], ['#ff9a3c', '#ffcf7a', '#ff5a2a', '#ffe8c0'], [.5, 1.8], 5); const sun = new THREE.DirectionalLight('#ffbf80', 2.5); sun.position.set(-20, 20, 30); scene.add(sun);
  const lamp = new THREE.Mesh(new THREE.SphereGeometry(3.4, 24, 16), new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffd49a').multiplyScalar(11) })); scene.add(lamp);
  const pos = t => { const b = t / BEAT, i = Math.floor(b); return lerp(mid(i), mid(i + 1), inOut(clamp((b - i) * 1.5 - .5))); }; // 한 박자에 한 칸씩 떨어진다
  const top = i => 26 / (size(i) / PX), spots = [...Array(N)].map((_, i) => { const a = from(i) + top(i) * size(i), b = from(i + 1) - top(i) * size(i), u = .5 - IX / FW; return { m: main, slot: i, pts: [point(a, -u), point(a, u), point(b, u), point(b, -u)] }; });
  return { scene, cam, hide: [main], spots, update(t, T) {
    const s = pos(t) - lerp(17, 0, outCubic(lin(0, .9, t))), { p } = stripAt(s), z = lerp(36.5, 41, .5 - .5 * Math.cos(t * 1.3)), a = Math.sin(t * .8 + .5) * .3; look(cam, [p.x + Math.sin(a) * z, p.y + 7 * Math.cos(t * .62), p.z + Math.cos(a) * z], [p.x, p.y, p.z], T, 1.4, .07 * Math.sin(t * .9));
    rain.forEach(o => { o.G.position.y = p.y * (1 - o.G.scale.x * .55) + 40 - t * o.v; }); lamp.position.set(p.x + 13 - t * 3.4, p.y + 25, -72);
    return { sun: lamp.position.toArray(), rays: .14, flare: .3, focus: cam.position.distanceTo(p), ap: 3.4, hal: .42, bloom: .2, leak: .2 + .18 * Math.sin(t * 1.3) ** 2, leakSeed: .1, ca: 1.7 };
  } };
}
// 4. 암실: 세로로 놓인 쟁반 속에서 사진이 떠오른다
function darkroom(ctx) {
  const { scene, cam } = base(ctx, { clear: '#050001', envK: .05 }), first = ctx.pick(0), ps = tall(first) ? [first] : [first, ctx.pick(1)], two = ps.length > 1;
  const bench = plane(240, 200, new THREE.MeshStandardMaterial({ color: '#2a2220', roughness: .7 })); bench.rotation.x = -Math.PI / 2; bench.position.y = -1.2; scene.add(bench);
  const tm = new THREE.MeshPhysicalMaterial({ color: '#d9d2c8', roughness: .35, clearcoat: .5 }), box = (a, b, c, x, y, z) => { const m = new THREE.Mesh(new THREE.BoxGeometry(a, b, c), tm); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; scene.add(m); };
  box(19, .4, 28, 0, -1, 0); for (const s of [-1, 1]) { box(.6, 2.6, 28.6, s * 9.5, 0, 0); box(19.6, 2.6, .6, 0, 0, s * 14.1); }
  const steel = new THREE.MeshStandardMaterial({ color: '#cfcac2', metalness: 1, roughness: .28 }); for (const s of [-1, 1]) { const o = new THREE.Mesh(new THREE.BoxGeometry(.5, .16, 15), steel); o.position.set(6.2 + s * .5, 1.5, 11.5); o.rotation.y = .5 + s * .035; o.castShadow = true; scene.add(o); }
  const frag = `varying vec2 v; uniform sampler2D map; uniform float dev, light, time; ${GLSL_NOISE} ${CAUSTIC}
    void main(){ vec2 w = vec2(vn(v*7.+time*.5), vn(v*7.+30.-time*.45))-.5; vec3 c = texture2D(map, v+w*.007).rgb; float l = dot(c, vec3(.3,.59,.11));
    float n = fbm(v*3.+4.)*.45; float k = smoothstep(0., .5, dev*1.7 - n - l*.55); vec3 paper = vec3(.86,.82,.76); vec3 im = mix(paper, c, k);
    float ca = caustic(v*vec2(1.,1.5)*1.5+w*.12, time*.55); float g = dot(im, vec3(.3,.59,.11));
    vec3 red = vec3(1.35,.075,.03)*g*(.75+.35*(1.-length(v-.5))); gl_FragColor = vec4(mix(red, im*1.02, light) + ca*mix(vec3(.5,.035,.012), vec3(.2,.19,.17), light), 1.); }`;
  const w = two ? 16.6 : 16.4, sheets = ps.map((p, i) => { const cv = P.printCanvas(p, { W: 1300 }), h = w * cv.height / cv.width, U = { map: { value: tex(cv) }, dev: { value: 0 }, light: { value: 0 }, time: { value: 0 } }, m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.ShaderMaterial({ uniforms: U, vertexShader: SKY_VS, fragmentShader: frag })); m.userData = { w, h, U, z: two ? (i ? 6.6 : -6.6) : 0 }; scene.add(m); return m; });
  const glow = { time: { value: 0 }, light: { value: 0 } }, floor = new THREE.Mesh(new THREE.PlaneGeometry(18.4, 27.6), new THREE.ShaderMaterial({ uniforms: glow, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: SKY_VS, fragmentShader: `varying vec2 v; uniform float time, light; ${CAUSTIC}
    void main(){ vec2 e = smoothstep(vec2(0.), vec2(.08), v)*smoothstep(vec2(0.), vec2(.08), 1.-v); gl_FragColor = vec4(caustic(v*vec2(2.,3.), time*.5)*mix(vec3(.42,.03,.01), vec3(.3,.27,.22), light)*e.x*e.y, 1.); }` })); floor.rotation.x = -Math.PI / 2; floor.position.y = -.76; scene.add(floor);
  const wn = ripple ??= pixelsNormal(), water = plane(18.4, 27.6, new THREE.MeshPhysicalMaterial({ color: '#1a0505', transparent: true, opacity: .13, roughness: .05, normalMap: wn, normalScale: new THREE.Vector2(.35, .35), clearcoat: 1, clearcoatRoughness: .04, depthWrite: false })); water.rotation.x = -Math.PI / 2; water.position.y = .75; scene.add(water);
  const red = new THREE.SpotLight('#ff1c08', 9000, 0, .95, .7, 2); red.position.set(-11, 34, -16); red.castShadow = true; red.shadow.mapSize.set(1024, 1024); red.shadow.radius = 5; scene.add(red, red.target); const white = new THREE.DirectionalLight('#ffe6c4', 0); white.position.set(14, 40, 14); scene.add(white);
  const hang = [1, 0, 1, 0].map((i, j) => { const o = P.printMesh(P.printCanvas(ctx.pick(i)), 6.6, { seed: j, curl: .8 }), x = [-8.4, 0, 8.4, 3.2][j]; o.userData.i = i; o.position.set(x, [7.4, 8.4, 7, 17][j], [-19, -21, -19.5, -29][j]); o.rotation.set(-.2, -x * .02, j % 2 ? -.06 : .05); scene.add(o); return o; });
  const bar = new THREE.Mesh(new THREE.CylinderGeometry(.07, .07, 60, 8), steel); bar.rotation.z = Math.PI / 2; bar.position.set(0, 13, -19.6); scene.add(bar);
  return {
    scene, cam, prints: sheets, spots: [...sheets.flatMap((m, i) => tag(m, i)), ...hang.flatMap(m => tag(m, m.userData.i))], update(t, T) {
      const k = inOut(lin(0, 3.7, t)); look(cam, mixV([-7, 15, 33], [0, 40, 6], k), mixV([-.5, 2.5, -4], [0, 0, 0], k), T, 1.2, lerp(-.1, .012, k)); wn.offset.set(t * .025, t * .018); hang.forEach((o, i) => { o.rotation.z = (i % 2 ? -.06 : .05) + Math.sin(t * 1.1 + i) * .02; });
      const on = sm(4.05, 4.4, t); sheets.forEach((m, i) => { const q = i * 2.1; m.rotation.set(-Math.PI / 2 + Math.sin(t * 1.2 + q) * .012, Math.sin(t * .9 + q) * .018, (i ? -.03 : .025) + Math.sin(t * .6 + q) * .02); m.position.set(Math.sin(t * .7 + q) * .22, .3 + Math.sin(t * 1.4 + q) * .06, m.userData.z + Math.cos(t * .6 + q) * .22); const U = m.userData.U; U.dev.value = sm(.35 + i * .3, 3.5 + i * .3, t) * 1.05; U.time.value = t + q; U.light.value = on; });
      glow.time.value = t; glow.light.value = on; red.intensity = 9000 * (1 - on); white.intensity = 3 * on; scene.environmentIntensity = lerp(.05, .7, on);
      return { focus: cam.position.distanceTo(V(0, .3, 0)), ap: 3.2, hal: .3 + .25 * (1 - on), warm: on, sat: 1.1, vig: .6, exposure: 1.12 - .14 * on, ao: .75 };
    },
  };
}
// 5. 박자마다 셔터: 한 장 → 2단 → 3단 → 벽 전체
function cuts(ctx) {
  const { scene, cam } = base(ctx, { clear: '#0a0605' }), W = 21.6, H = 38.4, shots = []; let n = 0; const all = [...Array(12)].map((_, i) => ctx.pick(i)), lands = all.filter(p => !tall(p));
  const spots = [], pl = (p, slot, w, h, x = 0, y = 0, dim = 1) => { const m = new THREE.Mesh(coverUV(new THREE.PlaneGeometry(w, h), p, w / h), new THREE.MeshBasicMaterial({ map: photoTex(p), color: new THREE.Color(dim, dim, dim) })); m.position.set(x, y, 0); spots.push({ m, slot, w, h }); return m; };
  const shot = (b0, b1, list, anim) => { const G = new THREE.Group(); list.forEach(m => G.add(m)); G.visible = false; scene.add(G); shots.push({ a: b0 * BEAT, b: b1 * BEAT, G, anim }); };
  const single = (b0, b1, dir) => {
    const i = n++, p = ctx.pick(i);
    if (tall(p)) return shot(b0, b1, [pl(p, i, W * 1.08, H * 1.08)], (G, k) => { const e = outExpo(k); G.scale.setScalar(lerp(dir > 0 ? 1.28 : 1, dir > 0 ? 1.02 : 1.14, e) + k * .02); G.position.y = lerp(-.9, .9, k) * dir; G.rotation.z = (1 - e) * .045 * dir; });
    const at = lands.indexOf(p), C = 14.6, S = (H - C) / 2 - .35, ms = [pl(p, i, W * 1.06, C), ...[1, -1].map((s, j) => { const q = lands[(at + j + 1) % lands.length]; return pl(q, all.indexOf(q), W * 1.06, S + 1, 0, s * (C / 2 + .35 + S / 2 + .5), .42); })]; // 가로 사진은 위아래로 이어 세 단으로
    shot(b0, b1, ms, (G, k) => { const e = outExpo(k); ms[0].scale.setScalar(1 + k * .02); ms[1].position.x = (1 - e) * 12 * dir; ms[2].position.x = -(1 - e) * 12 * dir; G.scale.setScalar(lerp(1.14, 1.01, e)); G.rotation.z = (1 - e) * .03 * dir; });
  };
  const stack = (b0, b1, m) => { const h = H / m - .3, ms = [...Array(m)].map((_, i) => pl(ctx.pick(n), n++ % 12, W * 1.05, h, 0, ((m - 1) / 2 - i) * H / m)); shot(b0, b1, ms, (G, k, t) => ms.forEach((o, i) => { const s = i * .5 * BEAT; o.position.x = (i % 2 ? -1 : 1) * W * 1.1 * (1 - outExpo(lin(s, s + .42, t))); o.scale.setScalar(1 + k * .02); })); };
  const wall = (b0, b1) => { // 세로 칸 하나에 세로 사진 한 장, 또는 가로 사진 두 장
    const cs = [], L = all.map((p, i) => [p, i]), hi = L.filter(x => tall(x[0])), lo = L.filter(x => !tall(x[0])); for (let i = 0; i < Math.max(hi.length, 1); i++) { if (hi.length) cs.push([hi[i]]); if (lo.length && (i * 2 < lo.length || !hi.length)) cs.push([lo[i * 2 % lo.length], lo[(i * 2 + 1) % lo.length]]); } if (!hi.length) for (let i = 1; i * 2 < lo.length; i++) cs.push([lo[i * 2], lo[(i * 2 + 1) % lo.length]]);
    const ms = [], cw = W / 3, ch = cw * 1.5; for (let y = -3; y <= 3; y++) for (let x = -2; x <= 2; x++) { const c = cs[Math.abs(y * 3 + x * 5 + 35) % cs.length], h = ch / c.length; c.forEach(([p, i], j) => ms.push(pl(p, i, cw - .28, h - .28, x * cw, y * ch + (c.length > 1 ? (.5 - j) * h : 0)))); }
    shot(b0, b1, ms, (G, k) => { const e = inOut(k); G.scale.setScalar(lerp(.86, 2.9, e * e)); G.rotation.z = lerp(-.12, 0, e); G.position.y = (1 - e) * -5; });
  };
  single(0, 1, 1); single(1, 2, -1); stack(2, 4, 2); single(4, 5, 1); single(5, 6, -1); stack(6, 8, 3); wall(8, 10); single(10, 10.5, 1); single(10.5, 11, -1); single(11, 12, 1);
  return {
    scene, cam, spots, textAt: 0, ppt: () => [{ k: 'date', s: ctx.data.date, x: 620, y: 1712, w: 360, h: 72, font: 'sans', size: 38, align: 'right' }], update(t, T) { let hit = 0; for (const s of shots) { s.G.visible = t >= s.a - 1e-4 && t < s.b - 1e-4; if (s.G.visible) { s.anim(s.G, (t - s.a) / (s.b - s.a), t - s.a); hit = Math.exp(-(t - s.a) * 16); } } look(cam, [0, 0, 50], [0, 0, 0], T, 1.2); return { focus: 50, ap: 0, flash: hit * .34, ca: 1 + hit * 8, leak: .14 + hit * .25, leakSeed: Math.floor(t / BEAT) % 2 ? .1 : .9, hal: .3 }; },
    text(g, t) { const i = Math.floor(t / BEAT); g.strokeStyle = 'rgba(255,244,221,.85)'; g.lineWidth = 4; for (const [x, y, a, b] of [[64, 130, 1, 1], [1016, 130, -1, 1], [64, 1790, 1, -1], [1016, 1790, -1, -1]]) { g.beginPath(); g.moveTo(x + a * 84, y); g.lineTo(x, y); g.lineTo(x, y + b * 84); g.stroke(); } g.font = F.sans(38); g.fillStyle = '#ff9a45'; g.shadowColor = 'rgba(0,0,0,.6)'; g.shadowBlur = 10; g.textAlign = 'left'; g.fillText(`${String(i + 7).padStart(2, '0')}A   GRAD 400`, 98, 1760); g.textAlign = 'right'; g.fillText(ctx.data.date, 980, 1760); },
  };
}
// 6. 책상 위로 쏟아져 화면 가득 쌓이는 인화지
function tableScene(ctx) {
  const { scene, cam } = base(ctx, { clear: '#100805', envK: .42 }), caps = ctx.data.caps; table(scene); P.sunLight(scene, { pos: [-46, 58, -26], k: 5.6, angle: .46 });
  const spots = [[-4.7, -10.6, .13, 9.6], [4.6, -9.2, -.1, 8.8], [-4.4, .2, -.08, 9.8], [5, 1.4, .12, 8.9], [-4.6, 10.6, .1, 9.4], [4.6, 11.4, -.12, 9], [.3, -.4, -.05, 11.2]];
  const items = spots.map(([x, z, r, w], i) => { const p = ctx.pick(i), pol = i % 2 === 1 || i === 6, m = print(p, pol ? w * .92 : tall(p) ? w * .82 : w * 1.06, { style: pol ? 'polaroid' : 'print', caption: pol ? caps[i === 6 ? 3 : i >> 1] : '', stamp: ctx.data.date, seed: i + 3, curl: .55 }); scene.add(m); return { m, i, key: pol ? 'cap' + (i === 6 ? 3 : i >> 1) : '', x, z, r, y: .06 + i * .13, at: (i === 6 ? 5.5 : i * .75) * BEAT }; });
  const dust = P.dustPoints(240, [26, 26, 50], 21, .16, '#ffdca8', 1.3); dust.position.y = 16; scene.add(dust);
  const pn = 230, pet = P.petals(pn, 4), r = rng(8), pd = [...Array(pn)].map(() => [(r() - .5) * 28, (r() - .5) * 46, r() * TAU, lerp(.35, .8, r()), r() * 5.4, r()]); scene.add(pet);
  const cap = P.gradCap(); cap.scale.setScalar(.62); cap.position.set(-6.6, 1.6, 17.4); cap.rotation.set(.05, .5, .05); scene.add(cap); const can = P.filmCan(ctx.data.year); can.rotation.set(0, .8, Math.PI / 2); can.position.set(8, 1.35, -17); scene.add(can);
  return { scene, cam, prints: items.map(o => o.m), spots: items.flatMap(o => tag(o.m, o.i, o.key)), update(t, T) {
    let jolt = 0; for (const o of items) { const k = lin(o.at - .36, o.at, t), e = k * k, u = Math.max(0, t - o.at), s = Math.exp(-u * 11) * Math.sin(u * 34) * .12; if (t > o.at) jolt += Math.exp(-u * 12) * Math.cos(u * 48); o.m.visible = k > 0; o.m.position.set(o.x + (1 - e) * 2.5, o.y + (1 - e) * 27, o.z - (1 - e) * 9); o.m.rotation.set(-Math.PI / 2 + (1 - e) * .9 + s * .12, (1 - e) * -.5, o.r + (1 - e) * 1.1); }
    setAll(pet, pn, (o, i) => { const [x, z, a, s, d, q] = pd[i], h = Math.max(1.05 + q * .1, 26 - Math.max(0, t + 3.2 - d) * 6.5), f = h > 1.2 ? 1 : 0; o.position.set(x + f * Math.sin(t * 2 + a) * 1.2, h, z); o.rotation.set(-Math.PI / 2 + f * Math.sin(t * 3 + a), f * Math.cos(t * 2.4 + a) * .8, a + f * t); o.scale.setScalar(s); });
    dust.position.set(t * .3, 16 - t * .25, 0); const k = inOut(lin(0, 4.6, t)); look(cam, mixV([5, 25, 14], [-.2, 45, 4], k), mixV([0, 0, -6], [0, 0, .6], k), T, 1.2, lerp(.2, -.02, k)); cam.position.y += jolt * .16; return { focus: cam.position.distanceTo(V(0, .5, lerp(-6, .5, k))), ap: 3, leak: .12, leakSeed: .1, exposure: .92, ao: 1 }; } };
}
// 7. 층층이 걸린 사진 사이로 올라간다. 아래는 노을, 위는 밤하늘
const ROW = 12.9, rowZ = [0, -3.4, .8, -2.4];
function line(ctx) {
  const { scene, cam } = base(ctx, { clear: '#1b0d12', envK: .55 }), sky = plane(300, 340, new THREE.ShaderMaterial({ vertexShader: SKY_VS, fragmentShader: `varying vec2 v; ${GLSL_NOISE}
    void main(){ vec3 a=vec3(.9,.32,.1), b=vec3(.2,.08,.18), c=vec3(.025,.03,.1); vec3 k = mix(mix(a,b,smoothstep(.26,.5,v.y)), c, smoothstep(.46,.8,v.y)); k += vec3(1.6,.75,.25)*exp(-length((v-vec2(.56,.34))*vec2(2.8,5.2))*2.5); vec2 p = vec2(v.x*4., v.y*20.); float n = fbm(p+fbm(p*1.6)*.8), m = fbm(p+vec2(.1,-.45)), d = smoothstep(.45,.72,n)*smoothstep(.12,.26,v.y)*smoothstep(.82,.5,v.y); k = mix(k, k*.5+vec3(1.15,.42,.24)*clamp(.35+(n-m)*2.6,0.,1.)*exp(-abs(v.y-.36)*4.6), d*.8);
    vec2 g = v*vec2(150.,170.), q = floor(g); float h = hash(q); k += vec3(1.5,1.35,1.1)*step(.965,h)*smoothstep(.28,.0,length(fract(g)-.5))*smoothstep(.5,.72,v.y); gl_FragColor=vec4(k,1.); }` })); sky.position.set(0, 26, -160); scene.add(sky);
  bokeh(scene, 120, 12, [130, 50, 40], [0, -32, -110], ['#ffb050', '#ffd890', '#ff7038'], [.6, 1.8], 5);
  const yAt = (j, x) => j * ROW + 8 + (j % 2 ? -.075 : .075) * x + .009 * x * x, metal = new THREE.MeshStandardMaterial({ color: '#2a1d16', roughness: .6 }), rope = new THREE.MeshStandardMaterial({ color: '#c7a77c', roughness: .9 }), pin = new THREE.MeshStandardMaterial({ color: '#c89a62', roughness: .7 });
  for (let j = -1; j < 5; j++) scene.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([...Array(21)].map((_, i) => V(-20 + i * 2, yAt(j, -20 + i * 2), rowZ[(j + 4) % 4]))), 90, .055, 6), rope));
  const NB = 9, R = 6, bx = i => -14 + i * 3.5, by = (j, i) => j * ROW + 4.4 + (j % 2 ? .1 : -.1) * bx(i) + .012 * bx(i) ** 2 + Math.sin(i * 1.7 + j) * .4, bz = j => rowZ[(j + 4) % 4] - 5, bulbs = new THREE.InstancedMesh(new THREE.SphereGeometry(.4, 16, 12), new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffbf66').multiplyScalar(6) }), NB * R), sock = new THREE.InstancedMesh(new THREE.CylinderGeometry(.17, .22, .5, 14), metal, NB * R);
  setAll(bulbs, NB * R, (o, n) => { const j = (n / NB | 0) - 1, i = n % NB; o.position.set(bx(i), by(j, i) + ROW * .72, bz(j)); }); setAll(sock, NB * R, (o, n) => { const j = (n / NB | 0) - 1, i = n % NB; o.position.set(bx(i), by(j, i) + ROW * .72 + .56, bz(j)); }); bulbs.frustumCulled = sock.frustumCulled = false; scene.add(bulbs, sock);
  for (let j = -1; j < R - 1; j++) scene.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([...Array(NB)].map((_, i) => V(bx(i), by(j, i) + ROW * .72 + .84, bz(j)))), 90, .05, 5), metal));
  const prints = [], items = [...Array(8)].map((_, i) => { const j = i >> 1, x = (i % 2 ? 3.85 : -3.85) + (j % 2 ? .3 : -.3), G = new THREE.Group(), pol = (i + j) % 2 === 0, m = print(ctx.pick(i), pol ? 7 : tall(ctx.pick(i)) ? 6.4 : 7.3, { style: pol ? 'polaroid' : 'print', caption: pol ? ctx.data.lineCaps[j] : '', seed: i + 20, curl: .7 }); m.position.y = -m.userData.h / 2 + .4; G.add(m); prints.push(m); for (const s of [-1, 1]) { const q = new THREE.Mesh(new THREE.BoxGeometry(.36, 1.4, .46), pin); q.position.set(s * 2.2, .1, .12); G.add(q); } G.userData.key = pol ? 'line' + j : ''; G.position.set(x, yAt(j, x), rowZ[j]); G.rotation.z = (j % 2 ? -.04 : .04); scene.add(G); return G; });
  const key = new THREE.DirectionalLight('#ffd0a0', 2.6); key.position.set(-14, 16, 30); const back = new THREE.DirectionalLight('#ff8a3a', 3); back.position.set(20, 4, -30); scene.add(key, back);
  const pn = 90, pet = P.petals(pn, 23), r = rng(9), pd = [...Array(pn)].map(() => [(r() - .5) * 26, r() * 70 - 12, lerp(-14, 14, r()), r() * TAU, lerp(.25, .55, r())]); scene.add(pet);
  return { scene, cam, prints, spots: prints.flatMap((m, i) => tag(m, i, items[i].userData.key)), update(t, T) {
    items.forEach((G, i) => { G.rotation.x = Math.sin(t * 1.5 + i * .9) * .07; G.rotation.y = Math.sin(t * .9 + i) * .1; }); setAll(pet, pn, (o, i) => { const [x, y, z, a, s] = pd[i]; o.position.set(x + Math.sin(t * 1.2 + a) * 1.4, y - t * 2.4, z); o.rotation.set(t * 1.7 + a, t + a * 2, a); o.scale.setScalar(s); });
    const k = .5 - .5 * Math.cos(Math.PI * clamp(t / 5 * .94 + .02)), y = lerp(3.4, 3.4 + ROW * 3, k), a = Math.sin(t * .75 - .9) * .2; look(cam, [Math.sin(a) * 35, y - 5.5, Math.cos(a) * 35 - 1], [0, y + .6, -1], T, 1.5, .035 * Math.sin(t * 1.1)); return { focus: 35.5, ap: 4.2, bloom: .24, hal: .42, leak: .16, leakSeed: .9, sun: [18, -28.4, -159], rays: .9, flare: .5 }; } };
}
// 8. 위에는 사진, 아래에는 한 획씩 써지는 손편지
function letter(ctx) {
  const { scene, cam } = base(ctx, { clear: '#100805', envK: .3 }); table(scene); P.sunLight(scene, { pos: [-46, 56, -22], k: 3.9, angle: .42 });
  const W = 1160, H = 1400, PW = 17.4, PH = PW * H / W, OZ = 5.6, GAP = 420, TW = 950, M = 104, AREA = 850, [cv, g] = mk(W, H), [bg, b] = mk(W, H), r = rng(5); b.fillStyle = '#f7eedb'; b.fillRect(0, 0, W, H); for (let i = 0; i < 3400; i++) { b.fillStyle = `rgba(130,95,50,${r() * .05})`; b.fillRect(r() * W, r() * H, r() * 5, 1.5); }
  const { message, name, from } = ctx.data, wrap = z => { g.font = F.pen(z); const out = []; for (const para of message.split('\n')) { let l = ''; for (const w of para.split(/(\s+)/)) { if (g.measureText(l + w).width <= TW) { l += w; continue; } if (l.trim()) out.push(l.trim()); l = ''; for (const ch of w.trim()) { if (g.measureText(l + ch).width > TW) { out.push(l); l = ''; } l += ch; } } out.push(l.trim()); } return out; };
  let z = 108, lines = wrap(z); while (lines.length * z * 1.3 > AREA && z > 26) { z *= .95; lines = wrap(z); } const gap = z * 1.3, y0 = 345 + Math.max(0, (AREA - lines.length * gap) * .35);
  b.strokeStyle = 'rgba(120,80,40,.2)'; b.lineWidth = 2; for (let y = y0 + z * .28; y < 1310; y += gap) { b.beginPath(); b.moveTo(84, y); b.lineTo(W - 84, y); b.stroke(); }
  const to = name ? `${name}에게` : '졸업하는 너에게', rows = [{ s: to, x: M, y: 195, z: 104 }, ...lines.map((s, i) => ({ s, x: M, y: y0 + i * gap, z })), ...(from ? [{ s: `${from} 씀`, x: 0, y: 1300, z: 88 }] : [])].filter(o => o.s); let tot = 0;
  rows.forEach((o, i) => { let q = o.z; g.font = F.pen(q); while (g.measureText(o.s).width > W - 190 && q > 24) { q *= .94; g.font = F.pen(q); } o.z = q; o.w = g.measureText(o.s).width; if (!o.x) o.x = W - M - o.w; o.sc = script(g, o.s, q); o.len = o.sc.total * q; o.a = tot; tot += o.len + (i < rows.length - 1 ? GAP : 0); });
  const map = tex(cv), paper = new THREE.Mesh(new THREE.PlaneGeometry(PW, PH, 18, 12), P.paperMat(map)), q = paper.geometry.attributes.position; for (let i = 0; i < q.count; i++) q.setZ(i, .1 + (q.getX(i) / (PW / 2)) ** 4 * .4 * (q.getY(i) < 0 ? 1 : .4)); paper.geometry.computeVertexNormals(); paper.rotation.x = -Math.PI / 2; paper.position.z = OZ; paper.castShadow = paper.receiveShadow = true; scene.add(paper);
  let last = -1; const ink = p => { const d = p * tot; if (Math.abs(d - last) <= .5) return; if (d < last || last < 0) { g.drawImage(bg, 0, 0); last = 0; } g.fillStyle = '#1b2442'; for (const o of rows) if (d > o.a && last < o.a + o.len) o.sc.draw(g, o.x, o.y, (last - o.a) / o.z, (d - o.a) / o.z); map.needsUpdate = true; last = d; };
  const wx = px => (px / W - .5) * PW, wz = py => (py / H - .5) * PH + OZ;
  const raw = d => { let i = rows.length - 1; while (i > 0 && d < rows[i].a) i--; const o = rows[i], k = d - o.a, at = (o, d) => { const [x, y] = o.sc.at(d / o.z); return [o.x + x, o.y + y]; }; if (k <= o.len || i === rows.length - 1) return [...at(o, clamp(k, 0, o.len)), 0]; const n = rows[i + 1], e = sm(0, GAP, k - o.len), p = at(o, o.len), q = at(n, 0); return [lerp(p[0], q[0], e), lerp(p[1], q[1], e), Math.sin(Math.PI * e)]; };
  const tipAt = d => { let x = 0, y = 0, u = 0; for (let i = -3; i <= 3; i++) { const p = raw(clamp(d + i / 3 * tot * .0045, 0, tot)); x += p[0] / 7; y += p[1] / 7; u += p[2] / 7; } return [wx(x), wz(y), u]; };
  const pen = new THREE.Group(), pp = (pts, m) => { const o = new THREE.Mesh(new THREE.LatheGeometry(pts.map(a => new THREE.Vector2(...a)), 40), m); o.castShadow = true; pen.add(o); }, gold = new THREE.MeshStandardMaterial({ color: '#d9a548', metalness: 1, roughness: .22 }), body = new THREE.MeshPhysicalMaterial({ color: '#14182c', roughness: .2, clearcoat: 1 }); pp([[0, 0], [.06, .15], [.3, 1.5], [.34, 1.7]], gold); pp([[.4, 1.6], [.52, 3.6], [.56, 3.7]], body); pp([[.6, 3.7], [.6, 4]], gold); pp([[.6, 4], [.68, 8], [.55, 13], [.3, 13.7], [0, 13.8]], body); scene.add(pen);
  const PZ = -11.2, pr = print(ctx.pick(0), 11.4, { style: 'polaroid', caption: ctx.data.date, seed: 9, W: 1100 }); pr.position.set(.5, .3, PZ); pr.rotation.set(-Math.PI / 2, 0, -.06); scene.add(pr);
  const N = 80, pet = P.petals(N, 14), rp = rng(3), pd = [...Array(N)].map(() => { let x, y; do { x = (rp() - .5) * 28; y = (rp() - .5) * 46; } while (Math.abs(x) < PW / 2 + .4 && Math.abs(y - OZ) < PH / 2 + .4 || Math.abs(x - .5) < 6.5 && Math.abs(y - PZ) < 7.6); return [x, y, rp() * TAU, lerp(.4, .85, rp())]; }); setAll(pet, N, (o, i) => { const [x, y, a, s] = pd[i]; o.position.set(x, .2, y); o.rotation.set(-Math.PI / 2, .15, a); o.scale.setScalar(s); }); scene.add(pet);
  return {
    scene, cam, prints: [pr], spots: tag(pr, 0, 'date'), textAt: 0, update(t, T, plate) {
      const p = lin(.35, 5.5, t), d = p * tot, [x, y, air] = tipAt(d), up = sm(5.5, 6.2, t), wr = p > 0 && p < 1 ? 1 - air : 0; ink(plate ? 0 : p); let cx = 0, cy = 0; for (let i = -8; i <= 8; i++) { const a = tipAt(clamp(d + i / 8 * tot * .12, 0, tot)); cx += a[0] / 17; cy += a[1] / 17; }
      pen.position.set(x + Math.sin(t * 31) * .02 * wr + up * 16, .22 + Math.abs(Math.sin(t * 17)) * .1 * wr + air * 1.3 + up * 9, y + Math.sin(t * 43) * .02 * wr + up * 14); pen.rotation.set(.62, 0, -.62 + Math.sin(t * 13) * .02 * wr); pen.visible = up < 1;
      const k = inOut(lin(4, 6.9, t)), in0 = 1 - inOut(lin(0, 1.5, t)), nx = cx * .07, ny = cy * .75 + .4; look(cam, mixV([nx + .3, 39, ny + 7 - in0 * 8], [0, 48.5, 4.6], k), mixV([nx, 0, ny - .6 - in0 * 8], [0, 0, 0], k), T, 1.1, lerp(-.02, .006, k));
      return { focus: cam.position.distanceTo(V(lerp(x, 0, k), .2, lerp(lerp(y, PZ + 4, in0), 0, k))), ap: lerp(3.8, 1.8, k), leak: .1, leakSeed: .1, exposure: 1.04, ao: 1 };
    },
    ppt(proj) { const at = (px, py) => proj(wx(px), .15, wz(py)), [ax] = at(M, 200), s = (at(M + 900, 200)[0] - ax) / 900, box = (str, px, py, w, h, z, more) => { const [x, y] = at(px, py); return { s: str, x, y, w: w * s, h: h * s, font: 'pen', size: z * s, ...more }; }; return [box(to, 92, 88, 970, 150, rows[0].z, { k: 'name' }), box(lines.join('\n'), 92, y0 - z * 1.02, 980, lines.length * gap + 20, z, { k: 'message' }), ...(from ? [box(`${from} 씀`, 300, 1206, 770, 130, rows.at(-1).z, { k: 'from', align: 'right' })] : [])]; },
  };
}
// 9. 하늘 높이 솟는 학사모, 그리고 마지막 한 장
const SUN = [.5, .45];
function finale(ctx) {
  const { scene, cam } = base(ctx, { clear: '#f0a060', envK: .75 }), d0 = ctx.data, U = { time: { value: 0 } }, sky = plane(300, 460, new THREE.ShaderMaterial({ uniforms: U, vertexShader: SKY_VS, fragmentShader: `varying vec2 v; uniform float time; ${GLSL_NOISE}
    void main(){ vec3 c = mix(vec3(1.25,.62,.24), vec3(.8,.34,.25), smoothstep(.3,.52,v.y)); c = mix(c, vec3(.13,.2,.42), smoothstep(.46,.78,v.y)); vec2 p = vec2(v.x*2.9, v.y*9.)+vec2(time*.02,0.); float n = fbm(p+fbm(p*1.7)*.9), k = smoothstep(.42,.75,n); vec2 S = vec2(${SUN.map(x => x.toFixed(3))}); float m = fbm(p+normalize(S-v)*vec2(.34,.5)), lit = clamp(.42+(n-m)*2.2, 0., 1.); float s = exp(-length((v-S)*vec2(2.2,3.6))*2.3); c = mix(c, mix(vec3(.46,.23,.32), vec3(1.5,.82,.44), lit*(.6+.4*s))+vec3(1.1,.6,.26)*s*(1.-k)*k*2., k*.82); gl_FragColor = vec4(c + vec3(2.5,1.3,.52)*s*s + vec3(9.,6.5,3.6)*smoothstep(.024,.016,length((v-S)*vec2(300./460.,1.))), 1.); }` })); sky.position.z = -190; scene.add(sky);
  const N = 64, [ma, mb] = P.capMats(), A = new THREE.InstancedMesh(P.capGeometry(), ma, N), B = new THREE.InstancedMesh(P.tasselGeometry(), mb, N), r = rng(77), d = [...Array(N)].map((_, i) => { const z = lerp(-64, 16, i / N); return { x: (r() - .5) * lerp(62, 23, i / N), z, v: lerp(25, 35, r()), a: r() * TAU, w: [(r() - .5) * 3, (r() - .5) * 2.4, (r() - .5) * 3], d: r() * .7, vx: (r() - .5) * 2, s: lerp(.44, .62, r()) }; }); A.frustumCulled = B.frustumCulled = false; scene.add(A, B);
  const back = new THREE.DirectionalLight('#ffb060', 5); back.position.set(-8, -4, -40); const key = new THREE.DirectionalLight('#ffe2c0', 2.2); key.position.set(16, 20, 30); scene.add(back, key);
  const pn = 420, pet = P.petals(pn, 41, ['#ffc9d3', '#fff0e0', '#ffd27a', '#ffb3c2']), pd = [...Array(pn)].map(() => [(r() - .5) * 58, r() * 76, lerp(-50, 26, r()), r() * TAU, lerp(.25, .6, r()), lerp(2, 5, r())]); scene.add(pet);
  const fn = 170, fo = P.foil(fn, 63), rf = rng(29), fd = [...Array(fn)].map(() => [(rf() - .5) * 50, rf() * 76, lerp(-36, 20, rf()), rf() * TAU, lerp(.45, 1, rf()), lerp(2.6, 6, rf()), lerp(2, 6, rf())]); scene.add(fo);
  const pol = print(ctx.pick(0), 16.2, { style: 'polaroid', caption: d0.school || `CLASS OF ${d0.year}`, W: 1200, seed: 2, curl: .5 }); scene.add(pol); const CX = 540, EY = 1452;
  let art = null; const lit = (w, h, f) => { const [c, g] = mk(Math.ceil(w), Math.ceil(h)); g.fillStyle = '#fff6e2'; g.shadowColor = 'rgba(60,16,4,.6)'; g.shadowBlur = 28; f(g); return c; };
  const make = () => { const [, m] = mk(8, 8), z = fitFont(m, d0.end, F.pen, 250, 960); let x = CX - m.measureText(d0.end).width / 2; const end = [...d0.end].map(ch => { const w = m.measureText(ch).width, o = { x: x - 60, y: EY - z * 1.2, c: lit(w + 120, z * 1.75, g => { g.font = F.pen(z); g.fillText(ch, 60, z * 1.2); }) }; x += w; return o; }); return { end, name: d0.name && lit(1080, 150, g => { const q = fitFont(g, d0.name, F.serif, 62, 900, .14); spaced(g, d0.name, 540, 100, q * .14); }), date: lit(1080, 150, g => { g.font = F.sans(40); spaced(g, `CLASS OF ${d0.year}   ·   ${d0.date}`, 540, 100, 6); }) }; };
  return {
    scene, cam, prints: [pol], spots: tag(pol, 0, 'school'), textAt: 6.2, textFrom: 5, textKey: t => t > 8.15 ? 'end' : '', update(t, T) {
      U.time.value = t; const st = t * .7 + .3, f = (o, i) => { const q = d[i], s = Math.max(0, st - q.d); o.position.set(q.x + q.vx * s, -36 + q.v * s - 4.6 * s * s, q.z); o.rotation.set(.5 + q.w[0] * s, q.a + q.w[1] * s, q.w[2] * s); o.scale.setScalar(q.s); }; setAll(A, N, f); setAll(B, N, f);
      setAll(pet, pn, (o, i) => { const [x, y, z, a, s, v] = pd[i]; o.position.set(x + Math.sin(t * 1.1 + a) * 2, ((y - t * v) % 76 + 76) % 76 - 38, z); o.rotation.set(t * 1.6 + a, t * 1.1 + a * 2, a); o.scale.setScalar(s); });
      setAll(fo, fn, (o, i) => { const [x, y, z, a, s, v, w] = fd[i]; o.position.set(x + Math.sin(t * 1.7 + a) * 1.4, ((y - t * v) % 76 + 76) % 76 - 38, z); o.rotation.set(t * w + a, a * 3, t * w * .4); o.scale.setScalar(s); });
      const k = outExpo(lin(4.4, 6.4, t)); pol.visible = t > 4.4; pol.position.set(0, lerp(-44, 6.1, k), 4); pol.rotation.set(lerp(-.9, -.02, k) + Math.sin(t * .9) * .02, lerp(1.2, .03, k) + Math.sin(t * .7) * .04, lerp(-.5, .035, k) + Math.sin(t * .8) * .01);
      const rise = sm(0, 3.2, t), back = sm(3.4, 5.2, t); look(cam, [Math.sin(t * .25) * 1.6, lerp(-15, 0, rise), lerp(56, 50, t / 10)], [0, lerp(lerp(-12, 13, rise), 0, back), 0], T, 1.1, lerp(-.08, 0, sm(0, 5, t))); return { focus: lerp(56, cam.position.z - 4, sm(3.8, 5, t)), ap: lerp(2.4, 4.6, sm(4, 5.4, t)), bloom: .2, hal: .34, leak: .2 * (1 - sm(1, 3, t)) + .08, leakSeed: .9, exposure: lerp(1, .82, sm(4.6, 6, t)), fade: 1 - sm(9, 9.9, t), sun: [(SUN[0] - .5) * 300, (SUN[1] - .5) * 460, -189], rays: lerp(.85, .4, sm(4.6, 6, t)), flare: 1 - .6 * sm(4.6, 6, t) };
    },
    shade(g, k) { const s = g.createLinearGradient(0, 1040, 0, 1920); s.addColorStop(0, 'rgba(46,14,12,0)'); s.addColorStop(.28, `rgba(46,14,12,${.78 * k})`); s.addColorStop(.72, `rgba(46,14,12,${.86 * k})`); s.addColorStop(1, `rgba(46,14,12,${.5 * k})`); g.fillStyle = s; g.fillRect(0, 1040, 1080, 880); },
    text(g, t) {
      this.shade(g, sm(5, 6.6, t)); art ??= make(); const a = (s, e = .9) => sm(s, s + e, t);
      art.end.forEach((o, i) => { const k = outBack(lin(5.7 + i * .09, 6.25 + i * .09, t)); g.globalAlpha = clamp(k); g.drawImage(o.c, o.x, o.y + (1 - k) * 70); });
      g.globalAlpha = a(6.8); if (art.name) g.drawImage(art.name, 0, EY + 24); g.globalAlpha = a(7.2); g.drawImage(art.date, 0, EY + 112);
    },
    ppt: () => [{ k: 'end', s: d0.end, x: 40, y: EY - 230, w: 1000, h: 270, font: 'pen', size: 250, fit: 960, align: 'center' }, { k: 'name', s: d0.name, x: 70, y: EY + 66, w: 940, h: 84, font: 'serif', size: 62, fit: 820, gap: 8, align: 'center' }, { k: 'date', s: `CLASS OF ${d0.year}   ·   ${d0.date}`, x: 70, y: EY + 168, w: 940, h: 64, font: 'sans', size: 40, gap: 6, align: 'center' }],
  };
}
export const BUILD = { camera, title, strip, darkroom, cuts, table: tableScene, line, letter, finale };
