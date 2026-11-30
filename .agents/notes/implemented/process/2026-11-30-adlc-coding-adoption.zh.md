# Agent Note: Replace ai-eng with adlc-coding process gates

Status: implemented

## Problem

`package.json` 仍通过已删除的 `ai-eng` CLI（`@neuravoxel/ai-eng` / ai-eng-kit）跑 `verify-notes`。本仓已具备 adlc-coding 门禁（`doc-sync` / `check:all`）与 `adlc-*` 技能，但站立指令、README、残留 kit 文档/工作流，以及若干技能仍点名旧工具。

## Decision

将本包配置为 **adlc-coding 采纳方**：

- 笔记/文档证据为 `pnpm run doc-sync`（以及 CI 的 `check:all`）；删除 `verify-notes` → `ai-eng` 脚本。
- 根 `AGENTS.md` 遵循 adlc-coding 约定（命令、双语文档、hook 归属），并保留产品 Design reference 段。
- `docs/architecture*` / `docs/testing*` 描述 aitopo 组成与证据面，而非 kit 安装器。
- 增加 `lint` / `lint:fix` / `postinstall`（lefthook），以及门禁图所需的 `tsx` / `oxlint` / `lefthook` 开发依赖。
- 删除 `.github/workflows/ai-eng.yml`、`docs/install-guide.md`、`docs/testing-policy.md`，以及已由 `adlc-*` 取代的 `kit-*` 技能。
- 将 pre-push / prose / archive 技能指向 `pnpm run doc-sync`。

之后从本地 adlc-coding checkout 用 `pnpm run create -- adopt …` 刷新（仅在有意覆盖 kit 归属文件时用 `--force`；没有计划时不要冲掉产品 Design reference 或 ChangeLog 历史）。

## Alternatives considered

- **对所有组件盲目 `adopt --force`：** 否决 — 会覆盖 `AGENTS.md` Design reference、`ChangeLog.md` 与 inbox `QUEUE.md`。
- **永久保留 `verify-notes` 别名：** 否决 — 笔记门禁一个名字即可；`doc-sync` 是已交付聚合。
- **重新引入 `@neuravoxel/ai-eng`：** 否决 — 用户已用 adlc-coding 替换该 kit。

## Consequences

- 贡献者跑 `pnpm run doc-sync` / `check:all`，不再跑 `ai-eng verify-notes`。
- [Lock ai-eng as a committed devDependency](./2026-09-09-lock-ai-eng-devdependency.md) 对当前安装已过时；[peer repository](../architecture/2026-09-09-peer-repository.md) 不再声称 ai-eng 钉死。
- 提案 [ai-eng init --upgrade](../../rejected/process/2026-09-11-ai-eng-init-upgrade-agents-merge.md) 因无意义而否决。
- `pnpm run check:ci`（lint + typecheck + test）已绿。完整 `doc-sync` 仍因**既有**双语配对债失败（大量历史笔记/文档缺 `.zh.md`）以及两处出仓链接——非本切割引入；本变更新增注记均已配对。
