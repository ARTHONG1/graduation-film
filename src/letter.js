import { BAR, SCENES, F, mk } from './util.js';

// 편지를 장과 줄로 나누고, 글 길이에 맞춰 쓰는 시간과 읽을 시간을 정한다
export const TW = 1330, ROOM = 640, LEAD = 1.24, MOST = 8; // 줄 너비, 본문 높이, 줄 간격, 가장 많은 장 수
let pen = null;
const width = (s, z) => { pen ??= mk(8, 8)[1]; pen.font = F.pen(z); return pen.measureText(s).width; };

// 줄마다 { s, j }. j는 다음 줄과 이어질 때 들어갈 글자(줄바꿈, 빈칸, 없음)
function wrap(text, z) {
  const out = [];
  for (const para of text.split('\n')) {
    let l = ''; const put = j => { out.push({ s: l.trim(), j }); l = ''; };
    for (const w of para.split(/(\s+)/)) { if (width(l + w, z) <= TW) { l += w; continue; } if (l.trim()) put(' '); l = ''; for (const ch of w.trim()) { if (width(l + ch, z) > TW) put(''); l += ch; } }
    put('\n');
  } return out;
}
// 줄바꿈이 지나치게 많으면 짧은 줄끼리 이어 붙인다
function squeeze(lines, most, z) {
  while (lines.length > most) { const out = []; let need = lines.length - most; for (let i = 0; i < lines.length; i++) { const a = lines[i], b = lines[i + 1]; if (need > 0 && b && width(`${a.s} ${b.s}`, z) <= TW) { out.push({ s: `${a.s} ${b.s}`.trim(), j: b.j }); need--; i++; } else out.push(a); } if (out.length === lines.length) break; lines = out; } return lines;
}
export const clean = s => s.replace(/\r/g, '').replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();

/** split: 긴 편지를 여러 장으로. more: 완성된 편지를 더 보여 줄 시간(초) */
export function paginate(message, { split = true, more = 0 } = {}) {
  const text = clean(message), per = split ? 6 : 12, low = split ? 84 : 40; let all = wrap(text, low); const joined = all.length > per * MOST; if (joined) all = squeeze(all, per * MOST, low);
  let z = low, parts = [all];
  if (all.length > per) { const n = Math.ceil(all.length / per); parts = Array.from({ length: n }, (_, i) => all.slice(Math.round(i * all.length / n), Math.round((i + 1) * all.length / n))); }
  else if (!joined) { z = 104; let l = wrap(text, z); while (l.length * z * LEAD > ROOM && z > low) { z = Math.max(low, z * .95); l = wrap(text, z); } parts = [l]; }
  parts = parts.map(p => { let a = 0, b = p.length; while (a < b - 1 && !p[a].s) a++; while (b > a + 1 && !p[b - 1].s) b--; return p.slice(a, b); });
  return parts.map((lines, i) => {
    const chars = lines.reduce((n, l) => n + l.s.length, 0), write = Math.max(5.1, chars / 22), end = .5 + write, rest = Math.max(3.4, chars / 25) + more; // 다 쓴 뒤 0.8초면 카메라가 멈춘다
    const bars = Math.max(4, Math.ceil((end + .8 + rest) / BAR / 2 - 1e-6) * 2), len = bars * BAR, from = SCENES.find(s => s.id === 'letter').start, src = [];
    for (let b = 0; b < bars; b++) { const a = from + (((b - bars) % 4 + 4) % 4) * BAR, l = src.at(-1); if (l && Math.abs(l[0] + l[1] - a) < 1e-6) l[1] += BAR; else src.push([a, BAR]); } // 음악은 편지 네 마디를 돌려 쓴다
    return { lines, z, i, of: parts.length, first: i === 0, last: i === parts.length - 1, chars, end, len, still: len - end - .8, src, joined };
  });
}
