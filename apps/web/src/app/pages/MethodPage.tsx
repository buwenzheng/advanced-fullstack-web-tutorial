export function MethodPage() {
  const principles = [
    ['1. Priming 预激活', '每课以“先猜一猜 + 信心打分”开场，主动暴露直觉误区。'],
    ['2. Story 故事驱动', '用真实翻车/安全事故开场，而不是冷冰冰的定义堆砌。'],
    ['3. Context 连到已知', '用前端 fetch / localStorage / 日常生活类比建立桥梁。'],
    ['4. Text + Speech 少字大白话', '先讲懂机制再贴专业术语标签。'],
    ['5. Images + Speech 图像配模型', '16 个交互机制模拟器支持常态推演与故障/攻击注入。'],
    ['6. Space 空间固定', '固定“场景 → 讲解/模拟器 → 动手台 → 回忆”心智地图。'],
    ['7. Multitasking 单任务聚焦', '一课只吃透 1 个核心机制，拒绝认知过载。'],
    ['8. Error 安全试错', '无限重试且每条错误反馈都用大白话指出直觉拐弯处。'],
    ['9. Recall 无提示提取', '遮蔽讲解后用自己的话复述，并支持一键转存 Obsidian 笔记。'],
    ['10. Interleave 交错辨别', '跨阶段打乱出题并隐藏课名，练出先判断再用哪招的能力。'],
    ['11. Stress 适度压力', '无倒计时排名，提供专题路径筛选与阶段摸底跳级。'],
    ['12. Distribution 间隔分布', '失败 10 分钟 / 1 小时重试，掌握按 1 / 3 / 7 / 14 天安排复习。'],
  ] as const;

  return (
    <div className="space-y-6">
      <section className="rounded-2xl border border-line bg-surface p-6">
        <h1 className="text-2xl font-bold text-ink">教学法与纯静态三层沙箱架构</h1>
        <p className="mt-2 text-sm leading-relaxed text-muted">
          本实验台按认知科学 12 条原则组织全部 108 节微课，并专门针对 AI
          时代强化了工程判断力、架构权衡、系统工程与全链路安全防线。
        </p>

        <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {principles.map(([title, desc]) => (
            <div key={title} className="rounded-xl border border-line bg-surface-elevated p-4">
              <div className="text-sm font-bold text-ink">{title}</div>
              <p className="mt-1 text-xs leading-relaxed text-muted">{desc}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="rounded-2xl border border-line bg-surface p-6">
        <h2 className="text-lg font-bold text-ink">三层纯静态实操边界</h2>
        <div className="mt-4 grid gap-4 md:grid-cols-3">
          <div className="rounded-xl border border-line bg-surface-elevated p-4">
            <div className="text-sm font-bold text-accent">1. 浏览器真实三沙箱</div>
            <p className="mt-1.5 text-xs leading-relaxed text-muted">
              Python 3（Pyodide Worker，按需 CDN + 离线缓存）、JavaScript（隔离 Worker）与 SQLite
              WASM（sql.js-fts5 支持外键与 FTS5 全文检索）。
            </p>
          </div>
          <div className="rounded-xl border border-line bg-surface-elevated p-4">
            <div className="text-sm font-bold text-success">2. 16 个确定性模拟器</div>
            <p className="mt-1.5 text-xs leading-relaxed text-muted">
              虚拟 CLI/Git、TLS 握手、Redis、事务锁、Web/API/LLM 攻防实验室、RAG 与 Agent
              追踪沙箱全部前端确定性模拟，免外部密钥。
            </p>
          </div>
          <div className="rounded-xl border border-line bg-surface-elevated p-4">
            <div className="text-sm font-bold text-warn">3. 毕业项目真机脚手架</div>
            <p className="mt-1.5 text-xs leading-relaxed text-muted">
              涉及 Docker、Nginx 与 CI
              扫描的真实环境任务，提供本地脚手架清单，验证后在毕业项目页记录 3 行 ADR 与结果。
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
