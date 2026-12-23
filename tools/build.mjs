// npm run build → 코드만으로 된 HTML 파일 하나를 만든다. 사진·글꼴·소리 파일은 들어가지 않는다
import { gzipSync } from 'zlib';
import { build } from 'esbuild'; import { readFileSync, writeFileSync, readdirSync, statSync } from 'fs';
const OUT = '졸업필름.html';
// PPT 라이브러리에 들어 있는 대체용 그림 두 장(깨진 사진·재생 버튼)은 쓰지 않으므로 뺀다
const noImages = { name: 'no-images', setup: b => b.onLoad({ filter: /pptxgen\.es\.js$/ }, a => ({ contents: readFileSync(a.path, 'utf8').replace(/^const (IMG_BROKEN|IMG_PLAYBTN) = '[^']*'/gm, "const $1 = ''"), loader: 'js' })) };
const { outputFiles, metafile } = await build({ metafile: true, plugins: [noImages], entryPoints: ['src/app.js'], bundle: true, minify: true, format: 'iife', target: 'es2022', write: false, legalComments: 'none' });
const js = outputFiles[0].text.replaceAll('</script', '<\\/script');
const demo = Array.from({ length: 12 }, (_, i) => ({ code: String(i + 1).padStart(2, '0') }));
const html = readFileSync('src/index.html', 'utf8').replace('<!--SCRIPTS-->', () => `<script id="deck" type="application/json">${JSON.stringify({ photos: demo })}</script><script>${js}</script>`);
const bad = html.match(/url\((?!data:,|\$\{)[^)]{0,60}|data:(?:font|image|audio)\/[^"\'`]{200}/g); if (bad) throw new Error('파일이 섞여 있습니다: ' + bad[0].slice(0, 80));
writeFileSync(OUT, html); writeFileSync('index.html', html); // index.html은 배포용 같은 파일
const used = [...new Set(Object.keys(metafile.inputs).map(f => f.match(/^node_modules\/((?:@[^/]+\/)?[^/]+)/)?.[1]).filter(Boolean))].sort();
writeFileSync('licenses.txt', used.map(n => { const d = `node_modules/${n}/`, p = JSON.parse(readFileSync(d + 'package.json', 'utf8')), f = readdirSync(d).find(x => /^licen[sc]e/i.test(x)); return `${n} ${p.version} (${p.license})\nhttps://www.npmjs.com/package/${n}/v/${p.version}\n\n${f ? readFileSync(d + f, 'utf8').trim() : '라이선스 전문은 위 주소 참고'}\n`; }).join('\n' + '='.repeat(72) + '\n\n')); console.log('라이선스', used.join(', '));
 console.log(OUT, (statSync(OUT).size / 1e6).toFixed(2) + 'MB · 전송', (gzipSync(html).length / 1e6).toFixed(2) + 'MB');
