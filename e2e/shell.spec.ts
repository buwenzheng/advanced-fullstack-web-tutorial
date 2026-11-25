import { expect, test } from '@playwright/test';
import { DOMAINS, LESSONS } from './lib/course';
import { entryUrl } from './lib/entry';

test('侧栏列出全部能力域和课时，规划中课时不可点击', async ({ page }) => {
  await page.goto(entryUrl('#/learn/algo-sliding-window'));
  await expect(page.locator('.stage-node')).toHaveCount(DOMAINS.length);
  const ready = LESSONS.filter((lesson) => lesson.status === 'ready').length;
  await expect(page.locator('.lesson-link[data-lesson]')).toHaveCount(ready);
  await expect(page.locator('.lesson-link.is-planned')).toHaveCount(LESSONS.length - ready);
  await expect(page.locator('.lesson-link.is-current')).toContainText('滑动窗口');
});

test('旧课程地址不再兼容，进入 404 页面', async ({ page }) => {
  await page.goto(entryUrl('#/lesson/m1-http'));
  await expect(page.locator('main h1')).toHaveText('没有找到这个页面');
  await page.getByRole('link', { name: '回到首页' }).click();
  await expect(page).toHaveURL(/#\/$/);
});

test('规划中课时展示边界而不是空内容', async ({ page }) => {
  const planned = LESSONS.find((lesson) => lesson.status === 'planned');
  test.skip(!planned, '所有课时都已就绪');
  if (!planned) return;
  await page.goto(entryUrl(`#/learn/${planned.id}`));
  await expect(page.locator('main h1')).toHaveText(planned.title);
  await expect(page.getByText('规划中').first()).toBeVisible();
});
