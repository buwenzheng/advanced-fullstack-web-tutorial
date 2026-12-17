import fs from 'node:fs/promises';
import path from 'node:path';
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { LESSONS } from '../content/blueprint';

async function expectZeroSevereA11y(page: Page, scopeName: string): Promise<void> {
  const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze();
  const severe = results.violations.filter(
    (v) => v.impact === 'critical' || v.impact === 'serious',
  );
  expect(severe, `[${scopeName}] 检测到严重无障碍告警: ${JSON.stringify(severe, null, 2)}`).toEqual(
    [],
  );
}

const SECRET_PATTERNS = [
  /-----BEGIN [A-Z ]*PRIVATE KEY-----/,
  /AKIA[0-9A-Z]{16}/,
  /ghp_[A-Za-z0-9]{20,}/,
  /sk_live_[A-Za-z0-9]+/,
];

test.describe('Wave C 终验：路由、脚手架、巡检与响应式', () => {
  test('核心路由、无障碍、脚手架下载与桌面/移动抽查', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/#/');
    await expect(page.getByRole('heading', { name: /先猜再看机制/ })).toBeVisible();
    await expectZeroSevereA11y(page, 'Home-desktop');

    await page.goto('/#/method');
    await expect(page.getByRole('heading', { name: /教学法与纯静态三层沙箱架构/ })).toBeVisible();
    await expectZeroSevereA11y(page, 'MethodPage');

    await page.goto('/#/learn/ai-cicd-redteam');
    await expect(
      page.getByRole('heading', { name: /AI 回归门禁与安全红队对抗测试/ }),
    ).toBeVisible();
    await expect(page.getByText(/蓝图规划|尚未编写|占位/)).toHaveCount(0);
    await expectZeroSevereA11y(page, 'Learn-last-lesson');

    await page.goto('/#/project');
    await expect(page.getByRole('heading', { name: /贯穿毕业项目/ })).toBeVisible();
    await expect(page.getByRole('link', { name: '下载脚手架总说明' })).toBeVisible();
    await expect(page.getByRole('link', { name: '下载 3 行 ADR 模板' })).toBeVisible();
    await expect(page.getByRole('link', { name: '下载 M1 说明' })).toBeVisible();
    await expect(page.getByRole('link', { name: '下载 M8 说明' })).toBeVisible();
    await expectZeroSevereA11y(page, 'ProjectPage-desktop');

    const scaffold = await page.request.get('/scaffolds/m1-foundation-network.md');
    expect(scaffold.ok()).toBeTruthy();
    const scaffoldText = await scaffold.text();
    expect(scaffoldText).toContain('M1');
    for (const pattern of SECRET_PATTERNS) {
      expect(scaffoldText).not.toMatch(pattern);
    }

    const readme = await page.request.get('/scaffolds/README.md');
    expect(readme.ok()).toBeTruthy();

    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/#/');
    await expect(page.getByRole('heading', { name: /先猜再看机制/ })).toBeVisible();
    await expectZeroSevereA11y(page, 'Home-mobile');

    await page.goto('/#/project');
    await expect(page.getByRole('heading', { name: /贯穿毕业项目/ })).toBeVisible();
    await expect(page.getByRole('link', { name: '下载 M6 说明' })).toBeVisible();
    await expectZeroSevereA11y(page, 'ProjectPage-mobile');
  });

  test('108 课页面均可打开且不是占位课室', async ({ page }) => {
    test.setTimeout(180_000);
    for (const lesson of LESSONS) {
      await page.goto(`/#/learn/${lesson.id}`);
      await expect(page.getByRole('heading', { level: 1, name: lesson.title })).toBeVisible({
        timeout: 10_000,
      });
      await expect(page.getByText('真实工程场景')).toBeVisible({ timeout: 10_000 });
      await expect(page.getByText(/蓝图规划中|本课正文尚未编写/)).toHaveCount(0);
    }
  });
});

test('脚手架目录不含真实密钥材料', async () => {
  const dir = path.resolve('apps/web/public/scaffolds');
  const files = await fs.readdir(dir);
  expect(files.length).toBeGreaterThanOrEqual(8);
  for (const file of files) {
    const text = await fs.readFile(path.join(dir, file), 'utf-8');
    for (const pattern of SECRET_PATTERNS) {
      expect(text, file).not.toMatch(pattern);
    }
  }
});
