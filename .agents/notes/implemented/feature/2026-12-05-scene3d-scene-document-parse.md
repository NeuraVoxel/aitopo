# Agent Note: SceneDocument wire parse in aitopo-scene3d

Status: implemented

## Problem

Phase-1 scene3d needs a fail-loud JSON boundary for `SceneDocument` independent of `GraphDocument`, with quaternion poses on the wire.

## Decision

- Wire types live in `packages/scene3d/src/protocol/types.ts`; Zod schema + `parseSceneDocument` mirror root `parseDocument` (first Zod issue path, then graph checks).
- Pose uses `orientation` (`Quat`), not Euler angles.
- After schema success: unique entity ids, unique frame ids, and frame `parentId` must reference an existing frame id.
- Public package exports include `parseSceneDocument`, types, `sceneDocumentSchema`, and identity pose helpers.

## Alternatives considered

- Import root `src/protocol` schemas — rejected; scene3d stays a sibling package with its own wire contract.
- Euler angles on the wire — rejected; quaternions match runtime and Foxglove-style interop goals.

## Consequences

- Patch apply (Task 3) can assume parsed documents satisfy id/parent invariants.
- Consumers must run `pnpm build` in scene3d for `lib/` emit before resolving package `exports`.