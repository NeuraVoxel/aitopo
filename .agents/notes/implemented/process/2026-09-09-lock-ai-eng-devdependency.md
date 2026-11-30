# Agent Note: Lock @neuravoxel/ai-eng as a committed devDependency

Status: implemented

## Problem

Requiring contributors to `pnpm add -D ../ai-eng-kit` without committing the change made local setup brittle and diverged from normal package consumption, while CI duplicated a sibling checkout of the kit.

## Decision

This decision is **superseded** for current installs by [adlc-coding adoption](./2026-11-30-adlc-coding-adoption.md): `@neuravoxel/ai-eng` is not a dependency; notes/docs gates run as `pnpm run doc-sync` / `check:all`, refreshed from a local adlc-coding checkout via `create -- adopt`.

When ai-eng-kit was still the process kit, the shipped rule was: commit `@neuravoxel/ai-eng` as a `devDependency` pinned to a `github:NeuraVoxel/ai-eng-kit#<sha>` (or equivalent git) specifier, and install from that lockfile (CI authenticated with `AI_ENG_KIT_TOKEN`) rather than a sibling checkout or transient `pnpm add`.

## Alternatives considered

- Keep sibling-only install and document "do not commit": rejected — confusing contributor DX.
- Wait until harness stops submoduling aitopo as a workspace member: rejected — aitopo can lock the kit now; harness impact is documented and temporary.

## Consequences

- Current authority for process installs is [adlc-coding adoption](./2026-11-30-adlc-coding-adoption.md).
- No `AI_ENG_KIT_TOKEN` is required for this package's gates.
