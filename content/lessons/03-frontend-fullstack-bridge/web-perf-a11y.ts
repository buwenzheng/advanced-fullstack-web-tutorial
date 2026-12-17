import type { LessonBody } from '@fullstack-lab/shared';

const lesson: LessonBody = {
  id: 'web-perf-a11y',
  scenario:
    '新版本商品落地页在开发人员的高配电脑本地跑得飞快，一上生产 4G 真机就全面崩盘：未经分包的 4MB 主 JS 让白屏卡了 5 秒（LCP 6.4s）；未声明尺寸的推广横幅图片突然加载把“立即下单”按钮整段往下顶偏（CLS 0.42），用户手指误触广告；更糟的是，开发者为了样式“干干净净”，全站用 `<div onClick>` 代替 `<button>` 并写了 `outline: none`，导致键盘用户与读屏软件用户根本无法完成购买。',
  objectives: [
    {
      text: '看懂浏览器关键渲染路径（DOM/CSSOM -> Layout -> Paint -> Composite）及 Core Web Vitals（LCP/CLS/INP）的性能成因',
      evidence: '在性能与无障碍预算 Audit 中保留分包与尺寸约束，驳回首屏图懒加载等负优化陷阱',
    },
    {
      text: '守住 Web 无障碍（a11y）底线：原生语义标签、键盘焦点可达性、:focus-visible 与图片 alt/控件可访问名称规范',
      evidence:
        '在 Diff 审阅中揪出伪造 div 按钮与抹除焦点框的反模式，并用 Python 3 与 JS 实现自动化性能预算与 a11y 静态门禁检查器',
    },
  ],
  activities: [
    {
      id: 'predict-layout-thrashing',
      kind: 'predict',
      title: '先猜一猜：哪段代码最容易把浏览器动画卡成 PPT？',
      prompt:
        '屏幕每 16.6ms 才刷一帧（60fps）。以下哪项操作最容易引发整页**强制同步重排（Layout Thrashing）**，直接拖垮页面流畅度与交互响应？',
      options: [
        {
          id: 'opt-transform-gpu',
          label: '用 CSS `transform: translateX(120px)` 和 `opacity` 实现侧滑抽屉动画',
          feedback:
            '这两个属性基本跳过 Layout 和 Paint，直接交由 GPU 合成层（Composite）快速完成，是最流畅的做法。',
        },
        {
          id: 'opt-read-write-loop',
          label:
            '在 `for` 循环里交替执行“修改 `el.style.width`”与“立刻读取 `el.offsetWidth`”来动态对齐 200 张卡片',
          feedback:
            '完全命中！修改样式会让浏览器把布局标记为脏状态，紧接着读取 `offsetWidth` 迫使浏览器立刻放下 JS 现场重新算一遍全页几何位置。一帧内反复触发 200 次就是典型的布局抖动灾难！',
        },
        {
          id: 'opt-lazy-below-fold',
          label: '给首屏几屏之外的底部图片加上 `loading="lazy"` 并标明 `width` 与 `height`',
          feedback: '这是节省首屏带宽且不会引起 CLS 布局跳动的标准优化姿势。',
        },
      ],
      answer: 'opt-read-write-loop',
    },
    {
      id: 'explain-render-a11y',
      kind: 'explain',
      title: '机制拆解：浏览器造帧流水线、Core Web Vitals 与无障碍底线',
      blocks: [
        {
          type: 'text',
          text: '把浏览器从拿到 HTML 到在屏幕上画出一帧的过程，想象成一条**印刷排版流水线**：首先并行把 HTML 拆成 **DOM**、把 CSS 拆成 **CSSOM**（注意：没加 `defer`/`async` 的同步 `<script>` 会立刻卡停 HTML 解析！）。合体成渲染树后依次走过三站：**Layout（重排/回流）**负责拿着尺子量清每个盒子坐标尺寸；**Paint（重绘）**负责给文字边框填颜色阴影；**Composite（合成）**负责把各图层拼装贴上屏幕。越靠前的阶段改动代价越大，所以改动几何尺寸的 `width/top` 会一路重跑 Layout -> Paint -> Composite，而 `transform/opacity` 可以抄近道直接走 Composite！',
        },
        {
          type: 'flow',
          caption: '浏览器关键渲染路径与三大核心指标卡点',
          nodes: [
            'HTML + CSS 解析（同步 JS 与阻塞 CSS 拖慢首屏 LCP）',
            'Layout 几何计算（图片无宽高占位 -> 事后顶偏内容引爆 CLS）',
            'Paint 像素绘制（大面积阴影/模糊滤镜吃重绘开销）',
            'Composite 图层合成（transform/opacity 绕开前两步，护航顺滑交互）',
          ],
        },
        {
          type: 'text',
          text: '线上衡量用户体验看三大 **Core Web Vitals**：① **LCP（最大内容绘制 <= 2.5s）**看主图/首屏标题多快出来——需要压缩主包（路由级 `lazy` 拆包）、优化首屏大图并优先加载；② **CLS（累积布局偏移 <= 0.1）**看页面跳不跳——图片/广告/骨架屏必须预先用 `width`/`height` 或 `aspect-ratio` 占好坑位；③ **INP（交互到下次绘制 <= 200ms）**看点击卡不卡——切忌长同步计算和读写交替的布局抖动。\n\n而在**无障碍（a11y）**上，一条核心原则就顶一半功夫：**优先用浏览器原生语义标签！**`<button>` 天生支持 `Tab` 聚焦、`Enter/Space` 触发并会被读屏软件念作“按钮”；`<img alt="商品图">` 让视障用户知道图里有什么（纯装饰图才写空串 `alt=""`，缺省 `alt` 会让读屏器念出难懂的文件名）；焦点指示用 `:focus-visible` 代替一刀切的 `outline: none`，让鼠标点击清爽、键盘切换一清二楚。',
        },
        {
          type: 'compare',
          left: {
            title: '克制有效的性能与 a11y 实践',
            items: [
              '非首屏重型组件（PDF 预览/富文本）用动态 import 分包懒加载',
              '首屏图设高优先级与显式宽高防 CLS；折叠线下图片再开 loading="lazy"',
              '原生 <button>/<a href>/<label> + :focus-visible 保键盘可用性',
            ],
          },
          right: {
            title: '常见线上性能与无障碍灾难',
            items: [
              '把整个后台代码打进一个几 MB 的同步主 bundle',
              '给首屏 Hero 大图加 loading="lazy"，反而拖延首屏发现主图',
              '用 <div onClick> 充当按钮配 *:focus { outline: none } 致键盘瘫痪',
            ],
          },
        },
        {
          type: 'callout',
          tone: 'boundary',
          text: '反模式红线：1）**切忌盲目给首屏主图（LCP 元素）加 `loading="lazy"`**！懒加载本意是推迟屏幕外的资源，加在首屏图上只会等 JS 布局判定完才发请求，亲手拉高 LCP；2）**不要把性能和无障碍当成“上线后再补”**：把原生 `<button>` 改成 `<div onClick>` 加上 `outline: none`，等于直接把所有依赖键盘、快捷键或读屏工具的用户锁在门外，甚至在一些地区触及合规红线；3）**别过早陷入微优化**：先守住首屏 JS 体积预算与核心指标阈值，而不是为了省几百字节把可读逻辑重写成黑魔法。',
        },
      ],
    },
    {
      id: 'diff-a11y-button-regression',
      kind: 'diff',
      title: '30 秒 PR Diff 排雷：找出破坏键盘无障碍与首屏体验的修改',
      prompt:
        '设计师反馈“默认按钮有蓝框不好看”，开发者顺手提交了一版结算区改造。找出下面 Diff 中直接破坏键盘访问与读屏语义的缺陷修改：',
      prTitle: 'style(checkout): custom banner image and clean action controls',
      hunks: [
        {
          id: 'hunk-lcp-hero-img',
          file: 'src/components/HeroBanner.tsx',
          header: '@@ -5,4 +5,5 @@ export function HeroBanner() {',
          lines: [
            { op: 'ctx', text: '  return (' },
            {
              op: 'add',
              text: '    <img src="/promo.webp" width={1200} height={480} fetchPriority="high" alt="秋季开发者大会早鸟优惠" />',
            },
            { op: 'ctx', text: '  );' },
          ],
          feedback:
            '这段首屏图片改造十分到位：固定宽高比杜绝了 CLS 布局跳动，`fetchPriority="high"` 加速 LCP，且提供了有意义的 `alt`。',
        },
        {
          id: 'hunk-div-no-outline',
          file: 'src/components/CheckoutBar.tsx',
          header: '@@ -18,5 +18,5 @@ export function CheckoutBar({ onPay }: Props) {',
          lines: [
            {
              op: 'del',
              text: '  return <button type="button" className="pay-cta" onClick={onPay}>立即支付</button>;',
            },
            {
              op: 'add',
              text: '  return <div className="pay-cta" style={{ outline: "none" }} onClick={onPay}>立即支付</div>;',
            },
          ],
          feedback:
            '抓到高危退化！将原生 `<button>` 替换成 `<div>` 瞬间丢失了 `Tab` 键焦点序列、`Enter/Space` 键盘触发以及读屏角色语义；同时抹除 `outline` 会让键盘用户彻底丢失焦点位置。应保留 `<button>` 并用 CSS `:focus-visible` 美化聚焦态。',
        },
        {
          id: 'hunk-split-chart',
          file: 'src/pages/AnalyticsModal.tsx',
          header: '@@ -1,4 +1,4 @@',
          lines: [
            { op: 'del', text: "import { HeavyChartSuite } from '../charts/HeavyChartSuite';" },
            {
              op: 'add',
              text: "const HeavyChartSuite = lazy(() => import('../charts/HeavyChartSuite'));",
            },
          ],
          feedback: '把非首屏的重型图表组件改成按需分包懒加载，有效压低首屏 JS 体积预算。',
        },
      ],
      buggyHunk: 'hunk-div-no-outline',
    },
    {
      id: 'audit-perf-a11y-budget',
      kind: 'audit',
      title: '预算与合规 Audit：审查移动端详情页优化与 a11y 改造提案',
      prompt:
        '对照移动 4G 预算与 WCAG 无障碍约束，对下列四条提案做工程裁决（保留 / 精简 / 驳回）：',
      proposalTitle: '移动端商品详情与下单页 V2 性能/无障碍预算评审',
      constraints: [
        '中端手机 4G 网络下 LCP <= 2.5s，CLS <= 0.1，首屏 JS Gzip <= 180KB',
        '支持全键盘（Tab / Enter / Esc）操作下单核心路径',
        '2 人前端团队人手有限，避免脱离标准 DOM 的高成本重写',
      ],
      items: [
        {
          id: 'item-keep-split-aspect',
          title:
            '预算优化：按路由拆出非首屏评价编辑器包 + 为全部图片和骨架屏预设 aspect-ratio 占位尺寸',
          proposal: '把首屏不需要的富文本评价模块从主包剥离，所有图片容器定死纵横比消除加载跳动。',
          verdict: 'keep',
          feedback:
            '精准发力在刀刃上！一举解决首屏 JS 过重（LCP/INP）和加载错位（CLS）两大核心痛点。',
        },
        {
          id: 'item-reject-lcp-lazy',
          title:
            '全面懒加载：给页面上包括首屏头图（LCP Banner）在内的所有 <img> 统一注入 loading="lazy"',
          proposal: '写个统一封装组件，所有图片默认懒加载，让浏览器先专心跑 JS。',
          verdict: 'reject',
          feedback:
            '必须驳回！首屏 LCP 主图必须尽早被浏览器预扫描器拉取；加上 `loading="lazy"` 会故意拖到布局完成才开始下载首屏图，直接恶化 LCP 成绩。',
        },
        {
          id: 'item-reject-global-outline-none',
          title:
            '视觉统一：在全局 CSS 里加 `*:focus { outline: none !important; }` 并全站用 `<div onClick>` 做自定义按钮',
          proposal: '彻底消除浏览器自带焦点圈，保证各个系统下按钮长得一模一样。',
          verdict: 'reject',
          feedback:
            '直接驳回！全局去掉 focus 指示且改用 `<div>` 会让键盘用户彻底丧失导航位置且无法触发点击，违背基本可用性与无障碍规范；鼠标不显框应使用 `:focus-visible`。',
        },
        {
          id: 'item-simplify-canvas-dom',
          title:
            '极限重写：为了绕开浏览器 DOM 重排，把整张商品详情图文页面改用 Canvas/WebGL 手绘文字和按钮',
          proposal: '以后再也不用担心 CSS 重排和 Layout Thrashing 了。',
          verdict: 'simplify',
          feedback:
            '因噎废食且成本失控，应精简！用 Canvas 绘普通商品详情页不仅直接毁掉搜索引擎 SEO、无法长按复制文字，还彻底屏蔽了读屏器等全部辅助技术。',
          recommendedFix:
            '坚持语义化 HTML + CSS，把动画限定在 transform/opacity 并批量读写 DOM 即可解决掉帧。',
        },
      ],
    },
    {
      id: 'code-perf-a11y-gate',
      kind: 'code',
      title: '动手编写：前端性能预算与 a11y 静态门禁检查器（Python / JS 双轨）',
      prompt:
        '为 CI 流水线编写两道自动化质量门禁函数：1）`evaluate_perf_budget(metrics)` / `evaluatePerfBudget(metrics)`：依序校验 Core Web Vitals 与资源预算——LCP > 2500ms 返回 `"LCP_EXCEEDED"`、CLS > 0.1 返回 `"CLS_EXCEEDED"`、INP > 200ms 返回 `"INP_EXCEEDED"`、首屏 JS > 180KB 返回 `"JS_BUDGET_EXCEEDED"`、且若首屏 LCP 图片误设懒加载（`lazy_lcp_image` / `lazyLcpImage` 为真）返回 `"LCP_LAZY_ANTI_PATTERN"`；2）`check_a11y_violations(elements)` / `checkA11yViolations(elements)`：逐个检查 UI 元素描述对象，输出 `"<id>:<RULE>"` 违规列表——① `img` 缺省 `alt`（即 `alt` 为 `None`/`null`/`undefined`；注意显式空串 `""` 表示纯装饰图是允许的！）记为 `MISSING_ALT`；② `div` 或 `span` 设了 `clickable` 却不可键盘聚焦（`not keyboard_focusable`）记为 `NON_SEMANTIC_CLICKABLE`；③ `button` 或 `clickable` 元素缺少非空文本/可访问标签（`label` 缺失或全空白）记为 `MISSING_ACCESSIBLE_NAME`。',
      hints: [
        '提示 1：注意装饰图片的判定边界：alt == ""（空字符串）是合规地对读屏器隐藏装饰图，只有 alt 为 None（Python）/ null 或 undefined（JS）才算漏写 MISSING_ALT！',
        '提示 2：同一个元素可能同时违反两条规则（例如既是用 div 伪造的点击按钮，又没写 label），请分别独立判断不要提前 continue 跳过第二条。',
        '提示 3：预算违规代号顺序严格按 LCP -> CLS -> INP -> JS_BUDGET -> LCP_LAZY 判定追加，全部达标则返回空列表 []。',
      ],
      python: {
        starter: `def evaluate_perf_budget(metrics: dict[str, float | bool]) -> list[str]:
    # TODO: 校验 lcp_ms (>2500), cls (>0.1), inp_ms (>200), initial_js_kb (>180), lazy_lcp_image
    return []


def check_a11y_violations(elements: list[dict[str, object]]) -> list[str]:
    # TODO: 校验 img MISSING_ALT、div/span NON_SEMANTIC_CLICKABLE、交互控件 MISSING_ACCESSIBLE_NAME
    return []
`,
        tests: `assert evaluate_perf_budget({
    "lcp_ms": 2100,
    "cls": 0.05,
    "inp_ms": 140,
    "initial_js_kb": 150,
    "lazy_lcp_image": False,
}) == []

bad_perf = evaluate_perf_budget({
    "lcp_ms": 3200,
    "cls": 0.25,
    "inp_ms": 260,
    "initial_js_kb": 240,
    "lazy_lcp_image": True,
})
assert bad_perf == [
    "LCP_EXCEEDED",
    "CLS_EXCEEDED",
    "INP_EXCEEDED",
    "JS_BUDGET_EXCEEDED",
    "LCP_LAZY_ANTI_PATTERN",
], f"got {bad_perf}"

elements = [
    {"id": "hero", "tag": "img", "alt": None, "clickable": False, "keyboard_focusable": False, "label": None},
    {"id": "deco", "tag": "img", "alt": "", "clickable": False, "keyboard_focusable": False, "label": None},
    {"id": "buy-div", "tag": "div", "clickable": True, "keyboard_focusable": False, "label": "立即下单"},
    {"id": "icon-btn", "tag": "button", "clickable": True, "keyboard_focusable": True, "label": "   "},
    {"id": "submit-btn", "tag": "button", "clickable": True, "keyboard_focusable": True, "label": "确认提交"},
]
violations = check_a11y_violations(elements)
assert violations == [
    "hero:MISSING_ALT",
    "buy-div:NON_SEMANTIC_CLICKABLE",
    "icon-btn:MISSING_ACCESSIBLE_NAME",
], f"got {violations}"
`,
        solution: `def evaluate_perf_budget(metrics: dict[str, float | bool]) -> list[str]:
    issues: list[str] = []
    if float(metrics["lcp_ms"]) > 2500:
        issues.append("LCP_EXCEEDED")
    if float(metrics["cls"]) > 0.1:
        issues.append("CLS_EXCEEDED")
    if float(metrics["inp_ms"]) > 200:
        issues.append("INP_EXCEEDED")
    if float(metrics["initial_js_kb"]) > 180:
        issues.append("JS_BUDGET_EXCEEDED")
    if bool(metrics.get("lazy_lcp_image", False)):
        issues.append("LCP_LAZY_ANTI_PATTERN")
    return issues


def check_a11y_violations(elements: list[dict[str, object]]) -> list[str]:
    violations: list[str] = []
    for el in elements:
        el_id = str(el["id"])
        tag = str(el["tag"]).lower()
        clickable = bool(el.get("clickable", False))
        keyboard_focusable = bool(el.get("keyboard_focusable", False))
        label = el.get("label")
        alt = el.get("alt")

        if tag == "img" and alt is None:
            violations.append(f"{el_id}:MISSING_ALT")
        if tag in ("div", "span") and clickable and not keyboard_focusable:
            violations.append(f"{el_id}:NON_SEMANTIC_CLICKABLE")
        if tag == "button" or clickable:
            if not isinstance(label, str) or not label.strip():
                violations.append(f"{el_id}:MISSING_ACCESSIBLE_NAME")
    return violations
`,
      },
      js: {
        starter: `function evaluatePerfBudget(metrics) {
  // TODO: 校验 lcpMs (>2500), cls (>0.1), inpMs (>200), initialJsKb (>180), lazyLcpImage
  return [];
}

function checkA11yViolations(elements) {
  // TODO: 校验 img MISSING_ALT、div/span NON_SEMANTIC_CLICKABLE、交互控件 MISSING_ACCESSIBLE_NAME
  return [];
}
`,
        tests: `const okPerf = evaluatePerfBudget({
  lcpMs: 2100,
  cls: 0.05,
  inpMs: 140,
  initialJsKb: 150,
  lazyLcpImage: false,
});
if (okPerf.length !== 0) throw new Error('Expected passing metrics');

const badPerf = evaluatePerfBudget({
  lcpMs: 3200,
  cls: 0.25,
  inpMs: 260,
  initialJsKb: 240,
  lazyLcpImage: true,
});
const expectedPerf = [
  'LCP_EXCEEDED',
  'CLS_EXCEEDED',
  'INP_EXCEEDED',
  'JS_BUDGET_EXCEEDED',
  'LCP_LAZY_ANTI_PATTERN',
];
if (JSON.stringify(badPerf) !== JSON.stringify(expectedPerf)) {
  throw new Error('Perf mismatch: ' + JSON.stringify(badPerf));
}

const elements = [
  { id: 'hero', tag: 'img', alt: null, clickable: false, keyboardFocusable: false, label: null },
  { id: 'deco', tag: 'img', alt: '', clickable: false, keyboardFocusable: false, label: null },
  { id: 'buy-div', tag: 'div', clickable: true, keyboardFocusable: false, label: '立即下单' },
  { id: 'icon-btn', tag: 'button', clickable: true, keyboardFocusable: true, label: '   ' },
  { id: 'submit-btn', tag: 'button', clickable: true, keyboardFocusable: true, label: '确认提交' },
];
const violations = checkA11yViolations(elements);
const expectedA11y = [
  'hero:MISSING_ALT',
  'buy-div:NON_SEMANTIC_CLICKABLE',
  'icon-btn:MISSING_ACCESSIBLE_NAME',
];
if (JSON.stringify(violations) !== JSON.stringify(expectedA11y)) {
  throw new Error('A11y mismatch: ' + JSON.stringify(violations));
}
`,
        solution: `function evaluatePerfBudget(metrics) {
  const issues = [];
  if (metrics.lcpMs > 2500) issues.push('LCP_EXCEEDED');
  if (metrics.cls > 0.1) issues.push('CLS_EXCEEDED');
  if (metrics.inpMs > 200) issues.push('INP_EXCEEDED');
  if (metrics.initialJsKb > 180) issues.push('JS_BUDGET_EXCEEDED');
  if (metrics.lazyLcpImage) issues.push('LCP_LAZY_ANTI_PATTERN');
  return issues;
}

function checkA11yViolations(elements) {
  const violations = [];
  for (const el of elements) {
    const tag = String(el.tag).toLowerCase();
    const clickable = Boolean(el.clickable);
    const keyboardFocusable = Boolean(el.keyboardFocusable);

    if (tag === 'img' && (el.alt === null || el.alt === undefined)) {
      violations.push(\`\${el.id}:MISSING_ALT\`);
    }
    if ((tag === 'div' || tag === 'span') && clickable && !keyboardFocusable) {
      violations.push(\`\${el.id}:NON_SEMANTIC_CLICKABLE\`);
    }
    if (tag === 'button' || clickable) {
      const label = typeof el.label === 'string' ? el.label.trim() : '';
      if (!label) {
        violations.push(\`\${el.id}:MISSING_ACCESSIBLE_NAME\`);
      }
    }
  }
  return violations;
}
`,
      },
    },
    {
      id: 'recall-perf-a11y',
      kind: 'recall',
      title: '遮蔽回忆：不用参考笔记讲明白渲染管线与无障碍底线',
      prompt: '开启「遮蔽讲解」，尝试自己复述以下三个问题：',
      checklist: [
        '为什么修改 `transform` / `opacity` 比修改 `top` / `width` 流畅得多？什么是读写交替的布局抖动？',
        'LCP、CLS、INP 分别代表什么体验指标？为什么不能给首屏 LCP 大图加上 `loading="lazy"`？',
        '为什么优先选用原生 `<button>` 和 `:focus-visible`，而不是 `<div onClick>` 加全局 `outline: none`？',
      ],
    },
    {
      id: 'transfer-modal-a11y',
      kind: 'transfer',
      title: '跨情境迁移：AI 生成了一个好看的自定义弹窗，键盘用户却被“困在”外面？',
      scenario:
        '你让 AI 快速写了一个“删除确认弹窗”组件：它用全屏半透明 `<div className="backdrop">` 居中显示一个 `<div role="dialog">` 盒子，右上角是一个 `<span onClick={onClose}>×</span>`，样式里还带了 `outline: none`。用鼠标点击挺顺滑的。',
      prompt: '当一个只使用键盘（或依赖读屏软件）的用户触发这个弹窗时，会立刻遇到什么问题？',
      options: [
        {
          id: 'opt-focus-trap-missing',
          label:
            '焦点仍停留在弹窗背后的页面按钮上（按 Tab 会在后台盲点），右上角 `<span>` 无法用 Tab 选中且缺少可访问名称与 Esc 关闭；应改用原生 `<dialog>` 或托管焦点 + `<button aria-label="关闭弹窗">`',
          feedback:
            '完全精准！AI 生成的 UI 样板经常漏掉“焦点移入弹窗、Esc 关闭、关闭后归还焦点给触发按钮”以及语义关闭按钮，上线前必须在审查中补齐。',
        },
        {
          id: 'opt-ssr-autofix',
          label: '只要开启服务端渲染（SSR），浏览器就会自动替 `<span>` 补齐键盘聚焦与 Esc 关闭事件',
          feedback: 'SSR 只能提前输出 HTML 文本，无法修正错误的元素标签与缺失的焦点管理逻辑。',
        },
      ],
      answer: 'opt-focus-trap-missing',
    },
  ],
  review: {
    prompt: '离开本课前快速核对性能预算与无障碍两条红线：',
    checklist: [
      '用路由分包、图片占位尺寸、transform/opacity 动画护航 LCP/CLS/INP',
      '用原生交互标签、alt（装饰图 alt=""）、label 与 :focus-visible 守住无障碍底线',
    ],
    questions: [
      {
        id: 'q-cls-fix',
        prompt:
          '页面打开 1 秒后顶部突然插入一张广告大图，把正文和按钮猛地往下推导致用户点错，这是哪项指标恶化，如何根治？',
        options: [
          {
            id: 'a-cls-reserve',
            label:
              'CLS（累积布局偏移）恶化；应为图片或动态容器预先指定明确宽高或 aspect-ratio 预留空间',
            feedback:
              '精准！预先占好几何尺寸，Layout 阶段就能一次算准位置，不会在资源到达后发生二次顶偏。',
          },
          {
            id: 'a-inp-script',
            label: 'INP 恶化；需要把图片改成 Base64 内联进 CSS 里',
            feedback:
              '元素突然撑开导致的画面跳动属于 CLS（Cumulative Layout Shift）；把大图 Base64 内联反而会拖慢首屏 CSS 解析与 LCP！',
          },
        ],
        answer: 'a-cls-reserve',
      },
      {
        id: 'q-decorative-alt',
        prompt: '对于纯装饰性的小分隔图标或背景插画 `<img>`，怎样写 `alt` 才对读屏软件用户最友好？',
        options: [
          {
            id: 'a-empty-alt',
            label: '显式写上 `alt=""`（空字符串），告诉屏幕阅读器直接跳过不要打扰用户',
            feedback:
              '完全正确！如果彻底省掉 `alt` 属性，读屏软件反而可能会把长长的图片路径文件名大声念出来；`alt=""` 才是标准做法。',
          },
          {
            id: 'a-omit-alt',
            label: '什么都不写，直接删掉 `alt` 属性',
            feedback: '省略 `alt` 属性会让辅助技术误以为该图有重要含义而去念出图片文件名或 URL。',
          },
        ],
        answer: 'a-empty-alt',
      },
    ],
  },
  evidence: {
    task: '跑通 Python 3 与 JS 双轨性能预算及 a11y 门禁单测，完成按钮退化 Diff 排查与预算审校 Audit。',
    checklist: [
      '明确区分首屏 LCP 图不可加 loading="lazy" 与折叠线下图片懒加载边界',
      '双语静态门禁准确拦截 MISSING_ALT、NON_SEMANTIC_CLICKABLE 与 MISSING_ACCESSIBLE_NAME',
    ],
  },
  sources: ['web-dev-vitals', 'wcag-a11y'],
  updatedAt: '2026-12-17',
};

export default lesson;
