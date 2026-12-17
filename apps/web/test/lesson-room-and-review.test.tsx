import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it } from 'vitest';
import { createMemoryRouter, RouterProvider } from 'react-router';
import type { LessonBody } from '@fullstack-lab/shared';
import { LESSON_MAP, STAGE_MAP } from '../src/course/catalog';
import { ToastProvider } from '../src/app/components/ToastProvider';
import { LessonRoom } from '../src/app/learn/LessonRoom';
import { routes } from '../src/app/routes';
import { closeLabDb, DB_NAME, loadLearningSnapshot, markLessonsPlacedOut } from '../src/storage/db';

const SAMPLE_BODY: LessonBody = {
  id: 'ai-proposal-audit',
  scenario: '2 人创业团队做内部 50 人知识库，AI 建议先拆 8 个微服务。',
  objectives: [{ text: '识别并驳回过度设计', evidence: '完成审校与回忆' }],
  activities: [
    {
      id: 'predict-1',
      kind: 'predict',
      title: '先猜一猜',
      prompt: '50 人内部工具直接上微服务+Kafka，最先拖垮团队的是什么？',
      options: [
        {
          id: 'ops',
          label: '跨服务联调、运维与分布式事务复杂度',
          feedback: '准确，人少车重直接卡死迭代。',
        },
        { id: 'cpu', label: 'CPU 算力不够', feedback: '50 人并发几乎不耗 CPU。' },
      ],
      answer: 'ops',
    },
    {
      id: 'explain-1',
      kind: 'explain',
      title: '演进边界',
      blocks: [
        { type: 'text', text: '先跑通模块化单体，再按瓶颈拆服务。' },
        {
          type: 'callout',
          tone: 'boundary',
          text: '日活低于几万且团队小于 5 人时，严禁盲目拆微服务。',
        },
      ],
    },
    {
      id: 'audit-1',
      kind: 'audit',
      title: '审校 AI 提案',
      prompt: '判断每条提案应保留、精简还是驳回',
      proposalTitle: 'AI 知识库架构提案',
      constraints: ['团队 2 人', '50 人内部使用'],
      items: [
        {
          id: 'item-db',
          title: '单库 Postgres + FTS',
          proposal: '用一个数据库搞定文档与全文检索',
          verdict: 'keep',
          feedback: '完全够用且运维成本极低。',
        },
        {
          id: 'item-k8s',
          title: '多集群 K8s + Service Mesh',
          proposal: '上 Istio 和多地域灾备',
          verdict: 'reject',
          feedback: '属于严重过度设计。',
          recommendedFix: '单容器部署 + 定时备份即可。',
        },
      ],
    },
    {
      id: 'recall-1',
      kind: 'recall',
      title: '无提示回忆',
      prompt: '遮蔽讲解复述触发微服务的真实信号',
      checklist: ['团队边界', '独立扩容痛点'],
    },
    {
      id: 'transfer-1',
      kind: 'transfer',
      title: '迁移判断',
      scenario: '新接手 3 人 SaaS 后台',
      prompt: 'AI 建议拆分用户/订单/积分三个独立仓库和队列，如何处理？',
      options: [
        { id: 'modular', label: '先做分模块单体并划清表边界', feedback: '正确。' },
        { id: 'split', label: '立刻建三个库和两阶段提交', feedback: '过度复杂。' },
      ],
      answer: 'modular',
    },
  ],
  review: {
    prompt: '脱离课名思考架构克制原则',
    checklist: ['单体边界清晰', '痛点驱动演进'],
    questions: [
      {
        id: 'rq-1',
        prompt: '小团队最稳妥的初期架构是？',
        options: [
          { id: 'a', label: '模块化单体', feedback: '准确。' },
          { id: 'b', label: '全量微服务', feedback: '运维灾难。' },
        ],
        answer: 'a',
      },
    ],
  },
  evidence: { task: '总结 1 条驳回清单', checklist: ['拒绝过度设计'] },
  sources: ['system-design-primer'],
  updatedAt: '2026-12-17',
};

