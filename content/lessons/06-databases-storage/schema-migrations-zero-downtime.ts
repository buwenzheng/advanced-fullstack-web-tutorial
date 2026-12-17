import type { LessonBody } from '@fullstack-lab/shared';

const lesson: LessonBody = {
  id: 'schema-migrations-zero-downtime',
  scenario:
    '线上文章表有 1200 万行。发布时直接 `ALTER TABLE articles ADD COLUMN summary TEXT NOT NULL DEFAULT ""`，数据库长时间锁表，读写全部超时。回滚时旧代码又不认识新列，扩大了故障窗口。',
  objectives: [
    {
      text: '用 expand-contract 把破坏性变更拆成可并存的多步迁移，避免一次锁死大表',
      evidence: '审校一份零停机加字段方案，驳回一次性锁表与不兼容回滚',
    },
  ],
  activities: [
    {
      id: 'predict-alter-lock',
      kind: 'predict',
      title: '先猜一猜：大表直接加 NOT NULL 列会怎样？',
      prompt: '对千万行表执行带重写的 ALTER，同时线上仍有读写。最常见故障是？',
      options: [
        {
          id: 'opt-lock-timeout',
          label: '迁移长时间锁表或占满 IO，接口超时，发布窗口变成事故',
          feedback: '对。大表结构变更必须拆步并验证锁与回填成本。',
        },
        {
          id: 'opt-instant',
          label: '现代数据库加列都是瞬间完成，不用考虑行数',
          feedback: '是否瞬间取决于引擎、版本和具体 DDL，不能默认。',
        },
      ],
      answer: 'opt-lock-timeout',
    },
    {
      id: 'explain-expand-contract',
      kind: 'explain',
      title: '机制拆解：先扩展兼容，再收缩旧结构',
      blocks: [
        {
          type: 'text',
          text: 'Expand-Contract 分三步：先加兼容的新结构（可空新列或新表）；再让新旧代码双写/双读，并回填历史数据；确认旧路径没人用后，再删除旧列或收紧约束。这样发布和回滚都有中间态可站。一次性改名、改类型或直接加 NOT NULL，会让旧代码立刻不兼容。',
        },
        {
          type: 'flow',
          caption: '零停机加字段',
          nodes: [
            '加可空新列',
            '新代码双写新旧列',
            '回填历史行',
            '读路径切到新列',
            '确认无旧依赖后收紧或删旧列',
          ],
        },
        {
          type: 'compare',
          left: {
            title: '可回滚的迁移',
            items: ['新旧版本能同时运行', '回填可暂停可重入', '收缩步骤放在观察期之后'],
          },
          right: {
            title: '高风险迁移',
            items: [
              '一次改名并立刻删旧列',
              '回填脚本不可重跑',
              '回滚应用后数据库已无法被旧代码读取',
            ],
          },
        },
        {
          type: 'callout',
          tone: 'boundary',
          text: '反模式边界：不要在高峰对大表做未演练的锁表 DDL。迁移必须有备份点、回填进度和回滚条件。应用发布与 schema 发布要按兼容顺序编排，而不是“先改库再祈祷”。',
        },
      ],
    },
    {
      id: 'audit-add-column',
      kind: 'audit',
      title: '审校：给文章表增加 summary',
      prompt: '按零停机要求逐项判定。',
      proposalTitle: '一次性加 NOT NULL 列并立刻发布只读新列的代码',
      constraints: ['文章表 1200 万行', '发布期间不能长时间锁表', '必须能回滚到上一版应用'],
      items: [
        {
          id: 'item-keep-nullable',
          title: '先加可空列',
          proposal: '第一期只 `ADD COLUMN summary TEXT`，旧代码忽略该列。',
          verdict: 'keep',
          feedback: '这是 expand 阶段，兼容旧版本。',
        },
        {
          id: 'item-reject-not-null-now',
          title: '立刻加 NOT NULL 并全表重写',
          proposal: '发布窗口内直接改成 NOT NULL DEFAULT。',
          verdict: 'reject',
          feedback: '大表重写和锁表风险不可接受。',
          recommendedFix: '先可空，回填后再视引擎能力收紧约束。',
        },
        {
          id: 'item-simplify-drop-old',
          title: '新代码上线当天删除旧摘要来源',
          proposal: '避免双读逻辑变复杂。',
          verdict: 'simplify',
          feedback: '收缩太早会让回滚失去旧列。',
          recommendedFix: '观察期后再删旧路径。',
        },
      ],
    },
    {
      id: 'recall-migration',
      kind: 'recall',
      title: '遮蔽回忆：为什么不能一步改完？',
      prompt: '合上讲解后回答：',
      checklist: ['expand 和 contract 各做什么', '回滚为什么依赖兼容中间态'],
    },
    {
      id: 'transfer-rename',
      kind: 'transfer',
      title: '迁移：把 author 改名为 author_name',
      scenario: '旧代码仍读 `author`，新代码想读 `author_name`。',
      prompt: '正确顺序是？',
      options: [
        {
          id: 'opt-expand-rename',
          label: '先加新列并双写，再切读，最后才删旧列',
          feedback: '对。改名按 expand-contract 做。',
        },
        {
          id: 'opt-rename-now',
          label: '直接 RENAME COLUMN，简单',
          feedback: '旧代码会立刻读失败。',
        },
      ],
      answer: 'opt-expand-rename',
    },
  ],
  review: {
    prompt: '复习零停机迁移：',
    checklist: ['兼容窗口', '回填可重入'],
    questions: [
      {
        id: 'q-contract-when',
        prompt: '什么时候才能删除旧列？',
        options: [
          {
            id: 'a-after-observe',
            label: '新旧读路径都已切走，观察期内无需回滚到依赖旧列的版本',
            feedback: '正确。',
          },
          {
            id: 'a-same-day',
            label: '新列加上的当天就必须删，避免双份数据',
            feedback: '删早了就失去回滚面。',
          },
        ],
        answer: 'a-after-observe',
      },
    ],
  },
  evidence: {
    task: '完成迁移方案审校，写出 expand-contract 五步。',
    checklist: ['驳回一次性锁表', '保留兼容回滚窗口'],
  },
  sources: ['sqlite-docs', 'system-design-primer'],
  updatedAt: '2026-12-17',
};

export default lesson;
