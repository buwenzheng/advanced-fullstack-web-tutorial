import { expect, test, type Page } from '@playwright/test';
import slidingWindow from '../web/scripts/course/lessons/algorithms/algo-sliding-window';
import { entryUrl } from './lib/entry';

const STORAGE_KEY = 'ai-programmer-learning-v1';

async function step(page: Page, title: string) {
  await expect(page.locator('#learn-panel-title')).toHaveText(title);
}

async function finishTrace(page: Page) {
  const next = page.getByRole('button', { name: '显示下一步' });
  while (await next.isVisible()) await next.click();
  await page.getByRole('button', { name: '看完了，继续' }).click();
}

async function recall(page: Page) {
  await page.getByLabel('你的回忆').fill('右端扩张，超限时循环收缩左端，合法后更新答案。');
  await page.getByRole('button', { name: '写完了，对照要点' }).click();
  for (const box of await page.locator('.learn-checklist input[type="checkbox"]').all()) await box.check();
  await page.getByLabel('基本完整').check();
  await page.getByRole('button', { name: '记录回忆' }).click();
}

test.beforeEach(async ({ page }) => {
  await page.goto(entryUrl('#/'));
  await page.evaluate(() => localStorage.clear());
});

test('RAG 评估课：从预测走到迁移，刷新后恢复到当前步骤', async ({ page }) => {
  await page.goto(entryUrl('#/learn/llm-rag-evaluation'));
  await step(page, '先做预测');
  await page.getByLabel(/^检索阶段/).check();
  await page.getByRole('button', { name: '提交预测' }).click();

  await step(page, '证据链模型');
  await expect(page.locator('.learn-feedback.is-success')).toContainText('判断命中');
  await page.getByRole('button', { name: '读完了，开始练习' }).click();

  await step(page, '沿证据链观察');
  await finishTrace(page);

  await step(page, '找失败边界');
  const answers = [/^检索/, /^生成/, /^安全边界/];
  const cases = page.locator('.learn-case');
  await cases.nth(0).getByLabel(answers[1]!).check();
  await cases.nth(0).getByRole('button', { name: '检查判断' }).click();
  await expect(cases.nth(0).locator('.learn-feedback.is-error')).toBeVisible();
  for (const [index, answer] of answers.entries()) {
    await cases.nth(index).getByLabel(answer).check();
    await cases.nth(index).getByRole('button', { name: /判断/ }).click();
  }

  await step(page, '设计最小评估集');
  await page.reload();
  await step(page, '设计最小评估集');
  for (const label of [/正确基线|答案正确且引用/, /没有引用/, /间接注入/, /应拒答/]) {
    await page.getByLabel(label).check();
  }
  await page.getByRole('button', { name: '检查选择' }).click();

  await step(page, '无提示回忆');
  await recall(page);

  await step(page, '迁移到新案例');
  await page.getByLabel(/生成忠实度回归/).check();
  await page.getByRole('button', { name: '检查答案' }).click();

  await expect(page.locator('#learn-panel-title')).toContainText('预测到迁移');
  await expect(page.locator('.learn-result')).toContainText('1 次');
  await page.getByLabel(/记录：/).fill('在 demo 仓库加了 6 条回归用例，CI 通过。');
  await page.getByRole('button', { name: '保存证据' }).click();
  await expect(page.getByText(/已保存于/)).toBeVisible();

  await page.reload();
  await expect(page.locator('#learn-panel-title')).toContainText('预测到迁移');

  await page.goto(entryUrl('#/report'));
  await expect(page.locator('.report-evidence')).toContainText('1 条');
  await expect(page.locator('.tbl-wrap')).toContainText('RAG');
});

