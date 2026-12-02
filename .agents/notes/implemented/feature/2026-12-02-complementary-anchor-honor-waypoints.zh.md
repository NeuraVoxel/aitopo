# Agent Note: Complementary anchors honor corridor waypoints

Status: implemented

## Problem

`bottom→left`（及其他 complementary 锚点对）一律走 `complementaryElbow`（两段），丢弃作者 `waypoints`。OTA 底出 → 左侧走廊 → 采集左入这类闭环绕行无法表达，边会沿右侧竖切上去。

## Decision

在 `edgeAnchorsFromRects` 中：只要 `waypoints` 非空，就拼 `[from, ...waypoints, to]`（再正交化）。省略 waypoints 时才回退 complementary elbow。`EdgeView` 在端点 remap 到收缩 Group 卡片时清空绝对 waypoints，折叠态仍用相对 elbow 重建。

## Alternatives considered

- **仅作者侧绕过（去掉 toAnchor）：** 否决 — 丢失左侧接入钉点，自动端点不稳定。
- **complementary 时永远忽略 waypoints：** 否决 — 挡掉有意的多折走廊。

## Consequences

- 作者可同时设 `fromAnchor`/`toAnchor` 与走廊 `waypoints` 做底/左绕行。
- 折叠 remap 不得依赖绝对 waypoints（`EdgeView` 已清空）。
- 测试：`tests/edge-complementary-elbow.spec.ts`。
