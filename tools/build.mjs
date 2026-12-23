// npm run build → 선택 화면과 가로·세로 앱을 각각 HTML 파일 하나로 만든다. 사진·글꼴·소리 파일은 들어가지 않는다
import { gzipSync } from 'zlib';
import { readFileSync, writeFileSync, readdirSync, mkdirSync } from 'fs'; import { bundle, choose } from './bundle.mjs';
// PPT 라이브러리에 들어 있는 대체용 그림 두 장(깨진 사진·재생 버튼)은 쓰지 않으므로 뺀다
const noImages = { name: 'no-images', setup: b => b.onLoad({ filter: /pptxgen\.es\.js$/ }, a => ({ contents: readFileSync(a.path, 'utf8').replace(/^const (IMG_BROKEN|IMG_PLAYBTN) = '[^']*'/gm, "const $1 = ''"), loader: 'js' })) };
const demo = Array.from({ length: 12 }, (_, i) => ({ code: String(i + 1).padStart(2, '0') })), DECK = `<script id="deck" type="application/json">${JSON.stringify({ photos: demo })}</script>`, inputs = new Set();
async function make(page, entry, tall, deck, outs) {
  const { outputFiles, metafile } = await bundle(entry, { tall, metafile: true, plugins: [noImages], minify: true, format: 'iife', target: 'es2022', write: false, legalComments: 'none' });
  const js = outputFiles[0].text.replaceAll('</script', '<\\/script'), shell = choose(readFileSync(page, 'utf8'), tall); if (/\{\{|\}\}/.test(shell)) throw new Error(page + ': 고르지 않은 자리가 남아 있습니다');
  const html = shell.replace('<!--SCRIPTS-->', () => `${deck}<script>${js}</script>`);
  const bad = html.match(/url\((?!data:,|\$\{)[^)]{0,60}|data:(?:font|image|audio)\/[^"\'`]{200}/g); if (bad) throw new Error('파일이 섞여 있습니다: ' + bad[0].slice(0, 80));
  for (const f of outs) writeFileSync(f, html); Object.keys(metafile.inputs).forEach(f => inputs.add(f)); console.log(outs.join(' = '), (Buffer.byteLength(html) / 1e6).toFixed(2) + 'MB · 전송', (gzipSync(html).length / 1e6).toFixed(2) + 'MB');
}
for (const d of ['wide', 'tall']) mkdirSync(d, { recursive: true });
// 주소로 여는 것은 index.html 셋, 내려받아 여는 것은 졸업필름*.html 둘
await make('src/choose.html', 'src/choose.js', false, '', ['index.html']);
await make('src/index.html', 'src/app.js', false, DECK, ['wide/index.html', '졸업필름.html']);
await make('src/index.html', 'src/app.js', true, DECK, ['tall/index.html', '졸업필름_세로.html']);
const used = [...new Set([...inputs].map(f => f.match(/^node_modules\/((?:@[^/]+\/)?[^/]+)/)?.[1]).filter(Boolean))].sort();
writeFileSync('licenses.txt', used.map(n => { const d = `node_modules/${n}/`, p = JSON.parse(readFileSync(d + 'package.json', 'utf8')), f = readdirSync(d).find(x => /^licen[sc]e/i.test(x)); return `${n} ${p.version} (${p.license})\nhttps://www.npmjs.com/package/${n}/v/${p.version}\n\n${f ? readFileSync(d + f, 'utf8').trim() : '라이선스 전문은 위 주소 참고'}\n`; }).join('\n' + '='.repeat(72) + '\n\n')); console.log('라이선스', used.join(', '));