test('滑动窗口课：错误实现诊断、代码测试和重置本课', async ({ page }) => {
  const code = slidingWindow.activities.find((activity) => activity.kind === 'code');
  if (code?.kind !== 'code') throw new Error('滑动窗口课缺少编程活动');

  await page.goto(entryUrl('#/learn/algo-sliding-window'));
  await page.getByLabel(/反复移出左端/).check();
  await page.getByRole('button', { name: '提交预测' }).click();
  await page.getByRole('button', { name: '读完了，开始练习' }).click();
  await finishTrace(page);

  await step(page, '找出错误实现');
  await page.getByLabel(/应该先累加 count/).check();
  await page.getByRole('button', { name: '检查答案' }).click();
  await expect(page.locator('.learn-feedback.is-error')).toBeVisible();
  await page.getByLabel(/用 if 只收缩一次/).check();
  await page.getByRole('button', { name: '再次提交' }).click();

  await step(page, '动手实现');
  await page.getByRole('button', { name: '运行测试' }).click();
  await expect(page.locator('.test-item.is-fail').first()).toBeVisible();
  await page.getByRole('button', { name: /显示提示/ }).click();
  await expect(page.locator('.learn-hints li')).toHaveCount(1);
  await page.getByLabel('代码编辑器').fill(code.solution);
  await page.getByRole('button', { name: '运行测试' }).click();

  await step(page, '无提示回忆');
  await recall(page);
  await step(page, '迁移到字符串');
  await page.getByLabel(/记录每个字符最近出现的位置/).check();
  await page.getByRole('button', { name: '检查答案' }).click();
  await expect(page.locator('#learn-panel-title')).toContainText('预测到迁移');

  await page.getByRole('button', { name: '重置本课' }).click();
  await page.getByRole('button', { name: '确认重置' }).click();
  await step(page, '先做预测');
  const stored = await page.evaluate((key) => localStorage.getItem(key), STORAGE_KEY);
  expect(JSON.parse(stored ?? '{}').attempts).toEqual([]);
});

test('复习队列：到期概念不看材料作答，评分后推迟', async ({ page }) => {
  await page.evaluate((key) => {
    const now = Date.now();
    const skill = (skillId: string) => ({
      skillId,
      reviewAttempts: 1,
      lastReviewedAt: now - 2 * 86_400_000,
      lastActivityAt: now - 2 * 86_400_000,
      dueAt: now - 60_000,
      intervalIndex: 1,
      streak: 1,
      lapses: 0,
      lastQuality: 3,
      lastConfidence: 3,
      transferCount: 1,
    });
    localStorage.setItem(
      key,
      JSON.stringify({
        schemaVersion: 3,
        startedAt: now - 3 * 86_400_000,
        skills: { 'algo.sliding-window': skill('algo.sliding-window'), 'llm.rag-evaluation': skill('llm.rag-evaluation') },
        attempts: [],
        reviews: [],
        completions: { 'algo-sliding-window': now - 2 * 86_400_000, 'llm-rag-evaluation': now - 2 * 86_400_000 },
        evidence: [],
      }),
    );
  }, STORAGE_KEY);

  await page.goto(entryUrl('#/review'));
  await expect(page.locator('.learn-panel__eyebrow')).toContainText('第 1/2 题');
  const domains: string[] = [];
  for (let card = 0; card < 2; card += 1) {
    domains.push((await page.locator('.learn-panel__eyebrow').innerText()).split('·')[1]?.trim() ?? '');
    await page.getByRole('radio').first().check();
    await page.getByRole('button', { name: '提交' }).click();
    await expect(page.locator('.learn-review-recall')).toBeVisible();
    await page.locator('.learn-rating button').first().click();
  }
  expect(new Set(domains).size, '两张卡应来自不同领域').toBe(2);
  await expect(page.getByRole('heading', { name: '本轮复习完成' })).toBeVisible();

  const reviews = await page.evaluate((key) => JSON.parse(localStorage.getItem(key) ?? '{}').reviews, STORAGE_KEY);
  expect(reviews).toHaveLength(2);
  expect(reviews.every((item: { source: string }) => item.source === 'review')).toBe(true);
});

test('学习报告：导出、拒绝损坏的导入、清空', async ({ page }) => {
  await page.goto(entryUrl('#/learn/llm-rag-evaluation'));
  await page.getByLabel(/^检索阶段/).check();
  await page.getByRole('button', { name: '提交预测' }).click();

  await page.goto(entryUrl('#/report'));
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: /导出/ }).click();
  const file = await download;
  expect(file.suggestedFilename()).toMatch(/\.json$/);

  await page.locator('input[type="file"]').setInputFiles({
    name: 'broken.json',
    mimeType: 'application/json',
    buffer: Buffer.from('{"schemaVersion": 1}'),
  });
  await expect(page.locator('.learn-feedback.is-error')).toBeVisible();

  await page.getByRole('button', { name: /清空/ }).click();
  await page.getByRole('button', { name: /确认/ }).click();
  const stored = await page.evaluate((key) => JSON.parse(localStorage.getItem(key) ?? '{}'), STORAGE_KEY);
  expect(stored.attempts).toEqual([]);
});
