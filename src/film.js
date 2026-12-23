import * as THREE from 'three';
import { lerp, SCENES, FPS, mk, tex, sm, F, fitFont } from './util.js';
import { Post, DEFAULT_FX } from './post.js';
import { envMap, forgetProps } from './props.js';
import { BUILD as WIDE_BUILD, forgetScenes as forgetWide } from './scenes.js';
import { BUILD as TALL_BUILD, forgetScenes as forgetTall } from './scenes-tall.js';

// 각 장면이 시작될 때의 전환 효과
const CUT = { title: 'flash', strip: 'burn', darkroom: 'dip', cuts: 'flash', table: 'flash', line: 'leak', letter: 'leak', finale: 'burn' };
const pause = () => new Promise(f => setTimeout(f));
const TW = TALL ? 1080 : 1920, TH = TALL ? 1920 : 1080, BUILD = TALL ? TALL_BUILD : WIDE_BUILD, forgetScenes = TALL ? forgetTall : forgetWide;

export class Film {
  constructor(canvas) {
    this.canvas = canvas;
    const r = this.r = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
    r.setPixelRatio(1); r.shadowMap.enabled = true; r.shadowMap.autoUpdate = false; /* 그림자는 한 프레임에 한 번만 */ r.shadowMap.type = THREE.PCFShadowMap; r.toneMapping = THREE.NoToneMapping;
    this.off = new Set(); this.setup();
  }
  setup() { this.post = new Post(this.r); this.env = envMap(this.r); [this.tc, this.tg] = mk(TW, TH); this.tt = tex(this.tc); this.texted = null; this.scenes = {}; }
  // 그래픽 장치가 멈췄다 돌아오면 그 안에 있던 것이 모두 비어 있다. 처음부터 다시 만든다
  async revive(onProgress) { this.ready = false; forgetProps(); forgetScenes(); this.setup(); await this.load(this.deck, onProgress); }
  // ---- 순서: 빼기로 한 장면을 건너뛴 시간표 ----
  get active() { const a = SCENES.filter(s => !this.off.has(s.id)); let at = 0; return a.map(s => { const o = { ...s, at }; at += s.len; return o; }); }
  get duration() { return this.active.reduce((n, s) => n + s.len, 0); }
  locate(T) { const a = this.active, i = Math.max(0, a.findIndex(s => T < s.at + s.len - 1e-6)), k = T >= this.duration - 1e-6 ? a.length - 1 : i; return { a, i: k, s: a[k], t: Math.min(a[k].len - 1e-4, Math.max(0, T - a[k].at)) }; }
  // ---- 장면 만들기 ----
  // deck: { data, list(id) → 그 장면에 들어갈 사진들 }
  build(id) { const l = this.deck.list(id), n = l.length; this.drop(id); this.scenes[id] = BUILD[id]({ env: this.env, data: this.deck.data, hero: this.deck.list('title')[0], pick: i => l[((i % n) + n) % n] }); }
  async load(deck, onProgress = () => {}) {
    this.ready = false; this.deck = deck; let k = 0; const n = SCENES.length;
    for (const s of SCENES) { this.build(s.id); onProgress(++k / n * .6); await pause(); }
    this.r.setRenderTarget(this.post.probe); for (const s of SCENES) { const o = this.scenes[s.id]; this.r.compile(o.scene, o.cam); } this.r.setRenderTarget(null); await pause(); // 셰이더를 한꺼번에 맡겨 그래픽 드라이버가 나란히 처리하게 한다
    k = 0; for (const s of SCENES) { this.frame(s, s.len / 2, s.start, { w: TALL ? 270 : 480, h: TALL ? 480 : 270, sub: 1, taps: 24 }); onProgress(.6 + ++k / n * .4); await pause(); } // 셰이더와 텍스처를 미리 올린다
    this.ready = true;
  }
  async rebuild(ids) { for (const id of ids) this.build(id); }
  drop(id) {
    const o = this.scenes[id]; if (!o) return; const seen = new Set(), kill = m => { for (const v of Object.values(m)) if (v?.isTexture && v !== this.env) v.dispose(); if (m.uniforms) for (const u of Object.values(m.uniforms)) if (u.value?.isTexture) u.value.dispose(); m.dispose(); };
    o.scene.traverse(x => { if (x.isLight) x.dispose?.(); x.geometry?.dispose(); if (x.isInstancedMesh) x.dispose(); const m = x.material; if (m && !seen.has(m)) { seen.add(m); kill(m); } }); delete this.scenes[id];
  }
  // ---- 그리기 ----
  cut(c, d, fx) {
    if (!c || d < -1.3 || d > 1.6) return;
    if (c === 'flash') { if (d >= 0) fx.flash += Math.exp(-d * 6.5) * 1.3; else fx.flash += sm(-.09, 0, d) * .9; }
    if (c === 'burn') { fx.burn = Math.max(fx.burn, d < 0 ? sm(-.95, 0, d) : 1 - sm(0, .75, d)); fx.leakSeed = .1; }
    if (c === 'leak') { const k = d < 0 ? sm(-.8, 0, d) : 1 - sm(0, 1.1, d); fx.leak += k * 2.1; fx.flash += k ** 4 * .45; }
    if (c === 'dip') fx.fade *= d < 0 ? 1 - sm(-.3, -.02, d) : sm(.02, .7, d);
  }
  frame(s, t, T, { w = TW, h = TH, sub = 1, taps = 40, plate = false, peek } = {}, tune) {
    const o = this.scenes[s.id]; if (!o) return; if (this.canvas.width !== w || this.canvas.height !== h) this.r.setSize(w, h, false); this.post.setSize(w, h, taps, sub); let fx0; this.post.begin();
    const hide = plate ? [...(o.hide ?? []), ...(o.prints ?? [])] : [], drawn = !plate && !!o.text && t >= (o.textFrom ?? 0);
    for (let i = 0; i < sub; i++) { const dt = i / sub * .5 / FPS, fx = { ...DEFAULT_FX, ...o.update(Math.min(t + dt, s.len - 1e-4), T + dt, plate), frame: Math.floor(T * FPS + 1e-3), time: T }; hide.forEach(m => { m.visible = false; }); if (peek) { o.cam.translateX(peek[0] * 1.5); o.cam.translateY(-peek[1] * .8); o.cam.rotateY(peek[0] * .032); o.cam.rotateX(peek[1] * .017); } o.cam.updateMatrixWorld(); if (!fx0) { fx0 = fx; if (fx.sun) { const p = new THREE.Vector3(...fx.sun).project(o.cam); fx.sunAt = p.z < 1 && Math.abs(p.x) < 1.3 && Math.abs(p.y) < 1.3 ? [(p.x + 1) / 2, (p.y + 1) / 2] : null; } } this.r.shadowMap.needsUpdate = i === 0; this.post.add(o.scene, o.cam, fx, i, sub); }
    hide.forEach(m => { m.visible = true; }); tune?.(fx0); const g = this.tg;
    const key = drawn && o.textKey?.(t); // 더 움직이지 않는 글자는 다시 그리지 않는다
    if (drawn && !(key && this.texted?.o === o && this.texted.key === key)) { this.texted = { o, key }; g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.shadowBlur = 0; g.clearRect(0, 0, TW, TH); g.save(); o.text(g, t); g.restore(); this.tt.needsUpdate = true; }
    this.post.end(fx0, this.tt, drawn);
  }
  // 첫 화면 뒤에서 소리 없이 이어지는 장면들
  hero(T, opt) {
    const all = TALL ? [['camera', .3, 3.9], ['line', .3, 4.6], ['strip', .7, 4.8], ['finale', .3, 4.3]] : [['camera', .5, 5.4], ['line', .3, 4.6], ['strip', 1, 5.4], ['finale', .4, 4.3]], on = all.filter(x => !this.off.has(x[0])), a = on.length ? on : all; let u = T % a.reduce((n, x) => n + x[2] - x[1], 0), i = 0; while (u >= a[i][2] - a[i][1]) { u -= a[i][2] - a[i][1]; i++; }
    const [id, from, to] = a[i], s = SCENES.find(x => x.id === id), D = to - from; this.frame(s, from + u, T, opt, fx => { fx.fade = (T < 1 ? sm(0, .7, u) : lerp(.3, 1, sm(0, .6, u))) * lerp(1, .3, sm(D - .45, D, u)); fx.leak += (1 - sm(0, 1.4, u)) * .7; });
  }
  // 영상의 T초
  render(T, opt) {
    const { a, i, s, t } = this.locate(T), next = a[i + 1];
    this.frame(s, t, T, opt, fx => { if (i) this.cut(CUT[s.id], t, fx); else if (s.id !== 'camera') fx.fade *= sm(0, .7, t); if (next) this.cut(CUT[next.id], t - s.len, fx); else if (s.id !== 'finale') fx.fade *= 1 - sm(s.len - 1, s.len - .06, t); });
  }
  // 편집용: 앞뒤 전환 효과가 섞이지 않은 대표 화면
  still(id, opt, t) { const s = SCENES.find(x => x.id === id), u = Math.min(t ?? s.hold, s.len - 1e-4); this.frame(s, u, s.start + u, opt); }
  // 발표용: 장면을 재생하고, 가장 좋은 순간에서 살아 있는 채로 머문다
  slide(id, t, opt) { const s = SCENES.find(x => x.id === id); const m = t - s.hold, u = m <= 0 ? t : id === 'line' ? s.hold + 2.1 * Math.sin(m * .3) : id === 'strip' ? s.hold - (TALL ? 1.2 : 2.2) * (1 - Math.cos(m * .25)) : s.hold; this.frame(s, u, 1000 + t, opt, fx => { this.cut(CUT[id], t, fx); if (id === 'finale') fx.fade = 1; }); }
  // 편집용: 지금 화면에서 사진과 글자가 놓인 자리(0..1, 네 꼭짓점). 먼 것부터 차례로 담는다
  spots(id, t) {
    const s = SCENES.find(x => x.id === id), o = this.scenes[id]; if (!o) return []; const c = Math.min(t, s.len - 1e-4), v = new THREE.Vector3(), out = []; o.update(c, s.start + c, false); o.cam.updateMatrixWorld(); o.scene.updateMatrixWorld(true);
    const fit = ([x, y]) => [(x - .5) / .985 + .5, (y - .5) / .985 + .5], proj = (x, y, z) => { v.set(x, y, z).project(o.cam); return [(v.x + 1) / 2, (1 - v.y) / 2]; };
    for (const q of o.spots ?? []) {
      let on = true; for (let x = q.m; x; x = x.parent) on &&= x.visible; if (!on) continue; const { x = 0, y = 0, w, h } = q, raw = q.pts ?? [[-1, 1], [1, 1], [1, -1], [-1, -1]].map(([a, b]) => [x + a * w / 2, y + b * h / 2, .1]), pts = []; let far = 0;
      for (const p of raw) { const a = q.m.localToWorld(new THREE.Vector3(...p)); far += a.distanceTo(o.cam.position); if (a.clone().applyMatrix4(o.cam.matrixWorldInverse).z > -1) { on = false; break; } pts.push(fit(proj(a.x, a.y, a.z))); }
      if (on) out.push({ slot: q.slot, key: q.key, pts, far: far / raw.length - (q.key ? .01 : 0) });
    } out.sort((a, b) => b.far - a.far);
    if (o.textAt !== undefined && t >= o.textAt) for (const e of o.ppt?.((x, y, z) => { const p = proj(x, y, z); return [p[0] * TW, p[1] * TH]; }) ?? []) {
      if (!e.k) continue; let { x, w } = e; if (e.k !== 'message') { this.tg.save(); const z = e.fit ? fitFont(this.tg, e.s, F[e.font], e.size, e.fit, (e.gap ?? 0) / e.size) : e.size; this.tg.font = F[e.font](z); const m = Math.min(w, Math.max(150, this.tg.measureText(e.s || '글자').width + (e.gap ?? 0) * e.s.length + 36)); this.tg.restore(); if (e.align === 'right') x += w - m; else if (e.align === 'center') x += (w - m) / 2; else x -= 18; w = m; }
      out.push({ key: e.k, text: true, pts: [[x, e.y], [x + w, e.y], [x + w, e.y + e.h], [x, e.y + e.h]].map(p => fit([p[0] / TW, p[1] / TH])) });
    } return out;
  }
  // 장면 안에서 slot번 사진(또는 key 글자)이 가장 잘 보이는 순간
  best(id, { slot, key }) {
    const s = SCENES.find(x => x.id === id), hit = t => { let a = 0; for (const q of this.spots(id, t)) if (key ? q.key === key : q.slot === slot) { const xs = q.pts.map(p => p[0]), ys = q.pts.map(p => p[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys), full = Math.max(1e-6, (x1 - x0) * (y1 - y0)), seen = Math.max(0, Math.min(1, x1) - Math.max(0, x0)) * Math.max(0, Math.min(1, y1) - Math.max(0, y0)); a = Math.max(a, (seen / full) ** 2 * Math.min(1, seen * 12)); } return a; };
    let best = s.hold, top = hit(s.hold) * 1.15 + 1e-6; for (let t = .5; t < s.len - .3; t += .25) { const a = hit(t); if (a > top) { top = a; best = t; } } return best;
  }
  // PPT용: 사진과 글자를 뺀 배경, 그리고 그것들이 놓일 자리(1920×1080 기준)
  plate(id, opt) {
    const s = SCENES.find(x => x.id === id), o = this.scenes[id]; this.frame(s, s.hold, s.start + s.hold, { ...opt, plate: true }); o.scene.updateMatrixWorld(true);
    const v = new THREE.Vector3(), proj = (x, y, z) => { v.set(x, y, z).project(o.cam); return [(v.x + 1) / 2 * TW, (1 - v.y) / 2 * TH]; }, at = (m, x, y) => { const p = m.localToWorld(new THREE.Vector3(x, y, .1)); return proj(p.x, p.y, p.z); };
    const prints = (o.prints ?? []).map(m => { const { w, h, ppt } = m.userData, l = at(m, -w / 2, 0), r = at(m, w / 2, 0), u = at(m, 0, h / 2), b = at(m, 0, -h / 2), c = at(m, 0, 0); return { ...ppt, cx: c[0], cy: c[1], w: Math.hypot(r[0] - l[0], r[1] - l[1]), h: Math.hypot(b[0] - u[0], b[1] - u[1]), rot: Math.atan2(r[1] - l[1], r[0] - l[0]) }; });
    return { prints, texts: o.ppt?.(proj) ?? [], cells: o.cells, mosaic: o.mosaic, shade: o.shade?.bind(o) };
  }
}
