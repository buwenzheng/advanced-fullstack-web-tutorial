import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { EditorView } from '@codemirror/view';
import { Suspense } from 'react';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { routes } from '../app/router.js';
import { EvidenceForm } from '../app/learn/EvidenceForm.js';
import { LessonRoom } from '../app/learn/LessonRoom.js';
import { DiffReviewLab } from '../app/learn/activities/DiffReviewLab.js';
import { IncidentLab } from '../app/learn/activities/IncidentLab.js';
import { OptionQuestion } from '../app/learn/activities/OptionQuestion.js';
import { Recall } from '../app/learn/activities/Recall.js';
import { SqlExercise } from '../app/learn/activities/SqlExercise.js';
import * as pythonIndex from '../engine/python/index.js';
import * as runnerIndex from '../engine/runner/index.js';
import { executeSuite } from '../engine/runner/core.js';
import { CodeExercise } from '../app/learn/activities/CodeExercise.js';
import { SimulatorLab } from '../app/learn/simulators/SimulatorLab.js';
import { getLesson } from '../course/blueprint.js';
import { resetPreferredLangForTest } from '../learning/lang-pref.js';
import { learningStore } from '../learning/learning-store.js';
import sqlLesson from '../course/lessons/data-sql/sql-join-groupby.js';
import diffLesson from '../course/lessons/ai-coding/ai-diff-review.js';
import eventLoopLesson from '../course/lessons/fullstack-ops/event-loop-node.js';
import logsLesson from '../course/lessons/fullstack-ops/logs-metrics-errors.js';
import ragLesson from '../course/lessons/llm-engineering/llm-rag-eval-safety.js';

async function setEditorValue(label: string, value: string) {
  const el = await screen.findByLabelText(label);
  if (el instanceof HTMLTextAreaElement) {
    fireEvent.change(el, { target: { value } });
    return;
  }
  const view = EditorView.findFromDOM(el);
  if (!view) throw new Error(`Missing CodeMirror EditorView for ${label}`);
  act(() => {
    view.dispatch({ changes: { from: 0, to: view.state.doc.length, insert: value } });
  });
}

function renderRoute(initialEntry: string) {
  const router = createMemoryRouter(routes, { initialEntries: [initialEntry] });
  return render(
    <Suspense fallback={<div>loading</div>}>
      <RouterProvider router={router} />
    </Suspense>,
  );
}

beforeEach(async () => {
  localStorage.clear();
  learningStore.reset();
  resetPreferredLangForTest();
  await import('../app/learn/CodeEditor.js');
});

afterEach(() => {
  cleanup();
});

