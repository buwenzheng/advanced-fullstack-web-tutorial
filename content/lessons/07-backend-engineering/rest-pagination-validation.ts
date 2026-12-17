import type { LessonBody } from '@fullstack-lab/shared';

const lesson: LessonBody = {
  id: 'rest-pagination-validation',
  scenario:
    '文章列表用 `OFFSET 100000 LIMIT 20` 做深分页，数据库先丢掉前十万行再取 20 行，越翻越慢。更新资料接口又把请求体整包 `Object.assign(user, body)`，客户端多传 `role: "admin"` 就完成了批量赋值提权。',
  objectives: [
    {
      text: '用稳定排序和游标分页替代深 OFFSET，并用允许名单 DTO 防止 Mass Assignment',
      evidence: '实现游标分页和字段允许名单，拒绝未知提权字段',
    },
  ],
  activities: [
    {
      id: 'predict-offset',
      kind: 'predict',
      title: '先猜一猜：翻到第 5000 页为什么突然变慢？',
      prompt: '列表按时间倒序，使用 OFFSET 很大的分页。数据库通常要做什么？',
      options: [
        {
          id: 'opt-skip-rows',
          label: '仍要扫描并丢弃前面大量行，OFFSET 越大越慢',
          feedback: '对。深分页应改用基于稳定排序键的游标。',
        },
        {
          id: 'opt-jump',
          label: '数据库能直接跳到第 100000 行，成本和第一页一样',
          feedback: '没有这种免费跳跃，除非有特殊物理布局且查询匹配。',
        },
      ],
      answer: 'opt-skip-rows',
    },
    {
      id: 'explain-rest',
      kind: 'explain',
      title: '机制拆解：资源、游标与 DTO 允许名单',
      blocks: [
        {
          type: 'text',
          text: 'REST 把资源暴露成稳定 URL，用合适的方法表达读写。分页要带稳定排序，例如 `(created_at, id)`。游标分页记住上一页最后一条的排序键，下一页从“比它更旧”的位置继续，避免深 OFFSET。写入接口只接受明确字段：`title`、`bio` 可以改，`role`、`id`、`balance` 不能由客户端指定。',
        },
        {
          type: 'compare',
          left: {
            title: '游标分页',
            items: ['性能不随页码线性恶化', '需要稳定且唯一的排序键', '适合无限滚动和深翻页'],
          },
          right: {
            title: 'OFFSET 分页',
            items: ['实现简单，可跳页', '深页成本高', '并发插入时容易重复或漏项'],
          },
        },
        {
          type: 'callout',
          tone: 'boundary',
          text: '反模式边界：禁止把请求体直接合并进持久化对象。服务端必须用允许名单构造 DTO，并在服务端重新计算权限相关字段。分页 limit 也要封顶，防止一次拉走整表。',
        },
      ],
    },
    {
      id: 'code-cursor-dto',
      kind: 'code',
      title: '动手：游标分页与资料更新 DTO',
      prompt:
        '1）`page_after(items, cursor, limit)` / `pageAfter(items, cursor, limit)`：`items` 已按 `id` 升序，元素为 `{id, title}`。返回 `id > cursor` 的前 `limit` 条；`cursor` 为 `None`/`null` 时从开头取。`limit` 最大按 50 处理。2）`apply_profile_patch(current, patch)` / `applyProfilePatch(current, patch)`：只允许更新 `displayName` 与 `bio`，忽略其他键，返回新对象，不修改入参。',
      hints: ['先过滤再切片。', 'DTO 用允许名单拷贝字段。'],
      python: {
        starter: `def page_after(items, cursor, limit):
    return items


def apply_profile_patch(current, patch):
    current.update(patch)
    return current
`,
        tests: `items = [{"id": 1, "title": "a"}, {"id": 2, "title": "b"}, {"id": 3, "title": "c"}]
assert page_after(items, None, 2) == [{"id": 1, "title": "a"}, {"id": 2, "title": "b"}]
assert page_after(items, 2, 10) == [{"id": 3, "title": "c"}]
src = {"displayName": "Ann", "bio": "hi", "role": "user"}
got = apply_profile_patch(src, {"displayName": "Bea", "role": "admin", "bio": "yo"})
assert got == {"displayName": "Bea", "bio": "yo", "role": "user"}
assert src["role"] == "user"
`,
        solution: `def page_after(items, cursor, limit):
    cap = 50 if limit > 50 else max(limit, 0)
    filtered = items if cursor is None else [it for it in items if it["id"] > cursor]
    return filtered[:cap]


def apply_profile_patch(current, patch):
    next_obj = dict(current)
    for key in ("displayName", "bio"):
        if key in patch:
            next_obj[key] = patch[key]
    return next_obj
`,
      },
      js: {
        starter: `function pageAfter(items, cursor, limit) {
  return items;
}

function applyProfilePatch(current, patch) {
  return Object.assign(current, patch);
}
`,
        tests: `const items = [{ id: 1, title: 'a' }, { id: 2, title: 'b' }, { id: 3, title: 'c' }];
if (JSON.stringify(pageAfter(items, null, 2)) !== JSON.stringify([{ id: 1, title: 'a' }, { id: 2, title: 'b' }])) throw new Error('first page');
if (JSON.stringify(pageAfter(items, 2, 10)) !== JSON.stringify([{ id: 3, title: 'c' }])) throw new Error('cursor');
const src = { displayName: 'Ann', bio: 'hi', role: 'user' };
const got = applyProfilePatch(src, { displayName: 'Bea', role: 'admin', bio: 'yo' });
if (JSON.stringify(got) !== JSON.stringify({ displayName: 'Bea', bio: 'yo', role: 'user' })) throw new Error('dto');
if (src.role !== 'user') throw new Error('mutated');
`,
        solution: `function pageAfter(items, cursor, limit) {
  const cap = limit > 50 ? 50 : Math.max(limit, 0);
  const filtered = cursor == null ? items : items.filter((it) => it.id > cursor);
  return filtered.slice(0, cap);
}

function applyProfilePatch(current, patch) {
  const next = { ...current };
  if (Object.prototype.hasOwnProperty.call(patch, 'displayName')) next.displayName = patch.displayName;
  if (Object.prototype.hasOwnProperty.call(patch, 'bio')) next.bio = patch.bio;
  return next;
}
`,
      },
    },
    {
      id: 'recall-rest',
      kind: 'recall',
      title: '遮蔽回忆：深分页和批量赋值',
      prompt: '合上讲解后回答：',
      checklist: ['游标分页依赖什么排序条件', '为什么 role 不能出现在资料更新允许名单'],
    },
    {
      id: 'transfer-admin-patch',
      kind: 'transfer',
      title: '迁移：管理端更新用户',
      scenario: '管理端确实需要改角色，但普通用户资料接口与它共用同一处理器。',
      prompt: '更安全的拆法是？',
      options: [
        {
          id: 'opt-separate-dto',
          label: '普通资料接口继续用窄允许名单；改角色走单独的授权接口并做服务端鉴权',
          feedback: '对。权限字段不能混进普通 DTO。',
        },
        {
          id: 'opt-same-assign',
          label: '继续 Object.assign，只是前端不展示 role 输入框',
          feedback: '隐藏字段挡不住直接调用 API。',
        },
      ],
      answer: 'opt-separate-dto',
    },
  ],
  review: {
    prompt: '复习分页与 DTO：',
    checklist: ['limit 封顶', '允许名单'],
    questions: [
      {
        id: 'q-cursor-insert',
        prompt: '翻页期间有新文章插入时，游标分页通常比 OFFSET 更稳，原因是？',
        options: [
          {
            id: 'a-anchor',
            label: '它锚定上一页的排序键，而不是依赖会漂移的行号偏移',
            feedback: '正确。',
          },
          {
            id: 'a-lock-table',
            label: '游标分页会锁住整张表直到用户翻完',
            feedback: '不需要也不应该这样锁表。',
          },
        ],
        answer: 'a-anchor',
      },
    ],
  },
  evidence: {
    task: '跑通游标分页与 DTO 测试。',
    checklist: ['深页不再依赖 OFFSET', 'role 不能被普通补丁改写'],
  },
  sources: ['owasp-api-top-10', 'mdn-http'],
  updatedAt: '2026-12-17',
};

export default lesson;
