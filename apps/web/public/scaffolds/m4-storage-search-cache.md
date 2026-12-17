# M4 · 持久化存储与检索缓存

## 目标

外键约束、多表统计、索引、FTS5、零停机迁移和 Cache-Aside。

## 自检命令示例

```bash
# 使用本地 SQLite 文件，不要把生产库连到实验脚本
sqlite3 knowledge.db "PRAGMA foreign_keys = ON;"
sqlite3 knowledge.db "EXPLAIN QUERY PLAN SELECT id FROM docs WHERE slug = 'intro';"
sqlite3 knowledge.db "SELECT doc_id FROM docs_fts WHERE docs_fts MATCH 'rag' ORDER BY bm25(docs_fts);"
```

## 自检清单

1. 删除父记录时，外键拦住孤儿文档。
2. 核心查询的 EXPLAIN 走索引，而不是无条件全表扫描。
3. 扣减配额使用事务条件更新。
4. 缓存更新遵循先写库再删缓存。

## ADR 提示

文档规模还不大时，先用关系库 FTS。延迟或聚合需求越过阈值后再拆搜索引擎。