describe('app routes and UI integration', () => {
  it('renders Home, Domain, Method, Project, Review, Report, and 404 routes', async () => {
    for (const [path, heading] of [
      ['/', '把黑盒拆给新手看'],
      ['/domain/backend-basics', '一、后端到底是什么'],
      ['/method', '为什么这样设计'],
      ['/project', '贯穿毕业项目'],
      ['/review', '今日复习'],
      ['/report', '学习报告'],
      ['/unknown-route', '没有找到这个页面'],
    ] as const) {
      renderRoute(path);
      expect(await screen.findByRole('heading', { level: 1 })).toHaveTextContent(heading);
      cleanup();
    }
  });

  it('supports search box keyboard navigation', () => {
    renderRoute('/');
    const search = screen.getByLabelText('搜索课程');
    fireEvent.focus(search);
    fireEvent.change(search, { target: { value: '事件循环' } });
    expect(screen.getByRole('listbox')).toBeVisible();
    fireEvent.keyDown(search, { key: 'ArrowDown' });
    fireEvent.keyDown(search, { key: 'Escape' });
    expect(search).toHaveAttribute('aria-expanded', 'false');
  });

  it('renders and drives all 10 interactive simulators', () => {
    const kinds = [
      'http-anatomy',
      'http-cors',
      'dsa-visualizer',
      'query-plan',
      'redis-cache',
      'tx-concurrency',
      'event-loop',
      'ui-state-machine',
      'arch-scale',
      'rag-pipeline',
    ] as const;
    for (const sim of kinds) {
      const record = vi.fn();
      const announce = vi.fn();
      render(
        <SimulatorLab
          activity={{
            id: `sim-${sim}`,
            kind: 'simulator',
            simulator: sim,
            title: sim,
            prompt: 'p',
            explorationGoal: 'g',
          }}
          status={{ done: false, attempts: [] }}
          lessonId="test"
          record={record}
          announce={announce}
          review={vi.fn()}
        />,
      );
      const completeBtn = screen.getByRole('button', {
        name: /请先点一点上方模拟器体验一下|我看懂过程了，继续下一步/,
      });
      if (sim === 'event-loop' || sim === 'tx-concurrency') {
        fireEvent.click(screen.getByRole('button', { name: /下一步|推进并发时间线/ }));
      } else if (
        sim === 'http-anatomy' ||
        sim === 'http-cors' ||
        sim === 'query-plan' ||
        sim === 'arch-scale'
      ) {
        fireEvent.change(screen.getAllByRole('combobox')[0]!, {
          target: {
            value:
              sim === 'http-anatomy'
                ? 'create'
                : sim === 'http-cors'
                  ? 'same'
                  : sim === 'arch-scale'
                    ? 'normal'
                    : 'prefix-skip',
          },
        });
      } else if (sim === 'dsa-visualizer') {
        fireEvent.click(screen.getByRole('button', { name: /二分查找/ }));
        fireEvent.click(screen.getByRole('button', { name: '下一步' }));
        fireEvent.click(screen.getByRole('button', { name: '重置' }));
      } else if (sim === 'redis-cache') {
        fireEvent.click(screen.getByRole('button', { name: /命中缓存/ }));
      } else if (sim === 'ui-state-machine') {
        fireEvent.click(screen.getByRole('button', { name: /发慢请求/ }));
      } else {
        fireEvent.click(screen.getByRole('button', { name: /案例 2/ }));
      }
      expect(completeBtn).toBeEnabled();
      fireEvent.click(completeBtn);
      expect(record).toHaveBeenCalledWith({ outcome: 'correct', response: 'explored' });
      cleanup();
    }
  });

  it('exercises OptionQuestion, IncidentLab, DiffReviewLab, SqlExercise, CodeExercise, Recall, and EvidenceForm', async () => {
    const predict = eventLoopLesson.activities[0]!;
    if (predict.kind !== 'predict') throw new Error('missing predict');
    const predRecord = vi.fn();
    render(
      <OptionQuestion
        activity={predict}
        status={{ done: false, attempts: [] }}
        lessonId="event-loop-node"
        record={predRecord}
        announce={vi.fn()}
        review={vi.fn()}
      />,
    );
    fireEvent.click(screen.getByLabelText(/1 → 4 → 3 → 2/));
    fireEvent.click(screen.getByRole('button', { name: '提交预测' }));
    expect(predRecord).toHaveBeenCalledWith(
      expect.objectContaining({ outcome: 'correct', confidence: 3 }),
    );
    cleanup();

    const incident = logsLesson.activities.find((a) => a.kind === 'incident')!;
    if (incident.kind !== 'incident') throw new Error('missing incident');
    const incRecord = vi.fn();
    render(
      <IncidentLab
        activity={incident}
        status={{ done: false, attempts: [] }}
        lessonId="logs-metrics-errors"
        record={incRecord}
        announce={vi.fn()}
        review={vi.fn()}
      />,
    );
    fireEvent.click(screen.getByLabelText(/既缺 requestId 和耗时归因/));
    fireEvent.click(screen.getByRole('button', { name: '提交根因诊断' }));
    expect(incRecord).toHaveBeenCalledWith({
      outcome: 'correct',
      response: 'missing-trace-and-pii',
    });
    cleanup();

    const diff = diffLesson.activities.find((a) => a.kind === 'diff')!;
    if (diff.kind !== 'diff') throw new Error('missing diff');
    const diffRecord = vi.fn();
    render(
      <DiffReviewLab
        activity={diff}
        status={{ done: false, attempts: [] }}
        lessonId="ai-diff-review"
        record={diffRecord}
        announce={vi.fn()}
        review={vi.fn()}
      />,
    );
    fireEvent.click(screen.getAllByRole('radio')[0]!);
    fireEvent.click(screen.getByRole('button', { name: '指出有缺陷的变更块' }));
    expect(diffRecord).toHaveBeenCalledWith({
      outcome: 'correct',
      response: 'hunk-shared-module-state',
    });
    cleanup();

    const sql = sqlLesson.activities.find((a) => a.kind === 'sql')!;
    if (sql.kind !== 'sql') throw new Error('missing sql');
    const sqlRecord = vi.fn();
    render(
      <SqlExercise
        activity={sql}
        status={{ done: false, attempts: [] }}
        lessonId="sql-join-groupby"
        record={sqlRecord}
        announce={vi.fn()}
        review={vi.fn()}
      />,
    );
    await setEditorValue('SQL 编辑器', sql.solution);
    fireEvent.click(screen.getByRole('button', { name: '运行 SQL 验证' }));
    await vi.waitFor(() =>
      expect(sqlRecord).toHaveBeenCalledWith(expect.objectContaining({ outcome: 'correct' })),
    );
    cleanup();

    const ragCode = ragLesson.activities.find((a) => a.kind === 'code')!;
    if (ragCode.kind !== 'code') throw new Error('missing code');
    render(
      <CodeExercise
        activity={ragCode}
        status={{ done: false, attempts: [] }}
        lessonId="llm-rag-eval-safety"
        record={vi.fn()}
        announce={vi.fn()}
        review={vi.fn()}
      />,
    );
    expect(screen.getByText('solution.py')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('tab', { name: /JavaScript/ }));
    expect(screen.getByText('solution.js')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('tab', { name: /Python/ }));
    expect(screen.getByText('solution.py')).toBeInTheDocument();
    cleanup();

    const recall = eventLoopLesson.activities.find((a) => a.kind === 'recall')!;
    if (recall.kind !== 'recall') throw new Error('missing recall');
    const revSpy = vi.fn();
    render(
      <Recall
        activity={recall}
        status={{ done: false, attempts: [] }}
        lessonId="event-loop-node"
        record={vi.fn()}
        announce={vi.fn()}
        review={revSpy}
      />,
    );
    fireEvent.change(screen.getByLabelText('你的回忆'), {
      target: { value: '调用栈清空后排干微任务再取宏任务' },
    });
    fireEvent.click(screen.getByRole('button', { name: '写完了，对照要点' }));
    fireEvent.click(screen.getByLabelText('基本完整'));
    fireEvent.click(screen.getByRole('button', { name: '记录回忆' }));
    expect(revSpy).toHaveBeenCalledWith(3, 3);
    cleanup();

    render(
      <EvidenceForm kind="lesson" targetId="event-loop-node" task="task" checklist={['c1']} />,
    );
    fireEvent.change(screen.getByLabelText(/记录：/), { target: { value: '已修复并测试' } });
    fireEvent.click(screen.getByRole('button', { name: '保存证据' }));
    expect(learningStore.get().evidence).toHaveLength(1);
    act(() => {
      learningStore.reset();
    });
    expect(screen.getByLabelText(/记录：/)).toHaveValue('');
  });

  it('renders LessonRoom flow, ReviewPage cards, and populated ReportPage', async () => {
    const summary = getLesson('event-loop-node')!;
    const router = createMemoryRouter(
      [{ path: '*', element: <LessonRoom summary={summary} body={eventLoopLesson} /> }],
      { initialEntries: ['/'] },
    );
    render(<RouterProvider router={router} />);
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(summary.title);
    fireEvent.click(screen.getByLabelText(/1 → 4 → 3 → 2/));
    fireEvent.click(screen.getByRole('button', { name: '提交预测' }));
    expect(
      screen.getByRole('heading', {
        level: 2,
        name: '单柜台咖啡师：别让一个人点 100 杯手冲堵死队伍',
      }),
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: '重置本课' }));
    fireEvent.click(screen.getByRole('button', { name: '确认重置' }));
    expect(screen.getByRole('heading', { level: 2, name: '先猜一猜' })).toBeInTheDocument();
    expect(screen.getByLabelText(/1 → 4 → 3 → 2/)).not.toBeChecked();

    fireEvent.click(screen.getByLabelText(/1 → 4 → 3 → 2/));
    fireEvent.click(screen.getByRole('button', { name: '提交预测' }));
    fireEvent.click(screen.getByRole('button', { name: '读完了，开始练习' }));
    expect(screen.getByText('回看本课核心讲解')).toBeInTheDocument();
    cleanup();

    learningStore.completeLesson('event-loop-node', Date.now() - 2 * 86_400_000);
    learningStore.recordReview({
      skillId: 'ops.event-loop-node',
      quality: 3,
      source: 'lesson',
      now: Date.now() - 2 * 86_400_000,
    });
    renderRoute('/report');
    expect(await screen.findByText('四类证据')).toBeInTheDocument();
    expect(screen.getByText('预测信心校准')).toBeInTheDocument();
    cleanup();

    // Force due review card in memory
    learningStore.recordReview({
      skillId: 'ops.event-loop-node',
      quality: 0,
      source: 'review',
      now: Date.now() - 20 * 60_000,
    });
    renderRoute('/review');
    expect(await screen.findByText(/第 1\/1 题/)).toBeInTheDocument();
  });
});

