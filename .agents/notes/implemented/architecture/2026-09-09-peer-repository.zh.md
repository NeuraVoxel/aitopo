# Agent Note: AITopo peer repository

Status: implemented

## Problem

The engine could not iterate independently while living only as first-party sources under deepseek-harness `vendor/aitopo`.

## Decision

`@neuravoxel/aitopo` develops in this private peer repository (`NeuraVoxel/aitopo`). Agent workflow follows the adlc-coding rule set (in-tree `doc-sync` / `check:all`; see [adlc-coding adoption](../process/2026-11-30-adlc-coding-adoption.md)). deepseek-harness consumes this repo via git submodule (then npm). Engine purity (no React, Cordis, or `@deepseek-ai/dsh-*`) remains mandatory.

## Alternatives considered

- Remain first-party under harness `vendor/`: rejected — blocks independent release cadence.
- Depend on harness process gates directly: rejected — peers own their process kit (formerly ai-eng-kit; now adlc-coding).

## Consequences

- Design docs under `docs/` stay in this repo.
- Session UI adapters stay in deepseek-harness `plugins/agent-observe`.
- Process gates are in-tree; no private kit token is required for `pnpm install` of this package's tooling.
- deepseek-harness may still submodule this tree as a workspace member; consuming via package dependency remains an option.
