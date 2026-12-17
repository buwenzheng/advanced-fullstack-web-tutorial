# M6 CI 检查清单

在拉取请求上至少运行：

```bash
pnpm format:check
pnpm lint
pnpm typecheck
pnpm test
pnpm build
pnpm budget
pnpm validate:all -- --require-all
```

依赖与镜像扫描使用团队已有工具。扫描失败应阻断合并，而不是只发通知。

回滚演练：保留上一版本产物，确认 3 分钟内能切回。
