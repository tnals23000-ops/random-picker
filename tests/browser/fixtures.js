import { test as base, expect } from '@playwright/test';

// 모든 테스트에서 pageerror 0건을 보장한다.
export const test = base.extend({
  page: async ({ page }, use) => {
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await use(page);
    expect(errors, `pageerror ${errors.length}건: ${errors.join(' | ')}`).toEqual([]);
  },
});

export { expect };

export const NAMES = ['김민지', '이서연', '박지훈', '최유진', '정현우', '한지민'];

export async function fillNames(page, names = NAMES) {
  await page.fill('#names', names.join('\n'));
}

export async function resultNames(page) {
  return page.$$eval('#result-list li .name', (nodes) => nodes.map((node) => node.textContent.trim()));
}
