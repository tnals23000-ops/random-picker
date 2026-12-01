// 화면 캡처: 로컬 서버를 띄운 상태에서 실행한다. (node scripts/capture.mjs)
import { chromium } from '@playwright/test';
import { mkdir } from 'node:fs/promises';

const base = process.env.BASE_URL || 'http://127.0.0.1:4173';
const out = process.env.OUT_DIR || 'qa';
await mkdir(out, { recursive: true });

const browser = await chromium.launch();
const names = ['김민지', '이서연', '박지훈', '최유진', '정현우', '한지민', '오세훈', '윤아름', '강태민', '서지우'];

async function shot(contextOptions, prefix) {
  const context = await browser.newContext(contextOptions);
  const page = await context.newPage();
  await page.goto(base);
  await page.fill('#names', names.join('\n'));
  await page.screenshot({ path: `${out}/${prefix}-input.png`, fullPage: true });

  await page.fill('#count', '3');
  await page.click('#draw');
  await page.waitForSelector('#result-list li:nth-child(3)', { timeout: 30000 });
  await page.waitForTimeout(500);
  await page.screenshot({ path: `${out}/${prefix}-cards.png`, fullPage: true });

  await page.click('#tab-wheel');
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${out}/${prefix}-wheel.png`, fullPage: true });

  await page.click('#present-btn');
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${out}/${prefix}-present.png` });
  await page.keyboard.press('Escape');
  await context.close();
}

await shot({ viewport: { width: 1440, height: 900 } }, 'desktop-1440');
await shot({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 }, 'mobile-390');
await browser.close();
console.log('captured');
