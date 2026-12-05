# Agent Note: aitopo-scene3d 的 SceneDocument patch 应用与 invert

Status: implemented

## Problem

Scene3d 编辑与撤销栈需要对 `SceneDocument` 做不可变、可校验的批量变更，习惯对齐根包 `GraphPatch`，且不能依赖根 `src/`。

## Decision

- `packages/scene3d/src/protocol/schema.ts` 中 `scenePatchSchema` 校验操作：`addEntity`、`updateEntity`、`removeEntity`、`upsertFrame`、`removeFrame`、`setCamera`、`setLayer`。
- `applyScenePatch` 先校验再 `structuredClone` 应用；`updateEntity` 在传入时整体替换 `params`/`data`；缺失实体/帧 id 在写入前抛错；应用后复检帧 parent 图（含环），且每个实体 `frameId` 必须是已列出的帧或 `world`。
- `invertSceneOp` / `invertScenePatch` 按正向顺序求逆并反序输出；无前态的 `setCamera`、新建 `setLayer` 的 invert 返回 `[]`。
- 自 `packages/scene3d/src/protocol/index.ts` 导出（不经根 `src/`）。

## Alternatives considered

- 复用根 `applyPatch` / `invertPatch` — 否决；scene 线协议独立。
- 深合并实体 `params` — 否决；浅替换对齐 2D 参数袋与 Task 3 测试。

## Consequences

- Host 撤销可对实体增删 round-trip；相机/图层撤销在无清除 op 前可能不完整。
- 后续 TransformTree / `SceneHost` 应仅经 `applyScenePatch` 变更文档。