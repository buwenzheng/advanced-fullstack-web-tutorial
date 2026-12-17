import type {
  Block,
  Concept,
  ExplainActivity,
  LessonBody,
  LessonSummary,
  Milestone,
  Stage,
} from '../schema/course';
import type {
  AdrRecord,
  AttemptSummaryRecord,
  CodeDraftRecord,
  LessonProgressRecord,
  NoteRecord,
} from '../schema/learning';

function padOrder(n: number): string {
  return String(n).padStart(3, '0');
}

function padStageOrder(n: number): string {
  return String(n).padStart(2, '0');
}

function formatDateIso(ms: number): string {
  return new Date(ms).toISOString().slice(0, 10);
}

function formatQuoteBlock(lines: string[]): string {
  return lines.map((line) => `> ${line}`).join('\n');
}

function extractBoundaryNotes(body: LessonBody | undefined): string[] {
  if (!body) return [];
  const items: string[] = [];
  const explains = body.activities.filter((a): a is ExplainActivity => a.kind === 'explain');
  for (const act of explains) {
    for (const block of act.blocks) {
      if (block.type === 'callout' && (block.tone === 'boundary' || block.tone === 'tradeoff')) {
        items.push(`- ${block.text}`);
      } else if (block.type === 'compare') {
        items.push(
          `- **${block.left.title} vs ${block.right.title}**：${block.left.items[0] ?? ''} / ${block.right.items[0] ?? ''}`,
        );
      }
    }
  }
  return items;
}

function renderBlockSnippet(block: Block): string {
  switch (block.type) {
    case 'text':
      return block.text;
    case 'callout':
      return `[${block.tone}] ${block.text}`;
    case 'list':
      return block.items
        .map((item, i) => (block.ordered ? `${i + 1}. ${item}` : `- ${item}`))
        .join('\n');
    case 'compare':
      return `**${block.left.title}**（${block.left.items.join('；')}） vs **${block.right.title}**（${block.right.items.join('；')}）`;
    case 'flow':
      return `${block.caption}：${block.nodes.join(' -> ')}`;
    case 'code':
      return `\`\`\`${block.lang}\n${block.code}\n\`\`\``;
  }
}

export function lessonObsidianFileName(summary: LessonSummary): string {
  return `${padOrder(summary.order)}-${summary.id}.md`;
}

export function stageObsidianFolder(stage: Stage): string {
  return `${padStageOrder(stage.order)}-${stage.id}`;
}

