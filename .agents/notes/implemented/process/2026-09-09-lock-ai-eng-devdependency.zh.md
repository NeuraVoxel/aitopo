# Agent Note: Lock @neuravoxel/ai-eng as a committed devDependency

Status: implemented

## Problem

要求贡献者 `pnpm add -D ../ai-eng-kit` 却不提交该变更，使本地搭建脆弱，并偏离正常包消费方式；CI 也重复检出一份 kit 兄弟树。

## Decision

对当前安装而言，本决策已被 [adlc-coding adoption](./2026-11-30-adlc-coding-adoption.md) **取代**：不再依赖 `@neuravoxel/ai-eng`；笔记/文档门禁为 `pnpm run doc-sync` / `check:all`，从本地 adlc-coding checkout 经 `create -- adopt` 刷新。

当 ai-eng-kit 仍是流程 kit 时，已交付规则是：把 `@neuravoxel/ai-eng` 作为 `devDependency` 钉在 `github:NeuraVoxel/ai-eng-kit#<sha>`（或等价 git）说明符上，并从该 lockfile 安装（CI 用 `AI_ENG_KIT_TOKEN` 鉴权），而不是兄弟检出或临时 `pnpm add`。

## Alternatives considered

- 仅兄弟安装并写明「不要提交」：否决 — 贡献者体验混乱。
- 等 harness 不再把 aitopo 当 workspace member submodule：否决 — 当时即可钉死 kit；对 harness 的影响已记录且暂时。

## Consequences

- 当前流程安装权威见 [adlc-coding adoption](./2026-11-30-adlc-coding-adoption.md)。
- 本包门禁不再需要 `AI_ENG_KIT_TOKEN`。
