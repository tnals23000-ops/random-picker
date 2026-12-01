// 라이브 배포 확인: 공개 URL을 실제 브라우저로 조작한다.
// 사용: LIVE_URL=https://tnals23000-ops.github.io/random-picker/ node scripts/live-check.mjs
import { chromium } from '@playwright/test';
import { mkdir, readFile } from 'node:fs/promises';

const url = (process.env.LIVE_URL || 'https://tnals23000-ops.github.io/random-picker/').replace(/\/?$/, '/');
const out = process.env.OUT_DIR || 'qa/live';
await mkdir(out, { recursive: true });

const names = ['김민지', '이서연', '박지훈', '최유진', '정현우', '한지민', '오세훈', '윤아름', '강태민', '서지우'];
const browser = await chromium.launch();
const report = { url, startedAt: new Date().toISOString(), cases: [] };

async function run(label, contextOptions, screenshot, drawCount) {
  const errors = [];
  const context = await browser.newContext({ acceptDownloads: true, ...contextOptions });
  const page = await context.newPage();
  page.on('pageerror', (error) => errors.push(error.message));
  const started = Date.now();
  await page.goto(url, { waitUntil: 'load' });
  const title = await page.title();
  await page.fill('#names', names.join('\n'));
  await page.fill('#count', String(drawCount));
  await page.click('#draw');
  await page.waitForSelector(`#result-list li:nth-child(${drawCount})`, { timeout: 40000 });
  await page.waitForTimeout(400);
  const winners = await page.$$eval('#result-list li .name', (nodes) => nodes.map((n) => n.textContent.trim()));
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1);
  await page.screenshot({ path: `${out}/${screenshot}`, fullPage: true });

  let csv = null;
  if (label === 'desktop') {
    const [download] = await Promise.all([page.waitForEvent('download'), page.click('#csv')]);
    const path = await download.path();
    const text = await readFile(path, 'utf8');
    csv = { file: download.suggestedFilename(), bytes: text.length, header: text.replace('\uFEFF', '').split('\r\n')[0], rows: text.replace('\uFEFF', '').trim().split('\r\n').length };
  }

  report.cases.push({ label, title, winners, unique: new Set(winners).size, noHorizontalOverflow: overflow, csv, pageErrors: errors, ms: Date.now() - started });
  await context.close();
}

await run('desktop', { viewport: { width: 1440, height: 900 } }, 'desktop-1440.png', 3);
await run('mobile', { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 }, 'mobile-390.png', 2);

await browser.close();
report.finishedAt = new Date().toISOString();
console.log(JSON.stringify(report, null, 2));
