import { describe, expect, it } from 'vitest';
import { renderLessonObsidianMd, renderVaultFiles } from '../src/obsidian/exporter';
import type { Concept, LessonBody, LessonSummary, Milestone, Stage } from '../src/schema/course';

describe('obsidian exporter', () => {
  const stage: Stage = {
    id: 'dev-foundations',
    order: 1,
    title: '一、工程工具与计算机基石',
    short: '1·工程基石',
    summary: '终端与 Git',
    outcome: '不惧终端',
    evidence: '过关',
    boundary: '日常高频',
    primaryPractice: 'CLI',
    tracks: ['fullstack-core'],
  };

  const lessons: LessonSummary[] = [
    {
      id: 'cli-shell-filesystem',
      order: 1,
      stage: 'dev-foundations',
      concept: 'dev.cli-shell',
      title: '命令行、路径与权限',
      lede: '不用鼠标掌控终端',
      minutes: 12,
      focus: '工程基石',
      tracks: ['fullstack-core'],
    },
    {
      id: 'git-internals-branching',
      order: 2,
      stage: 'dev-foundations',
      concept: 'dev.git-internals',
      title: 'Git 快照与分支',
      lede: 'HEAD 指针原理',
      minutes: 12,
      focus: '工程基石',
      tracks: ['fullstack-core'],
    },
  ];

  const concepts: Concept[] = [
    { id: 'dev.cli-shell', stage: 'dev-foundations', title: 'CLI', prerequisites: [] },
    {
      id: 'dev.git-internals',
      stage: 'dev-foundations',
      title: 'Git',
      prerequisites: ['dev.cli-shell'],
    },
  ];

  const milestones: Milestone[] = [
    {
      id: 'm1-foundation-network',
      title: 'M1',
      stages: ['dev-foundations'],
      lessons: ['cli-shell-filesystem'],
      deliverable: '基线',
      checklist: ['c1', 'c2'],
      adrPrompt: { decisionFocus: 'f', rejectedAlternativeHint: 'r', evolutionTriggerHint: 'e' },
    },
  ];

  it('renders YAML frontmatter, callouts, wikilinks, drafts, and vault directory map', () => {
    const body: LessonBody = {
      id: 'cli-shell-filesystem',
      scenario: '服务器没有图形界面',
      objectives: [{ text: '会用 ls/chmod/PATH', evidence: '完成练习' }],
      activities: [
        {
          id: 'p1',
          kind: 'predict',
          title: '先猜',
          prompt: 'chmod 600 是什么意思',
          options: [
            { id: 'a', label: '仅所有者读写', feedback: '对' },
            { id: 'b', label: '所有人可读', feedback: '错' },
          ],
          answer: 'a',
        },
        {
          id: 'e1',
          kind: 'explain',
          title: '讲解',
          blocks: [{ type: 'callout', tone: 'boundary', text: '绝不对私钥文件用 chmod 777' }],
        },
        {
          id: 's1',
          kind: 'simulator',
          title: '权限修复沙箱',
          simulator: 'cli-shell-sandbox',
          prompt: '修改私钥权限',
          explorationGoal: '执行 chmod 600 id_rsa',
        },
        {
          id: 'r1',
          kind: 'recall',
          title: '回忆',
          prompt: '讲一遍权限位',
          checklist: ['rwx 数值', 'PATH 顺序'],
        },
        {
          id: 't1',
          kind: 'transfer',
          title: '迁移判断',
          scenario: '容器报错',
          prompt: 'command not found 查什么',
          options: [
            { id: 'a', label: '查 PATH', feedback: '对' },
            { id: 'b', label: '重装系统', feedback: '错' },
          ],
          answer: 'a',
        },
      ],
      review: {
        prompt: '复述',
        checklist: ['A', 'B'],
        questions: [
          {
            id: 'q1',
            prompt: '选',
            options: [
              { id: 'a', label: 'A', feedback: 'ok' },
              { id: 'b', label: 'B', feedback: 'no' },
            ],
            answer: 'a',
          },
        ],
      },
      evidence: { task: '过关', checklist: ['完成'] },
      sources: ['mit-missing-semester'],
      updatedAt: '2026-12-17',
    };

    const md = renderLessonObsidianMd({
      summary: lessons[0]!,
      stage,
      body,
      note: {
        id: 'lesson:cli-shell-filesystem',
        targetType: 'lesson',
        targetId: 'cli-shell-filesystem',
        markdown: '记得 `.ssh` 目录要 `700`。',
        snapshots: [
          {
            id: 'snap-1',
            kind: 'simulator',
            title: '权限修复结果',
            markdown: '```bash\nchmod 600 ~/.ssh/id_rsa\n```',
            createdAt: 1_700_000_000_000,
          },
        ],
        version: 1,
        updatedAt: 1_700_000_000_000,
      },
      drafts: [
        {
          key: 'cli-shell-filesystem:c1:bash',
          lessonId: 'cli-shell-filesystem',
          activityId: 'c1',
          lang: 'py',
          code: 'print("hello")',
          version: 1,
          updatedAt: 1_700_000_000_000,
        },
      ],
      concepts,
      allLessons: lessons,
      milestones,
      now: 1_700_000_000_000,
    });

    expect(md).toContain('id: cli-shell-filesystem');
    expect(md).toContain('> [!warning] 代价权衡与反模式边界');
    expect(md).toContain('绝不对私钥文件用 chmod 777');
    expect(md).toContain('记得 `.ssh` 目录要 `700`。');
    expect(md).toContain('[[git-internals-branching|Git 快照与分支]]');
    expect(md).toContain('[[m1-foundation-network|M1]]');

    const vault = renderVaultFiles({
      stages: [stage],
      lessons,
      concepts,
      milestones,
      progress: [],
      drafts: [],
      notes: [],
      adrs: [],
      attempts: [],
      now: 1_700_000_000_000,
    });
    expect(Object.keys(vault)).toContain('00-MOC-课程总览.md');
    expect(Object.keys(vault)).toContain('01-dev-foundations/001-cli-shell-filesystem.md');
    expect(Object.keys(vault)).toContain('90-毕业项目-ADR/m1-foundation-network.md');
    expect(Object.keys(vault)).toContain('99-Review-错题复盘.md');
  });
});
