import { expect, test } from '@playwright/test';
import { DOMAINS, LESSONS } from './lib/course';
import { entryUrl } from './lib/entry';

test('侧栏列出全部 9 个学习阶段与 45 节实战课时，全部可直接进入', async ({ page }) => {
  await page.goto(entryUrl('#/learn/event-loop-node'));
  await expect(page.locator('.stage-node')).toHaveCount(DOMAINS.length);
  await expect(page.locator('.lesson-link[data-lesson]')).toHaveCount(LESSONS.length);
  await expect(page.locator('.lesson-link.is-planned')).toHaveCount(0);
  await expect(page.locator('.lesson-link.is-current')).toContainText('事件循环');
});

test('旧课程地址进入 404 页面', async ({ page }) => {
  await page.goto(entryUrl('#/lesson/m1-http'));
  await expect(page.locator('main h1')).toHaveText('没有找到这个页面');
  await page.getByRole('link', { name: '回到首页' }).click();
  await expect(page).toHaveURL(/#\/$/);
});
