// node tools/glyph-check.mjs [글자…] → 획 글자를 점 그림으로 보여 주고, 원래 글꼴과 크기·겹침을 비교한다
import { launch, URL0 } from './pw.mjs'; import { execSync } from 'child_process'; import { writeFileSync } from 'fs';
execSync(`npx esbuild src/glyph.js --bundle --define:TALL=${!!process.env.TALL} --format=esm --outfile=.shots/glyph.bundle.js --log-level=error`, { stdio: 'inherit' });
const b = await launch(), p = await b.newPage(); p.on('pageerror', e => console.log('ERR', e.stack)); await p.goto(URL0 + 'tools/glyph.html');
const show = process.argv.slice(2);
const r = await p.evaluate(async show => {
  const { inked, F, canDraw } = await import('/.shots/glyph.bundle.js'), REF = { pen: z => `${z}px "Nanum Pen Script"`, serif: z => `800 ${z}px "Nanum Myeongjo"`, sans: z => `600 ${z}px "Oswald"` }, out = [];
  const pic = (style, ch, ref, N = 200) => { const c = document.createElement('canvas'); c.width = c.height = N * 1.5; const g = c.getContext('2d', { willReadFrequently: true }); if (!ref) inked(g); g.font = (ref ? REF : F)[style](N); g.fillText(ch, N * .2, N * 1.1); return { w: g.measureText(ch).width / N, d: g.getImageData(0, 0, c.width, c.height).data, n: c.width }; };
  const box = o => { let x0 = 1e9, x1 = -1, y0 = 1e9, y1 = -1, s = 0; for (let y = 0; y < o.n; y++) for (let x = 0; x < o.n; x++) { const a = o.d[(y * o.n + x) * 4 + 3]; if (a > 100) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); } s += a / 255; } return { x0, x1, y0, y1, s }; };
  const art = (o, W) => { const b = box(o), k = (b.x1 - b.x0) / W, L = []; for (let y = b.y0; y <= b.y1; y += k * 2) { let l = ''; for (let x = b.x0; x <= b.x1; x += k) { let s = 0, m = 0; for (let j = y | 0; j < y + k * 2; j++) for (let i = x | 0; i < x + k; i++) { s += o.d[(j * o.n + i) * 4 + 3] ?? 0; m++; } l += ' .:*#@'[Math.min(5, s / m / 255 * 5.99 | 0)]; } L.push(l); } return L; };
  for (const a of show) { const [st, chs] = a.split(':'); await document.fonts.load(REF[st](50), chs); for (const ch of chs) { const A = art(pic(st, ch), 40), B = art(pic(st, ch, true), 40); out.push(`── ${st} ${ch}   (왼쪽 획 글자 · 오른쪽 원래 글꼴)`); for (let i = 0; i < Math.max(A.length, B.length); i++) out.push((A[i] ?? '').padEnd(46) + (B[i] ?? '')); } }
  const sets = { serif: '가나다라마바사아자차카타파하졸업김하늘한빛고등학교축제민준서윤빛꿈별밝은뷁쌍뺄의왜위원HAMRSGBE0123456789', pen: '안녕우리의교실평생친구고마워수고했어또만나자사랑해졸업을축하해', sans: 'CLASSOFGRADUTIONEYM0123456789' };
  for (const st in sets) { await document.fonts.load(REF[st](50), sets[st]); let iou = 0, n = 0; const d = { 왼: 0, 오: 0, 위: 0, 아래: 0, 폭: 0, 먹: 0 }, bad = []; for (const ch of new Set(sets[st])) { const a = pic(st, ch), r = pic(st, ch, true), A = box(a), R = box(r); let i = 0, u = 0; for (let k = 3; k < a.d.length; k += 4) { const x = a.d[k] > 100, y = r.d[k] > 100; i += x && y; u += x || y; } iou += i / u; n++; d.왼 += (A.x0 - R.x0) / 200; d.오 += (A.x1 - R.x1) / 200; d.위 += (A.y0 - R.y0) / 200; d.아래 += (A.y1 - R.y1) / 200; d.폭 += a.w - r.w; d.먹 += A.s / R.s; bad.push([i / u, ch]); }
    out.push(`${st}: 겹침 ${(iou / n).toFixed(3)} · ` + Object.entries(d).map(([k, v]) => k + (v / n).toFixed(3)).join(' ') + ' · 낮은 글자 ' + bad.sort((a, b) => a[0] - b[0]).slice(0, 10).map(x => x[1] + x[0].toFixed(2)).join(' ')); }
  // 11,172자 전부 그려지는지, 빈 글자가 없는지
  let miss = 0; const t0 = performance.now(); for (let c = 0xac00; c <= 0xd7a3; c++) if (!canDraw(String.fromCharCode(c))) miss++; out.push(`한글 11172자 중 못 그린 글자 ${miss} · ${Math.round(performance.now() - t0)}ms`);
  // 글자 인식용 시트
  const c = document.createElement('canvas'); c.width = 1800; c.height = 1500; const g = inked(c.getContext('2d')); g.fillStyle = '#fff'; g.fillRect(0, 0, 1800, 1500); g.fillStyle = '#111';
  const rows = [['serif', '졸업을 축하합니다'], ['serif', '김하늘 한빛고등학교 3학년 2반'], ['serif', '빛나는 너의 꿈을 응원할게'], ['serif', 'Congratulations CLASS OF 2027'], ['pen', '함께 웃던 교실도 늘 걷던 복도도'], ['pen', '어디에 있든 너답게 빛나길!'], ['pen', '졸업 진심으로 축하해, 고마워'], ['pen', 'Happy Graduation, my friend 2027'], ['sans', 'CLASS OF 2027 GRADUATION'], ['sans', 'SAFETY FILM 400 1234567890'], ['sans', "2027년 졸업식 '27 02 12"]];
  rows.forEach(([s, t], i) => { g.font = F[s](s === 'pen' ? 120 : 96); g.fillText(t, 40, 120 + i * 130); }); return { out: out.join('\n'), png: c.toDataURL('image/png') };
}, show);
console.log(r.out); writeFileSync('.shots/glyph-sheet.png', Buffer.from(r.png.split(',')[1], 'base64')); await b.close();
console.log(execSync('.shots/vision-check .shots/glyph-sheet.png').toString());
