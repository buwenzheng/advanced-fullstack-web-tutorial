import fs from 'node:fs/promises';
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Locator, type Page } from '@playwright/test';

async function expectZeroSevereA11y(page: Page, scopeName: string): Promise<void> {
  const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze();
  const severe = results.violations.filter(
    (v) => v.impact === 'critical' || v.impact === 'serious',
  );
  expect(severe, `[${scopeName}] 检测到严重无障碍告警: ${JSON.stringify(severe, null, 2)}`).toEqual(
    [],
  );
}

async function replaceCodeMirrorText(
  page: Page,
  cmContent: Locator,
  nextText: string,
): Promise<void> {
  await cmContent.click();
  await page.keyboard.press('ControlOrMeta+a');
  await page.keyboard.press('Backspace');
  await page.keyboard.insertText(nextText);
}

test.describe('Phase 3 E2E 完整学习、沙箱、Obsidian 与无障碍闭环', () => {
  test('覆盖 4 课联动闭环：FTS5/SQLite、JS 沙箱、Audit、Obsidian 导出、/review、/report、/project 与 Axe 审计', async ({
    page,
  }, testInfo) => {
    // 1. 首页 + 课程目录可访问性与无障碍扫描
    await page.goto('/#/');
    await expect(
      page.getByRole('heading', { name: /先猜再看机制，动手排雷后隔天回忆才算真正学会/ }),
    ).toBeVisible();
    await expectZeroSevereA11y(page, 'HomePage');

    // 2. 阶段目录页 + 跳转第 45 课 fts-inverted-index
    await page.goto('/#/domain/databases-storage');
    await expect(page.getByRole('heading', { name: /数据库核心与存储引擎/ })).toBeVisible();
    await expectZeroSevereA11y(page, 'DomainPage');

    await page.goto('/#/learn/fts-inverted-index');
    await expect(page.getByRole('heading', { name: /倒排索引与全文检索/ })).toBeVisible();
    await expectZeroSevereA11y(page, 'LearnPage-fts');

    // 2a. Predict（把握度 + 选项判断）
    const predictSec = page.locator('#activity-predict-like');
    await predictSec.getByRole('button', { name: '4', exact: true }).click();
    await predictSec.getByRole('button', { name: /WHERE title LIKE '%sqlite%'/ }).click();
    await predictSec.getByRole('button', { name: '提交判断' }).click();
    await expect(predictSec.getByText(/判断准确/)).toBeVisible();

    // 2b. Simulator（query-plan 常态/故障切换 + 快照写入笔记）
    const simSec = page.locator('#activity-sim-query-plan');
    await simSec.getByRole('button', { name: '故障注入：%keyword% 全表扫描' }).click();
    await expect(simSec.getByText(/SCAN TABLE docs/)).toBeVisible();
    await simSec.getByRole('button', { name: '记录模拟快照到 Obsidian 笔记' }).click();

    // 2c. 真实浏览器 sql.js-fts5 WASM 执行（验证起止断言反转：starter 失败 -> solution 通过）
    const sqlSec = page.locator('#activity-sql-fts5-bm25');
    await sqlSec.getByRole('button', { name: '在真实 SQLite 引擎运行' }).click();
    await expect(sqlSec.getByText(/SQL 检查未通过/)).toBeVisible({ timeout: 15_000 });

    const sqlEditor = sqlSec.locator('[aria-label*="SQL 编辑器"]');
    await replaceCodeMirrorText(
      page,
      sqlEditor,
      `SELECT doc_id, title\nFROM docs_fts\nWHERE docs_fts MATCH 'bm25'\nORDER BY bm25(docs_fts) ASC, doc_id ASC;`,
    );
    await sqlSec.getByRole('button', { name: '在真实 SQLite 引擎运行' }).click();
    await expect(sqlSec.getByText(/全部数据集通过/)).toBeVisible({ timeout: 15_000 });
    await sqlSec.getByRole('button', { name: '写入笔记快照' }).click();

    // 2d. AI 方案审校 Audit（保留 / 精简 / 驳回）
    const auditSec = page.locator('#activity-audit-search-arch');
    const verdictGroups = auditSec.getByRole('group');
    await verdictGroups.nth(0).getByRole('button', { name: '保留' }).click();
    await verdictGroups.nth(1).getByRole('button', { name: '精简' }).click();
    await verdictGroups.nth(2).getByRole('button', { name: '驳回' }).click();
    await auditSec.getByRole('button', { name: '提交 AI 方案审校结果' }).click();
    await expect(auditSec.getByText(/全部裁决准确/)).toBeVisible();

    // 2e. 遮蔽无提示回忆 Recall
    const recallSec = page.locator('#activity-recall-fts');
    await recallSec.getByRole('button', { name: '遮蔽上方讲解开始回忆' }).click();
    await expect(page.getByText(/讲解内容已遮蔽/)).toBeVisible();
    await recallSec
      .getByLabel('无提示自由回忆作答框')
      .fill('倒排表映射词根到docId列表，bm25负值越负越相关。');
    await recallSec.getByRole('button', { name: '写完了，对照核对要点' }).click();
    await recallSec.getByRole('button', { name: '完成自检并确认通过' }).click();

    // 2f. 迁移判断 Transfer
    const transferSec = page.locator('#activity-transfer-rag');
    await transferSec.getByRole('button', { name: /密集向量擅长捕获模糊语义/ }).click();
    await transferSec.getByRole('button', { name: '提交判断' }).click();
    await expect(transferSec.getByText(/判断准确/)).toBeVisible();

    // 2g. 随堂笔记保存 & 完课打卡
    await page
      .getByLabel('Obsidian 随堂笔记编辑框')
      .fill('小体量单机坚持 SQLite FTS5，拒绝盲目上 ES。');
    await page.getByRole('button', { name: '保存文字笔记' }).click();
    await page.getByRole('button', { name: '完成本课并安排隔天复习' }).click();
    await expect(page.getByText(/已收录 2 条|已采集快照（2 条/)).toBeVisible();

    // 2h. Obsidian 单课 .md 下载校验
    const mdDownloadPromise = page.waitForEvent('download');
    await page.getByRole('button', { name: '下载 .md' }).click();
    const mdDownload = await mdDownloadPromise;
    expect(mdDownload.suggestedFilename()).toBe('045-fts-inverted-index.md');
    const mdPath = testInfo.outputPath('downloaded-lesson.md');
    await mdDownload.saveAs(mdPath);
    const mdContent = await fs.readFile(mdPath, 'utf-8');
    expect(mdContent).toContain('id: fts-inverted-index');
    expect(mdContent).toContain('status: completed');
    expect(mdContent).toContain('[[00-MOC-课程总览]]');
    expect(mdContent).toContain('小体量单机坚持 SQLite FTS5');
    expect(mdContent).toContain('query-plan');

    // 2i. Obsidian 全库 .zip 导出下载校验
    await page.getByRole('button', { name: 'Obsidian / 备份' }).click();
    const zipDownloadPromise = page.waitForEvent('download');
    await page.getByRole('button', { name: '下载全库 .zip' }).click();
    const zipDownload = await zipDownloadPromise;
    expect(zipDownload.suggestedFilename()).toContain('.zip');
    const zipPath = testInfo.outputPath('vault.zip');
    await zipDownload.saveAs(zipPath);
    const zipStat = await fs.stat(zipPath);
    expect(zipStat.size).toBeGreaterThan(500);
    await page.getByRole('button', { name: '关闭', exact: true }).click();

    // 3. 验证第 1 课 CLI 沙箱与真实 JS Web Worker 执行（starter 失败 -> solution 通过）
    await page.goto('/#/learn/cli-shell-filesystem');
    await expect(page.getByRole('heading', { name: /命令行、路径、权限与环境变量/ })).toBeVisible();

    const cliSim = page.locator('#activity-sim-cli-sandbox');
    await cliSim.getByRole('button', { name: '故障注入：权限过宽 + PATH 缺失' }).click();
    await cliSim.getByRole('button', { name: 'chmod 600 ~/.ssh/id_ed25519' }).click();
    await cliSim.getByRole('button', { name: 'ssh-check' }).click();
    await expect(cliSim.getByText(/authentication handshake permitted/)).toBeVisible();

    const codeSec = page.locator('#activity-code-path-perm');
    await codeSec.getByRole('button', { name: 'JavaScript', exact: true }).click();
    await codeSec.getByRole('button', { name: '运行断言测试' }).click();
    await expect(codeSec.getByText(/测试未通过/)).toBeVisible();

    const jsEditor = codeSec.locator('[aria-label*="代码编辑器"]');
    await replaceCodeMirrorText(
      page,
      jsEditor,
      `function hasSafeSecretMode(mode) {
  if (typeof mode !== 'string' || !/^[0-7]{3}$/.test(mode)) return false;
  return Number(mode[0]) >= 4 && mode[1] === '0' && mode[2] === '0';
}
function resolveBin(pathEnv, installedBins, cmd) {
  const installed = new Set(installedBins);
  for (const rawDir of pathEnv.split(':')) {
    if (!rawDir) continue;
    const cleanDir = rawDir.replace(/\\/+$/, '');
    const candidate = cleanDir ? cleanDir + '/' + cmd : '/' + cmd;
    if (installed.has(candidate)) return candidate;
  }
  return null;
}`,
    );
    await codeSec.getByRole('button', { name: '运行断言测试' }).click();
    await expect(codeSec.getByText(/全部断言通过/)).toBeVisible();

    // 4. 模拟次日到期（在浏览器 IndexedDB 把 db.fts-bm25 推前 25 小时）-> 验证 /review 交错复习
    await page.evaluate(async () => {
      interface BrowserIdbFactory {
        open(
          name: string,
          version: number,
        ): {
          error: unknown;
          onerror: (() => void) | null;
          onsuccess: (() => void) | null;
          result: {
            close(): void;
            transaction(
              stores: string[],
              mode: string,
            ): {
              error: unknown;
              oncomplete: (() => void) | null;
              onerror: (() => void) | null;
              objectStore(name: string): {
                get(key: string): {
                  result: Record<string, unknown> | undefined;
                  onsuccess: (() => void) | null;
                };
                put(val: unknown): void;
              };
            };
          };
        };
      }
      const idb = (globalThis as unknown as { indexedDB: BrowserIdbFactory }).indexedDB;
      const shiftMs = 25 * 60 * 60 * 1000;
      await new Promise<void>((resolve, reject) => {
        const req = idb.open('fullstack_lab_v1', 1);
        req.onerror = () => reject(req.error);
        req.onsuccess = () => {
          const db = req.result;
          const tx = db.transaction(['reviews'], 'readwrite');
          const store = tx.objectStore('reviews');
          const getReq = store.get('db.fts-bm25');
          getReq.onsuccess = () => {
            const rec = getReq.result;
            if (rec) {
              rec.createdAt = Date.now() - shiftMs;
              rec.dueAt = Date.now() - 60_000;
              store.put(rec);
            }
          };
          tx.oncomplete = () => {
            db.close();
            resolve();
          };
          tx.onerror = () => reject(tx.error);
        };
      });
    });

    await page.goto('/#/review');
    await expect(page.getByText(/交错辨别复习（剩余 1 题）/)).toBeVisible();
    await expectZeroSevereA11y(page, 'ReviewPage');
    await page.getByRole('button', { name: '查看来源课题' }).click();
    await expect(page.getByText(/来源：倒排索引与全文检索/)).toBeVisible();
    await page.getByRole('button', { name: /3 · 清晰想起/ }).click();
    await expect(page.getByText(/当前没有到期需要复习的概念/)).toBeVisible();

    // 5. /project 毕业项目 3 行 ADR 保存并重载验证持久化
    await page.goto('/#/project');
    await expect(page.getByRole('heading', { name: /贯穿毕业项目/ })).toBeVisible();
    await expectZeroSevereA11y(page, 'ProjectPage');

    await page
      .getByLabel('M1 · 工程基线与加密通信层：选择了什么方案')
      .fill('pnpm + GitHub Actions 纯静态构建 + IndexedDB 本地优先');
    await page
      .getByLabel('M1 · 工程基线与加密通信层：拒绝了什么替代方案')
      .fill('拒绝重型 Docker 数据库后端');
    await page
      .getByLabel('M1 · 工程基线与加密通信层：触发架构演进的边界条件')
      .fill('需要多设备实时协同编辑时演进');
    await page
      .getByLabel('M1 · 工程基线与加密通信层：本地实操验证输出摘要')
      .fill('已跑通 CLI/SQLite FTS5/Playwright');
    await page.getByRole('button', { name: '保存 ADR 与验收状态' }).first().click();
    await expect(page.getByText(/已保存「M1 · 工程基线与加密通信层」/)).toBeVisible();

    await page.reload();
    await expect(page.getByLabel('M1 · 工程基线与加密通信层：选择了什么方案')).toHaveValue(
      /IndexedDB 本地优先/,
    );

    // 6. /report 能力证据报告核验全部累计指标更新
    await page.goto('/#/report');
    await expect(page.getByRole('heading', { name: '能力证据报告' })).toBeVisible();
    await expect(page.getByText('1 / 108')).toBeVisible();
    await expect(page.getByText('1 / 8')).toBeVisible();
    await expect(page.getByText('100% (1/1)').first()).toBeVisible();
    await expectZeroSevereA11y(page, 'ReportPage');
  });
});
