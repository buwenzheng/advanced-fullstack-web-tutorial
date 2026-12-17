# M6 · 可观测性与自动化交付

## 目标

Trace ID 日志、非 root 容器、反向代理安全头、CI 门禁和回滚演练。

## 配套模板

- `m6-Dockerfile.sample`
- `m6-nginx.conf.sample`
- `m6-ci-checklist.md`

## 自检清单

1. 同一次失败可用同一 Trace ID 串起日志，且无密钥/PII。
2. 容器以非 root 运行，并能处理优雅停机信号。
3. PR 流水线运行测试、类型检查和依赖扫描。
4. 演练过回滚到上一版本。

证书与密钥只放部署环境，不要写进模板。
