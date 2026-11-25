import { expect, test } from '@playwright/test';
import { ALL_ROUTES } from './lib/course';
import { entryUrl } from './lib/entry';

test.describe('路由质量门禁', () => {
  for (const route of ALL_ROUTES) {
    test(`@routes ${route}`, async ({ page }) => {
      const issues: string[] = [];
      page.on('console', (message) => {
        if (message.type() === 'error') issues.push(`console: ${message.text()}`);
      });
      page.on('pageerror', (error) => issues.push(`pageerror: ${error.message}`));

      const response = await page.goto(entryUrl(route));
      expect(response?.ok(), `${route} 文档响应`).toBe(true);
      await expect(page.locator('main h1')).toBeVisible();
      await expect(page.locator('main h1')).toHaveCount(1);

      const text = (await page.locator('main').innerText()).trim();
      expect(text.length, `${route} 正文不能为空`).toBeGreaterThan(20);
      expect(issues, route).toEqual([]);
    });
  }
});
