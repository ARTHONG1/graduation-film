// node tools/phone-check.mjs → 휴대폰 사진과 같은 형식(1200만 화소, 회전 정보, 위치 정보, HEIC, PNG, 깨진 파일)을 넣어 방향·내용·위치 정보 제거를 본다
// 시험 사진은 .shots/phone 에 미리 만들어 둔다. 실제 휴대폰으로 찍은 사진은 아니다
import { launch } from './pw.mjs'; import { pathToFileURL } from 'url'; import { readFileSync, readdirSync, statSync } from 'fs';
const DIR = '.shots/phone/', b = await launch(); let fails = 0; const ok = (n, v, x = '') => { if (!v) fails++; console.log(v ? '통과' : '실패!!', n, x); };
const deckOf = f => { const s = readFileSync(f, 'utf8'), o = '<script id="deck" type="application/json">', a = s.indexOf(o) + o.length; return JSON.parse(s.slice(a, s.indexOf('</script>', a))); };
try {
  const ctx = await b.newContext({ viewport: { width: 1440, height: 900 }, acceptDownloads: true }); await ctx.addInitScript(() => { delete window.showSaveFilePicker; });
  const p = await ctx.newPage(); p.on('pageerror', e => ok('페이지 오류 없음', false, e.message)); p.on('dialog', d => d.accept());
  await p.goto(pathToFileURL(process.env.FILE ?? '졸업필름.html').href); await p.waitForFunction(() => document.documentElement.dataset.ready, null, { timeout: 180000 }); await p.click('#make'); await p.waitForFunction(() => !stage.classList.contains('hero') && !document.documentElement.classList.contains('enter'));
  const save = async f => { const [d] = await Promise.all([p.waitForEvent('download', { timeout: 120000 }), p.click('#html')]); await d.saveAs(f); await p.waitForFunction(() => !html.disabled); return deckOf(f); };
  const add = async names => { const t = Date.now(); await p.setInputFiles('#files', names.map(n => DIR + n)); await p.waitForTimeout(300); await p.waitForFunction(() => !/읽고 있어요/.test(note.textContent) && !html.disabled, null, { timeout: 180000 }); return [await p.evaluate(() => note.textContent), ((Date.now() - t) / 1000).toFixed(1)]; };
  const good = readdirSync(DIR).filter(f => /^o\d.*\.jpg$|\.png$/.test(f)).sort(); console.log('넣는 파일:', good.map(f => `${f} ${(statSync(DIR + f).size / 1e6).toFixed(1)}MB`).join(', '));
  const [n1, t1] = await add(good); console.log(`안내(${t1}초):`, n1);
  const d = await save('.shots/phone_a.html'), mine = d.photos.filter(x => !x.code); ok('넣은 사진이 모두 들어감', mine.length === good.length, `${mine.length}/${good.length}`);
  const want = 'data:image/jpeg;base64,' + readFileSync(DIR + 'upright.jpg').toString('base64');
  for (const [i, x] of mine.entries()) { // 회전 정보를 적용한 뒤에는 모두 같은 바로 선 사진이어야 한다
    const r = await p.evaluate(async ([a, z]) => { const get = async s => { const im = await createImageBitmap(await (await fetch(s)).blob()), c = new OffscreenCanvas(48, 64), g = c.getContext('2d'); g.drawImage(im, 0, 0, 48, 64); return [im.width, im.height, g.getImageData(0, 0, 48, 64).data]; }; const [w, h, A] = await get(a), [, , B] = await get(z); let n = 0; for (let i = 0; i < A.length; i++) if (i % 4 < 3) n += Math.abs(A[i] - B[i]); return [w, h, n / (48 * 64 * 3)]; }, [x.src, want]);
    const raw = Buffer.from(x.src.split(',')[1], 'base64'); ok(`${good[i]} 바로 섬`, r[1] > r[0] && r[2] < 6, `${r[0]}×${r[1]} 차이 ${r[2].toFixed(1)}/255`); ok(`${good[i]} 촬영 정보(위치 포함) 제거`, !raw.includes('Exif') && !raw.includes('GPS'));
  }
  for (const f of readdirSync(DIR).filter(f => /^bad|\.heic$/.test(f))) { const [n, t] = await add([f]); console.log(`${f} 안내(${t}초):`, n); const q = (await save('.shots/phone_b.html')).photos.filter(x => !x.code).length; ok(`${f}: 못 읽으면 이유를 알리고 기존 사진은 그대로`, q >= mine.length && (q > mine.length || /못|없|않/.test(n)), `사진 ${q}장`); }
} catch (e) { ok('끝까지 진행', false, e.message.split('\n')[0]); } await b.close().catch(() => {});
console.log(fails ? `\n실패 ${fails}건` : '\n모두 통과'); process.exitCode = fails ? 1 : 0;
