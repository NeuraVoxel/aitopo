# Agent Note: 可配置视口缩放范围（默认不限制）

Status: implemented

## Problem

滚轮 / `setZoom` / `fitBounds` 被固定钳在 `0.25`…`4`。密网格与大图无法继续缩小；宿主没有正式 API 放宽或收紧该钳制，只能改 Viewport。

## Decision

- `Viewport` 内部保留 min/max，供 `setZoom` / `zoomAt` / `fitBounds` / `setCamera` 使用，并以 `setZoomRange(min, max)` 替换。
- 默认实质不限制：导出 `MIN_ZOOM = 1e-6`（保证可逆）与 `MAX_ZOOM = 1e6`。
- `NetworkOptions.minZoom` / `maxZoom` 在构造时转入 `setZoomRange`（省略 ≡ 默认）。

## Alternatives considered

- **默认仍 0.25…4，仅 opt-in 放宽：** 否决 — 大内容已撞旧下限；「默认不限制 + 宿主可收紧」更贴需求。
- **完全不钳（允许 zoom ≤ 0）：** 否决 — 破坏 screen↔world；保留极小正数下限。

## Consequences

- 极大场景的 Fit 可低于旧的 0.25 下限（原先「到下限仍溢出」的情况会缩小）。
- 需要旧钳制的宿主传 `minZoom: 0.25, maxZoom: 4`。
- 导出的 `MIN_ZOOM` / `MAX_ZOOM` 表示默认不限制带，不再是旧产品钳制。

## Testing

- `tests/geom-layout.spec.ts` — 小场景 `fitBounds` zoom `2` 不变。
- 手工：demo Network 滚轮可越过原 0.25 下限；`new Network({ minZoom: 0.25, maxZoom: 4 })` 恢复旧带。
