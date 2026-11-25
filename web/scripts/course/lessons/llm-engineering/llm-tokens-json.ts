import type { LessonBody } from '../../schema.js';

const lesson: LessonBody = {
  id: 'llm-tokens-json',
  scenario:
    '第一次把大模型 API 接进自己网站的后端，结果上线第二天账单炸了、接口还动不动报错：`JSON.parse` 直接崩溃——因为模型不仅会在 JSON 外面热情地包一层 Markdown 代码块，甚至话没说完就达到 `max_tokens` 被拦腰截断！',
  objectives: [
    {
      text: '看懂大模型 API 跟普通查询 API 的本质区别：按 Token 计费、上下文窗口有限、输出概率波动、流式 SSE 打字机返回',
      evidence: '通过线上账单与截断日志定位缺上下文预算与无限重试事故',
    },
    {
      text: '学会控制成本与防报错底线：估算 Token 预算上限、开启强制结构化 JSON 模式、安全清洗并兜底处理超长/截断输出',
      evidence: '编写带预算截断与健壮 JSON 提取的响应解析助手代码',
    },
  ],
  activities: [
    {
      id: 'predict',
      kind: 'predict',
      title: '先猜一猜',
      prompt:
        '很多前端同学以为“传一段话给 LLM，再拿回一段 JSON”，跟普通 `fetch("/api/user")` 差不多。以下哪种现象在调普通后端不会发生，调 LLM 却天天遇到？',
      options: [
        {
          id: 'probabilistic-and-truncated',
          label:
            '同样参数请求两次可能返回不一样的话、账单按输入+输出总 Token 字数算钱，且一旦触发最大长度限制，返回的 JSON 会在半截直接断掉解析报错',
          feedback:
            '太真实了！普通后端返回的是确定结构；LLM 是概率接龙机器，随时可能超长度被截断、带多余解释文字甚至超预算。',
        },
        {
          id: 'llm-is-free-fixed-length',
          label: '大模型按请求次数收固定 1 分钱，且输出永远是严格合法的 JSON 对象',
          feedback:
            '大模型按 Token（输入提示词 + 历史对话 + 塞进去的文档 + 输出回复）双向计费，塞太多历史消息账单会指数级暴涨。',
        },
      ],
      answer: 'probabilistic-and-truncated',
    },
    {
      id: 'model',
      kind: 'explain',
      title: '按字数收费的即兴作家比喻：给足纸张预算，并检查交稿格式',
      blocks: [
        {
          type: 'text',
          text: '把大模型想成一位“按你给他看的参考资料字数 + 他写出来的字数”双向收费的即兴作家。桌子上纸只有这么大（Context Window，上下文窗口），多出来的资料必须裁剪。',
        },
        {
          type: 'flow',
          caption: '生产级 LLM 接口调用的 4 道保护',
          nodes: [
            '1. 控制输入预算：裁剪过长历史消息/文档',
            '2. 设硬参数：temperature 降随机 + max_tokens 限上限',
            '3. 要求 JSON Schema / 结构化输出模式',
            '4. 解析前校验完整性，超时/失败给友好降级提示',
          ],
        },
        {
          type: 'compare',
          left: {
            title: '新手裸调 LLM 写法（容易炸账单和报错）',
            items: [
              '把整本 50 轮历史对话每次全量原封不动再发一遍',
              '没设 `max_tokens` 和调用超时，`await` 干等 60 秒',
              '拿到 `res.text` 直接盲目 `JSON.parse()`',
            ],
          },
          right: {
            title: '全栈工程稳妥写法',
            items: [
              '按 Token 预算只保留最近 N 轮 + 核心摘要',
              '接口层设超时与每日/每用户额度限流（Rate Limit）',
              '清洗可能的 ```json 包裹 + 用 Zod 校验结构，失败降级或单次修复',
            ],
          },
        },
        {
          type: 'callout',
          tone: 'tip',
          text: '前端为什么觉得 ChatGPT 打字很快？因为后端用了 **SSE（Server-Sent Events）流式传输**，模型吐出一个词就往前端推一个词，而不是等整篇 1000 字写完才一把返回，否则用户首字等待时间（TTFT）会非常煎熬！',
        },
      ],
    },
    {
      id: 'incident',
      kind: 'incident',
      title: '生产复盘：为什么一个客服总结按钮一夜烧掉几百美元？',
      prompt:
        '某团队上线了一个“点击自动总结历史工单”的功能，上线当晚费用异常飙升且大量请求失败，看监控和日志抓出根因：',
      service: 'llm-gateway',
      metrics: [
        { label: '单日 Token 消耗', value: '8,400 万（预算 200 万）', tone: 'error' },
        { label: 'JSON.parse 报错率', value: '31%', tone: 'error' },
      ],
      logs: [
        {
          time: '03:01:10',
          level: 'WARN',
          message: 'promptTokens=68000 (entire raw ticket history attached without truncation)',
        },
        {
          time: '03:01:28',
          level: 'ERROR',
          message: 'SyntaxError: Unexpected end of JSON input (finish_reason=length)',
        },
        {
          time: '03:01:29',
          level: 'WARN',
          message: 'auto-retrying failed request #4 with full 68k prompt...',
        },
      ],
      options: [
        {
          id: 'unbounded-context-and-blind-retry',
          label:
            '没有做输入 Token 截断就把 6.8 万 Token 全塞进去，导致回复被截断（finish_reason=length）JSON 报错，还无限拿整包 6.8 万 Token 原地重试放大费用！',
          feedback:
            '全部看穿！`finish_reason=length` 明确说明输出撞墙被截断，重发同样输入只会重演悲剧并把账单乘以 N 倍。',
        },
        {
          id: 'json-is-bad',
          label: '因为 JSON 格式天生不适合被 JavaScript 解析导致的。',
          feedback:
            '报错原因写得很明白：`finish_reason=length`（达到长度限制截断）和无上限的重试叠加了超大输入。',
        },
      ],
      answer: 'unbounded-context-and-blind-retry',
    },
    {
      id: 'code',
      kind: 'code',
      runtime: 'js',
      title: '动手护航：写出预算裁剪与抗 Markdown 包裹的 JSON 解析器',
      prompt:
        '实现 `parseLlmJsonSafe(rawText, finishReason)`：1）如果 `finishReason === "length"`（被截断），直接返回 `{ ok: false, error: "TRUNCATED" }`；2）否则去掉首尾空白，如果模型习惯性地在外面包了 ```json ... ``` 或 ``` ... ``` 代码块，先剥掉围栏；3）尝试 `JSON.parse`，成功返回 `{ ok: true, data }`，失败返回 `{ ok: false, error: "INVALID_JSON" }`。',
      starter:
        'function parseLlmJsonSafe(rawText, finishReason = "stop") {\n  // 检查截断状态，剥离 markdown 围栏并安全 parse\n  return { ok: false, error: "NOT_IMPLEMENTED" };\n}',
      tests:
        "__run('撞长度墙被截断时明确返回 TRUNCATED 不盲目解析', () => {\n  assert.deepEqual(parseLlmJsonSafe('{\"name\":\"a', 'length'), { ok: false, error: 'TRUNCATED' });\n});\n__run('能剥离 ```json 代码块围栏并解析纯对象', () => {\n  const raw = '```json\\n{\"tag\":\"billing\",\"urgent\":true}\\n```';\n  assert.deepEqual(parseLlmJsonSafe(raw, 'stop'), { ok: true, data: { tag: 'billing', urgent: true } });\n});\n__run('乱码文本返回 INVALID_JSON 不抛未捕获异常', () => {\n  assert.deepEqual(parseLlmJsonSafe('抱歉我不太清楚', 'stop'), { ok: false, error: 'INVALID_JSON' });\n});",
      hints: [
        '先判断 `if (finishReason === "length") return { ok: false, error: "TRUNCATED" };`。',
        '用正则去掉包裹：例如 `.trim().replace(/^```(?:json)?\\s*/i, "").replace(/\\s*```$/i, "").trim()`。',
        '用 `try { return { ok: true, data: JSON.parse(cleaned) }; } catch { return { ok: false, error: "INVALID_JSON" }; }`。',
      ],
      solution:
        'function parseLlmJsonSafe(rawText, finishReason = "stop") {\n  if (finishReason === "length") {\n    return { ok: false, error: "TRUNCATED" };\n  }\n  const cleaned = String(rawText || "")\n    .trim()\n    .replace(/^```(?:json)?\\s*/i, "")\n    .replace(/\\s*```$/i, "")\n    .trim();\n  try {\n    return { ok: true, data: JSON.parse(cleaned) };\n  } catch {\n    return { ok: false, error: "INVALID_JSON" };\n  }\n}',
      python: {
        starter:
          'import json\nimport re\n\ndef parse_llm_json_safe(raw_text, finish_reason="stop"):\n    # 检查截断状态，剥离 markdown 围栏并安全 loads\n    return {"ok": False, "error": "NOT_IMPLEMENTED"}',
        tests:
          "__run('撞长度墙被截断时返回 TRUNCATED', lambda: assert_eq(parse_llm_json_safe('{\"name\":\"a', 'length'), {'ok': False, 'error': 'TRUNCATED'}))\n__run('剥离 ```json 围栏并解析字典', lambda: assert_eq(parse_llm_json_safe('```json\\n{\"tag\":\"billing\",\"urgent\":true}\\n```', 'stop'), {'ok': True, 'data': {'tag': 'billing', 'urgent': True}}))\n__run('乱码返回 INVALID_JSON', lambda: assert_eq(parse_llm_json_safe('抱歉不清楚', 'stop'), {'ok': False, 'error': 'INVALID_JSON'}))",
        solution:
          'import json\nimport re\n\ndef parse_llm_json_safe(raw_text, finish_reason="stop"):\n    if finish_reason == "length":\n        return {"ok": False, "error": "TRUNCATED"}\n    cleaned = str(raw_text or "").strip()\n    cleaned = re.sub(r"^```(?:json)?\\s*", "", cleaned, flags=re.IGNORECASE)\n    cleaned = re.sub(r"\\s*```$", "", cleaned).strip()\n    try:\n        return {"ok": True, "data": json.loads(cleaned)}\n    except Exception:\n        return {"ok": False, "error": "INVALID_JSON"}',
      },
    },
    {
      id: 'recall',
      kind: 'recall',
      title: '无提示回忆',
      prompt:
        '不看前文说清楚：1）为什么大模型接口比普通后端接口更容易出现“成本失控”和“解析崩溃”？2）前端做 AI 对话为什么通常用 SSE 流式接收？',
      checklist: [
        'LLM 按输入加输出 Token 计费且存在长度窗口限制，塞入过长上下文和无限重试会让费用翻倍且易触发截断报错',
        '输出本质上是概率生成的文本，必须结合 Schema 约束、围栏清洗和截断检测来防止解析崩溃',
        'SSE 流式传输可以每生成几个 Token 就推给前端展示，大大降低首字等待焦虑',
      ],
    },
    {
      id: 'transfer',
      kind: 'transfer',
      title: '换个场景考考你',
      scenario:
        '你要把用户的长篇文章喂给模型提炼“3 个关键词”，每次只期待不到 30 字的输出，但你担心个别用户输入恶意超长文本把 API 额度刷爆。',
      prompt: '后端在调用大模型之前最必须加哪两项硬控制？',
      options: [
        {
          id: 'budget-and-ratelimit',
          label:
            '对单次请求的输入长度做硬上限裁剪、限制较低的 `max_tokens`，并按 `userId` 做限流与日额度上限',
          feedback: '滴水不漏！输入上限 + 输出上限 + 用户配额，三管齐下直接封死刷爆账单的口子。',
        },
        {
          id: 'frontend-maxlength',
          label: '只在前端 `<textarea maxLength={2000}>` 上写个限制就够了',
          feedback:
            '回到第一阶段学的金科玉律：攻击者随时能绕过前端用 curl 直接往你后端接口发 10 万字！',
        },
      ],
      answer: 'budget-and-ratelimit',
    },
  ],
  review: {
    prompt: '总结将概率性的大模型封装成稳定后端服务的关键防线。',
    checklist: [
      '控制输入 Token 预算与 userId 限流',
      '识别 finish_reason 截断避免无效重发',
      '清洗并校验 JSON 输出再交给业务代码',
    ],
    questions: [
      {
        id: 'q1',
        prompt:
          '当你想让模型做“分类打标”而不是“写散文”时，应该把随机度参数 `temperature` 调成怎样？',
        options: [
          {
            id: 'low-temp',
            label: '调低（如 `0` 或 `0.1`），减少随机发散，让结果尽量稳定一致',
            feedback: '没错！分类、提取 JSON、调用工具都应该把 temperature 调低到接近 0。',
          },
          {
            id: 'high-temp',
            label: '调到最高 `1.5` 发挥创造力',
            feedback: '调高会让模型疯狂放飞自我，甚至编造 Schema 里不存在的字段名。',
          },
        ],
        answer: 'low-temp',
      },
    ],
  },
  evidence: {
    task: '给你计划开发的一个 AI 功能写清楚 3 项硬参数：输入最大字符/Token 上限、期望 `max_tokens`、解析失败时的用户兜底文案。',
    checklist: ['有明确的上下文长度上限', '写出了失败/超时降级时的页面表现'],
  },
  sources: ['json-schema', 'owasp-llm'],
  updatedAt: '2026-11-25',
};

export default lesson;
