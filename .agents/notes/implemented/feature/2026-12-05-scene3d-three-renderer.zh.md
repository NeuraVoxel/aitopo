# Agent Note: Scene3D 的 Three 适配器不进入公开类型

Status: implemented

## Problem

`SceneHost` 需要 WebGL 视口、轨道相机和悬停/点击选择。扩展与包消费方不能依赖 Three.js 类型。对具体渲染器用 `instanceof` 会把宿主绑到某一个适配器上。

## Decision

- 只有 `packages/scene3d/src/render/three/` 下的模块可以 `import` `three`。包入口导出 `ThreeRenderer`、`createDefaultAssetLoader()` 和 `AssetLoader`。签名使用 `unknown`、`SceneCamera` 和 DOM 类型。
- `Renderer.capabilities.picking === true` 时，`SceneHost` 挂上轨道拖拽、滚轮缩放和悬停/点击。适配器同时提供 `gpu`、`syncCamera`、`pickAt` 和 `eventTarget`。
- `resize` 应用视口后调用 `endFrame`。Three 的 `setSize` 会清空绘制缓冲，因此 `load` 之后的 resize 仍显示当前场景。
- `packages/scene3d/src/host/camera-orbit.ts` 的轨道数学不使用 WebGL，返回可序列化的 `SceneCamera`。指针 +x 减小方位角；指针上移抬高仰角；滚轮 `deltaY` > 0 增大半径。
- 适配器返回由近到远的实体 id。实体或其图层 `visible === false` 或 `pickable === false` 时，`firstPickableHit` 丢弃该命中。
- mesh 的 `params.uri` 调用 `AssetLoader.loadGltf`。失败发出 `{ type: 'error', message, cause? }`，不从 `load` 抛出。`gpu` 为 null 时，mesh、axes、instances 仍是 stub。
- `GroupExtension` 不创建 GPU 对象。子节点位置来自 `TransformTree` 的世界姿态。

见 [Scene3D engine library](../architecture/2026-12-05-scene3d-engine-library.zh.md)。

## Alternatives considered

- 在 `SceneHost` 里 `instanceof ThreeRenderer` — 否决；宿主会点名适配器，测试也无法伪造拾取。
- 在 mesh、axes 或 instances 中导入 `three` — 否决；声明文件会从这些模块公开 Three 类型。
- 只用数字 `pickId` 作为命中令牌 — Three 路径否决；适配器用对象身份映射实体 id，宿主仍做可见性过滤。`Renderable.pickId` 留给其他适配器。

## Consequences

- 无头测试继续用 `NullRenderer`。缺少 `WebGLRenderingContext`，或 canvas `getContext('webgl')` 失败时，WebGL 挂载测试跳过。
- 另一个适配器要得到同样的指针行为，必须令 `capabilities.picking` 为 true，并实现 `pickAt`、`syncCamera`，可选 `eventTarget`。
- glTF 加载成功后在后续帧绘制。导入 `SceneHost` 会执行 Three 辅助模块，因为内置扩展静态导入这些模块，只在运行时按 `gpu` 分支。
- `lib/index.d.ts` 不导入 `three`。`ThreeRenderer` 的声明列出私有字段，但不含 Three 类型。