describe('LessonRoom activities and ReviewPage scoring', () => {
  afterEach(async () => {
    cleanup();
    await closeLabDb();
    await new Promise<void>((resolve) => {
      const req = indexedDB.deleteDatabase(DB_NAME);
      req.onsuccess = () => resolve();
      req.onerror = () => resolve();
      req.onblocked = () => resolve();
    });
  });

  it('runs audit submission, recall masking, and lesson completion in LessonRoom', async () => {
    const user = userEvent.setup();
    const summary = LESSON_MAP.get('ai-proposal-audit')!;
    const stage = STAGE_MAP.get(summary.stage)!;

    const router = createMemoryRouter(
      [
        {
          path: '/',
          element: (
            <ToastProvider>
              <LessonRoom
                summary={summary}
                stage={stage}
                body={SAMPLE_BODY}
                progress={undefined}
                skill={undefined}
                note={undefined}
                draftsMap={new Map()}
              />
            </ToastProvider>
          ),
        },
        { path: '/review', element: <div>review-target</div> },
      ],
      { initialEntries: ['/'] },
    );

    render(<RouterProvider router={router} />);

    const stepButton = screen.getByRole('button', { name: /1\. 先猜再测/ });
    expect(stepButton).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /1\. 先猜再测/ })).not.toBeInTheDocument();
    await user.click(stepButton);

    const explainButton = screen.getByRole('button', { name: '我已看懂此机制，继续下一步' });
    expect(explainButton.className).not.toContain('text-success');
    expect(explainButton.className).toContain('bg-accent');
    await user.click(explainButton);
    await waitFor(async () => {
      const snap = await loadLearningSnapshot();
      expect(snap.progress[0]?.completedActivities).toContain('explain-1');
    });

    // Audit activity
    await user.click(screen.getAllByRole('button', { name: '保留' })[0]!);
    await user.click(screen.getAllByRole('button', { name: '驳回' })[1]!);
    await user.click(screen.getByRole('button', { name: '提交 AI 方案审校结果' }));
    expect(screen.getByText(/全部裁决准确！你守住了架构克制与工程安全底线/)).toBeInTheDocument();

    // Recall masking
    expect(screen.getByText(/先跑通模块化单体/)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: '遮蔽上方讲解开始回忆' }));
    expect(screen.getByText(/讲解内容已遮蔽/)).toBeInTheDocument();

    // Complete lesson
    await user.click(screen.getByRole('button', { name: '完成本课并安排隔天复习' }));
    await waitFor(async () => {
      const snap = await loadLearningSnapshot();
      expect(snap.progress[0]?.completedAt).not.toBeNull();
      expect(snap.attempts.some((a) => a.kind === 'audit' && a.outcome === 'correct')).toBe(true);
    });
  });

  it('scores a due card in ReviewPage with hidden title toggle', async () => {
    const user = userEvent.setup();
    const past = Date.now() - 48 * 60 * 60 * 1000;
    await markLessonsPlacedOut(
      [{ lessonId: 'cli-shell-filesystem', conceptId: 'dev.cli-shell' }],
      past,
    );

    const router = createMemoryRouter(routes, { initialEntries: ['/review'] });
    render(
      <ToastProvider>
        <RouterProvider router={router} />
      </ToastProvider>,
    );

    await waitFor(() => {
      expect(screen.getByText(/交错辨别复习（剩余 1 题）/)).toBeInTheDocument();
    });

    // Title is hidden initially; reveal it then score 3
    expect(screen.queryByText(/来源：命令行/)).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: '查看来源课题' }));
    expect(screen.getByText(/来源：命令行/)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /3 · 清晰想起/ }));
    await waitFor(() => {
      expect(screen.getByText(/当前没有到期需要复习的概念/)).toBeInTheDocument();
    });
  });
});
