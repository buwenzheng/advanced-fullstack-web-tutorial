import { expect, test, type Page } from '@playwright/test';
import eventLoopLesson from '../web/scripts/course/lessons/fullstack-ops/event-loop-node';
import sqlLesson from '../web/scripts/course/lessons/data-sql/sql-join-groupby';
import { entryUrl } from './lib/entry';

const STORAGE_KEY = 'ai-programmer-learning-v2';

async function step(page: Page, title: string) {
  await expect(page.locator('#learn-panel-title')).toHaveText(title);
}

async function recall(page: Page) {
  await page
    .getByLabel('你的回忆')
    .fill('先清空调用栈，再排干全部微任务，然后取下一个宏任务；主线程不能写同步重循环。');
  await page.getByRole('button', { name: '写完了，对照要点' }).click();
  for (const box of await page.locator('.learn-checklist input[type="checkbox"]').all())
    await box.check();
  await page.getByLabel('基本完整').check();
  await page.getByRole('button', { name: '记录回忆' }).click();
}

test.beforeEach(async ({ page }) => {
  await page.goto(entryUrl('#/'));
  await page.evaluate(() => localStorage.clear());
});

test('事件循环课：预测校准、模拟器步进、JS沙箱、回忆、迁移与报告', async ({ page }) => {
  const code = eventLoopLesson.activities.find((activity) => activity.kind === 'code');
  if (code?.kind !== 'code') throw new Error('事件循环课缺少 JS 编程活动');

  await page.goto(entryUrl('#/learn/event-loop-node'));
  await step(page, '先猜一猜');
  await page.getByLabel(/1 → 4 → 3 → 2/).check();
  await page.getByRole('button', { name: '提交预测' }).click();

  await step(page, '单柜台咖啡师：别让一个人点 100 杯手冲堵死队伍');
  await expect(page.locator('.learn-feedback.is-success')).toContainText('猜中啦');
  await page.getByRole('button', { name: '读完了，开始练习' }).click();

  await step(page, '单步模拟：微任务怎样“插队”与同步代码怎样堵死队列');
  await expect(page.getByRole('button', { name: /请先点一点上方模拟器体验一下/ })).toBeDisabled();
  await page.getByRole('button', { name: '下一步' }).click();
  await page.getByRole('button', { name: '我看懂过程了，继续下一步' }).click();

  await step(page, '动手修复：把阻塞大循环改成“每批算一点就让出主线程”');
  await page.reload();
  await step(page, '动手修复：把阻塞大循环改成“每批算一点就让出主线程”');
  await expect(page.getByRole('tab', { name: /Python 3/ })).toHaveAttribute(
    'aria-selected',
    'true',
  );
  await page.getByRole('tab', { name: /JavaScript/ }).click();
  await page.getByRole('button', { name: '运行测试' }).click();
  await expect(page.locator('.test-item.is-fail').first()).toBeVisible();
  await page.getByRole('button', { name: /显示提示/ }).click();
  await page.getByLabel('代码编辑器').fill(code.solution);
  await page.getByRole('button', { name: '运行测试' }).click();

  await step(page, '无提示回忆');
  await recall(page);

  await step(page, '换个场景考考你');
  await page.getByLabel(/主接口秒回 202/).check();
  await page.getByRole('button', { name: '检查答案' }).click();

  await expect(page.locator('#learn-panel-title')).toContainText('预测到迁移');
  await page.getByLabel(/记录：/).fill('已将重计算任务移至独立 Worker，主接口延迟恢复正常。');
  await page.getByRole('button', { name: '保存证据' }).click();
  await expect(page.getByText(/已保存于/)).toBeVisible();

  await page.goto(entryUrl('#/report'));
  await expect(page.locator('.report-evidence')).toContainText('1 条');
  await expect(page.locator('.tbl-wrap')).toContainText('事件循环');
});

