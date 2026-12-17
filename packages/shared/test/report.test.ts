import { describe, expect, it } from 'vitest';
import { buildCourseReport } from '../src/learning/report';
import { createSkillProgress } from '../src/learning/review-scheduler';
import type { LessonSummary, Milestone, Stage } from '../src/schema/course';
import type { AttemptSummaryRecord } from '../src/schema/learning';

const stages: Stage[] = [
  {
    id: 'appsec-defense',
    order: 8,
    title: '安全攻防',
    short: '8·安全',
    summary: '安全',
    outcome: '会防御',
    evidence: '过关',
    boundary: '防御向',
    primaryPractice: 'Diff',
    tracks: ['fullstack-core', 'security'],
  },
];

const lessons: LessonSummary[] = [
  {
    id: 'sql-injection-parameterized',
    order: 64,
    stage: 'appsec-defense',
    concept: 'sec.sql-injection',
    title: 'SQL 注入防线',
    lede: '参数化',
    minutes: 15,
    focus: '安全攻防',
    tracks: ['fullstack-core', 'security'],
    isSecurityFocus: true,
  },
];

const milestones: Milestone[] = [
  {
    id: 'm1',
    title: 'M1',
    stages: ['appsec-defense'],
    lessons: ['sql-injection-parameterized'],
    deliverable: '交付',
    checklist: ['c1', 'c2'],
    adrPrompt: {
      decisionFocus: 'f',
      rejectedAlternativeHint: 'r',
      evolutionTriggerHint: 'e',
    },
  },
];

describe('buildCourseReport', () => {
  it('computes calibration, judgment (audit/diff/security), delayed recall, and ADR metrics', () => {
    const t0 = 1_700_000_000_000;
    const after24h = t0 + 24 * 60 * 60 * 1000;

    const attempts: AttemptSummaryRecord[] = [
      {
        id: 'a1',
        lessonId: 'sql-injection-parameterized',
        stage: 'appsec-defense',
        activityId: 'p1',
        kind: 'predict',
        outcome: 'wrong',
        confidence: 5,
        createdAt: t0 + 100,
      },
      {
        id: 'a2',
        lessonId: 'sql-injection-parameterized',
        stage: 'appsec-defense',
        activityId: 'audit1',
        kind: 'audit',
        outcome: 'correct',
        confidence: null,
        createdAt: t0 + 200,
      },
      {
        id: 'a3',
        lessonId: 'sql-injection-parameterized',
        stage: 'appsec-defense',
        activityId: 'diff1',
        kind: 'diff',
        outcome: 'wrong',
        confidence: null,
        createdAt: t0 + 300,
      },
      {
        id: 'a4',
        lessonId: 'sql-injection-parameterized',
        stage: 'appsec-defense',
        activityId: 'diff1',
        kind: 'diff',
        outcome: 'correct',
        confidence: null,
        createdAt: t0 + 400,
      },
      {
        id: 'a5',
        lessonId: 'sql-injection-parameterized',
        stage: 'appsec-defense',
        activityId: 'rev1',
        kind: 'review',
        outcome: 'correct',
        confidence: 4,
        source: 'review',
        createdAt: after24h,
      },
    ];

    const report = buildCourseReport({
      stages,
      lessons,
      milestones,
      progress: [
        {
          lessonId: 'sql-injection-parameterized',
          startedAt: t0,
          completedAt: t0 + 1000,
          placedOutAt: null,
          completedActivities: ['p1', 'audit1', 'diff1'],
          lastActivityId: 'diff1',
          confidence: 5,
          version: 1,
          updatedAt: t0 + 1000,
        },
      ],
      skills: [createSkillProgress('sec.sql-injection', t0)],
      attempts,
      notes: [
        {
          id: 'lesson:sql-injection-parameterized',
          targetType: 'lesson',
          targetId: 'sql-injection-parameterized',
          markdown: '记住参数化占位符',
          snapshots: [],
          version: 1,
          updatedAt: t0 + 500,
        },
      ],
      adrs: [
        {
          milestoneId: 'm1',
          chosen: '使用参数化 ORM',
          tradeoffRejected: '禁止字符串拼接',
          evolutionTrigger: '复杂报表使用只读视图',
          checkedItems: ['c1'],
          evidenceSummary: '通过测试',
          version: 1,
          updatedAt: t0 + 600,
        },
      ],
      now: after24h + 1000,
    });

    expect(report.calibration.highConfidenceWrong).toBe(1);
    expect(report.judgment.audit).toEqual({ success: 1, total: 1 });
    expect(report.judgment.diff).toEqual({ success: 0, total: 1 });
    expect(report.judgment.security).toEqual({ success: 1, total: 2 });
    expect(report.delayedRecall).toEqual({ success: 1, total: 1 });
    expect(report.totals.adrsCompleted).toBe(1);
    expect(report.totals.notesCount).toBe(1);
  });
});
