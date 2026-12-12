import { test, expect, NAMES, fillNames, resultNames } from './fixtures.js';

test('첫 화면: 한국어·카드 탭·빈 명단 상태', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('html')).toHaveAttribute('lang', 'ko');
  await expect(page.locator('h1')).toHaveText('이름 넣고, 바로 뽑기.');
  await expect(page.locator('#tab-cards')).toHaveAttribute('aria-selected', 'true');
  await expect(page.locator('#view-wheel')).toBeHidden();
  await expect(page.locator('#name-count-number')).toHaveText('0');
  await expect(page.locator('#draw')).toBeDisabled();
  await expect(page.locator('#results-empty')).toBeVisible();
});

test('명단을 넣으면 인원수와 카드가 바로 보인다', async ({ page }) => {
  await page.goto('/');
  await fillNames(page);
  await expect(page.locator('#name-count-number')).toHaveText('6');
  await expect(page.locator('#deck .card:not(.ghost)')).toHaveCount(6);
  await expect(page.locator('#draw')).toBeEnabled();
});

test('카드 셔플 N명 뽑기: 결과·당첨 카드·중복 없음', async ({ page }) => {
  await page.goto('/');
  await fillNames(page);
  await page.fill('#count', '3');
  await page.click('#draw');

  await expect(page.locator('#result-list li')).toHaveCount(3, { timeout: 25000 });
  const winners = await resultNames(page);
  expect(new Set(winners).size).toBe(3);
  winners.forEach((name) => expect(NAMES).toContain(name));

  await expect(page.locator('#result-count')).toHaveText('3명');
  await expect(page.locator('#verdict')).toBeVisible();
  await expect(page.locator('#result-actions')).toBeVisible();
  expect(await page.locator('#deck .card.flipped').count()).toBeGreaterThan(0);
});

test('인원 초과는 결과 없이 안내한다', async ({ page }) => {
  await page.goto('/');
  await fillNames(page, ['가', '나', '다']);
  await page.fill('#count', '5');
  await page.click('#draw');
  await expect(page.locator('#status')).toHaveClass(/error/);
  await expect(page.locator('#result-list li')).toHaveCount(0);
  await expect(page.locator('#draw')).toBeEnabled();
});

test('발표 순서 섞기: 전원 1:1 순번', async ({ page }) => {
  await page.goto('/');
  await fillNames(page);
  await page.click('#mode-order');
  await expect(page.locator('#count-field')).toBeHidden();
  await page.click('#draw');

  await expect(page.locator('#result-list li')).toHaveCount(6, { timeout: 30000 });
  const order = await resultNames(page);
  expect(order.length).toBe(6);
  expect([...order].sort()).toEqual([...NAMES].sort());
  const ranks = await page.$$eval('#result-list li .rank', (nodes) => nodes.map((n) => n.textContent.trim()));
  expect(ranks).toEqual(['1', '2', '3', '4', '5', '6']);
  await expect(page.locator('#result-count')).toHaveText('6명');
});

test('중복 이름 제거 토글은 뒤엣것만 빼고 알린다', async ({ page }) => {
  await page.goto('/');
  await fillNames(page, ['가', '가', '나']);
  await expect(page.locator('#name-count-number')).toHaveText('3');
  await page.check('#dedupe');
  await expect(page.locator('#name-count-number')).toHaveText('2');
  await expect(page.locator('#names-note')).toBeVisible();
  await expect(page.locator('#names-note')).toContainText('중복 1개');
  await page.uncheck('#dedupe');
  await expect(page.locator('#name-count-number')).toHaveText('3');
});

test('결과 복사는 번호 목록을 클립보드에 넣는다', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.goto('/');
  await fillNames(page, ['가', '나']);
  await page.fill('#count', '2');
  await page.click('#draw');
  await expect(page.locator('#result-list li')).toHaveCount(2, { timeout: 25000 });

  await page.click('#copy');
  await expect(page.locator('#status')).toHaveText('결과를 복사했어요.');
  const clipboard = await page.evaluate(() => navigator.clipboard.readText());
  const winners = await resultNames(page);
  expect(clipboard).toBe(`1. ${winners[0]}\n2. ${winners[1]}`);
});

