const PRINCIPLES = [
  ['文字与讲解', '一次只突出一个焦点；讲解是短段落和关键代码，不铺满逐字稿。', '本站目前没有音频；所有内容都有文字版本。'],
  ['图像与讲解', '流程图和状态轨迹配合讲解出现，并有文字说明。', '只在图能解释机制时使用，不放装饰图。'],
  ['空间', '课时页固定为“情境 → 步骤条 → 当前活动”，代码、输入和反馈的位置不变。', '窄屏下步骤条收起为编号。'],
  ['情境', '每课从一个真实工程场景开始，说明知识在什么条件下有用。', '场景是虚构但典型的，不代表特定公司。'],
  ['多任务', '一屏只要求完成一个活动；答案在作答之后才出现。', '回看讲解放在折叠区，不打断当前任务。'],
  ['交错', '复习队列混合不同领域的到期概念，答题前不提示来自哪一课。', '新课学习仍按顺序进行，交错只用于复习。'],
  ['错误', '每个错误选项都有诊断反馈，可以立即重试；报告列出反复出现的错误。', '预测题答错不计入即时表现。'],
  ['回忆', '每课有一次不看材料的书面回忆，写完再对照要点自评。', '自评是主观的；它只用于安排复习间隔。'],
  ['预激活', '每课第一步是预测，在讲解之前暴露你当前的心智模型。', '预测只用于激活，不作为掌握证据。'],
  ['故事', '情境写明问题、约束和后果；案例题保留失败的来龙去脉。', '故事服务于机制，篇幅受限。'],
  ['压力', '没有计时和排名；提示逐条展开，参考实现在尝试之后才可查看。', '需要限时训练时可自行计时，平台不强制。'],
  ['分布', '完成课时后按 10 分钟 / 1 小时（失败重试）、1、3、7、14 天的规则安排复习。', '这是可解释的固定规则，不声称预测个人遗忘曲线。'],
] as const;

export default function MethodPage() {
  return (
    <article className="page">
      <header className="lesson-head">
        <div className="lesson-head__meta">
          <span className="badge badge--teal">学习方法</span>
        </div>
        <h1>这里怎么学</h1>
        <p className="lesson-head__lede">
          课程内容是程序员的工程知识。教学编排参考了 Jared Cooney Horvath 在 <em>Stop Talking, Start Influencing</em>{' '}
          中整理的 12 条认知科学原则；本站不讲授这本书，也不引用其中的内容。下面写的是每条原则在这里变成了什么具体做法，以及它的边界。
        </p>
      </header>

      {/* eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- 可滚动区域需键盘聚焦（axe scrollable-region-focusable） */}
      <div className="tbl-wrap" tabIndex={0} role="region" aria-label="原则与做法">
        <table>
          <thead>
            <tr>
              <th scope="col">原则</th>
              <th scope="col">本站做法</th>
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
          <h2 id="claims-title">我们不声称什么</h2>
        </div>
        <ul className="learn-list">
          <li>没有学员样本之前，不声称本站“显著提升学习效果”。</li>
          <li>完成一节课不等于掌握；报告分别展示即时表现、延迟回忆、迁移和项目证据。</li>
          <li>复习间隔是规则，不是对你大脑的预测；你可以随时导出或清空自己的记录。</li>
        </ul>
      </section>
    </article>
  );
}
