// node tools/ppt-look.mjs → macOS 훑어보기가 그린 PPT를 슬라이드별 그림(.shots/ppt_N.png)으로 저장
import { launch } from './pw.mjs'; import { pathToFileURL } from 'url'; import { readFileSync } from 'fs';
const f = '.shots/ql-export/export.pptx.qlpreview/Preview.html', h = readFileSync(f, 'utf8'); console.log('HTML', h.length, h.slice(0, 700).replace(/\s+/g, ' '));
const b = await launch(), p = await b.newPage({ viewport: { width: 1500, height: 1000 } }); await p.goto(pathToFileURL(f).href); await p.waitForTimeout(1500);
const boxes = await p.evaluate(() => [...document.querySelectorAll('div')].map(e => { const r = e.getBoundingClientRect(); return { c: e.className, x: r.x, y: r.y + scrollY, w: r.width, h: r.height }; }).filter(r => r.w > 500 && Math.abs(r.w / r.h - 16 / 9) < .03));
const uniq = boxes.filter((r, i) => !boxes.slice(0, i).some(o => Math.abs(o.y - r.y) < 20)); console.log('슬라이드 후보', uniq.length, uniq[0]);
for (const [i, r] of uniq.entries()) await p.screenshot({ path: `.shots/ppt_${i + 1}.png`, fullPage: true, clip: { x: r.x, y: r.y, width: r.w, height: r.h } });
await b.close();
