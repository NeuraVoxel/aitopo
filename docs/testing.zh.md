# Testing strategy

[English](testing.md) | 中文

证据匹配变更面：只跑会暴露本次回归的最窄检查；从不默认跑全仓套件；已通过的检查不重复。穷举矩阵归 CI（`pnpm run check:all`）。

## Change surface → evidence

| Surface | Evidence |
|---|---|
| `src/**`、`tests/**` | 对应的 `tests/*.spec.ts`（或聚焦 vitest 路径）；类型变动时加 `pnpm run typecheck` |
| `demo/**` | 目录合同变动时跑 demo/registry 规格；否则手动 `pnpm run demo` |
| `scripts/**` | 对应的 `scripts/*.spec.ts`（每个 verify 门禁各有一份）；门禁图变动时加 `pnpm run doc-sync` 或 `check:all` |
| `.agents/notes/**` | `pnpm run doc-sync` |
| `.agents/{inbox,learning,skills}/**`、`ChangeLog.md`、`docs/release.md` | `pnpm run doc-sync`（配对合同）+ 评审；spark、排队行与学习笔记是不设门禁的用户内容 |
| `docs/**`、`README*` | `pnpm run doc-sync`（双语文档配对） |

## Focused runs

```sh
pnpm exec vitest run tests/edge-label-side.spec.ts
pnpm exec vitest run scripts/verify-agent-note-format.spec.ts
pnpm run doc-sync
pnpm run check:ci
```

## Evolution order

覆盖率门禁尚未启用；先设全局阈值，再按风险收紧到文件级。测试描述行为而非实现：重构不改测试；行为变更与测试同迁。
