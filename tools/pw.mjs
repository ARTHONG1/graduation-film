import { createRequire } from 'module'; import { readdirSync } from 'fs'; import { homedir } from 'os';
const base = homedir() + '/Library/VibeCoding/AgentTools/playwright/';
const dir = readdirSync(base).filter(d => !d.startsWith('.')).sort().pop();
const { chromium } = createRequire(base + dir + '/node_modules/')('playwright-core');
// SHOW=1을 앞에 붙이면 화면이 보이는 크롬 창으로 시험한다
export const GPU = ['--enable-gpu', '--ignore-gpu-blocklist'], SOFT = ['--disable-gpu'], NOGL = ['--disable-gpu', '--disable-software-rasterizer']; // 정상, 그래픽 가속 끔, 3D 막힘
export const launch = async (args = GPU) => { const b = await chromium.launch({ channel: 'chrome', headless: !process.env.SHOW, args }); return b; };
export const URL0 = 'http://127.0.0.1:5178/';
export const persist = (dir, args = GPU) => chromium.launchPersistentContext(dir, { channel: 'chrome', headless: !process.env.SHOW, args, viewport: { width: 1440, height: 900 }, acceptDownloads: true }); // 닫았다가 다시 열어도 저장소가 남는 브라우저
