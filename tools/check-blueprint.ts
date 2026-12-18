import { CAPSTONE, CONCEPTS, LESSONS, STAGES } from '../content/blueprint';
import { STAGE_PLACEMENTS } from '../content/placements';
import { SOURCES } from '../content/sources';
import {
  CapstoneProjectSchema,
  ConceptSchema,
  LessonSummarySchema,
  SourceSchema,
  STAGE_IDS,
  StagePlacementSchema,
  StageSchema,
} from '@fullstack-lab/shared';

function assertUnique(values: string[], label: string): void {
  const seen = new Set<string>();
  for (const val of values) {
    if (seen.has(val)) {
      throw new Error(`重复的 ${label}: ${val}`);
    }
    seen.add(val);
  }
}

function assertDagAcyclic(concepts: typeof CONCEPTS): void {
  const map = new Map(concepts.map((c) => [c.id, c]));
  const state = new Map<string, 0 | 1 | 2>();

  function visit(id: string, chain: string[]): void {
    const current = state.get(id) ?? 0;
    if (current === 2) return;
    if (current === 1) {
      throw new Error(`概念前置关系存在环: ${[...chain, id].join(' -> ')}`);
    }
    const node = map.get(id);
    if (!node) {
      throw new Error(`引用了不存在的前置概念: ${id}`);
    }
    state.set(id, 1);
    for (const pre of node.prerequisites) {
      visit(pre, [...chain, id]);
    }
    state.set(id, 2);
  }

  for (const c of concepts) {
    visit(c.id, []);
  }
}

function main(): void {
  if (STAGES.length !== STAGE_IDS.length) {
    throw new Error(`阶段数量不匹配: 预期 ${STAGE_IDS.length}，实际 ${STAGES.length}`);
  }
  for (const [idx, stage] of STAGES.entries()) {
    StageSchema.parse(stage);
    if (stage.order !== idx + 1) {
      throw new Error(`阶段 ${stage.id} 序号错误: ${stage.order}`);
    }
    if (stage.id !== STAGE_IDS[idx]) {
      throw new Error(`阶段顺序与 STAGE_IDS 不一致: ${stage.id} vs ${STAGE_IDS[idx]}`);
    }
  }

  for (const source of SOURCES) {
    SourceSchema.parse(source);
  }
  assertUnique(
    SOURCES.map((s) => s.id),
    'source.id',
  );

  if (LESSONS.length !== 108) {
    throw new Error(`课时数量不匹配: 预期 108，实际 ${LESSONS.length}`);
  }
  assertUnique(
    LESSONS.map((l) => l.id),
    'lesson.id',
  );
  assertUnique(
    LESSONS.map((l) => l.concept),
    'lesson.concept',
  );

  const conceptMap = new Map(CONCEPTS.map((c) => [c.id, c]));
  for (const [idx, lesson] of LESSONS.entries()) {
    LessonSummarySchema.parse(lesson);
    if (lesson.order !== idx + 1) {
      throw new Error(`课时 ${lesson.id} order 必须为 ${idx + 1}，实际为 ${lesson.order}`);
    }
    const concept = conceptMap.get(lesson.concept);
    if (!concept || concept.stage !== lesson.stage) {
      throw new Error(`课时 ${lesson.id} 与概念 ${lesson.concept} 所属阶段不一致`);
    }
  }

  for (const concept of CONCEPTS) {
    ConceptSchema.parse(concept);
  }
  assertDagAcyclic(CONCEPTS);

  CapstoneProjectSchema.parse(CAPSTONE);
  const lessonIds = new Set(LESSONS.map((l) => l.id));
  if (CAPSTONE.milestones.length !== 8) {
    throw new Error(`毕业项目里程碑必须为 8 个，实际 ${CAPSTONE.milestones.length}`);
  }
  for (const m of CAPSTONE.milestones) {
    if (!m.localScaffoldNote) {
      throw new Error(`里程碑 ${m.id} 缺少 localScaffoldNote`);
    }
    for (const lid of m.lessons) {
      if (!lessonIds.has(lid)) {
        throw new Error(`里程碑 ${m.id} 引用了不存在的课程: ${lid}`);
      }
    }
  }

  const lessonStageMap = new Map(LESSONS.map((l) => [l.id, l.stage]));
  if (STAGE_PLACEMENTS.length !== STAGES.length) {
    throw new Error(
      `阶段摸底配置数量不匹配: 预期 ${STAGES.length}，实际 ${STAGE_PLACEMENTS.length}`,
    );
  }
  assertUnique(
    STAGE_PLACEMENTS.map((p) => p.stage),
    'placement.stage',
  );
  const allQuestionIds: string[] = [];
  for (const placement of STAGE_PLACEMENTS) {
    const parsed = StagePlacementSchema.parse(placement);
    if (parsed.passThreshold > parsed.questions.length) {
      throw new Error(`阶段 ${parsed.stage} 的 passThreshold 大于题目数`);
    }
    for (const q of parsed.questions) {
      allQuestionIds.push(q.id);
      assertUnique(
        q.options.map((o) => o.id),
        `placement.${q.id}.option.id`,
      );
      if (!q.options.some((o) => o.id === q.answer)) {
        throw new Error(`摸底题 ${q.id} 的 answer(${q.answer}) 不在选项中`);
      }
      for (const lid of q.coversLessons) {
        const lStage = lessonStageMap.get(lid);
        if (!lStage) {
          throw new Error(`摸底题 ${q.id} 引用了不存在的课程: ${lid}`);
        }
        if (lStage !== parsed.stage) {
          throw new Error(`摸底题 ${q.id} 覆盖了跨阶段课程 ${lid} (${lStage})`);
        }
      }
    }
  }
  assertUnique(allQuestionIds, 'placement.question.id');

  console.log(
    `Blueprint 校验通过：${STAGES.length} 个阶段，${LESSONS.length} 节课时，${CONCEPTS.length} 个无环概念，${SOURCES.length} 条参考源，${CAPSTONE.milestones.length} 个毕业里程碑，${allQuestionIds.length} 道摸底诊断题。`,
  );
}

main();