export function renderLessonObsidianMd(input: {
  summary: LessonSummary;
  stage: Stage;
  body?: LessonBody | undefined;
  progress?: LessonProgressRecord | undefined;
  note?: NoteRecord | undefined;
  drafts?: CodeDraftRecord[] | undefined;
  concepts: Concept[];
  allLessons: LessonSummary[];
  milestones: Milestone[];
  now: number;
}): string {
  const {
    summary,
    stage,
    body,
    progress,
    note,
    drafts = [],
    concepts,
    allLessons,
    milestones,
  } = input;
  const conceptMap = new Map(concepts.map((c) => [c.id, c]));
  const lessonByConcept = new Map(allLessons.map((l) => [l.concept, l]));

  const currentConcept = conceptMap.get(summary.concept);
  const prerequisiteLessons = (currentConcept?.prerequisites ?? [])
    .map((pid) => lessonByConcept.get(pid))
    .filter((l): l is LessonSummary => Boolean(l));

  const nextLessons = allLessons.filter((candidate) => {
    const c = conceptMap.get(candidate.concept);
    return Boolean(c?.prerequisites.includes(summary.concept));
  });

  const relatedMilestones = milestones.filter((m) => m.lessons.includes(summary.id));

  const status = progress?.completedAt
    ? 'completed'
    : progress?.placedOutAt
      ? 'placed-out'
      : progress
        ? 'in-progress'
        : 'not-started';

  const tags = [
    'fullstack-lab',
    `stage/${stage.id}`,
    ...summary.tracks.map((t) => `track/${t}`),
    ...(summary.isSecurityFocus ? ['focus/security'] : []),
    ...(summary.isJudgmentFocus ? ['focus/judgment'] : []),
  ];

  const updatedMs = Math.max(progress?.updatedAt ?? 0, note?.updatedAt ?? 0) || input.now;

  const frontmatterLines = [
    '---',
    `id: ${summary.id}`,
    `order: ${summary.order}`,
    `title: "${summary.title.replace(/"/g, '\\"')}"`,
    `stage: ${stage.id}`,
    `status: ${status}`,
    `confidence: ${progress?.confidence ?? 'null'}`,
    'tags:',
    ...tags.map((t) => `  - ${t}`),
    'prerequisites:',
    ...(prerequisiteLessons.length > 0
      ? prerequisiteLessons.map((p) => `  - "[[${p.id}|${p.title}]]"`)
      : ['  []']),
    `updated: ${formatDateIso(updatedMs)}`,
    '---',
  ];

  const sections: string[] = [
    frontmatterLines.join('\n'),
    '',
    `# ${padOrder(summary.order)} · ${summary.title}`,
    '',
    `> [!abstract] 核心机制与场景`,
    formatQuoteBlock([
      summary.lede,
      ...(body ? ['', `**翻车/业务场景**：${body.scenario}`] : []),
      ...(body ? body.objectives.map((o) => `- 目标：${o.text}（验收：${o.evidence}）`) : []),
    ]),
  ];

  const boundaries = extractBoundaryNotes(body);
  if (boundaries.length > 0) {
    sections.push('', `> [!warning] 代价权衡与反模式边界`, formatQuoteBlock(boundaries));
  } else if (body) {
    const firstExplain = body.activities.find((a): a is ExplainActivity => a.kind === 'explain');
    if (firstExplain && firstExplain.blocks[0]) {
      sections.push(
        '',
        `> [!tip] 机制要点`,
        formatQuoteBlock([renderBlockSnippet(firstExplain.blocks[0])]),
      );
    }
  }

  sections.push('', '## 我的随堂笔记', '');
  if (note && note.markdown.trim()) {
    sections.push(note.markdown.trim());
  } else {
    sections.push('_（暂无文字随堂笔记，可在实验台侧栏补充）_');
  }

  if (note && note.snapshots.length > 0) {
    sections.push('', '### 课堂记录快照');
    for (const snap of note.snapshots) {
      sections.push('', `#### ${snap.title} (${snap.kind})`, '', snap.markdown);
    }
  }

  const recallAct = body?.activities.find((a) => a.kind === 'recall');
  if (recallAct && recallAct.kind === 'recall') {
    sections.push(
      '',
      '## 无提示回忆自检',
      '',
      '> [!question]- 回忆核对清单',
      formatQuoteBlock([recallAct.prompt, ...recallAct.checklist.map((item) => `- [ ] ${item}`)]),
    );
  }

  if (drafts.length > 0) {
    sections.push('', '## 我的实操代码 / SQL 存档');
    for (const draft of drafts) {
      const lang = draft.lang === 'py' ? 'python' : draft.lang;
      sections.push(
        '',
        `### 练习 \`${draft.activityId}\` (${lang})`,
        '',
        `\`\`\`${lang}`,
        draft.code.trimEnd(),
        '```',
      );
    }
  }

  const graphLinks: string[] = [];
  if (prerequisiteLessons.length > 0) {
    graphLinks.push(
      `- 前置概念：${prerequisiteLessons.map((p) => `[[${p.id}|${p.title}]]`).join(' · ')}`,
    );
  }
  if (nextLessons.length > 0) {
    graphLinks.push(`- 后续解锁：${nextLessons.map((n) => `[[${n.id}|${n.title}]]`).join(' · ')}`);
  }
  if (relatedMilestones.length > 0) {
    graphLinks.push(
      `- 对应毕业里程碑：${relatedMilestones.map((m) => `[[${m.id}|${m.title}]]`).join(' · ')}`,
    );
  }
  graphLinks.push(`- 课程总览：[[00-MOC-课程总览]]`);

  sections.push('', '## 关联知识图谱', '', ...graphLinks, '');

  return sections.join('\n');
}

export function renderMilestoneObsidianMd(input: {
  milestone: Milestone;
  adr?: AdrRecord | undefined;
  note?: NoteRecord | undefined;
  allLessons: LessonSummary[];
  now: number;
}): string {
  const { milestone, adr, note, allLessons } = input;
  const lessonMap = new Map(allLessons.map((l) => [l.id, l]));
  const updatedMs = Math.max(adr?.updatedAt ?? 0, note?.updatedAt ?? 0) || input.now;

  const frontmatter = [
    '---',
    `id: ${milestone.id}`,
    `title: "${milestone.title.replace(/"/g, '\\"')}"`,
    'type: capstone-milestone',
    'tags:',
    '  - fullstack-lab/capstone',
    '  - fullstack-lab/adr',
    `updated: ${formatDateIso(updatedMs)}`,
    '---',
  ].join('\n');

  const checkedSet = new Set(adr?.checkedItems ?? []);
  const lines = [
    frontmatter,
    '',
    `# ${milestone.title}`,
    '',
    `> [!abstract] 交付目标`,
    `> ${milestone.deliverable}`,
    '',
    '## 验收检查清单',
    '',
    ...milestone.checklist.map((c) => `- [${checkedSet.has(c) ? 'x' : ' '}] ${c}`),
    '',
    '## 轻量架构决策记录（ADR）',
    '',
    `- **决策焦点**：${milestone.adrPrompt.decisionFocus}`,
    `- **我选择的方案**：${adr?.chosen.trim() || '（待填写）'}`,
    `- **放弃的替代方案与代价**：${adr?.tradeoffRejected.trim() || '（待填写）'}`,
    `- **未来触发重构的信号**：${adr?.evolutionTrigger.trim() || '（待填写）'}`,
    '',
    '## 实操验证证据',
    '',
    adr?.evidenceSummary.trim() || '_（待补充本地运行截图说明或命令输出摘要）_',
  ];

  if (note && note.markdown.trim()) {
    lines.push('', '## 里程碑随堂笔记', '', note.markdown.trim());
  }

  lines.push(
    '',
    '## 关联课程',
    '',
    ...milestone.lessons
      .map((lid) => lessonMap.get(lid))
      .filter((l): l is LessonSummary => Boolean(l))
      .map((l) => `- [[${l.id}|${padOrder(l.order)} · ${l.title}]]`),
    '- [[00-MOC-课程总览]]',
    '',
  );

  return lines.join('\n');
}

