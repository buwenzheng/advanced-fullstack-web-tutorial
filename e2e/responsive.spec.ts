import { expect, test } from '@playwright/test';
import { KEY_PAGES } from './lib/course';
import { entryUrl } from './lib/entry';

const WIDTHS = [
  { width: 390, height: 844 },
  { width: 768, height: 1024 },
  { width: 1280, height: 900 },
];

for (const route of KEY_PAGES) {
  for (const viewport of WIDTHS) {
    test(`@responsive ${viewport.width} ${route}`, async ({ page }) => {
      await page.setViewportSize(viewport);
      await page.goto(entryUrl(route));
      await expect(page.locator('main h1')).toBeVisible();

      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      expect(overflow, `${route} 横向溢出`).toBeLessThanOrEqual(1);

      const menuVisible = await page.locator('#menu-toggle').isVisible();
      const sidebarBox = await page.locator('#sidebar').boundingBox();
      if (viewport.width <= 860) {
        expect(menuVisible, '窄屏必须显示菜单按钮').toBe(true);
        expect(sidebarBox?.x ?? 0, '窄屏侧栏应收起').toBeLessThan(0);
      } else {
        expect(menuVisible, '宽屏必须隐藏菜单按钮').toBe(false);
        expect(sidebarBox?.x ?? 0, '宽屏侧栏应可见').toBeGreaterThanOrEqual(0);
      }
    });
  }
}

test.describe('移动端专项', () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test('菜单打开抽屉，点击 scrim 关闭并复位 aria-expanded', async ({ page }) => {
    await page.goto(entryUrl('#/'));
    const toggle = page.locator('#menu-toggle');
    await toggle.click();
    await expect(page.locator('#sidebar')).toHaveClass(/is-open/);
    await expect(page.locator('#scrim')).toBeVisible();
    await expect(toggle).toHaveAttribute('aria-expanded', 'true');
    await page.locator('#scrim').click({ position: { x: 380, y: 400 } });
    await expect(page.locator('#sidebar')).not.toHaveClass(/is-open/);
    await expect(toggle).toHaveAttribute('aria-expanded', 'false');
  });

  test('从抽屉进入课时后自动关闭', async ({ page }) => {
    await page.goto(entryUrl('#/domain/algorithms'));
    await page.locator('#menu-toggle').click();
    await page.locator('.lesson-link[data-lesson="algo-sliding-window"]').click();
    await expect(page).toHaveURL(/#\/learn\/algo-sliding-window$/);
    await expect(page.locator('#sidebar')).not.toHaveClass(/is-open/);
    await expect(page.locator('#scrim')).toBeHidden();
  });

  test('课时代码块在自身容器内滚动，文档无横向溢出', async ({ page }) => {
    await page.goto(entryUrl('#/learn/algo-sliding-window'));
    await page.getByLabel(/反复移出左端/).check();
    await page.getByRole('button', { name: '提交预测' }).click();
    await expect(page.locator('.codeblock pre').first()).toBeVisible();

    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow, '文档横向溢出').toBeLessThanOrEqual(1);
    const styles = await page
      .locator('.codeblock pre')
      .evaluateAll((elements) => elements.map((element) => getComputedStyle(element).overflowX));
    for (const value of styles) expect(['auto', 'scroll']).toContain(value);
  });
});
