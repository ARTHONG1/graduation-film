import { createRequire } from 'module'; import { readdirSync } from 'fs'; import { homedir } from 'os';
const base = homedir() + '/Library/VibeCoding/AgentTools/playwright/';
const dir = readdirSync(base).filter(d => !d.startsWith('.')).sort().pop();
const { chromium } = createRequire(base + dir + '/node_modules/')('playwright-core');
export const launch = async () => { const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--enable-gpu', '--ignore-gpu-blocklist'] }); return b; };
export const URL0 = 'http://127.0.0.1:5178/';