export function renderVaultFiles(input: {
  stages: Stage[];
  lessons: LessonSummary[];
  concepts: Concept[];
  milestones: Milestone[];
  bodiesMap?: ReadonlyMap<string, LessonBody> | undefined;
  progress: LessonProgressRecord[];
  drafts: CodeDraftRecord[];
  notes: NoteRecord[];
  adrs: AdrRecord[];
  attempts: AttemptSummaryRecord[];
  now: number;
}): Record<string, string> {
  const files: Record<string, string> = {};
  const stageMap = new Map(input.stages.map((s) => [s.id, s]));
  const progressMap = new Map(input.progress.map((p) => [p.lessonId, p]));
  const noteByLesson = new Map(
    input.notes.filter((n) => n.targetType === 'lesson').map((n) => [n.targetId, n]),
  );
  const noteByMilestone = new Map(
    input.notes.filter((n) => n.targetType === 'milestone').map((n) => [n.targetId, n]),
  );
  const adrMap = new Map(input.adrs.map((a) => [a.milestoneId, a]));

  // 1. 00-MOC-课程总览.md
  const mocLines = [
    '---',
    'title: "从零学全栈、安全与 AI 工程实验台 — 知识图谱总览"',
    'tags:',
    '  - fullstack-lab/moc',
    `updated: ${formatDateIso(input.now)}`,
    '---',
    '',
    '# 00 · 全栈、安全与 AI 工程知识图谱（MOC）',
    '',
  ];
  for (const stage of input.stages) {
    mocLines.push(`## ${stage.title}`, '', `> ${stage.summary}`, '');
    const stageLessons = input.lessons.filter((l) => l.stage === stage.id);
    for (const lesson of stageLessons) {
      const p = progressMap.get(lesson.id);
      const mark = p?.completedAt ? 'x' : p?.placedOutAt ? '-' : ' ';
      mocLines.push(`- [${mark}] [[${lesson.id}|${padOrder(lesson.order)} · ${lesson.title}]]`);
    }
    mocLines.push('');
  }
  mocLines.push('## 贯穿毕业项目（8 里程碑 ADR）', '');
  for (const m of input.milestones) {
    mocLines.push(`- [[${m.id}|${m.title}]]`);
  }
  mocLines.push('', '- [[99-Review-错题复盘]]', '');
  files['00-MOC-课程总览.md'] = mocLines.join('\n');

  // 2. Lesson notes
  for (const lesson of input.lessons) {
    const stage = stageMap.get(lesson.stage);
    if (!stage) continue;
    const lessonDrafts = input.drafts.filter((d) => d.lessonId === lesson.id);
    const path = `${stageObsidianFolder(stage)}/${lessonObsidianFileName(lesson)}`;
    files[path] = renderLessonObsidianMd({
      summary: lesson,
      stage,
      body: input.bodiesMap?.get(lesson.id),
      progress: progressMap.get(lesson.id),
      note: noteByLesson.get(lesson.id),
      drafts: lessonDrafts,
      concepts: input.concepts,
      allLessons: input.lessons,
      milestones: input.milestones,
      now: input.now,
    });
  }

  // 3. Capstone milestone ADRs
  for (const milestone of input.milestones) {
    files[`90-毕业项目-ADR/${milestone.id}.md`] = renderMilestoneObsidianMd({
      milestone,
      adr: adrMap.get(milestone.id),
      note: noteByMilestone.get(milestone.id),
      allLessons: input.lessons,
      now: input.now,
    });
  }

  // 4. 99-Review-错题复盘.md
  const wrongAttempts = input.attempts
    .filter((a) => a.outcome === 'wrong')
    .sort((a, b) => b.createdAt - a.createdAt);
  const lessonMap = new Map(input.lessons.map((l) => [l.id, l]));
  const reviewLines = [
    '---',
    'title: "错题、安全排雷与方案审校复盘本"',
    'tags:',
    '  - fullstack-lab/review',
    `updated: ${formatDateIso(input.now)}`,
    '---',
    '',
    '# 错题与排雷复盘记录',
    '',
  ];
  if (wrongAttempts.length === 0) {
    reviewLines.push('_暂无错误尝试记录，继续保持！_');
  } else {
    for (const err of wrongAttempts.slice(0, 200)) {
      const l = lessonMap.get(err.lessonId);
      const label = l ? `[[${l.id}|${l.title}]]` : err.lessonId;
      reviewLines.push(
        `- ${formatDateIso(err.createdAt)} · ${label} · 环节 \`${err.activityId}\` (${err.kind})`,
      );
    }
  }
  reviewLines.push('');
  files['99-Review-错题复盘.md'] = reviewLines.join('\n');

  return files;
}
