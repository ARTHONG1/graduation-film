// node tools/fullscreen-check.mjs → 브라우저가 전체 화면을 허용할 때와 거절할 때 모두 재생·발표가 시작되는지 본다
import { launch } from './pw.mjs'; import { pathToFileURL } from 'url';
const b = await launch(); let bad = 0;
for (const how of ['정상', '거절']) for (const btn of ['watch', 'full', 'show']) {
  const p = await (await b.newContext({ viewport: { width: 1440, height: 900 } })).newPage(), errs = []; p.on('pageerror', e => errs.push(e.name + ': ' + e.message));
  if (how === '거절') await p.addInitScript(() => { Element.prototype.requestFullscreen = () => Promise.reject(new TypeError('fullscreen error')); });
  await p.goto(pathToFileURL(process.env.FILE ?? '졸업필름.html').href); await p.waitForFunction(() => document.documentElement.dataset.ready, null, { timeout: 180000 });
  if (btn !== 'watch') { await p.click('#make'); await p.waitForFunction(() => !stage.classList.contains('hero') && !document.documentElement.classList.contains('enter')); }
  await p.click('#' + btn); let ok = true; await p.waitForFunction(() => stage.classList.contains('playing') || stage.classList.contains('present'), null, { timeout: 25000 }).catch(() => ok = false);
  if (!ok || errs.length) bad++; console.log(ok && !errs.length ? '통과' : '실패', how, btn, await p.evaluate(() => [stage.className, !!document.fullscreenElement, clock.textContent, note.textContent]), errs); await p.context().close();
}
await b.close(); console.log(bad ? `실패 ${bad}개` : '모두 통과'); process.exit(bad ? 1 : 0);
