import type { LessonBody } from '@fullstack-lab/shared';

const lesson: LessonBody = {
  id: 'union-find-connectivity',
  scenario:
    '社交产品要判断两个账号是否在同一关注连通块。每次查询都从一人 BFS 整张图，晚高峰好友关系有上百万条边，资料页 P99 升到数秒。运营又不断合并账号，图在动态变化，缓存的连通结果频繁失效。',
  objectives: [
    {
      text: '用并查集维护动态连通性，理解路径压缩与按秩合并如何接近常数查询',
      evidence: '双语实现 union/find，合并后同一集合查询为真，未合并为假',
    },
  ],
  activities: [
    {
      id: 'predict-bfs-each',
      kind: 'predict',
      title: '先猜一猜：每次查询都 BFS，瓶颈在哪？',
      prompt: '图很大，查询“是否连通”非常频繁，偶尔才新增一条边。每次查询都 BFS 的问题是？',
      options: [
        {
          id: 'opt-repeat-walk',
          label: '每次查询都可能走大量边，重复劳动；并查集把连通关系压缩成代表元比较',
          feedback: '对。动态连通更适合并查集，而不是每次重搜。',
        },
        {
          id: 'opt-bfs-always',
          label: 'BFS 已经是最优，只是机器不够',
          feedback: '查询形态决定结构选型，不是只靠加机器。',
        },
      ],
      answer: 'opt-repeat-walk',
    },
    {
      id: 'explain-uf',
      kind: 'explain',
      title: '机制拆解：代表元、合并与压缩',
      blocks: [
        {
          type: 'text',
          text: '并查集给每个元素一个父指针。`find(x)` 顺着父指针找到根，根就是这个集合的代表。`union(a,b)` 把两个根连起来。路径压缩让沿途节点直接指向根；按秩合并让矮树挂到高树下。两者一起，均摊成本几乎是常数。它擅长回答“是否同一集合”，不擅长给出具体路径。',
        },
        {
          type: 'compare',
          left: {
            title: '并查集适合',
            items: [
              '动态加边后的连通询问',
              '账户合并、网络分区、朋友圈数量',
              '只关心是否连通，不关心路径',
            ],
          },
          right: {
            title: '不适合',
            items: [
              '需要最短路径或具体路线',
              '频繁删边：标准并查集不支持高效拆分',
              '要把集合里所有成员列出来时，还得另维护成员表',
            ],
          },
        },
        {
          type: 'callout',
          tone: 'boundary',
          text: '反模式边界：不要用并查集回答“怎么走过去”。需要路径时仍要用 BFS/DFS。并查集节点编号必须落在预分配范围内，外部传入的陌生 ID 要先映射，禁止无限扩容字典却不设上限。',
        },
      ],
    },
    {
      id: 'code-union-find',
      kind: 'code',
      title: '动手：实现并查集',
      prompt:
        '实现 `UnionFind` 类。构造函数接收 `n`，初始每个点自成集合。`find(x)` 返回代表元；`union(a, b)` 合并；`connected(a, b)` 返回是否同一集合。Python 与 JS 方法名保持一致：`find` / `union` / `connected`。',
      hints: ['parent[i] 初始为 i。', 'find 时做路径压缩；union 时把一个根挂到另一个根。'],
      python: {
        starter: `class UnionFind:
    def __init__(self, n: int):
        pass

    def find(self, x: int) -> int:
        return x

    def union(self, a: int, b: int) -> None:
        return None

    def connected(self, a: int, b: int) -> bool:
        return False
`,
        tests: `uf = UnionFind(5)
assert uf.connected(0, 1) is False
uf.union(0, 1)
uf.union(1, 2)
assert uf.connected(0, 2) is True
assert uf.connected(0, 3) is False
uf.union(3, 4)
assert uf.connected(3, 4) is True
assert uf.find(0) == uf.find(2)
`,
        solution: `class UnionFind:
    def __init__(self, n: int):
        self.parent = list(range(n))
        self.rank = [0] * n

    def find(self, x: int) -> int:
        if self.parent[x] != x:
            self.parent[x] = self.find(self.parent[x])
        return self.parent[x]

    def union(self, a: int, b: int) -> None:
        ra, rb = self.find(a), self.find(b)
        if ra == rb:
            return
        if self.rank[ra] < self.rank[rb]:
            self.parent[ra] = rb
        elif self.rank[ra] > self.rank[rb]:
            self.parent[rb] = ra
        else:
            self.parent[rb] = ra
            self.rank[ra] += 1

    def connected(self, a: int, b: int) -> bool:
        return self.find(a) == self.find(b)
`,
      },
      js: {
        starter: `class UnionFind {
  constructor(n) {}
  find(x) { return x; }
  union(a, b) {}
  connected(a, b) { return false; }
}
`,
        tests: `const uf = new UnionFind(5);
if (uf.connected(0, 1) !== false) throw new Error('initial');
uf.union(0, 1);
uf.union(1, 2);
if (uf.connected(0, 2) !== true) throw new Error('merged');
if (uf.connected(0, 3) !== false) throw new Error('separate');
uf.union(3, 4);
if (uf.connected(3, 4) !== true) throw new Error('second set');
if (uf.find(0) !== uf.find(2)) throw new Error('same root');
`,
        solution: `class UnionFind {
  constructor(n) {
    this.parent = Array.from({ length: n }, (_, i) => i);
    this.rank = Array(n).fill(0);
  }
  find(x) {
    if (this.parent[x] !== x) this.parent[x] = this.find(this.parent[x]);
    return this.parent[x];
  }
  union(a, b) {
    const ra = this.find(a);
    const rb = this.find(b);
    if (ra === rb) return;
    if (this.rank[ra] < this.rank[rb]) this.parent[ra] = rb;
    else if (this.rank[ra] > this.rank[rb]) this.parent[rb] = ra;
    else {
      this.parent[rb] = ra;
      this.rank[ra] += 1;
    }
  }
  connected(a, b) {
    return this.find(a) === this.find(b);
  }
}
`,
      },
    },
    {
      id: 'recall-uf',
      kind: 'recall',
      title: '遮蔽回忆：并查集回答什么、不回答什么？',
      prompt: '合上讲解后回答：',
      checklist: ['find 返回的代表元是什么', '为什么删边不适合标准并查集'],
    },
    {
      id: 'transfer-merge-account',
      kind: 'transfer',
      title: '迁移：账号合并后的资料页',
      scenario: '客服把账号 18 合并进账号 3，之后要判断任意两个账号是否已是同一主体。',
      prompt: '查询路径怎么选？',
      options: [
        {
          id: 'opt-uf-query',
          label: '合并时 union，查询时比较 find 代表元',
          feedback: '对。这正是并查集的主场。',
        },
        {
          id: 'opt-bfs-page',
          label: '每次打开资料页都从当前账号 BFS 全图',
          feedback: '查询太频繁，重搜成本不可接受。',
        },
      ],
      answer: 'opt-uf-query',
    },
  ],
  review: {
    prompt: '复习并查集：',
    checklist: ['路径压缩', '只回答连通性'],
    questions: [
      {
        id: 'q-path',
        prompt: '已经知道两点连通，还想输出一条具体好友路径，并查集够不够？',
        options: [
          {
            id: 'a-not-enough',
            label: '不够。并查集不保存路径，需要再跑 BFS/DFS',
            feedback: '正确。',
          },
          {
            id: 'a-parent-path',
            label: '够。顺着 parent 指针走就能得到原图路径',
            feedback: 'parent 是压缩后的代表关系，不是原图路径。',
          },
        ],
        answer: 'a-not-enough',
      },
    ],
  },
  evidence: {
    task: '跑通并查集合并与查询测试。',
    checklist: ['传递合并后 connected 为真', '未合并集合保持分离'],
  },
  sources: ['python-docs', 'system-design-primer'],
  updatedAt: '2026-12-17',
};

export default lesson;
