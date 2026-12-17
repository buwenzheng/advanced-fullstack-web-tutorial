import type { LessonBody } from '@fullstack-lab/shared';

const lesson: LessonBody = {
  id: 'tree-bst-traversal',
  scenario:
    '文档站点要把目录树导出成面包屑和大纲。实现用递归先序遍历，本地几十个节点没问题。导入一份 1.2 万层的畸形 HTML 后，调用栈溢出，渲染进程直接崩溃。另一处搜索数字 ID 却在 BST 上做了整树扫描，把本该 O(log n) 的查找做成了 O(n)。',
  objectives: [
    {
      text: '分清前序/中序/后序/层序分别产出什么，并在 BST 上按大小关系只走一侧',
      evidence: '双语实现中序遍历与 BST 查找，覆盖空树与未命中',
    },
  ],
  activities: [
    {
      id: 'predict-inorder',
      kind: 'predict',
      title: '先猜一猜：BST 的哪一种遍历会得到有序序列？',
      prompt: '一棵二叉搜索树左子树都小于根，右子树都大于根。哪种遍历会按从小到大输出节点？',
      options: [
        {
          id: 'opt-inorder',
          label: '中序：先左、再根、再右',
          feedback: '对。中序正好把 BST 展开成升序。',
        },
        {
          id: 'opt-preorder',
          label: '前序：先根再左右，所以天然有序',
          feedback: '前序先输出根，序列通常不是有序的。',
        },
      ],
      answer: 'opt-inorder',
    },
    {
      id: 'explain-tree',
      kind: 'explain',
      title: '机制拆解：遍历顺序与 BST 剪枝',
      blocks: [
        {
          type: 'text',
          text: '树遍历是在规定“何时访问当前节点”。前序适合复制/序列化结构，后序适合先处理子树再删父节点，层序用队列按深度推进，适合最短层级距离。BST 查找利用有序性：目标小于当前值就只去左边，否则只去右边。树退化成链表时，高度变成 n，BST 优势消失，需要平衡或改用哈希。',
        },
        {
          type: 'list',
          ordered: false,
          items: [
            'DOM / AST 通常是树：先序对应“先看到父节点再看孩子”',
            '层序对应“按目录深度一层层展开”',
            '递归深度等于树高，畸形深树必须改显式栈并设上限',
          ],
        },
        {
          type: 'compare',
          left: {
            title: '用对遍历',
            items: ['中序拿 BST 有序结果', '层序求最少边数层级', '后序做依赖子树的汇总'],
          },
          right: {
            title: '常见误用',
            items: [
              '在 BST 上仍全树扫描',
              '对用户可控深度的树做无上限递归',
              '把图当树遍历却不做 visited，遇到共享节点重复或死循环',
            ],
          },
        },
        {
          type: 'callout',
          tone: 'boundary',
          text: '反模式边界：解析外部 HTML/AST 时禁止无深度上限的递归下降。超过 `maxDepth` 直接失败。BST 只在“按序查找且树大致平衡”时划算；大量随机插入却不维护平衡时，应改用哈希表或平衡树。',
        },
      ],
    },
    {
      id: 'sim-tree-walk',
      kind: 'simulator',
      title: '推演：按依赖顺序访问节点',
      simulator: 'dsa-visualizer',
      presetId: 'dsa-graph',
      failureMode: 'dsa-graph-cycle',
      prompt: '先按无环顺序访问节点，再切到成环故障。对照树遍历：树没有环，但仍要控制深度。',
      explorationGoal: '看到访问顺序如何被结构约束，以及成环时无法完成拓扑式推进。',
    },
    {
      id: 'code-bst',
      kind: 'code',
      title: '动手：中序遍历与 BST 查找',
      prompt:
        '节点形如 `{val, left, right}`，空孩子为 `null`/`None`。实现 `inorder(root)` / `inorder(root)` 返回中序值列表；实现 `bst_contains(root, target)` / `bstContains(root, target)`，在 BST 上查找，不得扫描整棵树的所有节点（测试用结构保证走错边会失败）。',
      hints: [
        '中序：递归左子树、收集当前值、再右子树。',
        'BST 查找：`target < val` 只走 left，否则只走 right。',
      ],
      python: {
        starter: `def inorder(root):
    return []


def bst_contains(root, target: int) -> bool:
    return False
`,
        tests: `tree = {
    "val": 4,
    "left": {"val": 2, "left": {"val": 1, "left": None, "right": None}, "right": {"val": 3, "left": None, "right": None}},
    "right": {"val": 6, "left": None, "right": None},
}
assert inorder(tree) == [1, 2, 3, 4, 6]
assert inorder(None) == []
assert bst_contains(tree, 3) is True
assert bst_contains(tree, 5) is False
assert bst_contains(None, 1) is False
`,
        solution: `def inorder(root):
    if root is None:
        return []
    return inorder(root["left"]) + [root["val"]] + inorder(root["right"])


def bst_contains(root, target: int) -> bool:
    node = root
    while node is not None:
        if node["val"] == target:
            return True
        node = node["left"] if target < node["val"] else node["right"]
    return False
`,
      },
      js: {
        starter: `function inorder(root) {
  return [];
}

function bstContains(root, target) {
  return false;
}
`,
        tests: `const tree = {
  val: 4,
  left: { val: 2, left: { val: 1, left: null, right: null }, right: { val: 3, left: null, right: null } },
  right: { val: 6, left: null, right: null },
};
if (JSON.stringify(inorder(tree)) !== '[1,2,3,4,6]') throw new Error('inorder');
if (JSON.stringify(inorder(null)) !== '[]') throw new Error('empty inorder');
if (bstContains(tree, 3) !== true) throw new Error('hit');
if (bstContains(tree, 5) !== false) throw new Error('miss');
if (bstContains(null, 1) !== false) throw new Error('empty tree');
`,
        solution: `function inorder(root) {
  if (!root) return [];
  return inorder(root.left).concat([root.val], inorder(root.right));
}

function bstContains(root, target) {
  let node = root;
  while (node) {
    if (node.val === target) return true;
    node = target < node.val ? node.left : node.right;
  }
  return false;
}
`,
      },
    },
    {
      id: 'recall-tree',
      kind: 'recall',
      title: '遮蔽回忆：四种遍历各自产出什么？',
      prompt: '合上讲解后回答：',
      checklist: ['中序与 BST 有序的关系', '为什么深树不能无上限递归'],
    },
    {
      id: 'transfer-outline',
      kind: 'transfer',
      title: '迁移：导出文档大纲',
      scenario: '需要先输出父标题，再输出其子标题，最后才是下一个兄弟标题。',
      prompt: '该用哪种遍历？',
      options: [
        {
          id: 'opt-preorder',
          label: '前序：先访问当前节点，再递归子树',
          feedback: '对。大纲就是先父后子。',
        },
        {
          id: 'opt-postorder',
          label: '后序：先把所有子树输出完再输出父标题',
          feedback: '后序会让子标题出现在父标题前面。',
        },
      ],
      answer: 'opt-preorder',
    },
  ],
  review: {
    prompt: '复习树遍历：',
    checklist: ['四种访问时机', 'BST 只走一侧'],
    questions: [
      {
        id: 'q-degenerate',
        prompt: 'BST 退化成链表后，查找复杂度会变成？',
        options: [
          { id: 'a-on', label: 'O(n)，因为每次只能排除一个节点', feedback: '正确。' },
          { id: 'a-log', label: '仍然是 O(log n)', feedback: '高度不再是对数。' },
        ],
        answer: 'a-on',
      },
    ],
  },
  evidence: {
    task: '跑通中序与 BST 查找测试。',
    checklist: ['中序结果有序', '未命中返回 false'],
  },
  sources: ['python-docs', 'mdn-http'],
  updatedAt: '2026-12-17',
};

export default lesson;
