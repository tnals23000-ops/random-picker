import { test, expect, NAMES } from './fixtures.js';

// 화면 증거: 각 프로젝트(뷰포트)에서 입력·결과·돌림판·발표 화면을 qa/에 남긴다.
test('화면 캡처', async ({ page }, testInfo) => {
  const size = testInfo.project.name.startsWith('mobile') ? 'mobile-390' : 'desktop-1440';
  await page.goto('/');
  await page.fill('#names', NAMES.join('\n'));
  await page.screenshot({ path: `qa/${size}-input.png`, fullPage: true });

  await page.fill('#count', '3');
  await page.click('#draw');
  await expect(page.locator('#result-list li')).toHaveCount(3, { timeout: 30000 });
  await page.waitForTimeout(400);
  await page.screenshot({ path: `qa/${size}-cards.png`, fullPage: true });

  await page.click('#tab-wheel');
  await page.waitForTimeout(400);
  await page.screenshot({ path: `qa/${size}-wheel.png`, fullPage: true });

  await page.click('#present-btn');
  await expect(page.locator('#present-overlay')).toBeVisible();
  await page.waitForTimeout(300);
  await page.screenshot({ path: `qa/${size}-present.png` });
  await page.keyboard.press('Escape');
  await expect(page.locator('#present-overlay')).toBeHidden();

  await page.click('#language');
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await page.waitForTimeout(200);
  await page.screenshot({ path: `qa/${size}-english.png` });
});