test('排障、SQL 引擎与 PR Diff 沙箱全流程验证', async ({ page }) => {
  const sql = sqlLesson.activities.find((activity) => activity.kind === 'sql');
  if (sql?.kind !== 'sql') throw new Error('SQL 课缺少 SQL 活动');

  await page.goto(entryUrl('#/learn/logs-metrics-errors'));
  await page.getByLabel(/明文密码/).check();
  await page.getByRole('button', { name: '提交预测' }).click();
  await page.getByRole('button', { name: '读完了，开始练习' }).click();

  await step(page, '线上排障：为什么错了一片却定位不到谁引起的？');
  await page.getByLabel(/硬盘剩余空间/).check();
  await page.getByRole('button', { name: '提交根因诊断' }).click();
  await expect(page.locator('.learn-feedback.is-error')).toBeVisible();
  await page.getByLabel(/既缺 requestId/).check();
  await page.getByRole('button', { name: '重新提交诊断' }).click();
  await step(page, '动手实现：带 Request ID 与自动脱敏的结构化日志生成器');

  await page.goto(entryUrl('#/learn/sql-join-groupby'));
  await page.getByLabel(/COUNT\(o\.id\)/).check();
  await page.getByRole('button', { name: '提交预测' }).click();
  await page.getByRole('button', { name: '读完了，开始练习' }).click();

  await step(page, 'SQL 沙箱实战：保住零订单客户并统计已支付订单');
  await page.getByRole('button', { name: '运行 SQL 验证' }).click();
  await expect(page.locator('.test-item.is-fail').first()).toBeVisible();
  await page.getByLabel('SQL 编辑器').fill(sql.solution);
  await page.getByRole('button', { name: '运行 SQL 验证' }).click();
  await step(page, '无提示回忆');

  await page.goto(entryUrl('#/learn/ai-diff-review'));
  await page.getByLabel(/只按顺序测 1 个用户/).check();
  await page.getByRole('button', { name: '提交预测' }).click();
  await page.getByRole('button', { name: '读完了，开始练习' }).click();
  await step(page, 'PR Diff 实战：抓出那段会串户的隐蔽状态代码');
  await page.locator('.diff-hunk').nth(1).click();
  await page.getByRole('button', { name: '指出有缺陷的变更块' }).click();
  await expect(page.locator('.learn-feedback.is-error')).toBeVisible();
  await page.locator('.diff-hunk').first().click();
  await page.getByRole('button', { name: '重新检查选中块' }).click();
  await step(page, '动手排雷：消除模块级共享变量造成的异步并发串户');
});

test('复习队列：到期概念跨领域交错出题，评分后推迟', async ({ page }) => {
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
        schemaVersion: 1,
        startedAt: now - 3 * 86_400_000,
        skills: {
          'ops.event-loop-node': skill('ops.event-loop-node'),
          'llm.rag-eval-safety': skill('llm.rag-eval-safety'),
        },
        attempts: [],
        reviews: [],
        completions: {
          'event-loop-node': now - 2 * 86_400_000,
          'llm-rag-eval-safety': now - 2 * 86_400_000,
        },
        evidence: [],
      }),
    );
  }, STORAGE_KEY);

  await page.goto(entryUrl('#/review'));
  await page.reload();
  await expect(page.locator('.learn-panel__eyebrow')).toContainText('第 1/2 题');
  const domains: string[] = [];
  for (let card = 0; card < 2; card += 1) {
    domains.push(
      (await page.locator('.learn-panel__eyebrow').innerText()).split('·')[1]?.trim() ?? '',
    );
    await page.getByRole('radio').first().check();
    await page.getByRole('button', { name: '提交' }).click();
    await expect(page.locator('.learn-review-recall')).toBeVisible();
    await page.locator('.learn-rating button').first().click();
  }
  expect(new Set(domains).size, '两张卡应来自不同领域').toBe(2);
  await expect(page.getByRole('heading', { name: '本轮复习完成' })).toBeVisible();

  const reviews = await page.evaluate(
    (key) => JSON.parse(localStorage.getItem(key) ?? '{}').reviews,
    STORAGE_KEY,
  );
  expect(reviews).toHaveLength(2);
  expect(reviews.every((item: { source: string }) => item.source === 'review')).toBe(true);
});

test('学习报告：导出、拒绝损坏的导入、清空', async ({ page }) => {
  await page.goto(entryUrl('#/learn/event-loop-node'));
  await page.getByLabel(/1 → 4 → 3 → 2/).check();
  await page.getByRole('button', { name: '提交预测' }).click();

  await page.goto(entryUrl('#/report'));
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: /导出/ }).click();
  const file = await download;
  expect(file.suggestedFilename()).toMatch(/\.json$/);

  await page.locator('input[type="file"]').setInputFiles({
    name: 'broken.json',
    mimeType: 'application/json',
    buffer: Buffer.from('{"schemaVersion": 99}'),
  });
  await expect(page.locator('.learn-feedback.is-error')).toBeVisible();

  await page.getByRole('button', { name: /清空/ }).click();
  await page.getByRole('button', { name: /确认/ }).click();
  const stored = await page.evaluate(
    (key) => JSON.parse(localStorage.getItem(key) ?? '{}'),
    STORAGE_KEY,
  );
  expect(stored.attempts).toEqual([]);
});
