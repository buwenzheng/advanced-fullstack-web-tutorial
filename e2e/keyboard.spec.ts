import { expect, test } from '@playwright/test';
import { entryUrl } from './lib/entry';

test.describe('键盘路径门禁', () => {
  test('skip link 首个 Tab 可达，Enter 聚焦 #main 且不改变 hash', async ({ page }) => {
    await page.goto(entryUrl('#/'));
    await expect(page.locator('main h1')).toBeVisible();
    await page.keyboard.press('Tab');
    await expect(page.locator('.skip-link')).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(page.locator('#main')).toBeFocused();
    expect(new URL(page.url()).hash).toBe('#/');
  });

  test('路由切换后 #main 获焦且滚动复位', async ({ page }) => {
    await page.goto(entryUrl('#/'));
    await page.evaluate(() => window.scrollTo(0, 600));
    await page.locator('.stage-node[data-domain="fullstack-ops"] .stage-node__head').click();
    await page.locator('.lesson-link[data-lesson="event-loop-node"]').click();
    await expect(page).toHaveURL(/#\/learn\/event-loop-node$/);
    await expect(page.locator('#main')).toBeFocused();
    expect(await page.evaluate(() => window.scrollY)).toBe(0);
  });

  test('搜索：输入、ArrowDown、Enter 跳转并清空', async ({ page }) => {
    await page.goto(entryUrl('#/'));
    const search = page.locator('#search-input');
    await search.focus();
    await page.keyboard.type('事件循环');
    await expect(page.locator('.search-hit').first()).toBeVisible();
    await expect(search).toHaveAttribute('aria-expanded', 'true');
    await page.keyboard.press('ArrowDown');
    await expect(page.locator('.search-hit.is-active')).toHaveCount(1);
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(/#\/learn\/event-loop-node$/);
    await expect(search).toHaveValue('');
  });

  test('搜索 Escape 关闭结果且焦点留在输入框', async ({ page }) => {
    await page.goto(entryUrl('#/'));
    const search = page.locator('#search-input');
    await search.focus();
    await page.keyboard.type('RAG');
    await expect(page.locator('.search-hit').first()).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.locator('#search-results')).toBeHidden();
    await expect(search).toHaveAttribute('aria-expanded', 'false');
    await expect(search).toBeFocused();
  });

  test('侧栏能力域可用 Enter 折叠展开', async ({ page }) => {
    await page.goto(entryUrl('#/'));
    const head = page.locator('.stage-node[data-domain="backend-basics"] .stage-node__head');
    const lessons = page.locator('.stage-node[data-domain="backend-basics"] .stage-node__lessons');
    await head.focus();
    await page.keyboard.press('Enter');
    await expect(head).toHaveAttribute('aria-expanded', 'true');
    await expect(lessons).toBeVisible();
    await page.keyboard.press('Enter');
    await expect(head).toHaveAttribute('aria-expanded', 'false');
    await expect(lessons).toBeHidden();
  });

  test('课时选项可只用键盘作答，步骤切换后焦点移到新标题', async ({ page }) => {
    await page.goto(entryUrl('#/learn/event-loop-node'));
    const first = page.getByRole('radio').first();
    await first.focus();
    await page.keyboard.press('Space');
    await expect(first).toBeChecked();
    await page.keyboard.press('ArrowDown');
    await expect(page.getByRole('radio').nth(1)).toBeChecked();
    await page.keyboard.press('ArrowUp');
    await page.getByRole('button', { name: '提交预测' }).focus();
    await page.keyboard.press('Enter');
    await expect(page.locator('#learn-panel-title')).toBeFocused();
    await expect(page.locator('#learn-panel-title')).toHaveText(
      '单柜台咖啡师：别让一个人点 100 杯手冲堵死队伍',
    );
  });
});

test.describe('抽屉键盘可达性', () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test('Tab 到菜单按钮后 Enter 打开抽屉', async ({ page }) => {
    await page.goto(entryUrl('#/'));
    await expect(page.locator('main h1')).toBeVisible();
    const toggle = page.locator('#menu-toggle');
    for (let index = 0; index < 5; index += 1) {
      await page.keyboard.press('Tab');
      if (await toggle.evaluate((element) => element === document.activeElement)) break;
    }
    await expect(toggle).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(page.locator('#sidebar')).toHaveClass(/is-open/);
  });
});
