# Agent Note: Replace ai-eng with adlc-coding process gates

Status: implemented

## Problem

`package.json` still ran `verify-notes` through the deleted `ai-eng` CLI (`@neuravoxel/ai-eng` / ai-eng-kit). The repository already carried adlc-coding gates (`doc-sync` / `check:all`) and `adlc-*` skills, but standing orders, README, leftover kit docs/workflow, and several skills still named the old tool.

## Decision

Configure this package as an **adlc-coding adopter**:

- Notes/docs evidence is `pnpm run doc-sync` (and CI `check:all`); the `verify-notes` → `ai-eng` script is removed.
- Root `AGENTS.md` follows adlc-coding conventions (commands, paired docs, hooks ownership) and keeps the product Design reference section.
- `docs/architecture*` / `docs/testing*` describe aitopo composition and evidence surfaces, not the kit installer.
- Add `lint` / `lint:fix` / `postinstall` (lefthook) plus `tsx` / `oxlint` / `lefthook` devDependencies required by the gate graph.
- Delete `.github/workflows/ai-eng.yml`, `docs/install-guide.md`, `docs/testing-policy.md`, and obsolete `kit-*` skills (superseded by `adlc-*`).
- Point pre-push / prose / archive skills at `pnpm run doc-sync`.

Refresh later from a local adlc-coding checkout with `pnpm run create -- adopt …` (use `--force` only when intentionally overwriting kit-owned files; never wipe product Design reference or ChangeLog history without a plan).

## Alternatives considered

- **Blind `adopt --force` of all components:** rejected — would overwrite `AGENTS.md` Design reference, `ChangeLog.md`, and inbox `QUEUE.md`.
- **Keep a `verify-notes` alias forever:** rejected — one name for notes gates; `doc-sync` is the shipped aggregate.
- **Vend `@neuravoxel/ai-eng` again:** rejected — user replaced that kit with adlc-coding.

## Consequences

- Contributors run `pnpm run doc-sync` / `check:all` instead of `ai-eng verify-notes`.
- [Lock ai-eng as a committed devDependency](./2026-09-09-lock-ai-eng-devdependency.md) is superseded for current installs; [peer repository](../architecture/2026-09-09-peer-repository.md) no longer claims an ai-eng pin.
- Proposed [ai-eng init --upgrade](../../rejected/process/2026-09-11-ai-eng-init-upgrade-agents-merge.md) is rejected as moot.
- `pnpm run check:ci` (lint + typecheck + test) is green. Full `doc-sync` still fails on **pre-existing** bilingual pairing debt (many historical notes/docs lack `.zh.md`) and two out-of-repo links in dated design docs — not introduced by this cut; new notes in this change ship paired.
