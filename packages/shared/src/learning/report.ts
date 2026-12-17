import type { LessonSummary, Milestone, Stage } from '../schema/course';
import type {
  AdrRecord,
  AttemptSummaryRecord,
  LessonProgressRecord,
  NoteRecord,
  SkillProgressRecord,
} from '../schema/learning';
import { isLessonDone } from './lesson-progress';
import { isDue } from './review-scheduler';

const DELAY_MS = 20 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;
const JUDGED_KINDS = new Set(['incident', 'diff', 'audit', 'code', 'sql', 'transfer']);

export interface Ratio {
  success: number;
  total: number;
}

export interface CalibrationStats {
  predictedTotal: number;
  highConfidenceWrong: number;
  lowConfidenceRight: number;
}

export interface JudgmentMetrics {
  audit: Ratio;
  diff: Ratio;
  security: Ratio;
}

export interface StageProgressSummary {
  stage: Stage;
  total: number;
  completed: number;
  placedOut: number;
}

export interface SkillReportRow {
  lesson: LessonSummary;
  completedAt: number | null;
  placedOutAt: number | null;
  firstTry: Ratio;
  delayedRecall: Ratio;
  lapses: number;
  transfers: number;
  hasNote: boolean;
  dueAt: number | null;
}

export interface CourseReport {
  totals: {
    totalLessons: number;
    started: number;
    completed: number;
    placedOut: number;
    due: number;
    overdue: number;
    transfers: number;
    notesCount: number;
    adrsCompleted: number;
    totalMilestones: number;
  };
  firstTry: Ratio;
  delayedRecall: Ratio;
  calibration: CalibrationStats;
  judgment: JudgmentMetrics;
  qualityCounts: [number, number, number, number, number];
  stages: StageProgressSummary[];
  skills: SkillReportRow[];
}

function addRatio(a: Ratio, b: Ratio): Ratio {
  return { success: a.success + b.success, total: a.total + b.total };
}

function firstAttemptRatio(attempts: AttemptSummaryRecord[]): Ratio {
  const seen = new Set<string>();
  const ratio: Ratio = { success: 0, total: 0 };
  const sorted = [...attempts].sort((a, b) => a.createdAt - b.createdAt);
  for (const attempt of sorted) {
    if (!JUDGED_KINDS.has(attempt.kind)) continue;
    const key = `${attempt.lessonId}/${attempt.activityId}`;
    if (seen.has(key)) continue;
    seen.add(key);
    ratio.total += 1;
    if (attempt.outcome === 'correct') ratio.success += 1;
  }
  return ratio;
}

function firstAttemptByPredicate(
  attempts: AttemptSummaryRecord[],
  predicate: (attempt: AttemptSummaryRecord) => boolean,
): Ratio {
  const seen = new Set<string>();
  const ratio: Ratio = { success: 0, total: 0 };
  const sorted = [...attempts].sort((a, b) => a.createdAt - b.createdAt);
  for (const attempt of sorted) {
    if (!predicate(attempt)) continue;
    const key = `${attempt.lessonId}/${attempt.activityId}`;
    if (seen.has(key)) continue;
    seen.add(key);
    ratio.total += 1;
    if (attempt.outcome === 'correct') ratio.success += 1;
  }
  return ratio;
}

function computeCalibration(attempts: AttemptSummaryRecord[]): CalibrationStats {
  const seen = new Set<string>();
  const stats: CalibrationStats = {
    predictedTotal: 0,
    highConfidenceWrong: 0,
    lowConfidenceRight: 0,
  };
  const sorted = [...attempts].sort((a, b) => a.createdAt - b.createdAt);
  for (const attempt of sorted) {
    if (attempt.kind !== 'predict') continue;
    const key = `${attempt.lessonId}/${attempt.activityId}`;
    if (seen.has(key)) continue;
    seen.add(key);
    stats.predictedTotal += 1;
    const conf = attempt.confidence ?? 3;
    if (conf >= 4 && attempt.outcome !== 'correct') stats.highConfidenceWrong += 1;
    if (conf <= 2 && attempt.outcome === 'correct') stats.lowConfidenceRight += 1;
  }
  return stats;
}

