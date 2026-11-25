const PRINCIPLES = [
  [
    '文字与讲解（少即是多）',
    '每屏只突出一个焦点；用生活/前端比喻先破冰，再配短对比块与 3~4 步流程图，绝不堆砌学术黑话。',
    '所有模块均提供纯文字与键盘路径。',
  ],
  [
    '图像与模拟（把黑盒拆开）',
    'HTTP 解剖、CORS 预检、数据结构/算法步进、索引计划、Redis 缓存、并发事务、事件循环、UI 竞态、系统架构扩容容错与 RAG 链路共 10 个交互模拟器。',
    '只做解释机制的状态视图，不放装饰动画。',
  ],
  [
    '空间邻近（一眼看全因果）',
    '课时房间固定为“场景与目标 → 步骤条 → 当前工作台”，输入、状态与诊断邻近呈现，减少视线跳转。',
    '窄屏下步骤条收起为序号，防止横向溢出。',
  ],
  [
    '情境驱动（先见真实问题）',
    '每课从一个小白最常踩的真实故障或需求开始，先说“为什么会有它”和适用边界，再展开底层做法。',
    '场景为典型工程案例，不绑定特定厂商产品。',
  ],
  [
    '单任务聚焦（降低认知负荷）',
    '一屏只要求完成一项操作；讲解可折叠回看；提示逐条解锁，参考实现尝试后再显示。',
    '避免同时要求看大段文档与写代码。',
  ],
  [
    '交错训练（防止死记硬背）',
    '复习队列自动混合不同阶段的到期概念，答题前隐藏课时标题，训练真实场景下“识别该用哪招”的能力。',
    '新课内按由浅入深顺序学习，交错仅用于复习。',
  ],
  [
    '错误诊断与校准（暴露误区）',
    '预测阶段先记录答案和信心（1–5），打破“我以为我懂了”；每个错误选项指向具体机理误区。',
    '预测答错不扣分，只用来校准自信偏差。',
  ],
  [
    '主动回忆（遮蔽提取才扎实）',
    '每课包含遮蔽前文的书面回忆，写出后再核对白话自查要点并评定回忆质量。',
    '自评只用来调整复习间隔，不伪装成客观分。',
  ],
  [
    '预激活（先猜再揭晓）',
    '每课第一步强制“先猜一猜”，先把已有直觉调用出来，大脑才会更想看后面的揭秘。',
    '不预先剧透答案。',
  ],
  [
    '真实排障故事（留下具体画面）',
    '用指标卡片、服务日志、SQL 计划与 PR Diff Hunk 让抽象后端问题长出可感知的现场细节。',
    '故事服务于定位能力，控制篇幅。',
  ],
  [
    '适度压力（零基础不怕试错）',
    '无强制倒计时与羞辱性排行榜；所有练习可在本地浏览器无限次安全试错并保存草稿。',
    '需要限时模拟时可自行计时。',
  ],
  [
    '间隔分布（时间拉长才记得牢）',
    '按 10 分钟 / 1 小时（失败重试）和 1、3、7、14 天规则安排复习，报告分离四类独立证据。',
    '明确为可解释固定规则，不宣称精确预测大脑曲线。',
  ],
] as const;

export default function MethodPage() {
  return (
    <article className="page">
      <header className="lesson-head">
        <div className="lesson-head__meta">
          <span className="badge badge--teal">学习方法</span>
        </div>
        <h1>为什么这样设计</h1>
        <p className="lesson-head__lede">
          本实验台专为“懂一点前端、零基础学后端与 AI
          工程”的学习者设计。整套课程严格遵循《大脑喜欢听你这样说》中的 12
          条认知科学原则——先用生活/前端比喻破冰，先预测再揭晓、拆解黑盒模拟、无压力安全试错与隔天交错回忆。
        </p>
      </header>

      {/* eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- 可滚动区域需键盘聚焦（axe scrollable-region-focusable） */}
      <div className="tbl-wrap" tabIndex={0} role="region" aria-label="原则与做法">
        <table className="tbl">
          <thead>
            <tr>
              <th scope="col">原则</th>
              <th scope="col">实验台做法</th>
              <th scope="col">边界</th>
            </tr>
          </thead>
          <tbody>
            {PRINCIPLES.map(([name, practice, boundary]) => (
              <tr key={name}>
                <th scope="row">{name}</th>
                <td>{practice}</td>
                <td>{boundary}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <section className="section" aria-labelledby="claims-title">
        <div className="section__head">
          <h2 id="claims-title">我们坚持的诚实口径</h2>
        </div>
        <ul className="learn-list">
          <li>
            一次代码通过或“读完页面”不等于长期掌握；报告分开记录即时表现、20
            小时后的延迟回忆、迁移和项目证据。
          </li>
          <li>没有大样本纵向数据时，不宣称任何“提升效率 X%”的伪科学结论。</li>
          <li>全部作答、草稿与证据仅保存在本机浏览器，支持随时导出 JSON、导入迁移与清空。</li>
        </ul>
      </section>
    </article>
  );
}
