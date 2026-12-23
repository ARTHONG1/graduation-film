// node tools/folder-check.mjs → 폴더 고르기와 끌어다 놓기: 하위 폴더, 이름순, 숨은 파일·다른 파일 제외, 60장 넘는 폴더, 사진 없는 폴더
import { launch } from './pw.mjs'; import { pathToFileURL } from 'url'; import { copyFileSync, mkdirSync, rmSync, writeFileSync, readFileSync } from 'fs'; import { resolve } from 'path';
const D = '.shots/folder/', FILE = process.env.FILE ?? '졸업필름.html', URLS = /^https?:/.test(FILE) ? [FILE] : [pathToFileURL(FILE).href, ...(process.env.HTTP ? [process.env.HTTP] : [])], num = i => `.shots/num/${String(i).padStart(2, '0')}.jpg`;
let fails = 0; const ok = (n, v, x = '') => { if (!v) fails++; console.log(v ? '통과' : '실패!!', n, x); };
rmSync(D, { recursive: true, force: true }); for (const d of ['졸업 사진/체육대회', '많음', '빈것']) mkdirSync(D + d, { recursive: true });
const S = D + '졸업 사진/'; for (const [n, i] of [['사진 1.jpg', 1], ['사진 2.jpg', 2], ['사진 10.JPG', 3], ['체육대회/a.jpg', 4], ['체육대회/b.jpg', 5]]) copyFileSync(num(i), S + n);
copyFileSync(num(9), S + '._사진 1.jpg'); writeFileSync(S + '.DS_Store', 'x'); writeFileSync(S + '명단.txt', 'x'); writeFileSync(D + '빈것/메모.txt', 'x');
for (let i = 1; i <= 130; i++) copyFileSync(num((i - 1) % 60 + 1), `${D}많음/IMG_${i}.jpg`); // 읽기 한 번에 100개라 130개로 본다
const deckOf = f => { const s = readFileSync(f, 'utf8'), o = '<script id="deck" type="application/json">', a = s.indexOf(o) + o.length; return JSON.parse(s.slice(a, s.indexOf('</script>', a))).photos.filter(p => !p.code).map(p => p.src); };
const b = await launch();
for (const url of URLS) { console.log('\n' + url.slice(0, 60)); try {
  const open = async (enter = true) => { const c = await b.newContext({ viewport: { width: 1440, height: 900 }, acceptDownloads: true }); await c.addInitScript(() => { delete window.showSaveFilePicker; }); const p = await c.newPage(); p.on('pageerror', e => ok('페이지 오류 없음', false, e.message)); p.on('console', m => m.type() === 'warning' && /Error/.test(m.text()) && console.log('  ', m.text().slice(0, 200))); p.on('dialog', d => d.accept());
    await p.goto(url); await p.waitForFunction(() => document.documentElement.dataset.ready, null, { timeout: 180000 }); if (enter) { await p.click('#make'); await inside(p); } return p; };
  const inside = p => p.waitForFunction(() => !stage.classList.contains('hero') && !document.documentElement.classList.contains('enter'));
  const said = async (p, re) => { await p.waitForFunction(s => new RegExp(s).test(note.textContent), re.source, { timeout: 60000 }).catch(() => {}); const t = await p.evaluate(() => note.textContent); return [re.test(t), t]; };
  const save = async p => { await p.waitForFunction(() => !html.disabled); const [d] = await Promise.all([p.waitForEvent('download', { timeout: 120000 }), p.click('#html')]); await d.saveAs('.shots/folder.html'); await p.waitForFunction(() => !html.disabled); return deckOf('.shots/folder.html'); };
  const drop = async (p, paths, sel) => { const s = await p.context().newCDPSession(p), r = sel ? await p.locator(sel).boundingBox() : { x: 700, y: 400, width: 0, height: 0 }, at = { x: r.x + r.width / 2, y: r.y + r.height / 2, data: { items: [], files: paths.map(f => resolve(f)), dragOperationsMask: 1 } }; for (const type of ['dragEnter', 'dragOver', 'drop']) await s.send('Input.dispatchDragEvent', { type, ...at }); };
  const same = (a, z) => a.length === z.length && a.every((x, i) => x === z[i]);
  let p = await open(); await p.setInputFiles('#files', [1, 2, 3, 4, 5].map(num)); await said(p, /사진 5장을/); const want = await save(p); ok('비교 기준: 한 장씩 고른 5장', want.length === 5);
  p = await open(); const [fc] = await Promise.all([p.waitForEvent('filechooser'), p.click('#folder')]); await fc.setFiles(resolve(S)); ok('단추로 폴더 고르기', ...await said(p, /사진 5장을/)); ok('하위 폴더까지 이름순, 숨은 파일 제외', same(await save(p), want));
  await p.setInputFiles('#dir', resolve(D + '빈것')); ok('사진 없는 폴더는 알려 줌', ...await said(p, /찾지 못했어요/)); ok('기존 사진은 그대로', (await save(p)).length === 5);
  await p.setInputFiles('#dir', resolve(S)); await said(p, /사진 5장을/); ok('같은 폴더를 다시 골라도 더해짐', (await save(p)).length === 10);
  p = await open(); await drop(p, [S]); ok('폴더 끌어다 놓기', ...await said(p, /사진 5장을/)); ok('끌어 놓아도 같은 순서', same(await save(p), want));
  p = await open(); await p.click('[data-id=table]'); await p.waitForTimeout(500); await drop(p, [S], '#slots li:nth-child(2) button'); ok('사진 칸 위에 폴더를 놓아도 모두 들어감', ...await said(p, /사진 5장을/));
  await drop(p, [num(7)], '#slots li:nth-child(2) button'); await p.waitForTimeout(2500); ok('파일 한 장은 그 칸에만', (await save(p)).length === 6);
  p = await open(false); await drop(p, [S]); await inside(p); ok('첫 화면에 놓으면 편집 화면으로', ...await said(p, /사진 5장을/));
  p = await open(); await drop(p, [D + '많음']); ok('130장 폴더: 60장까지 넣고 알림', ...await said(p, /130장 중 .*60장을/)); ok('60장 들어감', (await save(p)).length === 60);
  for (const [w, h] of [[1920, 1080], [1440, 900], [1280, 720], [1100, 800], [820, 1180], [390, 844]]) { await p.setViewportSize({ width: w, height: h }); await p.waitForTimeout(250); const r = await p.evaluate(() => ({ over: document.documentElement.scrollWidth - innerWidth, head: Math.round(document.querySelector('header').getBoundingClientRect().height), was: (() => { folder.style.display = 'none'; const h = Math.round(document.querySelector('header').getBoundingClientRect().height); folder.style.display = ''; return h; })() })); ok(`${w}×${h} 가로 넘침 없음`, r.over <= 0, `위 단추 줄 높이 ${r.was}→${r.head}`); }
} catch (e) { ok('끝까지 진행', false, e.message.split('\n')[0]); } }
await b.close(); console.log(fails ? `\n실패 ${fails}건` : '\n모두 통과'); process.exitCode = fails ? 1 : 0;
