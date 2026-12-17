import fs from 'node:fs';
import path from 'node:path';
import { LESSONS, STAGES } from '../content/blueprint';
import { stageDirName } from './lib/lesson-runner';

function main(): void {
  const args = process.argv.slice(2);
  const force = args.includes('--force');
  const lessonId = args.find((a) => !a.startsWith('--'));

  if (!lessonId) {
    console.error('用法：pnpm lesson:new <lesson-id> [--force]');
    process.exit(1);
  }

  const summary = LESSONS.find((l) => l.id === lessonId);
  if (!summary) {
    console.error(`未在 content/blueprint.ts 中找到课程 ID: ${lessonId}`);
    process.exit(1);
  }

  const stage = STAGES.find((s) => s.id === summary.stage);
  if (!stage) {
    console.error(`未找到对应阶段: ${summary.stage}`);
    process.exit(1);
  }

  const dir = path.resolve('content/lessons', stageDirName(stage.order, stage.id));
  const targetFile = path.join(dir, `${summary.id}.ts`);
  if (fs.existsSync(targetFile) && !force) {
    console.error(`文件已存在: ${targetFile}（如需覆盖请传入 --force）`);
    process.exit(1);
  }

  fs.mkdirSync(dir, { recursive: true });
  const today = new Date().toISOString().slice(0, 10);

  const template = `import type { LessonBody } from '@fullstack-lab/shared';

const lesson: LessonBody = {
  id: '${summary.id}',
  scenario: 'TODO: 用懂基础前端的视角描述一个具体真实的翻车或工程约束场景。',
  objectives: [
    {
      text: 'TODO: 本课只吃透 1 个核心机制（用大白话写目标）',
      evidence: '完成本课动手实操与无提示回忆核验',
    },
  ],
  activities: [
    {
      id: 'predict-1',
      kind: 'predict',
      title: '先猜一猜：直觉会怎么拐弯？',
      prompt: 'TODO: 抛出引发认知冲突的预测问题。',
      options: [
        {
          id: 'opt-a',
          label: 'TODO: 选项 A',
          feedback: 'TODO: 大白话纠偏或印证说明。',
        },
        {
          id: 'opt-b',
          label: 'TODO: 选项 B',
          feedback: 'TODO: 大白话纠偏或印证说明。',
        },
      ],
      answer: 'opt-a',
    },
    {
      id: 'explain-1',
      kind: 'explain',
      title: '机制拆解与代价边界',
      blocks: [
        {
          type: 'text',
          text: 'TODO: 先用生活/前端类比讲懂原理，再贴专业术语标签。',
        },
        {
          type: 'compare',
          left: { title: '方案 A', items: ['优势：...', '代价：...'] },
          right: { title: '方案 B', items: ['优势：...', '代价：...'] },
        },
        {
          type: 'callout',
          tone: 'boundary',
          text: 'TODO: 何时绝不要用它 / 常见反模式边界提示。',
        },
      ],
    },
    {
      id: 'practice-1',
      kind: 'code',
      title: '动手实现与验证',
      prompt: 'TODO: 替换为本课适配的 code / sql / simulator / diff / audit / incident 强动手环节。',
      hints: ['TODO: 渐进式提示 1'],
      python: {
        starter: 'def solve(x):\n    # TODO: 起始代码必须无法通过断言\n    return None\n',
        tests: 'assert solve(1) == 1, "expected 1"',
        solution: 'def solve(x):\n    return x\n',
      },
      js: {
        starter: 'function solve(x) {\n  return null;\n}\n',
        tests: 'if (solve(1) !== 1) throw new Error("expected 1");',
        solution: 'function solve(x) {\n  return x;\n}\n',
      },
    },
    {
      id: 'recall-1',
      kind: 'recall',
      title: '遮蔽无提示回忆',
      prompt: '合上上方讲解，假装讲给刚学完 HTML/fetch 的朋友听，本课的核心机制与最大陷阱是什么？',
      checklist: ['TODO: 核心机制要点 1', 'TODO: 代价/反模式要点 2'],
    },
    {
      id: 'transfer-1',
      kind: 'transfer',
      title: '跨情境迁移判断',
      scenario: 'TODO: 换一个新的业务背景，考察能否正确判断何时采用本机制。',
      prompt: '以下哪种处理方式最合适？',
      options: [
        { id: 'opt-a', label: 'TODO: 合理选型', feedback: 'TODO: 解释原因。' },
        { id: 'opt-b', label: 'TODO: 误区选型', feedback: 'TODO: 解释陷阱。' },
      ],
      answer: 'opt-a',
    },
  ],
  review: {
    prompt: '隔天交错复习：脱离课名提示，说明本课机制解决什么边界问题？',
    checklist: ['核心约束或原理', '错误做法会导致什么故障或安全风险'],
    questions: [
      {
        id: 'rev-q1',
        prompt: 'TODO: 一道面向隔天回顾的核心判断巩固题。',
        options: [
          { id: 'opt-a', label: 'TODO: 正确做法', feedback: 'TODO: 反馈' },
          { id: 'opt-b', label: 'TODO: 常见误区', feedback: 'TODO: 反馈' },
        ],
        answer: 'opt-a',
      },
    ],
  },
  evidence: {
    task: 'TODO: 记录一句话实战验证或将笔记要点同步至 Obsidian。',
    checklist: ['完成强动手实操并理解失败原因', '完成无提示回忆自检'],
  },
  sources: ['mdn-http'],
  updatedAt: '${today}',
};

export default lesson;
`;

  fs.writeFileSync(targetFile, template, 'utf-8');
  console.log(`已生成单课模板: ${path.relative(process.cwd(), targetFile)}`);
}

main();
