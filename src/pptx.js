// 장면마다 슬라이드 한 장. 배경은 그림으로, 사진과 글자는 PPT에서 바로 바꿀 수 있는 개체로 넣는다
import PptxGenJS from 'pptxgenjs';
import JSZip from 'jszip';
import { F, mk, drawCover, fitFont } from './util.js';
import { stripFrame } from './scenes.js';

const W = 1920, H = 1080, IN = 144; // 1920px = 13.333인치
const FACE = { pen: 'Nanum Pen Script', serif: 'Nanum Myeongjo', sans: 'Oswald' };
const deg = r => ((r * 180 / Math.PI) % 360 + 360) % 360;
const pause = () => new Promise(f => setTimeout(f));
const jpg = c => c.toDataURL('image/jpeg', .9);

function crop(p, w, h) { const k = Math.min(1.4, 1700 / Math.max(w, h)), [c, g] = mk(Math.max(2, Math.round(w * k)), Math.max(2, Math.round(h * k))); g.imageSmoothingQuality = 'high'; drawCover(g, p, 0, 0, c.width, c.height); return jpg(c); }

export async function exportPptx(film, { title = '졸업 필름', onProgress = () => {}, signal } = {}) {
  const px = new PptxGenJS(); px.defineLayout({ name: 'FILM', width: W / IN, height: H / IN }); px.layout = 'FILM'; px.title = title;
  const [mc, mg] = mk(8, 8), list = film.active;
  for (const [n, s] of list.entries()) {
    signal?.throwIfAborted();
    const pl = film.plate(s.id, { w: W, h: H, sub: 1, taps: 48 }), slide = px.addSlide(); let group = 0;
    const [bc, bg] = mk(W, H); bg.drawImage(film.canvas, 0, 0, W, H);
    const flat = pl.prints.some(p => p.flat); if (pl.shade && !flat) pl.shade(bg, 1);
    if (pl.mosaic) { bg.fillStyle = '#0a0605'; bg.fillRect(0, 0, W, H); }
    slide.background = { data: jpg(bc) };
    const at = (x, y, w, h) => ({ x: x / IN, y: y / IN, w: w / IN, h: h / IN });
    const photo = (p, x, y, w, h, name, rotate = 0) => slide.addImage({ data: crop(p, w, h), ...at(x, y, w, h), rotate, objectName: name, altText: name });

    // 필름: 두 줄 여덟 칸. 필름 틀 위에 사진을 올려서 사진이 바로 선택된다
    if (pl.cells) {
      const fw = W / 4, fh = fw * 1120 / 1216, k = fw / 1216; let q = 0;
      pl.cells.slice(0, 8).forEach((ps, i) => {
        const x = (i % 4) * fw, y = 66 + (i >> 2) * (fh + 64);
        slide.addImage({ data: stripFrame(ps, i + 1, true).toDataURL('image/png'), ...at(x, y, fw, fh), objectName: `필름 틀 ${i + 1}`, altText: '필름 틀' });
        const w = ps.length > 1 ? 554 : 1152; ps.forEach((p, j) => photo(p, x + (32 + j * 598) * k, y + 176 * k, w * k, 768 * k, `사진 ${++q}`));
      });
    }
    // 연속 촬영: 밀착 인화지처럼 열두 칸
    if (pl.mosaic) { const cw = (1800 - 42) / 4, ch = (944 - 28) / 3; pl.mosaic.forEach((p, i) => photo(p, 60 + (i % 4) * (cw + 14), 44 + (i / 4 | 0) * (ch + 14), cw, ch, `사진 ${i + 1}`)); }

    let k = 0;
    for (const r of pl.prints) {
      const l = r.cx - r.w / 2, t = r.cy - r.h / 2;
      if (r.flat) { // 화면을 채우는 사진은 보이는 부분만 잘라 넣는다
        const x0 = Math.max(0, l), y0 = Math.max(0, t), x1 = Math.min(W, l + r.w), y1 = Math.min(H, t + r.h), f = Math.min(1, 2200 / r.w), [a, ag] = mk(Math.round(r.w * f), Math.round(r.h * f)); drawCover(ag, r.p, 0, 0, a.width, a.height);
        const [c, g] = mk(Math.round((x1 - x0) * f), Math.round((y1 - y0) * f)); g.drawImage(a, -(x0 - l) * f, -(y0 - t) * f); slide.addImage({ data: jpg(c), ...at(x0, y0, x1 - x0, y1 - y0), objectName: '사진', altText: '사진' }); continue;
      }
      let seen = 0; for (let i = 0; i < 100; i++) { const x = (i % 10 + .5) / 10 - .5, y = ((i / 10 | 0) + .5) / 10 - .5, X = r.cx + x * r.w * Math.cos(r.rot) - y * r.h * Math.sin(r.rot), Y = r.cy + x * r.w * Math.sin(r.rot) + y * r.h * Math.cos(r.rot); if (X > 0 && X < W && Y > 0 && Y < H) seen++; } if (seen < 25) continue;
      const G = `G${++group}~`, i = ++k, pol = r.style === 'polaroid', m = r.w * (pol ? .065 : .045), pw = r.w - 2 * m, ph = pol ? Math.min(pw * r.h / (r.w * 1.22), r.h - 2 * m) : r.h - 2 * m, R = deg(r.rot);
      const put = (dx, dy, w, h) => { const cx = r.cx + dx * Math.cos(r.rot) - dy * Math.sin(r.rot), cy = r.cy + dx * Math.sin(r.rot) + dy * Math.cos(r.rot); return [cx - w / 2, cy - h / 2, w, h]; };
      slide.addShape('rect', { ...at(l, t, r.w, r.h), rotate: R, fill: { color: pol ? 'F4EFE3' : 'F9F5EB' }, line: { color: 'DDD3BF', width: .25 }, shadow: { type: 'outer', color: '000000', opacity: .5, blur: 16, offset: 7, angle: 60 }, objectName: `${G}인화지 ${i}` });
      photo(r.p, ...put(0, -r.h / 2 + m + ph / 2, pw, ph), `${G}사진 ${i}`, R);
      if (pol) { const h = r.h - m - ph; slide.addText(r.caption || ' ', { ...at(...put(0, r.h / 2 - h / 2, pw, h)), rotate: R, fontFace: FACE.pen, fontSize: Math.max(8, fitFont(mg, r.caption || ' ', F.pen, r.w * .125, pw) / 2), color: '33302F', align: 'center', valign: 'middle', margin: 0, wrap: false, objectName: `${G}글자 ${i}` }); }
    }
    if (pl.shade && flat) { const [c, g] = mk(1240, H); pl.shade(g, 1); slide.addImage({ data: c.toDataURL('image/png'), ...at(0, 0, 1240, H), objectName: '글자 뒤 그늘', altText: '그늘' }); }
    if (pl.mosaic) pl.texts.forEach(t => { if (t.k === 'date') Object.assign(t, { x: 1360, y: 1004, w: 500, h: 56, size: 28 }); }); /* 밀착 인화지 아래쪽 여백으로 옮긴다 */ if (pl.mosaic) pl.texts.push({ s: 'GRAD 400', x: 60, y: 1004, w: 500, h: 56, font: 'sans', size: 28, color: 'FF9A45' });
    let q = 0;
    for (const t of pl.texts) {
      if (t.rule) { slide.addShape('line', { ...at(t.x, t.y, t.w, 0), line: { color: t.color, width: 1.25 }, objectName: '줄' }); continue; } if (!t.s?.trim()) continue;
      const z = t.fit ? fitFont(mg, t.s, F[t.font], t.size, t.fit, (t.gap ?? 0) / t.size) : t.size;
      slide.addText(t.s, { ...at(t.x, t.y, t.w, t.h), fontFace: FACE[t.font], bold: t.font !== 'pen', fontSize: Math.round(z * 5) / 10, color: t.color, align: t.align ?? 'left', valign: t.valign ?? 'middle', margin: 0, wrap: false, objectName: `글자 ${++q}`, ...(t.gap && { charSpacing: t.gap / 2 }), ...(t.lead && { lineSpacing: t.lead / 2 }), ...(t.glow && { glow: { size: 9, opacity: .4, color: '3C1004' } }) });
    }
    onProgress((n + 1) / list.length * .85); await pause();
  }
  // 같은 인화지에 속한 종이·사진·글자를 묶고, 슬라이드가 부드럽게 넘어가게 한다
  const zip = await JSZip.loadAsync(await px.write({ outputType: 'arraybuffer' }));
  for (const f of Object.keys(zip.files).filter(f => /^ppt\/slides\/slide\d+\.xml$/.test(f))) zip.file(f, groupUp(await zip.file(f).async('string')).replace('</p:clrMapOvr>', '</p:clrMapOvr><p:transition spd="slow"><p:fade/></p:transition>'));
  // 배경은 JPG인데 라이브러리가 .png 이름을 붙인다. 이름과 실제 형식을 맞춘다
  for (const f of Object.keys(zip.files).filter(f => /^ppt\/media\/.+\.png$/.test(f))) { const d = await zip.file(f).async('uint8array'); if (d[0] !== 0xff || d[1] !== 0xd8) continue; const to = f.replace(/\.png$/, '-bg.jpeg'), a = f.split('/').pop(), b = to.split('/').pop(); zip.remove(f); zip.file(to, d); for (const r of Object.keys(zip.files).filter(r => /^ppt\/slides\/_rels\/.+\.rels$/.test(r))) { const x = await zip.file(r).async('string'); if (x.includes(`/${a}"`)) zip.file(r, x.replaceAll(`/${a}"`, `/${b}"`)); } }
  for (const f of Object.keys(zip.files)) if (zip.files[f].dir) delete zip.files[f]; // 빈 폴더 항목
  const types = '[Content_Types].xml'; zip.file(types, (await zip.file(types).async('string')).replaceAll('"image/jpg"', '"image/jpeg"').replace(/<Override PartName="\/([^"]+)"[^>]*\/>/g, (m, f) => zip.file(f) ? m : '')); // 실제로 없는 파일은 목록에서 뺀다
  signal?.throwIfAborted(); const blob = await zip.generateAsync({ type: 'blob', compression: 'DEFLATE', mimeType: 'application/vnd.openxmlformats-officedocument.presentationml.presentation' }); onProgress(1); return blob;
}

