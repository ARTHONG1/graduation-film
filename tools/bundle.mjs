// 가로와 세로는 같은 코드를 쓰고, 묶을 때 TALL 값만 다르다. 쓰지 않는 쪽 코드는 결과에 남지 않는다
import { build } from 'esbuild';
// 세로판에는 PPT가 없으므로 그 코드와 라이브러리를 통째로 뺀다
const noPpt = { name: 'no-ppt', setup: b => b.onLoad({ filter: /src\/pptx\.js$/ }, () => ({ contents: 'export const exportPptx = null;' })) };
export const bundle = (entry, { tall = !!process.env.TALL, plugins = [], ...opt } = {}) => build({ entryPoints: [entry], bundle: true, define: { TALL: String(tall) }, logLevel: 'error', plugins: tall ? [noPpt, ...plugins] : plugins, ...opt });
// index.html의 {{가로|세로}} 자리에서 맞는 쪽을 고른다
export const choose = (html, tall) => html.replace(/\{\{([^|]*?)\|([\s\S]*?)\}\}/g, (_, wide, high) => tall ? high : wide);
