import type { LessonBody } from '@fullstack-lab/shared';

const lesson: LessonBody = {
  id: 'zero-downtime-rollback',
  scenario:
    '发布时直接停掉旧进程再启动新版本，用户看到几分钟 502。新版本错误率升高后，团队只能重新构建旧代码，回滚超过 20 分钟。数据库迁移还删了旧列，旧版本已经无法启动。',
  objectives: [
    {
      text: '用健康检查、滚动或金丝雀发布降低停机，并在指标异常时快速回到仍兼容的旧制品',
      evidence: '根据探针状态和错误率决定继续放量还是回滚',
    },
  ],
  activities: [
    {
      id: 'predict-stop-start',
      kind: 'predict',
      title: '先猜一猜：先停旧再启新为什么会中断？',
      prompt: '单实例部署，发布脚本先 kill 旧进程，再拉起新版本。',
      options: [
        {
          id: 'opt-gap',
          label: '新旧切换之间没有健康实例接流量，请求会失败',
          feedback: '对。零停机需要始终有可服务实例。',
        },
        {
          id: 'opt-lb-wait',
          label: '负载均衡会自动缓存所有请求直到新版本起来',
          feedback: '没有这种默认能力。',
        },
      ],
      answer: 'opt-gap',
    },
    {
      id: 'explain-rollback',
      kind: 'explain',
      title: '机制拆解：探针、放量与可回滚迁移',
      blocks: [
        {
          type: 'text',
          text: '就绪探针决定实例何时接流量，存活探针决定何时重启。滚动发布逐个替换实例；蓝绿保留两套环境切换；金丝雀先让少量流量打到新版本。回滚的前提是旧制品还在，且数据库变更向前兼容。先加列、后切读、最后再删旧列，才能在三分钟内退回旧版本。',
        },
        {
          type: 'compare',
          left: {
            title: '可回滚发布',
            items: ['新旧版本短暂共存', '错误率异常立即停放量', '迁移保持向后兼容'],
          },
          right: {
            title: '难回滚发布',
            items: ['先停旧再启新', '删列后再发版', '回滚还要重新构建'],
          },
        },
        {
          type: 'callout',
          tone: 'boundary',
          text: '反模式边界：健康检查不能只探端口通不通。迁移不可逆时，回滚应用也救不了数据层。',
        },
      ],
    },
    {
      id: 'incident-canary',
      kind: 'incident',
      title: '排障：金丝雀错误率升高',
      prompt: '新版本只承接 5% 流量，判断下一步。',
      service: 'checkout-canary',
      metrics: [
        { label: '金丝雀错误率', value: '12%', tone: 'error' },
        { label: '稳定版错误率', value: '0.4%', tone: 'ok' },
        { label: '就绪实例', value: '1/1', tone: 'ok' },
      ],
      logs: [
        { time: '18:01:00', level: 'INFO', message: 'canary weight=5%' },
        {
          time: '18:03:12',
          level: 'ERROR',
          message: 'canary checkout 500 missing column discount',
        },
        { time: '18:03:40', level: 'WARN', message: 'error budget burn high' },
      ],
      options: [
        {
          id: 'opt-stop-rollback',
          label: '立刻把流量切回稳定版，停止继续放量，并核对迁移兼容性',
          feedback: '对。金丝雀的意义就是让问题停在小流量。',
        },
        {
          id: 'opt-full-rollout',
          label: '继续放到 100%，好收集更多错误样本',
          feedback: '这会把局部故障放大成全站故障。',
        },
      ],
      answer: 'opt-stop-rollback',
    },
    {
      id: 'code-release-gate',
      kind: 'code',
      title: '动手：就绪与回滚判断',
      prompt:
        '实现 `can_take_traffic(ready, live)` / `canTakeTraffic`：两者都为 True 才接流量。实现 `should_rollback(canary_error, stable_error)` / `shouldRollback`：当 canary_error > 0.02 且 canary_error > stable_error * 3 时返回 True。',
      hints: ['未就绪不能接流量。', '同时看绝对错误率和相对恶化。'],
      python: {
        starter: `def can_take_traffic(ready, live):
    return True


def should_rollback(canary_error, stable_error):
    return False
`,
        tests: `assert can_take_traffic(True, True) is True
assert can_take_traffic(False, True) is False
assert should_rollback(0.12, 0.004) is True
assert should_rollback(0.01, 0.004) is False
assert should_rollback(0.03, 0.02) is False
`,
        solution: `def can_take_traffic(ready, live):
    return bool(ready and live)


def should_rollback(canary_error, stable_error):
    return canary_error > 0.02 and canary_error > stable_error * 3
`,
      },
      js: {
        starter: `function canTakeTraffic(ready, live) {
  return true;
}

function shouldRollback(canaryError, stableError) {
  return false;
}
`,
        tests: `if (canTakeTraffic(true, true) !== true) throw new Error('ready');
if (canTakeTraffic(false, true) !== false) throw new Error('not ready');
if (shouldRollback(0.12, 0.004) !== true) throw new Error('rollback');
if (shouldRollback(0.01, 0.004) !== false) throw new Error('small');
if (shouldRollback(0.03, 0.02) !== false) throw new Error('ratio');
`,
        solution: `function canTakeTraffic(ready, live) {
  return Boolean(ready && live);
}

function shouldRollback(canaryError, stableError) {
  return canaryError > 0.02 && canaryError > stableError * 3;
}
`,
      },
    },
    {
      id: 'recall-rollback',
      kind: 'recall',
      title: '遮蔽回忆：为什么删列会让回滚失败？',
      prompt: '合上讲解后回答：',
      checklist: ['就绪探针和存活探针差别', '金丝雀发现异常后为什么不能继续放量'],
    },
    {
      id: 'transfer-blue-green',
      kind: 'transfer',
      title: '迁移：蓝绿切换后发现问题',
      scenario: '流量已全部切到绿环境。5 分钟后错误率升高，蓝环境仍保留着上一版本。',
      prompt: '最快的回滚是？',
      options: [
        {
          id: 'opt-switch-blue',
          label: '把流量切回仍健康的蓝环境，并确认数据库仍兼容旧版本',
          feedback: '对。蓝绿的价值就是保留可切换的旧环境。',
        },
        {
          id: 'opt-rebuild-old',
          label: '删掉蓝环境，再从旧提交重新构建',
          feedback: '这会把回滚拖成一次新的发布。',
        },
      ],
      answer: 'opt-switch-blue',
    },
  ],
  review: {
    prompt: '复习零停机与回滚：',
    checklist: ['始终有健康实例', '迁移可逆或兼容'],
    questions: [
      {
        id: 'q-readiness',
        prompt: '实例进程已启动但就绪探针失败，负载均衡应怎样？',
        options: [
          {
            id: 'a-no-traffic',
            label: '先不把业务流量打进去，直到就绪检查通过',
            feedback: '正确。',
          },
          {
            id: 'a-send-anyway',
            label: '只要进程在，就应立刻接收全部流量',
            feedback: '未就绪实例会制造发布期错误。',
          },
        ],
        answer: 'a-no-traffic',
      },
    ],
  },
  evidence: {
    task: '完成金丝雀故障判断，并跑通就绪与回滚测试。',
    checklist: ['错误率异常时回滚', '未就绪实例不接流量'],
  },
  sources: ['system-design-primer', 'docker-docs'],
  updatedAt: '2026-12-17',
};

export default lesson;