export function buildCourseReport(input: {
  stages: Stage[];
  lessons: LessonSummary[];
  milestones: Milestone[];
  progress: LessonProgressRecord[];
  skills: SkillProgressRecord[];
  attempts: AttemptSummaryRecord[];
  notes: NoteRecord[];
  adrs: AdrRecord[];
  now: number;
}): CourseReport {
  const progressMap = new Map(input.progress.map((p) => [p.lessonId, p]));
  const skillMap = new Map(input.skills.map((s) => [s.skillId, s]));
  const noteSet = new Set(
    input.notes
      .filter((n) => n.targetType === 'lesson' && (n.markdown.trim() || n.snapshots.length > 0))
      .map((n) => n.targetId),
  );
  const securityLessonIds = new Set(
    input.lessons.filter((l) => l.isSecurityFocus).map((l) => l.id),
  );

  const qualityCounts: [number, number, number, number, number] = [0, 0, 0, 0, 0];
  for (const skill of input.skills) {
    if (skill.lastQuality !== null) {
      qualityCounts[skill.lastQuality] += 1;
    }
  }

  const skillRows: SkillReportRow[] = [];
  let dueCount = 0;
  let overdueCount = 0;
  let transfersCount = 0;
  let firstTryTotal: Ratio = { success: 0, total: 0 };
  let delayedRecallTotal: Ratio = { success: 0, total: 0 };

  for (const lesson of input.lessons) {
    const lessonAttempts = input.attempts.filter((a) => a.lessonId === lesson.id);
    const prog = progressMap.get(lesson.id);
    if (lessonAttempts.length === 0 && !prog) continue;

    const skill = skillMap.get(lesson.concept);
    const completedAt = prog?.completedAt ?? null;
    const placedOutAt = prog?.placedOutAt ?? null;
    const doneAt = completedAt ?? placedOutAt;

    const delayed = lessonAttempts.filter(
      (a) => a.source === 'review' && doneAt !== null && a.createdAt - doneAt >= DELAY_MS,
    );

    const ft = firstAttemptRatio(lessonAttempts);
    const dr: Ratio = {
      success: delayed.filter((d) => d.outcome === 'correct').length,
      total: delayed.length,
    };

    firstTryTotal = addRatio(firstTryTotal, ft);
    delayedRecallTotal = addRatio(delayedRecallTotal, dr);
    transfersCount += skill?.transferCount ?? 0;

    if (skill && isLessonDone(prog) && isDue(skill, input.now)) {
      dueCount += 1;
      if (input.now - skill.dueAt >= DAY_MS) {
        overdueCount += 1;
      }
    }

    skillRows.push({
      lesson,
      completedAt,
      placedOutAt,
      firstTry: ft,
      delayedRecall: dr,
      lapses: skill?.lapses ?? 0,
      transfers: skill?.transferCount ?? 0,
      hasNote: noteSet.has(lesson.id),
      dueAt: skill?.dueAt ?? null,
    });
  }

  const stagesSummary: StageProgressSummary[] = input.stages.map((stage) => {
    const stageLessons = input.lessons.filter((l) => l.stage === stage.id);
    let completed = 0;
    let placedOut = 0;
    for (const l of stageLessons) {
      const p = progressMap.get(l.id);
      if (!p) continue;
      if (p.completedAt !== null) completed += 1;
      else if (p.placedOutAt !== null) placedOut += 1;
    }
    return { stage, total: stageLessons.length, completed, placedOut };
  });

  const adrsCompleted = input.adrs.filter(
    (adr) =>
      adr.chosen.trim().length > 0 &&
      adr.tradeoffRejected.trim().length > 0 &&
      adr.evolutionTrigger.trim().length > 0,
  ).length;

  return {
    totals: {
      totalLessons: input.lessons.length,
      started: input.progress.length,
      completed: input.progress.filter((p) => p.completedAt !== null).length,
      placedOut: input.progress.filter((p) => p.placedOutAt !== null).length,
      due: dueCount,
      overdue: overdueCount,
      transfers: transfersCount,
      notesCount: noteSet.size,
      adrsCompleted,
      totalMilestones: input.milestones.length,
    },
    firstTry: firstTryTotal,
    delayedRecall: delayedRecallTotal,
    calibration: computeCalibration(input.attempts),
    judgment: {
      audit: firstAttemptByPredicate(input.attempts, (a) => a.kind === 'audit'),
      diff: firstAttemptByPredicate(input.attempts, (a) => a.kind === 'diff'),
      security: firstAttemptByPredicate(
        input.attempts,
        (a) =>
          JUDGED_KINDS.has(a.kind) &&
          (Boolean(a.isSecurityRelated) || securityLessonIds.has(a.lessonId)),
      ),
    },
    qualityCounts,
    stages: stagesSummary,
    skills: skillRows,
  };
}
