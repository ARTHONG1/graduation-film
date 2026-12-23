// node tools/native-save.mjs → 보이는 크롬에서 운영체제의 진짜 저장 창을 띄우고, 사람(또는 화면 조작 도구)이 누른 결과를 적는다
// 차례: HTML 취소 → HTML 저장 → MP4(타이틀만, 720p) 취소 → MP4 저장. 창마다 5분까지 기다린다
process.env.SHOW = '1'; const { launch } = await import('./pw.mjs'); import { pathToFileURL } from 'url'; import { execSync } from 'child_process';
const pids = () => execSync("ps -axo pid=,command= | grep 'Google Chrome.app/Contents/MacOS/Google Chrome ' | grep playwright | grep -v grep | awk '{print $1}'; true").toString().trim().split('\n').filter(Boolean), old = pids(), b = await launch(); let fails = 0;
const ok = (n, v, x = '') => { if (!v) fails++; console.log(v ? '통과' : '실패!!', n, x); };
try {
  console.log('PID', pids().filter(x => !old.includes(x)).join()); const p = await (await b.newContext({ viewport: { width: 1280, height: 800 } })).newPage(); p.on('pageerror', e => ok('페이지 오류 없음', false, e.message));
  await p.goto(pathToFileURL(process.env.FILE ?? '졸업필름.html').href); await p.waitForFunction(() => document.documentElement.dataset.ready, null, { timeout: 180000 }); await p.click('#make'); await p.waitForFunction(() => !stage.classList.contains('hero') && !document.documentElement.classList.contains('enter'));
  ok('이 창은 저장 창을 지원함', await p.evaluate(() => typeof showSaveFilePicker === 'function')); await p.fill('#f_name', '저장창시험'); await p.waitForTimeout(800);
  const go = async (id, n, re) => { await p.evaluate(() => { note.textContent = ''; }); await p.click(id); console.log(`기다림: ${n}`); await p.waitForFunction(id => !document.querySelector(id).disabled && note.textContent && !/저장하는 동안/.test(note.textContent), id, { timeout: 300000 }); const t = await p.evaluate(() => note.textContent); ok(n, re.test(t), t); };
  await go('#html', 'HTML 취소', /^저장을 취소했어요/); ok('취소해도 글이 남음', await p.inputValue('#f_name') === '저장창시험'); await go('#html', 'HTML 저장', /에 저장했어요/);
  for (const id of await p.evaluate(() => [...document.querySelectorAll('[data-id]')].map(e => e.dataset.id).filter(x => x !== 'title'))) { await p.click(`[data-id=${id}]`); await p.click('#skip'); } await p.selectOption('#size', '720');
  await go('#mp4', 'MP4 취소', /^저장을 취소했어요/); await go('#mp4', 'MP4 저장', /에 저장했어요/);
} catch (e) { ok('끝까지 진행', false, e.message.split('\n')[0]); } await b.close().catch(() => {});
console.log(fails ? `실패 ${fails}건` : '모두 통과'); process.exitCode = fails ? 1 : 0;
