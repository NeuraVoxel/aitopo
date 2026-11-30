# Architecture

English | [中文](architecture.zh.md)

`@neuravoxel/aitopo` is a canvas topology engine. Agent workflow and documentation gates follow the adlc-coding rule set (`run-gates`, lefthook, Agent Notes, `adlc-*` skills). This file is the map to read before changing `scripts/`, `docs/`, or `.agents/` process surfaces; engine design lives in the dated docs under `docs/` and in [Agent Notes](../.agents/notes/README.md).

## Composition

| Directory | Responsibility |
|---|---|
| `src/` | Engine: protocol, scene, views, render, interactions |
| `demo/` | React showcase shell (not part of the published engine API) |
| `tests/` | Behavior specs for protocol and UI |
| `scripts/` | The `run-gates.ts` orchestrator and verify scripts; process infrastructure that never imports engine business code |
| `docs/` | This architecture map, the [testing strategy](testing.md), the [release contract](release.md), and product design docs |
| `.agents/` | Decision records (`notes/`), the spark inbox and learning retrospectives, research captures, and workflow skills (`adlc-*` plus product skills such as `topo-diagram`) |

## Language policy

Human-facing contracts are English-primary with a `.zh.md` Chinese counterpart updated in the same change: `README.md`, `docs/*.md`, `.agents/notes/**/*.md`, and the inbox and learning READMEs. `AGENTS.md` and the `.agents/skills/*/SKILL.md` files stay English-only — agent-facing, to bound model context. Inbox sparks, `QUEUE.md`, learning notes, and `ChangeLog.md` are single-language by design and outside the pairing gate. `pnpm run doc-sync` rejects missing, orphaned, or structurally drifted counterparts.

## Typechecking scope

Application typecheck is owned by this package: `pnpm run typecheck` runs `tsc` for `tsconfig.json` (engine) and `demo/tsconfig.json` (showcase). Gate scripts under `scripts/` execute via `tsx` without a separate publish build.

## Gate system

`pnpm run check:ci` is `scripts/run-gates.ts ci-primary`. The runner only schedules the aggregate graph (spawn commands, `needs` dependencies, bounded parallelism, fail-fast per stage) and never parses a toolchain — adding a lane means adding Gate definitions, not runner changes. Current graph:

- `ci-primary`: lint, typecheck, test — one parallel stage.
- `doc-sync`: bilingual doc pairing, agent note classification, agent note format, frozen archive integrity, documentation reference integrity — one parallel stage.
- `check-all`: both of the above; this is what CI runs.

Reference integrity covers repository-relative Markdown links in the paired corpus (`pairedDirs` plus `pairedRootFiles`, imported from the pairing gate); external URLs, protocol-relative targets, pure anchors, and paths written inside code spans or fenced blocks are out of scope.

Extension points:

- **New verify gate**: `scripts/verify-<invariant>.ts` with a spec proving it rejects one invalid case, wired into `gatesForMode`.
- **New lane** (for example `ci-web`): extend the `Mode` union and `gatesForMode`; the runner body does not change.

Git hook ownership: pre-commit runs fast staged-file checks only (lint --fix, trailing whitespace), pre-push runs typecheck only, and CI owns the exhaustive matrix. Fast local checkpoints are the price of hooks that stay installed.

## Rule-set provenance

Process scaffolding (gates, note format, `adlc-*` skills, lefthook) is refreshed from a local **adlc-coding** kit checkout via `create -- adopt`, not from a deleted `ai-eng` / `@neuravoxel/ai-eng` package. Product Design reference rules stay in this repository's [AGENTS.md](../AGENTS.md).
