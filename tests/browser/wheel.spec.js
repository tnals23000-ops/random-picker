import { test, expect, NAMES, fillNames, resultNames } from './fixtures.js';

test('돌림판 탭으로 전환하면 캔버스가 보인다', async ({ page }) => {
  await page.goto('/');
  await fillNames(page, ['가', '나', '다', '라']);
  await page.click('#tab-wheel');
  await expect(page.locator('#tab-wheel')).toHaveAttribute('aria-selected', 'true');
  await expect(page.locator('#view-wheel')).toBeVisible();
  await expect(page.locator('#view-cards')).toBeHidden();
  const box = await page.locator('#wheel').boundingBox();
  expect(box.width).toBeGreaterThan(200);
  expect(box.width).toBeLessThanOrEqual(470);
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1);
  expect(overflow).toBe(true);
});

test('돌림판 1명 뽑기: 명단 안의 한 명이 당첨', async ({ page }) => {
  await page.goto('/');
  await fillNames(page, ['가', '나', '다', '라', '마']);
  await page.fill('#count', '1');
  await page.click('#tab-wheel');
  await page.click('#draw');

  await expect(page.locator('#result-list li')).toHaveCount(1, { timeout: 30000 });
  await expect(page.locator('#verdict')).toBeVisible();
  const [winner] = await resultNames(page);
  expect(['가', '나', '다', '라', '마']).toContain(winner);
  const verdict = await page.locator('#verdict .verdict-name').textContent();
  expect(verdict.trim()).toBe(winner);
});

test('돌림판 N명 뽑기는 다음 뽑기로 이어지고 중복이 없다', async ({ page }) => {
  await page.goto('/');
  await fillNames(page, ['가', '나', '다', '라', '마']);
  await page.fill('#count', '2');
  await page.click('#tab-wheel');
  await page.click('#draw');

  await expect(page.locator('#result-list li')).toHaveCount(1, { timeout: 30000 });
  await expect(page.locator('#draw')).toContainText('(1/2)');
  await page.click('#draw');
  await expect(page.locator('#result-list li')).toHaveCount(2, { timeout: 30000 });
  const winners = await resultNames(page);
  expect(new Set(winners).size).toBe(2);
  await expect(page.locator('#draw')).toHaveText('다시 뽑기');
});

test('돌림판 발표 순서: 1번을 뽑고 나머지는 한 번에 채운다', async ({ page }) => {
  await page.goto('/');
  await fillNames(page, NAMES);
  await page.click('#mode-order');
  await page.click('#tab-wheel');
  await page.click('#draw');

  await expect(page.locator('#result-list li')).toHaveCount(6, { timeout: 30000 });
  const order = await resultNames(page);
  expect([...order].sort()).toEqual([...NAMES].sort());
  await expect(page.locator('#stage-caption')).toContainText('돌림판은 1번을 뽑고');
  const first = await page.locator('#result-list li').first().textContent();
  expect(first).toContain('1');
});

test('탭을 오가도 결과는 유지된다', async ({ page }) => {
  await page.goto('/');
  await fillNames(page, ['가', '나', '다']);
  await page.fill('#count', '2');
  await page.click('#draw');
  await expect(page.locator('#result-list li')).toHaveCount(2, { timeout: 25000 });
  await page.click('#tab-wheel');
  await page.click('#tab-cards');
  await expect(page.locator('#result-list li')).toHaveCount(2);
});

test('돌림판에서도 모바일 가로 넘침이 없다', async ({ page }) => {
  await page.goto('/');
  await fillNames(page, NAMES);
  await page.click('#tab-wheel');
  const box = await page.locator('#wheel').boundingBox();
  const width = await page.evaluate(() => window.innerWidth);
  expect(box.width).toBeLessThanOrEqual(width);
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1);
  expect(overflow).toBe(true);
});
