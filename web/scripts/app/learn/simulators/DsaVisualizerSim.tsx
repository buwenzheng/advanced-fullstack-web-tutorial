import { useState } from 'react';

type Mode = 'hash-vs-linear' | 'binary-search' | 'sliding-window' | 'lru-cache';

type DsaFrame = {
  stateView: string;
  opsCount: string;
  summary: string;
};

type ModeConfig = {
  label: string;
  metric: string;
  frames: DsaFrame[];
};

const MODES: Record<Mode, ModeConfig> = {
  'hash-vs-linear': {
    label: '1. 线性找 O(n) vs 哈希 O(1)',
    metric: '耗时差距：约 5,000 倍',
    frames: [
      {
        stateView: '目标 IP: 10.0.88.9 | 线性扫描 idx=0..4999 vs Hash 桶定位',
        opsCount: '线性已扫 1 次 / Hash 1 次',
        summary:
          '列表只能从第 0 号元素挨个往下翻；哈希表直接算出 bucket = hash("10.0.88.9") % 16384。',
      },
      {
        stateView: '线性继续走到 idx=4,821（仍未停） | Hash 已在前 1 步拿到结果',
        opsCount: '线性已扫 4,822 次 / Hash 已完成',
        summary: '每请求查一次 1 万行列表，QPS 高起来 CPU 就会被“循环内部顺手 in/includes”拖死！',
      },
      {
        stateView: '终于在末尾 idx=9,412 命中 | Hash 全程恒定 O(1)',
        opsCount: '线性共 9,413 次 / Hash 仅 1 次',
        summary: '工程铁律：频繁做“在不在 / 根据 key 查对象”时，先把列表转成 dict / Set！',
      },
    ],
  },
  'binary-search': {
    label: '2. 二分查找（16 行日志对半砍）',
    metric: '100 万行最多 20 步',
    frames: [
      {
        stateView: '[10, 14, 18, (22), 27, 31, 38, 45]  lo=0, hi=7, mid=3(22)',
        opsCount: '第 1 刀：22 < 目标 31',
        summary:
          '既然整个列表有序且 mid=22 偏小，左边 [10,14,18,22] 整段彻底丢掉，lo 跳到 mid+1=4！',
      },
      {
        stateView: '[27, (31), 38, 45]  lo=4, hi=7, mid=5(31)',
        opsCount: '第 2 刀：31 == 目标 31（命中！）',
        summary: '仅仅砍了 2 刀就锁定 31！哪怕有 100 万行有序日志，对半砍最多也只需 20 步。',
      },
    ],
  },
  'sliding-window': {
    label: '3. 滑动窗口限流 / 连续区间',
    metric: '均摊 O(1) 实时限流',
    frames: [
      {
        stateView: '时间窗口 (t-60s, t]: [12s, 45s, 68s] （当前 3 次，上限 3 次）',
        opsCount: 'now=68s，窗口内 3 次',
        summary: '每个用户维护一个时间单调递增队列，每次不扫历史全表，只看队头是否过期。',
      },
      {
        stateView: '新请求 t=75s 到达，临界线 75-60=15s → 踢出过期队头 12s',
        opsCount: 'popleft 踢出 1 个过期元素',
        summary:
          '12s <= 15s 已经过了一分钟，从左边直接弹出丢弃；每个时间戳最多进队 1 次、出队 1 次。',
      },
      {
        stateView: '新窗口 [45s, 68s, 75s]（长度仍为 3 <= 上限）→ 放行 200 OK',
        opsCount: 'len=3，均摊 O(1) 放行',
        summary: '不用每次重写统计窗口，单调队列头部剔除 + 尾部追加就是限流器与连续子数组的核心！',
      },
    ],
  },
  'lru-cache': {
    label: '4. LRU 缓存淘汰（哈希 + 双向链表）',
    metric: '读写全 O(1) 不挪动其他元素',
    frames: [
      {
        stateView: '容量 3：依次 put(A), put(B), put(C) → 链表头[C → B → A]尾',
        opsCount: '缓存已满（3/3）',
        summary: '最新访问的放在链表头，最久没人碰的自然沉到链表尾；哈希表直接指向对应节点。',
      },
      {
        stateView: '执行 get(A) 命中！通过哈希 O(1) 找到 A 并摘到表头 → [A → C → B]',
        opsCount: 'get(A) 命中并提前',
        summary: '因为刚才翻了手册 A，它变成“最近用过”，最冷门即将被淘汰的节点变成表尾的 B！',
      },
      {
        stateView: '执行 put(D)：容量已满，直接摘掉表尾最旧的 B → 新缓存 [D → A → C]',
        opsCount: '淘汰 B，写入 D（O(1)）',
        summary: '无论缓存存了 1 万条还是 100 万条，读取提权和淘汰最旧元素都不需要移动其余节点。',
      },
    ],
  },
};

export function DsaVisualizerSim({ onExplore }: { onExplore: () => void }) {
  const [mode, setMode] = useState<Mode>('hash-vs-linear');
  const [step, setStep] = useState(0);
  const current = MODES[mode];
  const frame = current.frames[step] ?? current.frames[0]!;
  const isLast = step >= current.frames.length - 1;

  const advance = (nextStep: number) => {
    setStep(nextStep);
    onExplore();
  };

  return (
    <div className="sim-box">
      <div className="sim-controls">
        {(Object.keys(MODES) as Mode[]).map((key) => (
          <button
            key={key}
            type="button"
            className={`btn btn--sm ${mode === key ? 'btn--primary' : 'btn--ghost'}`}
            onClick={() => {
              setMode(key);
              advance(0);
            }}
          >
            {MODES[key].label}
          </button>
        ))}
        <button
          type="button"
          className="btn btn--primary btn--sm"
          disabled={isLast}
          onClick={() => advance(Math.min(current.frames.length - 1, step + 1))}
        >
          下一步
        </button>
        <button
          type="button"
          className="btn btn--ghost btn--sm"
          disabled={step === 0}
          onClick={() => advance(0)}
        >
          重置
        </button>
      </div>

      <div className="incident-metrics">
        <div className="incident-metric is-ok">
          <span>当前推演视图</span>
          <strong>
            {current.label}（第 {step + 1}/{current.frames.length} 步）
          </strong>
        </div>
        <div className="incident-metric is-ok">
          <span>本步成本</span>
          <strong>{frame.opsCount}</strong>
        </div>
        <div className="incident-metric is-ok">
          <span>工程性能指标</span>
          <strong>{current.metric}</strong>
        </div>
      </div>

      <div className="sim-console">
        <div>
          <strong>容器状态：</strong>
          <code>{frame.stateView}</code>
        </div>
        <div>
          <strong>白话直觉：</strong>
          {frame.summary}
        </div>
      </div>
    </div>
  );
}