test('CSV 내려받기: BOM·헤더·순번·수식 무력화', async ({ page }) => {
  await page.goto('/');
  await fillNames(page, ['김민지', '=SUM(A1)', 'a,b']);
  await page.fill('#count', '3');
  await page.click('#draw');
  await expect(page.locator('#result-list li')).toHaveCount(3, { timeout: 25000 });

  const [download] = await Promise.all([page.waitForEvent('download'), page.click('#csv')]);
  expect(download.suggestedFilename()).toMatch(/^pickdraw-result-\d{8}-\d{4}\.csv$/);
  const path = await download.path();
  const { readFile } = await import('node:fs/promises');
  const text = await readFile(path, 'utf8');

  expect(text.charCodeAt(0)).toBe(0xfeff);
  const lines = text.replace('\uFEFF', '').trim().split('\r\n');
  expect(lines[0]).toBe('순서,이름');
  expect(lines).toHaveLength(4);
  expect(lines[1]).toMatch(/^1,.+/);
  lines.slice(1).forEach((line) => {
    expect(line.slice(line.indexOf(',') + 1)).not.toMatch(/^[=+\-@]/);
  });
});

test('한국어·영어 토글이 화면 문구와 lang을 바꾼다', async ({ page }) => {
  await page.goto('/');
  await page.click('#language');
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await expect(page.locator('h1')).toHaveText('Pick names. Right now.');
  await expect(page.locator('#language')).toHaveText('한국어');
  await expect(page.locator('#names')).toHaveAttribute('placeholder', /Mia/);
  await page.click('#language');
  await expect(page.locator('html')).toHaveAttribute('lang', 'ko');
  await expect(page.locator('h1')).toHaveText('이름 넣고, 바로 뽑기.');
});

test('큰 글씨 발표 화면은 결과를 크게 보여 주고 Esc로 닫힌다', async ({ page }) => {
  await page.goto('/');
  await fillNames(page, ['가', '나', '다']);
  await page.fill('#count', '2');
  await page.click('#draw');
  await expect(page.locator('#result-list li')).toHaveCount(2, { timeout: 25000 });

  await page.click('#present-btn');
  await expect(page.locator('#present-overlay')).toBeVisible();
  await expect(page.locator('#present-list li')).toHaveCount(2);
  await page.keyboard.press('Escape');
  await expect(page.locator('#present-overlay')).toBeHidden();
});

test('명단을 고치면 결과를 다시 뽑을 수 있다', async ({ page }) => {
  await page.goto('/');
  await fillNames(page, ['가', '나', '다']);
  await page.fill('#count', '2');
  await page.click('#draw');
  await expect(page.locator('#result-list li')).toHaveCount(2, { timeout: 25000 });
  await page.click('#redraw');
  await expect(page.locator('#result-list li')).toHaveCount(2, { timeout: 25000 });
});

test('많은 명단(60명)도 순서를 끝까지 만든다', async ({ page }) => {
  await page.goto('/');
  const many = Array.from({ length: 60 }, (_, i) => `참가자${i + 1}`);
  await page.fill('#names', many.join('\n'));
  await expect(page.locator('#name-count-number')).toHaveText('60');
  await page.click('#mode-order');
  await page.click('#draw');
  await expect(page.locator('#result-list li')).toHaveCount(60, { timeout: 40000 });
  const order = await resultNames(page);
  expect(new Set(order).size).toBe(60);
  expect(order).toHaveLength(60);
});

test('모바일·데스크톱 모두 가로 넘침이 없다', async ({ page }) => {
  await page.goto('/');
  await fillNames(page);
  await page.click('#draw');
  await expect(page.locator('#result-list li')).toHaveCount(3, { timeout: 25000 });
  const overflow = await page.evaluate(() => ({
    scroll: document.documentElement.scrollWidth,
    inner: window.innerWidth,
  }));
  expect(overflow.scroll).toBeLessThanOrEqual(overflow.inner + 1);
});

test('?lang=en으로 들어오면 영어로 열리고 주소·제목·설명·hreflang이 맞춰진다', async ({ page }) => {
  await page.goto('/?lang=en');
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await expect(page.locator('h1')).toHaveText('Pick names. Right now.');
  await expect(page).toHaveTitle(/random name picker/);
  expect(await page.locator('meta[name="description"]').getAttribute('content')).toContain('running order');
  expect(new URL(page.url()).searchParams.get('lang')).toBe('en');
  await page.click('#language');
  await expect(page.locator('html')).toHaveAttribute('lang', 'ko');
  await expect(page).toHaveTitle(/뽑기판/);
  expect(await page.locator('meta[name="description"]').getAttribute('content')).toContain('중복 없이');
  expect(new URL(page.url()).searchParams.get('lang')).toBeNull();
  await expect(page.locator('link[hreflang="en"]')).toHaveAttribute('href', 'https://handyfultools.com/random-picker/?lang=en');
});
