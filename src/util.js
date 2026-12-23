import * as THREE from 'three';
import { F, inked } from './glyph.js';

// 96BPM · 24fps → 한 박자가 정확히 15프레임
export const FPS = 24, BEAT = 0.625, BAR = 2.5;
// 세로판(TALL)은 같은 이야기를 55초로 줄인 시간표를 쓴다. TALL은 묶을 때 정해진다(tools/bundle.mjs)
export const FULL_W = TALL ? 1080 : 1920, FULL_H = TALL ? 1920 : 1080;
export const SCENES = (TALL ? [
  ['camera', '카메라', 0, 2, 1, 2.75], ['title', '타이틀', 2, 4, 1, 4.6], ['strip', '필름', 4, 6, 8, 3.2], ['darkroom', '암실', 6, 8, 2, 4.75], ['cuts', '연속 촬영', 8, 11, 12, 7.3],
  ['table', '인화지', 11, 13, 7, 4.8], ['line', '빨랫줄', 13, 15, 8, 2.6], ['letter', '편지', 15, 18, 1, 7.2], ['finale', '학사모', 18, 22, 1, 8.8],
] : [
  // 이름, 시작·끝 마디, 사진 칸 수, 발표할 때 머무는 순간(초)
  ['camera', '카메라', 0, 3, 1, 5.2], ['title', '타이틀', 3, 5, 1, 4.7], ['strip', '필름', 5, 8, 8, 6.2], ['darkroom', '암실', 8, 11, 2, 7.25], ['cuts', '연속 촬영', 11, 14, 12, 7.3],
  ['table', '인화지', 14, 17, 7, 7.3], ['line', '빨랫줄', 17, 19, 8, 2.6], ['letter', '편지', 19, 23, 1, 9.2], ['finale', '학사모', 23, 27, 1, 8.8],
]).map(([id, label, a, b, slots, hold]) => ({ id, label, start: a * BAR, end: b * BAR, len: (b - a) * BAR, slots, hold }));
export const DURATION = (TALL ? 22 : 27) * BAR;

export const TAU = Math.PI * 2;
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a, b, k) => a + (b - a) * k;
export const sm = (a, b, x) => { const k = clamp((x - a) / (b - a)); return k * k * (3 - 2 * k); };
export const lin = (a, b, x) => clamp((x - a) / (b - a));
export const outCubic = k => 1 - (1 - k) ** 3;
export const outExpo = k => k >= 1 ? 1 : 1 - 2 ** (-10 * k);
export const inOut = k => k < .5 ? 4 * k * k * k : 1 - (-2 * k + 2) ** 3 / 2;
export const outBack = k => 1 + 2.2 * (k - 1) ** 3 + 1.2 * (k - 1) ** 2;
export const rng = s => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const h1 = n => { const s = Math.sin(n * 127.1) * 43758.5453; return s - Math.floor(s); };
export const wob = (t, s = 0) => { const i = Math.floor(t), f = t - i, u = f * f * (3 - 2 * f); return lerp(h1(i + s * 57.3), h1(i + 1 + s * 57.3), u) * 2 - 1; };

export function mk(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, inked(c.getContext('2d'))]; }
export function tex(c, { srgb = true, repeat, aniso = 8 } = {}) {
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = aniso;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...repeat); }
  return t;
}
// 초점 위치를 지키면서 목표 비율로 잘라낼 영역 [x, y, w, h] (0..1, 위가 0)
export function cover(p, aspect, zoom = 1) {
  let w = 1, h = 1; if (p.aspect > aspect) w = aspect / p.aspect; else h = p.aspect / aspect;
  w /= zoom; h /= zoom;
  return [clamp(p.fx - w / 2, 0, 1 - w), clamp(p.fy - h * .45, 0, 1 - h), w, h];
}
export function coverUV(geo, p, aspect, zoom = 1) {
  const [x, y, w, h] = cover(p, aspect, zoom), uv = geo.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, x + uv.getX(i) * w, 1 - y - h + uv.getY(i) * h);
  return geo;
}
export function drawCover(g, p, x, y, w, h, zoom = 1) {
  const [cx, cy, cw, ch] = cover(p, w / h, zoom), W = p.canvas.width, H = p.canvas.height;
  g.drawImage(p.canvas, cx * W, cy * H, cw * W, ch * H, x, y, w, h);
}
export function spaced(g, s, x, y, gap) { // 자간을 준 가운데 정렬
  const ch = [...s], ws = ch.map(c => g.measureText(c).width), tot = ws.reduce((a, b) => a + b, 0) + gap * (ch.length - 1);
  let X = x - tot / 2; const al = g.textAlign; g.textAlign = 'left';
  ch.forEach((c, i) => { g.fillText(c, X, y); X += ws[i] + gap; }); g.textAlign = al; return tot;
}
export function spacedL(g, s, x, y, gap) { for (const c of s) { g.fillText(c, x, y); x += g.measureText(c).width + gap; } } // 자간을 준 왼쪽 정렬
export function fitFont(g, s, mk, size, max, gap = 0) { let z = size; for (; z > 12; z *= .95) { g.font = mk(z); if (g.measureText(s).width + gap * z * (s.length - 1) <= max) break; } return z; }
export { F };
