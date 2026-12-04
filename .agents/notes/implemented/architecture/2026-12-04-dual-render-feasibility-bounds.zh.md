# Agent Note: Dual render mode — feasibility, product shape, and fidelity bounds

Status: implemented

## Problem

双渲染栈（[Presenter mapping](2026-12-04-render-mode-presenter-stack.zh.md)）已落地：单一 `GraphDocument`、`Network.setRenderMode` 与 `PresentationRegistry`。HighTopo（HT for Web）验证了同一大类模式——一个 `DataModel`，`GraphView` + `Graph3dView`——但数据对象上的 3D API 更深，且可双 View 并存。若没有明确的产品边界与保真度契约，后续要么把 `GraphDocument` 加厚成 HT 式「Node 即半个 3D 对象」，要么用薄协议去承诺无法承载的自由 3D 场景编辑，要么把 Cube 占位当成「同一张图的 3D」，要么把 **Canvas2D 与 WebGL 混挂当成双模长期真源**——而统一 WebGL 本可通过投影同时覆盖 2D/3D。

## Decision

**共享模型的双呈现对拓扑产品可行且合理；aitopo 保持比 HT 更薄的协议，用 Presenter 与明示的保真度档位补偿。双模宿主以统一 WebGL 为后端目标；Canvas2D 仅留给纯 2D 宿主。**

### 产品形态（锁定）

- **范围内：** 3D 是同一拓扑的空间化呈现（车辆、车道、机柜、链路）。主编辑仍在 2D，或仍发出 `GraphPatch` 的结构化 3D 摆放。
- **范围外：** HT 式自由房间 / CAD 场景编辑作为第二真源。那条路要么把协议加厚到接近 HT Node 3D API，要么重新引入 Scene3D 文档（Presenter 栈笔记已否决）。

### 双模后端目标（锁定）

- **双模宿主（需要 2D ↔ 3D）：** 始终一个 WebGL 绘制后端。`2d` ≈ 正交相机 + 平移/缩放类交互；`3d` ≈ 透视相机 + 轨道。模式切换是 **相机 / 投影 / 交互**，不是拆卸 Canvas2D 再挂 WebGL。
- **纯 2D 宿主（不要 3D）：** 继续 Canvas2D（`ViewSet` → `Canvas2DRenderer`，dirty-rect Waves）。永不调用 `setRenderMode('3d')`。
- **过渡期已交付代码：** [Presenter mapping](2026-12-04-render-mode-presenter-stack.zh.md) 仍在单个 `Network` 内互换 Canvas2DRenderer ↔ WebGLRenderer。该 **绘制后端互换不是** 双模产品终态；后续实现计划迁到常驻 WebGL + 投影切换。

### 相对 HT 的可行性

- **与 HT 同一核心命题：** 数据一处，表现多处——不是两份互相同步的文档。
- **有意保留的差异：** Cube / Tube / mesh 名称只活在 Presenter / WebGL；协议仅加法 `pose` / `size3` / `camera3`。业务包经 `install*(network)` 注册。
- **视图形态：** 双模仍是单个 `Network` 的 mode-swap（目标语义：投影切换）。Document 驱动的多 View（2D + 3D 同时）需另开架构笔记；Presenter / Registry 可保留。

### 协议 vs Presenter 硬线

- **协议承载跨模式事实：** 身份、拓扑、摆放（`x`/`y` 与镜像的 `pose`）、可选 `size3` / `camera3`。
- **Presenter + 资源包承载纯视觉：** Cube / 车辆 mesh / 车道带材质 / 主题。
- 把 LOD mesh、材质 id 或纯装饰字段塞进 `GraphDocument` 的压力予以拒绝，除非该字段是两种模式都必须遵守的持久拓扑或空间事实。

### 3D 保真度档位（产品契约）

| 档位 | 含义 | 当前承诺 |
|------|------|----------|
| **G — 几何占位** | 默认 Cube / 折线 / 框；Path / ShapeNode 可缺失 | **已交付**（WebGLRenderer v1；Path/ShapeNode 3D 延后） |
| **B — 业务 mesh** | `install*` Presenter 按 `type`/`kind` 映射领域视觉 | **范例**（`demo/lib/install-adas.ts` + `webgl-adas`）；正式 ADAS 包裁切时再加深 |
| **E — 可编辑 3D** | 结构化 3D 编辑与 2D 共享 Patch 语义 | **不承诺**；不可仅凭 mode toggle 暗示 |

宿主与 demo 必须标明所提供的档位。档位 G 的 mode toggle 不得宣称档位 B 或 E。

## Alternatives considered

- **长期双模 = Canvas2D 与 WebGL 混挂（互换绘制后端）：** 否决 — 同一产品两套拾取/交互/生命周期；WebGL 正交投影已能覆盖「2D」。
- **立即退役 Canvas2D（全宿主仅 WebGL）：** 现阶段否决 — 纯 2D 宿主继续用 dirty-rect Canvas2D、无需 `three` peer；选项 2 不在范围内。
- **将近端目标定为 HT 对等（深 Node 3D API + 双 View 并存）：** 否决 — 在档位 G/B 的拓扑呈现未经证明前，协议面与 Network 生命周期成本过大。
- **3D 保真度升高时再 fork Scene3DDoc：** 再次否决 — 双倍写作；与 Presenter 栈决策矛盾，除非产品形态翻成自由 3D 编辑。
- **保真度保持隐含（「同一文档 ⇒ 同一张图」）：** 否决 — 档位 G 占位已打破该叙事；明示档位可防止虚假产品宣称。
- **现在就承诺 Document 驱动多 View：** 延后 — 单 Network mode-swap 已匹配双模产品形态；多 View 是后续边界变更。

## Consequences

- 后续双模工作以本笔记约束后端目标（统一 WebGL + 投影）与协议/Presenter 分界；过渡栈机制细节仍见 [Presenter mapping](2026-12-04-render-mode-presenter-stack.zh.md)。Runtime 与垂直包形态见 [统一 WebGL Runtime](2026-12-04-unified-webgl-runtime.zh.md)。
- 提高保真度优先走 Presenter / WebGL / 业务包；仅当两种模式都需要该事实时才加协议字段。
- 迁移完成前，双模 demo 仍可互换绘制后端；新双模能力不应加深 Canvas2D↔WebGL 耦合。
- 迁移后，正交 vs 透视仍意味着同一后端上的双交互（平移缩放 vs 轨道）；每个新手势须说明两种投影是否共享同一 Patch 语义。
- Canvas2D 性能 Waves 仍是 **纯 2D** 宿主的权威路径，不定义双模终态。双渲染不取代 Wave N。
- 经典 TWaver HTML5 3D（mono 里管 Cube/Sphere 的 `DataBox`）**不是**产品对照物 —— HT 共享 `DataModel` + 双 View 才是。

## Testing

- 对本笔记对与 Presenter 栈笔记的交叉链接运行 `pnpm run doc-sync`。
