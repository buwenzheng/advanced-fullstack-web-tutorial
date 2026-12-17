import { describe, expect, it } from 'vitest';
import {
  AuditActivitySchema,
  LessonBodySchema,
  SimulatorRegistryEntrySchema,
  SyncPushRequestSchema,
} from '../src/index';

describe('shared schemas', () => {
  it('enforces audit activity to include both keep and simplify/reject items', () => {
    const valid = AuditActivitySchema.safeParse({
      id: 'audit-1',
      kind: 'audit',
      title: '审校 AI 微服务提案',
      prompt: '判断以下提案各项是保留、精简还是驳回',
      proposalTitle: 'AI 给出的 50 人内部知识库方案',
      constraints: ['团队共 2 人', '日活不超过 50 人'],
      items: [
        {
          id: 'keep-pg',
          title: '单机 PostgreSQL + FTS',
          proposal: '使用单台托管 Postgres 存文档与权限',
          verdict: 'keep',
          feedback: '完全满足 50 人并发且运维极轻。',
        },
        {
          id: 'reject-k8s',
          title: '拆成 8 个微服务 + K8s + Kafka',
          proposal: '为了未来千万并发提前拆分微服务',
          verdict: 'reject',
          feedback: '属于典型过度设计，2 人团队会被运维拖垮。',
        },
      ],
    });
    expect(valid.success).toBe(true);

    const invalidOnlyKeep = AuditActivitySchema.safeParse({
      id: 'audit-bad',
      kind: 'audit',
      title: '全是 keep 的无效审校',
      prompt: '审校提案',
      proposalTitle: '方案',
      constraints: ['约束1', '约束2'],
      items: [
        { id: 'a', title: 'A', proposal: 'A', verdict: 'keep', feedback: 'ok' },
        { id: 'b', title: 'B', proposal: 'B', verdict: 'keep', feedback: 'ok' },
      ],
    });
    expect(invalidOnlyKeep.success).toBe(false);
  });

  it('requires every lesson to have at least 1 strong practice activity and boundary/tradeoff block', () => {
    const base = {
      id: 'sample-lesson',
      scenario: '上线第一天遇到脏请求',
      objectives: [{ text: '理解边界校验', evidence: '完成练习' }],
      review: {
        prompt: '复述核心点',
        checklist: ['要点1', '要点2'],
        questions: [
          {
            id: 'q1',
            prompt: '选出正确做法',
            options: [
              { id: 'a', label: '服务端校验', feedback: '正确' },
              { id: 'b', label: '只靠前端', feedback: '可被绕过' },
            ],
            answer: 'a',
          },
        ],
      },
      evidence: { task: '保存提交', checklist: ['完成校验'] },
      sources: ['mdn-http'],
      updatedAt: '2026-12-17',
    };

    const noPractice = LessonBodySchema.safeParse({
      ...base,
      activities: [
        {
          id: 'p1',
          kind: 'predict',
          title: '先猜',
          prompt: '会发生什么',
          options: [
            { id: 'a', label: 'A', feedback: 'A' },
            { id: 'b', label: 'B', feedback: 'B' },
          ],
          answer: 'a',
        },
        {
          id: 'e1',
          kind: 'explain',
          title: '讲解',
          blocks: [{ type: 'callout', tone: 'boundary', text: '前端可篡改' }],
        },
        { id: 'r1', kind: 'recall', title: '回忆', prompt: '讲一遍', checklist: ['A', 'B'] },
        {
          id: 't1',
          kind: 'transfer',
          title: '迁移',
          scenario: '新场景',
          prompt: '怎么办',
          options: [
            { id: 'a', label: 'A', feedback: 'A' },
            { id: 'b', label: 'B', feedback: 'B' },
          ],
          answer: 'a',
        },
        {
          id: 'p2',
          kind: 'predict',
          title: '再猜',
          prompt: '还会怎样',
          options: [
            { id: 'a', label: 'A', feedback: 'A' },
            { id: 'b', label: 'B', feedback: 'B' },
          ],
          answer: 'a',
        },
      ],
    });
    expect(noPractice.success).toBe(false);

    const valid = LessonBodySchema.safeParse({
      ...base,
      activities: [
        {
          id: 'p1',
          kind: 'predict',
          title: '先猜',
          prompt: '会发生什么',
          options: [
            { id: 'a', label: 'A', feedback: 'A' },
            { id: 'b', label: 'B', feedback: 'B' },
          ],
          answer: 'a',
        },
        {
          id: 'e1',
          kind: 'explain',
          title: '讲解',
          blocks: [
            { type: 'callout', tone: 'boundary', text: '前端校验仅用于体验，服务端必须重验' },
          ],
        },
        {
          id: 'c1',
          kind: 'code',
          title: '动手校验',
          prompt: '实现输入校验',
          hints: ['检查负数'],
          python: {
            starter: 'def validate(x):\n    return True',
            tests: 'assert not validate(-1)',
            solution: 'def validate(x):\n    return x > 0',
          },
        },
        { id: 'r1', kind: 'recall', title: '回忆', prompt: '讲一遍', checklist: ['A', 'B'] },
        {
          id: 't1',
          kind: 'transfer',
          title: '迁移',
          scenario: '新场景',
          prompt: '怎么办',
          options: [
            { id: 'a', label: 'A', feedback: 'A' },
            { id: 'b', label: 'B', feedback: 'B' },
          ],
          answer: 'a',
        },
      ],
    });
    expect(valid.success).toBe(true);
  });

  it('validates simulator registry normal and failure modes', () => {
    const ok = SimulatorRegistryEntrySchema.safeParse({
      id: 'git-dag',
      title: 'Git 快照',
      summary: '演练分支与回滚',
      presets: [
        {
          id: 'branch-normal',
          simulator: 'git-dag',
          title: '正常建分支',
          mode: 'normal',
          description: '演示指针移动',
          initialParams: { branches: 2 },
        },
        {
          id: 'detached-head',
          simulator: 'git-dag',
          title: '游离 HEAD 故障',
          mode: 'failure',
          description: '模拟丢失提交后用 reflog 找回',
          initialParams: { detached: true },
        },
      ],
    });
    expect(ok.success).toBe(true);

    const missingFailure = SimulatorRegistryEntrySchema.safeParse({
      id: 'git-dag',
      title: 'Git 快照',
      summary: '演练分支',
      presets: [
        {
          id: 'n1',
          simulator: 'git-dag',
          title: '常态 1',
          mode: 'normal',
          description: '常态',
          initialParams: {},
        },
        {
          id: 'n2',
          simulator: 'git-dag',
          title: '常态 2',
          mode: 'normal',
          description: '常态',
          initialParams: {},
        },
      ],
    });
    expect(missingFailure.success).toBe(false);
  });

  it('enforces sync push payload and batch limits', () => {
    const tooLarge = SyncPushRequestSchema.safeParse({
      entities: [
        {
          entityType: 'draft',
          entityId: 'k1',
          version: 1,
          updatedAt: 1000,
          deleted: false,
          payload: 'x'.repeat(65 * 1024),
        },
      ],
    });
    expect(tooLarge.success).toBe(false);
  });
});
