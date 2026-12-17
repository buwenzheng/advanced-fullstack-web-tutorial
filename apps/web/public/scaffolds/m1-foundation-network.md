# M1 · 工程基线与加密通信层

## 目标

建立可协作的 Git 基线、防密钥入库钩子，以及本地 HTTPS/CORS 自检。

## 建议目录

```text
capstone/
  .gitignore
  .git/hooks/pre-commit   # 可从 m1-pre-commit.sample 复制
  server/
  web/
```

## `.gitignore` 最小集合

```text
.env
.env.*
!.env.example
*.pem
*.key
id_ed25519
id_rsa
```

## 自检命令

```bash
git status
git log --oneline -5
git grep -n "BEGIN .*PRIVATE KEY" || true
git grep -n "AKIA" || true
```

本地接口自检：

- 非法 JSON / 越界数字返回 400
- CORS 只放行白名单源
- 不要同时使用 `Access-Control-Allow-Origin: *` 与凭证

## ADR 提示

决策焦点：前后端通信与环境配置隔离。  
不要把配置硬编码进前端，也不要用通配符 CORS 图省事。
