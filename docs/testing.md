# Testing strategy

English | [中文](testing.zh.md)

Evidence matches the change surface: run the narrowest checks that would fail for this change's regression; never default to the full suite; never repeat a check that already passed. CI owns the exhaustive matrix (`pnpm run check:all`).

## Change surface → evidence

| Surface | Evidence |
|---|---|
| `src/**`, `tests/**` | Owning `tests/*.spec.ts` (or focused vitest path) + `pnpm run typecheck` when types move |
| `demo/**` | Focused demo/registry specs when the catalog contract changes; otherwise manual `pnpm run demo` |
| `scripts/**` | The matching `scripts/*.spec.ts` (each verify gate owns one) + `pnpm run doc-sync` or `check:all` when the gate graph moves |
| `.agents/notes/**` | `pnpm run doc-sync` |
| `.agents/{inbox,learning,skills}/**`, `ChangeLog.md`, `docs/release.md` | `pnpm run doc-sync` (paired contracts) + review; sparks, queue rows, and learning notes are ungated user content |
| `docs/**`, `README*` | `pnpm run doc-sync` (bilingual pairing) |

## Focused runs

```sh
pnpm exec vitest run tests/edge-label-side.spec.ts
pnpm exec vitest run scripts/verify-agent-note-format.spec.ts
pnpm run doc-sync
pnpm run check:ci
```

## Evolution order

Coverage gates are not enabled yet; introduce a global threshold first, then tighten per-file as risk concentrates. Tests describe behavior, not implementation: refactors leave tests alone; behavior changes move with their tests.