it('renders LearnPage, CodeExercise JS run, UiStateMachineSim resolve, and ReportPage data actions', async () => {
  renderRoute('/learn/event-loop-node');
  expect(await screen.findByRole('heading', { level: 1 })).toHaveTextContent('事件循环');
  cleanup();

  renderRoute('/learn/missing-lesson');
  expect(await screen.findByRole('heading', { level: 1 })).toHaveTextContent('没有找到这个页面');
  cleanup();

  const code = eventLoopLesson.activities.find((a) => a.kind === 'code')!;
  if (code.kind !== 'code') throw new Error('missing code');
  const codeRec = vi.fn();
  const runSpy = vi.spyOn(runnerIndex, 'runTests').mockImplementation((c, t) => executeSuite(c, t));
  try {
    render(
      <CodeExercise
        activity={code}
        status={{
          done: false,
          attempts: [
            {
              id: '1',
              lessonId: 'event-loop-node',
              skillId: 'ops.event-loop-node',
              activityId: 'code',
              kind: 'code',
              outcome: 'incorrect',
              confidence: null,
              at: 1,
              transfer: false,
            },
          ],
        }}
        lessonId="event-loop-node"
        record={codeRec}
        announce={vi.fn()}
        review={vi.fn()}
      />,
    );
    fireEvent.click(screen.getByRole('tab', { name: /JavaScript/ }));
    fireEvent.click(screen.getByRole('button', { name: /显示提示/ }));
    fireEvent.click(screen.getByRole('button', { name: '看参考实现（建议先用完提示）' }));
    expect(screen.getByText(/参考实现（JavaScript）/)).toBeInTheDocument();
    await setEditorValue('代码编辑器', code.solution);
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: '运行测试' }));
    });
    expect(await screen.findByText(/通过：5 个元素按 batchSize=2/)).toBeInTheDocument();
    expect(codeRec).toHaveBeenCalledWith(expect.objectContaining({ outcome: 'correct' }));
  } finally {
    runSpy.mockRestore();
  }
  cleanup();

  let resolvePy!: (val: pythonIndex.PythonRunResult) => void;
  const pySpy = vi.spyOn(pythonIndex, 'runPythonTests').mockImplementation(
    () =>
      new Promise((resolve) => {
        resolvePy = resolve;
      }),
  );
  const raceRec = vi.fn();
  try {
    render(
      <CodeExercise
        activity={code}
        status={{ done: false, attempts: [] }}
        lessonId="event-loop-node"
        record={raceRec}
        announce={vi.fn()}
        review={vi.fn()}
      />,
    );
    fireEvent.click(screen.getByRole('button', { name: '运行测试' }));
    fireEvent.click(screen.getByRole('tab', { name: /JavaScript/ }));
    await act(async () => {
      resolvePy({ ok: true, results: [{ name: 'stale-py', ok: true }], logs: [] });
    });
    expect(screen.queryByText(/stale-py/)).not.toBeInTheDocument();
    expect(raceRec).not.toHaveBeenCalled();
  } finally {
    pySpy.mockRestore();
  }
  cleanup();

  render(
    <SimulatorLab
      activity={{
        id: 'sim-ui',
        kind: 'simulator',
        simulator: 'ui-state-machine',
        title: 'ui',
        prompt: 'p',
        explorationGoal: 'g',
      }}
      status={{ done: false, attempts: [] }}
      lessonId="ui-bff-race"
      record={vi.fn()}
      announce={vi.fn()}
      review={vi.fn()}
    />,
  );
  fireEvent.click(screen.getByRole('button', { name: /发慢请求/ }));
  fireEvent.click(screen.getByRole('button', { name: /发快请求/ }));
  fireEvent.click(screen.getByRole('button', { name: /#2 \(react\) 返回/ }));
  fireEvent.click(screen.getByRole('button', { name: /#1 \(re\) 返回/ }));
  expect(screen.getByText(/缺陷复现/)).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: /开启 reqId \+ Abort 防护/ }));
  cleanup();

  renderRoute('/report');
  const resetBtn = await screen.findByRole('button', { name: '清空全部记录' });
  fireEvent.click(resetBtn);
  fireEvent.click(screen.getByRole('button', { name: '确认清空全部' }));
  expect(screen.getByText('已清空全部学习记录和草稿。')).toBeInTheDocument();
  cleanup();

  // ReviewPage offers a next-round button when more than 8 cards are due
  const lessonsMod = await import('../course/blueprint.js');
  const past = Date.now() - 2 * 86_400_000;
  for (const lesson of lessonsMod.LESSONS.slice(0, 9)) {
    learningStore.completeLesson(lesson.id, past);
    learningStore.recordReview({
      skillId: lesson.concept,
      quality: 0,
      source: 'lesson',
      now: past,
    });
  }
  renderRoute('/review');
  expect(await screen.findByText(/第 1\/8 题/)).toBeInTheDocument();
  for (let i = 0; i < 8; i += 1) {
    fireEvent.click(screen.getAllByRole('radio')[0]!);
    fireEvent.click(screen.getByRole('button', { name: '提交' }));
    fireEvent.click(screen.getByRole('button', { name: '轻松且能举出反例' }));
  }
  const nextRoundBtn = await screen.findByRole('button', { name: /继续下一轮复习（剩余 1 个）/ });
  fireEvent.click(nextRoundBtn);
  expect(await screen.findByText(/第 1\/1 题/)).toBeInTheDocument();
});
