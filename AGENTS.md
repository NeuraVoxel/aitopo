# AGENTS.md

`@neuravoxel/aitopo` — canvas topology engine for AI graphs. Agent workflow follows the adlc-coding engineering rule set (`run-gates`, lefthook, Agent Notes, `adlc-*` skills). The gate system is orchestrated solely by `scripts/run-gates.ts`. Read [docs/architecture.md](docs/architecture.md) before changing process / docs tooling. Subtrees under `.agents/notes/` and `scripts/` may carry their own `AGENTS.md` supplements.

## Commands

```sh
pnpm install          # also installs lefthook hooks via postinstall
pnpm run check:ci     # gate aggregate: lint + typecheck + test
pnpm run check:all    # ci-primary + doc-sync; this is what CI runs
pnpm run doc-sync     # documentation gates (pairing, notes, references)
pnpm test
pnpm run typecheck
pnpm run demo
```

`typecheck` / `lint` / `test` run standalone. Select test evidence by change surface ([docs/testing.md](docs/testing.md)); never default to the full suite.

## Core conventions

- **English-primary, paired docs.** Human-facing docs (`README.md`, `docs/*.md`, `.agents/notes/**/*.md`) are written in English with a `.zh.md` Chinese counterpart updated in the same change; `AGENTS.md` is the only exemption, staying English-only to bound agent context ([language policy](docs/architecture.md#language-policy)). `pnpm run doc-sync` rejects missing, orphaned, or drifted counterparts.
- **ESM everywhere** (`"type": "module"`). Use `.ts` extensions on local relative imports.
- **Explicit over implicit**: defaulting is an explicit resolve step owned by the caller, never a hidden `?? default` inside run paths; misconfiguration fails loud at the earliest resolvable point.
- **Hardened invariants become gates**: write `scripts/verify-*.ts` with a spec proving it rejects one invalid case, then wire it into the `run-gates.ts` graph. Promote a soft convention after its second violation.
- **Tests describe behavior**, not "correctness."
- **Docs update in the same PR as code**; every fact has one home and everything else links there. Docs state current contracts, not reasoning transcripts or change history.
- **Every non-trivial change adds or updates one Agent Note in the same PR** ([scope](.agents/notes/README.md#when-to-write-one)); only mechanical or local edits are exempt. Design specs and brainstorming land in `.agents/notes/proposed/`; capture raw sparks in `.agents/inbox/` first ([placement](.agents/notes/README.md#design-drafts-and-checklists)).
- **Working notes live outside the notes tree**: uncommitted sparks queue in `.agents/inbox/` ([README](.agents/inbox/README.md), `QUEUE.md` board); session retrospectives go to `.agents/learning/` ([README](.agents/learning/README.md)); cited research findings go to `.agents/research/` ([README](.agents/research/README.md)). Promotion to a proposed note is always an explicit request.
- **Skills live flat in `.agents/skills/`** as `<name>/SKILL.md` direct children. The `adlc-*` family (inbox capture/promote/view, implement, learning note, research, release) owns kit workflows. `.claude/skills` and `.codebuddy/skills` are symlinks to `.agents/skills` — add and edit skills under `.agents/skills/` only.
- **Releases are explicit cuts** ([docs/release.md](docs/release.md)): never bump version or rewrite released changelog headings as a side effect of development.
- **Secrets never enter the repository**: real credentials come from environment variables or an uncommitted `.env`.

## Git hooks and gate ownership

**Never commit or push on your own.** Finishing a change ends with the narrowest relevant evidence ([docs/testing.md](docs/testing.md)) and a report for acceptance; `git commit` and `git push` run only on the user's explicit request in the current turn. Release cuts follow the same discipline ([docs/release.md](docs/release.md)).

pre-commit runs fast staged-file checks only (oxlint --fix, trailing-whitespace check); pre-push runs typecheck only; CI owns the exhaustive matrix ([.github/workflows/ci.yml](.github/workflows/ci.yml)). Never bypass a failing gate: fix it or prove the failure is environmental. Do not repeat an already-passing check for commit or push.

## Design reference

Product-specific runtime rules for this repository:

- **Render engine reference:** `twaver.vector` (ideas only; clean-room rewrite — no SDK2D imports, no twaver public API names).
- **Authoritative local path (twaver root):** Ubuntu `/home/jeff/Documents/DT/SDK2D/twaver`; Mac `/Users/macff/Documents/DT/SDK2D/twaver` (vector sources under `vector/`).
- **Product-level UX / ADAS / canvas references (git submodules):** `vendor/archify` ([tt-a1i/archify](https://github.com/tt-a1i/archify)), `vendor/diagram-design` ([cathrynlavery/diagram-design](https://github.com/cathrynlavery/diagram-design)), `vendor/leafer-ui` ([leaferjs/leafer-ui](https://github.com/leaferjs/leafer-ui)), and `vendor/nuplan-devkit` ([motional/nuplan-devkit](https://github.com/motional/nuplan-devkit)) — ideas only (authoring UX / canvas UI / nuBoard palette & agent taxonomy); do not import or copy their APIs into `src/`. See [vendor/README.md](vendor/README.md).
- Do not use or recreate `vendor/SDK2D` under deepseek-harness; that path is retired.
- **topo-diagram ↔ aitopo:** prefer **unchanged engine + demo defaults**. Skill styling uses supported `GraphDocument` / `Network` params. Only when a capability is missing: propose → implement in aitopo (twaver clean-room) → rebundle. Do not change global engine defaults merely to restyle the skill, or hand-edit the vendored IIFE.
- **ADAS demos use theme palettes only:** every sample under `demo/samples/adas/` (existing and future) paints via `demo/lib/adas-theme.ts` (`ADAS_*` tokens). Default theme is **nuBoard** (`demo/lib/nuplan-palette.ts`); **Foxglove** / **RViz** are opt-in (`demo/lib/foxglove-palette.ts`, `demo/lib/rviz-palette.ts`). No ad-hoc Tailwind/hex chrome in samples. See [.agents/notes/implemented/feature/2026-11-26-adas-foxglove-theme.md](.agents/notes/implemented/feature/2026-11-26-adas-foxglove-theme.md).
