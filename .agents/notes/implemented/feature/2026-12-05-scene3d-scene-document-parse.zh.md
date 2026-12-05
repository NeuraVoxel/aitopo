# Agent Note: aitopo-scene3d 的 SceneDocument 线协议解析

Status: implemented

## Problem

一期 scene3d 需要独立于 `GraphDocument` 的 `SceneDocument` JSON 边界，线协议姿态用四元数，无效输入须 fail loud。

## Decision

- 线类型在 `packages/scene3d/src/protocol/types.ts`；Zod + `parseSceneDocument` 对齐根包 `parseDocument`（首个 Zod 路径，再图约束）。
- 姿态字段为 `orientation`（`Quat`），不用欧拉角。
- schema 通过后：实体 id、帧 id 唯一；帧 `parentId` 必须指向已存在帧；父链无环（`world` 自身的 parent 被忽略，与 `TransformTree` 一致）；实体 `frameId` 必须是已列出的帧或 `world`。
- 包入口导出 `parseSceneDocument`、类型、`sceneDocumentSchema` 与恒等姿态辅助常量。

## Alternatives considered

- 复用根 `src/protocol` schema — 否决；scene3d 为兄弟包，自有线协议。
- 线协议用欧拉角 — 否决；四元数契合运行时与 Foxglove 风格互通。

## Consequences

- Patch apply 可假定解析结果 id 唯一、parent 可解析、帧图无环、实体 `frameId` 可解析。
- 消费方需在 scene3d 内 `pnpm build` 生成 `lib/` 后再解析包 exports。