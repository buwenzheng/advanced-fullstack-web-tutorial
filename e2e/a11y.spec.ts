import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { KEY_PAGES } from './lib/course';
import { entryUrl } from './lib/entry';

const WIDTHS = [
  { width: 1440, height: 900 },
  { width: 390, height: 844 },
];
const TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'];

async function blockingViolations(page: Page) {
  await page.evaluate(async () => {
    await document.fonts.ready;
  });
  const results = await new AxeBuilder({ page }).withTags(TAGS).analyze();
  return results.violations
    .filter((item) => item.impact === 'serious' || item.impact === 'critical')
    .map((item) => ({
      id: item.id,
      impact: item.impact,
      nodes: item.nodes.map((node) => node.target.join(' ')).slice(0, 5),
    }));
}

for (const route of KEY_PAGES) {
  for (const viewport of WIDTHS) {
    test(`@a11y ${viewport.width} ${route}`, async ({ page }) => {
      await page.setViewportSize(viewport);
      await page.goto(entryUrl(route));
      await expect(page.locator('main h1')).toBeVisible();
      const summary = await blockingViolations(page);
      expect(summary, JSON.stringify(summary, null, 2)).toEqual([]);
    });
  }
}

test('@a11y 课时各活动状态无阻断问题', async ({ page }) => {
  await page.goto(entryUrl('#/learn/llm-rag-evaluation'));
  await page.getByLabel(/检索阶段/).check();
  await page.getByRole('button', { name: '提交预测' }).click();
  await expect(page.locator('.learn-feedback')).toBeVisible();
  let summary = await blockingViolations(page);
  expect(summary, JSON.stringify(summary, null, 2)).toEqual([]);

  await page.getByRole('button', { name: '读完了，开始练习' }).click();
  for (let step = 0; step < 4; step += 1) await page.getByRole('button', { name: '显示下一步' }).click();
  await page.getByRole('button', { name: '看完了，继续' }).click();
  await expect(page.locator('.learn-case')).toHaveCount(3);
  summary = await blockingViolations(page);
  expect(summary, JSON.stringify(summary, null, 2)).toEqual([]);
});
