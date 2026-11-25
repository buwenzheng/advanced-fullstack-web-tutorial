import type { LessonBody } from '../../schema.js';

const lesson: LessonBody = {
  id: 'llm-rag-basics',
  scenario:
    '你想做一个能回答“公司内部请假制度和产品价格”的 AI 客服，可是大模型出厂训练时根本没见过你们公司的内部手册，一问就一本正经地胡说八道（幻觉）！怎么让它学会你自己的私有文档？',
  objectives: [
    {
      text: '用“带开卷参考书进考场”的通俗比喻，看懂 RAG（检索增强生成）为什么不用重新训练模型就能懂私有知识',
      evidence: '通过流程拆解分清离线切块建索引与在线检索生成两大阶段',
    },
    {
      text: '掌握切块（Chunking）、重叠加窗（Overlap）、关键词/向量检索 Top-K 以及必须带引用来源（Citation）防瞎编',
      evidence: '实现带重叠窗口的文档切块和 Top-K 相关度检索函数并跑通测试',
    },
  ],
  activities: [
    {
      id: 'predict',
      kind: 'predict',
      title: '先猜一猜',
      prompt:
        '我们公司有一本 300 页的《员工报销与请假手册》（共 20 万字），每次有新员工问一句“年假有几天”，就把整本 20 万字全部塞进大模型提示词里，行不行？',
      options: [
        {
          id: 'too-expensive-and-noisy',
          label:
            '既塞不下又贵死人！而且无关文字太多还会把关键那一行淹没掉（大海捞针失忆），应该先搜出最相关的 3 小段再喂给模型',
          feedback:
            '全对！先从 300 页书里“翻目录查出相关的 2~3 段”（Retrieval），再连同问题一起塞给大模型总结（Generation），这就是 RAG！',
        },
        {
          id: 'fine-tune-every-hour',
          label: '不行，必须每小时把 20 万字拿去重新训练一次大模型权重',
          feedback:
            '每次修改请假制度就重训大模型成本太高且照样无法实时生效、也没法精准给出出处页码。',
        },
      ],
      answer: 'too-expensive-and-noisy',
    },
    {
      id: 'model',
      kind: 'explain',
      title: '开卷考试比喻：考前自己备好小抄目录，考场只翻最相关的 3 段',
      blocks: [
        {
          type: 'text',
          text: '如果说预训练大模型是一个“背过全人类公开课本的考生”，那他考你公司内部规定时必定瞎蒙。**RAG（检索增强生成）** 就是允许他**开卷考试**：你提问时，系统先用搜索引擎从你的私有文档里翻出 3 张便利贴，连同考题一起递给他。',
        },
        {
          type: 'flow',
          caption: 'RAG 离线入库与在线问答两阶段',
          nodes: [
            '离线阶段：1. 文档切块（Chunk）加一点重叠',
            '2. 建关键词/向量索引存入检索库',
            '在线阶段：3. 用户提问 → 召回 Top-K 最相关段落',
            '4. 拼成提示词要求“仅依据资料回答并标出处”',
          ],
        },
        {
          type: 'compare',
          left: {
            title: '切块不当会怎样？',
            items: [
              '切太大块：混进太多无关段落浪费 Token 稀释注意力',
              '完全不留重叠：一句关键规则正好从中间劈成两半',
              '不带文档标题与页码：答完了找不到证据没法核实',
            ],
          },
          right: {
            title: '健康切块与提示规范',
            items: [
              '适中块大小（如 300~500 字）加 15% 左右重叠（Overlap）',
              '每个切片保留元数据 `{ docId, title, chunkIndex }`',
              'Prompt 明确要求：资料里没有就直说“不知道”，别硬编',
            ],
          },
        },
        {
          type: 'callout',
          tone: 'warning',
          text: '切记：RAG 中的“权限隔离”最容易漏掉！如果公司财务部才能看的文件被切片塞进了全员公用知识库，普通实习生一问就能套出财务机密——检索前必须按用户权限过滤元数据！',
        },
      ],
    },
    {
      id: 'incident',
      kind: 'incident',
      title: '线上排障：为什么明明白纸黑字写了年假规则，AI 却说找不到？',
      prompt:
        'HR 把《员工手册》导进了 RAG 系统，结果员工问“病假工资怎么发”，AI 却回答“文档未提及”。看看入库流水线指标和切片日志找原因：',
      service: 'rag-indexer',
      metrics: [
        { label: '检索返回切片数', value: '0 条命中', tone: 'error' },
        { label: '单切片长度设置', value: 'chunkSize=100, overlap=0', tone: 'warn' },
      ],
      logs: [
        {
          time: '09:00:01',
          level: 'INFO',
          message: 'chunk #11 end: "...员工因病需要请假的，当月基本工"',
        },
        {
          time: '09:00:01',
          level: 'INFO',
          message: 'chunk #12 start: "资按 80% 发放，需附三甲医院证明..."',
        },
        {
          time: '09:05:14',
          level: 'WARN',
          message: 'query="病假工资怎么发" topK=3 score_threshold=0.85 -> matched=[]',
        },
      ],
      options: [
        {
          id: 'split-keyword-and-high-threshold',
          label:
            '切片太小且 `overlap=0` 把“病假”和“工资”硬生生切分到两块里去了，外加阈值设得过死导致直接召回 0 条！',
          feedback:
            '抓得非常细！“基本工 | 资”和“请假 | 工资”被硬切开后，检索得分自然骤降，加上过高的阈值就直接空手而归了。',
        },
        {
          id: 'llm-forgot-chinese',
          label: '说明大模型不认识汉字，必须换成英文文档才行。',
          feedback: '连检索阶段都返回了 0 条切片（matched=[]），信息根本没送到大模型嘴边呢！',
        },
      ],
      answer: 'split-keyword-and-high-threshold',
    },
    {
      id: 'code',
      kind: 'code',
      runtime: 'js',
      title: '动手搭积木：写出带重叠的文档切块器与关键词评分召回函数',
      prompt:
        '实现两个小函数：1）`chunkText(text, size, overlap)` 按字符步长 `size - overlap` 切分字符串（确保 `size > overlap >= 0`），返回非空切片数组；2）`retrieveTopK(chunks, queryTerms, k)` 对每个切片统计包含了多少个 `queryTerms` 里的词（小写不区分大小写，每个词命中计 1 分），过滤掉 0 分切片后按得分从高到低排，返回前 `k` 个结果 `{ index, text, score }`。',
      starter:
        'function chunkText(text, size = 10, overlap = 2) {\n  // 按 step = size - overlap 切分并保留重叠\n  return [];\n}\n\nfunction retrieveTopK(chunks, queryTerms, k = 2) {\n  // 统计命中词数并按 score 降序返回前 k 条\n  return [];\n}',
      tests:
        "__run('chunkText 能正确保留切片间重叠部分避免切断关键句', () => {\n  const parts = chunkText('abcdefghij', 6, 2);\n  assert.deepEqual(parts, ['abcdef', 'efghij', 'ij']);\n});\n__run('retrieveTopK 选出命中最多关键词的 Top-K 切片', () => {\n  const chunks = ['今日天气晴朗', '年假最多 15 天，按工龄计算', '报销请贴发票'];\n  const hits = retrieveTopK(chunks, ['年假', '工龄'], 1);\n  assert.equal(hits.length, 1);\n  assert.equal(hits[0].index, 1);\n  assert.equal(hits[0].score, 2);\n});",
      hints: [
        '`chunkText` 用 `step = Math.max(1, size - overlap)`，`for (let i = 0; i < text.length; i += step)` 切出 `text.slice(i, i + size)`；如非空 push 进数组。',
        '`retrieveTopK` 里先对每个 `chunk` 转小写 `lower = chunk.toLowerCase()`，统计 `queryTerms` 中满足 `lower.includes(term.toLowerCase())` 的个数作为 `score`。',
        '保留 `score > 0` 的项 `{ index, text: chunk, score }`，按 `b.score - a.score || a.index - b.index` 排序后 `.slice(0, k)`。',
      ],
      solution:
        'function chunkText(text, size = 10, overlap = 2) {\n  const step = Math.max(1, size - overlap);\n  const result = [];\n  for (let i = 0; i < text.length; i += step) {\n    const piece = text.slice(i, i + size);\n    if (piece) result.push(piece);\n  }\n  return result;\n}\n\nfunction retrieveTopK(chunks, queryTerms, k = 2) {\n  const terms = queryTerms.map((t) => String(t).toLowerCase()).filter(Boolean);\n  return chunks\n    .map((text, index) => {\n      const lower = text.toLowerCase();\n      const score = terms.reduce((acc, term) => acc + (lower.includes(term) ? 1 : 0), 0);\n      return { index, text, score };\n    })\n    .filter((item) => item.score > 0)\n    .sort((a, b) => b.score - a.score || a.index - b.index)\n    .slice(0, k);\n}',
      python: {
        starter:
          'def chunk_text(text, size=10, overlap=2):\n    # 按步长 size - overlap 切分字符串并保留重叠\n    return []\n\ndef retrieve_top_k(chunks, query_terms, k=2):\n    # 按命中词数降序返回前 k 条 {"index", "text", "score"}\n    return []',
        tests:
          "__run('chunk_text 保留重叠避免切断句意', lambda: assert_eq(chunk_text('abcdefghij', 6, 2), ['abcdef', 'efghij', 'ij']))\n__run('retrieve_top_k 选出命中最多关键词的 Top-K 切片', lambda: (\n    assert_eq(retrieve_top_k(['今日天气晴朗', '年假最多 15 天，按工龄计算', '报销请贴发票'], ['年假', '工龄'], 1), [{'index': 1, 'text': '年假最多 15 天，按工龄计算', 'score': 2}]),\n))",
        solution:
          'def chunk_text(text, size=10, overlap=2):\n    step = max(1, size - overlap)\n    return [text[i:i + size] for i in range(0, len(text), step) if text[i:i + size]]\n\ndef retrieve_top_k(chunks, query_terms, k=2):\n    terms = [str(t).lower() for t in query_terms if str(t)]\n    hits = []\n    for idx, chunk in enumerate(chunks):\n        lower = chunk.lower()\n        score = sum(1 for term in terms if term in lower)\n        if score > 0:\n            hits.append({"index": idx, "text": chunk, "score": score})\n    hits.sort(key=lambda item: (-item["score"], item["index"]))\n    return hits[:k]',
      },
    },
    {
      id: 'recall',
      kind: 'recall',
      title: '无提示回忆',
      prompt:
        '合上笔记用大白话回答：1）RAG 为什么要把大文档切片并留一点 Overlap 重叠？2）如果检索一步根本没找回正确答案，只靠换更贵的大模型有用吗？',
      checklist: [
        '控制塞给大模型的 Token 大小与噪声，同时用 Overlap 重叠防止刚好把跨界的一句话/词组切碎丢失语义',
        '垃圾进、垃圾出：没检索到正确段落时换再贵的模型也只能靠猜（或老实回答不知道），必须先查索引和切块质量',
      ],
    },
    {
      id: 'transfer',
      kind: 'transfer',
      title: '换个场景考考你',
      scenario:
        '你的 SaaS 系统有多家企业客户（租户 A 和租户 B），每家上传了自己的保密合同到同一个向量/检索库里。',
      prompt: '怎么防止租户 A 问问题时，把租户 B 的保密合同切片召回出来总结进答案里？',
      options: [
        {
          id: 'metadata-acl-filter',
          label:
            '每个切片入库时带上 `tenantId`，所有检索请求必须在数据库查询条件里强过滤 `WHERE tenant_id = 当前登录租户`（检索前硬过滤）',
          feedback:
            '太对了！在“检索前硬过滤”才能物理杜绝跨租户数据泄露；绝不能先全部混搜出来再指望大模型自己“假装没看见”。',
        },
        {
          id: 'prompt-dont-tell',
          label: '混在一起搜没关系，在提示词里写“如果文档属于其他公司请不要说出来”就行了',
          feedback:
            '只要把别人的密文塞进了大模型上下文，用户随时能用越狱话术套出来，这是严重的数据越权漏洞！',
        },
      ],
      answer: 'metadata-acl-filter',
    },
  ],
  review: {
    prompt: '回顾 RAG 检索增强系统的核心骨架与常见工程漏洞。',
    checklist: [
      '区分离线切片建索引与在线检索生成',
      '合理切片大小与 Overlap 防止截断语义',
      '多租户检索必须执行检索前元数据权限过滤',
    ],
    questions: [
      {
        id: 'q1',
        prompt: '下面哪一项最能帮助前端使用者信任并核对 RAG 客服给出的答案不是瞎编的？',
        options: [
          {
            id: 'citations',
            label: '在回答末尾附上引用的原始文档名称、段落切片与跳转链接（Citation）',
            feedback: '没错！可溯源的引用角标能让用户一键核对原文，大幅降低误导风险。',
          },
          {
            id: 'hide-source',
            label: '把资料来源藏起来不让用户看，显得 AI 特别聪明',
            feedback: '看不到出处时，用户根本不敢信涉及到合同、报销和政策的 AI 回答。',
          },
        ],
        answer: 'citations',
      },
    ],
  },
  evidence: {
    task: '假设你要给自己的产品文档搭一个微型问答助手，写明你的切块策略（按标题/段落大小+重叠）和引用出处展示方式。',
    checklist: ['说明了如何保留文档元信息用于溯源和权限过滤', '设计了未检索到内容时的拒答提示'],
  },
  sources: ['rag-paper', 'owasp-llm'],
  updatedAt: '2026-11-25',
};

export default lesson;