function groupUp(xml) {
  const parts = {}; let id = 9000;
  xml = xml.replace(/<p:(sp|pic)>(?:(?!<\/p:\1>)[\s\S])*<\/p:\1>/g, m => { const g = m.match(/name="(G\d+)~/)?.[1]; if (!g) return m; const first = !parts[g]; (parts[g] ??= []).push(m.replace(`name="${g}~`, 'name="').replace(/descr="G\d+~/, 'descr="')); return first ? `<!--${g}-->` : ''; });
  for (const [g, a] of Object.entries(parts)) {
    let x0 = 1e12, y0 = 1e12, x1 = -1e12, y1 = -1e12; for (const m of a) { const [, x, y, w, h] = m.match(/<a:off x="(-?\d+)" y="(-?\d+)"\/>\s*<a:ext cx="(\d+)" cy="(\d+)"\/>/).map(Number); x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x + w); y1 = Math.max(y1, y + h); }
    const box = `x="${x0}" y="${y0}"/>`, ext = `cx="${x1 - x0}" cy="${y1 - y0}"/>`;
    xml = xml.replace(`<!--${g}-->`, () => `<p:grpSp><p:nvGrpSpPr><p:cNvPr id="${id++}" name="인화지 묶음 ${g.slice(1)}"/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr><a:xfrm><a:off ${box}<a:ext ${ext}<a:chOff ${box}<a:chExt ${ext}</a:xfrm></p:grpSpPr>${a.join('')}</p:grpSp>`);
  } return xml;
}
