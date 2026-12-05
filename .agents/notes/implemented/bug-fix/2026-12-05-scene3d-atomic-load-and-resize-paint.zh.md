# Agent Note: SceneHost commits a scene only after sync succeeds

Status: implemented

## Problem

`SceneHost.load` 和 `apply` 在 `TransformTree` 与 `ExtensionRegistry.syncDocument` 完成之前就写入文档并更新相机。帧环在 registry 运行前抛错，于是 `getDocument()` 已是新文档，GPU 仍显示上一场景。同步中途抛错会留下一部分实体已替换、另一部分未替换的状态。另外，`experiments/scene3d-host` 在 `load` 之后调用 `ThreeRenderer.resize`。Three r180 的 `setSize` 会清空画布，直到下一次轨道拖拽或滚轮才重新绘制。

## Decision

- `parseSceneDocument` 与 `applyScenePatch` 拒绝帧父链上的环，以及既不是已声明帧也不是 `world` 的实体 `frameId`。帧列表省略 `world` 时，`frameId: "world"` 仍然有效，与 `TransformTree` 一致。
- `SceneHost` 在 `syncCamera` 或 registry 同步之前构建变换树并检查实体帧 id。仅在该次同步返回后才写入文档。同步抛错时，再次同步上一份文档（相机与 registry）并重新抛出。`getDocument()` 保持上一份文档。
- `ThreeRenderer.resize` 在 `setSize` 之后调用 `endFrame`，因此任何对适配器做 resize 的宿主都会重绘当前场景。`SceneHost.mount` 仍在自己的 resize 之后绘制。

见 [SceneDocument 线协议解析](../feature/2026-12-05-scene3d-scene-document-parse.zh.md) 与 [Scene3D Three 适配器](../feature/2026-12-05-scene3d-three-renderer.zh.md)。

## Alternatives considered

- 只回滚文档引用 — 否决；registry 可能已经 dispose 了 renderable，文档与 GPU 仍然不一致。
- 只在 `TransformTree.fromFrames` 拒绝环 — 否决；parse 与 patch 是最早的 fail-loud 位置，宿主仍须在发布手写文档之前拒绝它。
- 只在 `experiments/scene3d-host` 的 `resize` 之后画一帧 — 否决；`ResizeObserver` 以及其他 `ThreeRenderer.resize` 调用方会清空同一块缓冲。

## Consequences

- `load` 或 `apply` 抛错后，留下上一份文档，以及与该文档同步的 registry。调用方看到原来的错误。
- 静态 demo 在 load 之后的 `resize` 以及后续 `ResizeObserver` 回调上绘制已加载场景，不必等待指针事件。
- 带帧环或悬空实体 `frameId` 的文档或 patch 在协议边界失败。
