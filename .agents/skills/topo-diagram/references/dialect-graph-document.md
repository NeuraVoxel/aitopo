# GraphDocument dialect (topo track)

Authority for shapes: `@neuravoxel/aitopo` protocol (`version: 1`). This file is the **authoring** contract for agents.

Engine defaults stay demo-stable. **Skill look is opt-in via style fields** on each element (or shared patterns copied into emitted JSON). See `SKILL.md` Global principle.

## Label principle (skill authoring)

Set these styles explicitly on authored nodes/groups (including SubNetwork members):

| Host | Title (`label`) | Subtitle (`label2`) | Extra |
|---|---|---|---|
| **Node** | `labelPosition: "center"`, `label.fontWeight: "bold"`, `label.color: "#000000"` | `label2Position: "insideBottom"`, `label2.color: "#6b7280"` | Prefer `h` ≥ 64 when both lines set; host uses `showNodeIcons: false` |
| **Group** | Expanded: `labelPosition: "insideTop"` + bold + black. Collapsed: engine omit → `bottom` (set `collapsedLabelPosition` only to override) | `label2Position: "insideBottom"` | Set `paddingTop` (e.g. ~32–40) so the expanded title clears members; `padding` for other sides |

When `labelPosition` is `center` / `insideTop*` and `label2Position` is `insideBottom`, the engine stacks the subtitle under the title with a fixed gap. Prefer `label` ~13px black + optional `label2` ~9–10px muted.

### Node chrome (skill default — required)

Engine node body reads **`data.fill` / `data.stroke`**, not `style.fill`. Omitting them falls through to near-black demo chrome (`#1a1d24`) with light gray icons — unreadable on light paper. **Every skill node** (including SubNetwork members) must set white fill + dark stroke + black title:

```json
"data": { "fill": "#ffffff", "stroke": "#2d3142" },
"style": {
  "labelPosition": "center",
  "label": { "fontSize": 13, "fontWeight": "bold", "color": "#000000" },
  "showIcon": false
}
```

Muted / focal roles swap fill or stroke per the Style roles table below. Never emit a node that relies on engine body defaults.

### Third title (Alarm tag, skill styles)

Use the protocol **Alarm** field — not a fourth label key. Engine default stays a severity `dot` at `topRight`. Skill architecture cards set an outline pill in the upper-left:

```json
"alarms": [{ "id": "code", "level": "info", "message": "APP" }],
"style": {
  "alarmPosition": "insideTopLeft",
  "alarmVariant": "tag",
  "alarm": { "color": "#2d3142", "fontSize": 7, "maxChars": 5 }
}
```

| Field | Skill value |
|---|---|
| `alarms[].message` | Short code (VEH / APP / LAKE / QUERY …), ≤5 chars unless `maxChars` raised |
| `alarmPosition` | `insideTopLeft` |
| `alarmVariant` | `tag` |
| `alarm.color` | Match node stroke / accent ink |

Do not invent host-drawn badges; missing Alarm chrome → aitopo requirement.

Optional dashed body outline (e.g. security / optional nodes): `style.strokeDash: [4, 4]` (solid when omitted).

**Body silhouette:** rectangle by default. Circle when `type: "tool"` or `data.shape: "circle"`. Diamond when `type: "decision"` or `data.shape: "diamond"`. Explicit `data.shape` wins over the type default.

## Nodes

- Stable, readable `id`.
- Small `type` set: `component`, `actor`, `state`, `layer`, `portal`, …
- Business fields go in `data`, not new top-level keys.
- Portal drill-down: set `networkId` to a key in `document.networks`.

## Edges

- Draw an edge only when the relationship is **not** obvious from adjacency on the grid.
- `kind`: `flow` | `dep` | `parent` | `msg`.
- **穿透 / cross-group links:** `from` / `to` are **member node ids**, never the group id (unless the semantic endpoint is the collapsed group itself). Document ids do not change on collapse; the engine remaps anchors in view.

### Link routing principle (engine params first · waypoints last · keep sparse)

**Default** links stay **横平竖直**. Configure edges with **aitopo engine fields** first; do not invent host-only Bezier/SVG path hacks. **`waypoints` are last resort** — only after grid restructure and the engine params below still cannot keep a clean route.

| Preference | How |
|---|---|
| 1. Auto orthogonal | Omit `waypoints` (or `[]`) and omit `style.route` (or `"orthogonal"`) — aitopo auto-routes H/V between boxes |
| 2. Side / corner pins | Set `fromAnchor` / `toAnchor` when the exit/enter port carries meaning (or to keep a feedback edge on the open side of a U). Values: `top`/`bottom`/`left`/`right`, corners `topLeft`/`topRight`/`bottomLeft`/`bottomRight` (stagger multiple leaves on one side), or `radial`. Same-row / same-column neighbors usually omit anchors. |
| 3. Engine route modes | Ring arcs: `style.route: "arc"` + required `style.arcCenter` + preferred shared `arcRadius` (optional `arcClockwise`, default `true`). Radial spokes: `style.route: "straight"` + `fromAnchor`/`toAnchor: "radial"`; optional `toOutset` / `fromOutset` (px) — lake hubs often use `toOutset: 6`. |
| 4. Restructure | Move nodes onto the grid, add a merge node, or drop the edge so auto-route / anchors / `style.route` suffice |
| 5. Explicit bends (last) | Add `waypoints` as **axis-aligned elbows** only when 1–4 still cross a box or cannot express the needed bend |

**Sparsity (skill default):**

- One **primary path** per story; feedback / writeback as **one** dashed `dep` edge, not a fan of parallels.
- Many→one: insert a merge node, or align sources so edges stay parallel — do not spider-web every pair.
- Labels only on non-obvious edges (hand-off, feedback, writeback). Chain steps on a row need no label.
- Prefer deleting a crossing edge or fixing layout/engine params over adding waypoints.

### Link label principle (skill styles)

Engine default keeps demo-stable `pathLeft` offset. Skill edges set:

```json
"style": { "labelSide": "aboveOrRight" }
```

| Segment at `labelAt` | `aboveOrRight` | `belowOrLeft` |
|---|---|---|
| Horizontal | Above the stroke | Below the stroke |
| Vertical | To the right of the stroke | To the left of the stroke |

Optional: tune `labelAt` / `label2At` (arc-length ratio), independent `labelSide` / `label2Side` (`pathLeft` / `pathRight` / `aboveOrRight` / `belowOrLeft`; defaults `pathLeft` / `pathRight`), independent `labelGap` / `label2Gap` (each default `8`), opt-in `labelRotatable` / `label2Rotatable` (default `false`) with `labelAngle` / `label2Angle` and `labelKeepUpright` / `label2KeepUpright` (default `true` when rotatable), and `style.label` / `style.label2` text color/size/`offsetY`. Dual screen-space labels: `labelSide: "aboveOrRight"` + `label2Side: "belowOrLeft"`. Do not invent host-side label drawing.

Unsupported needs (bus/bundle routing, obstacle avoidance, freeform multi-control Beziers, etc.) remain **aitopo requirements**: propose → implement → rebundle. Circular ring arcs and straight spokes ship as `style.route` ([edge route arc](../../../notes/implemented/feature/2026-10-22-edge-route-arc.md)).

## Groups

- Scope = `groups[]` + `memberIds` + member `groupId`.
- Structure diagrams that should open immediately set `expanded: true`. Engine default when omitted is **collapsed** (e.g. 应用层 starts collapsed; host **double-click** toggles).
- **Nested groups:** child sets `parentId` to the parent group id; parent `memberIds` lists the child group id alongside node ids (dual bookkeeping). Prefer ≤1 nesting level (e.g. 应用平台 → 应用层). Cycles fail at parse. Deeper trees → keep flat or use SubNetwork.
- Apply Group row of the Label principle (`labelPosition: insideTop` + `paddingTop` when expanded; collapsed caption defaults to `bottom`). Collapsed card chrome that mirrors a node: `showIcon: false` plus optional Alarm `tag`.
- **Collapsed fill/stroke:** set `style.fill` / `style.stroke` (lake-band tokens, e.g. `rgba(45,49,66,0.03)` / `rgba(45,49,66,0.12)`). Engine defaults collapsed chrome to near-black node body when both `style` and `data` omit fill — do not rely on `data.fill` alone for light architecture cards (engine also falls back to `data.fill`/`data.stroke` when present).
- **Collapse geometry:** host toggle parks a node-sized body (`w`/`h`, else 50×50) on the band center; expand recenters members if the collapsed frame was moved.
- Cross-boundary edges attach to **member** node ids (穿透 remaps to the **nearest collapsed ancestor**).

## SubNetwork

- Stack: root ↔ child ↔ grandchild … via each document's own `networks[id]` (double-click enter, empty double-click pops one level).
- Child document is a full `GraphDocument` (`version: 1`, nodes, edges, nested `networks`, …); apply the same Node label styles inside.
- Prefer shallow stacks (≤2–3); cycle ids along the path fail loud.

## Layout (grid first · 简洁规整)

For flowchart / data-flow / swimlane / state / feedback, follow **[`layout-recipes.md`](layout-recipes.md)** (parameter → coordinates) and pass **[`layout-verify.md`](layout-verify.md)** before emit. Copy a matching golden under `assets/examples/` when possible.

Skill default is a **regular orthogonal grid**, not freeform scatter.

| Rule | Practice |
|---|---|
| Pitch | Pick fixed column / row steps (e.g. `dx ≈ 200`, `dy ≈ 140–160`) and stick to them on one canvas |
| Align | Same row → shared `y`; same column → shared `x`. Neighbors that share an edge should share a row **or** a column so auto-route stays a single H/V segment |
| Reading order | Left → right for forward flow; top → bottom for stages; U-turns fold on the grid (top row L→R, bottom row R→L) |
| Groups | Place the band so members already sit on the grid; leave ≥1 pitch gutter between bands |
| Density | ~4/10; prefer ≤9 root nodes — extra detail → SubNetwork portal, not more root edges |
| Coordinates | Prefer explicit `x` / `y`. Else host may call `network.layout('grid' \| 'flowColumns')` after load |

### Group stacking (padding-aware — hard rule)

Engine Group chrome is **larger than the member AABB**. Expanded groups use `paddingTop` (title clearance, often 44–52) + `padding` / `paddingLeft` / `paddingRight` (often 24–36). **Do not space Groups by member `y` alone** — that is the usual cause of “Group overlap”.

| Step | Practice |
|---|---|
| 1. Chrome box | For each group: `top = min(member.y) - paddingTop`, `bottom = max(member.y+h) + padding`, likewise for x with L/R padding |
| 2. Gutter | Adjacent **chrome boxes** need ≥ **80–100px** gap (horizontal or vertical). Node-to-node gap of one `dy` is not enough if paddings eat it |
| 3. Stack formula | Next band first member `y ≥ prev_chrome_bottom + gutter + next_paddingTop` |
| 4. Verify | After emit, check pairwise chrome boxes for intersection; fix before syncing HTML |
| 5. Not an engine bug | aitopo draws groups from members + style padding; overlapping chrome means authoring math was node-only |

When generating multi-group pages (三问列、流程图分段、顶栏+底栏), compute positions from chrome boxes first, then place members inside.

**Stop** when removing one more edge or aligning one more node would not improve scanability.

## meta.kind

Protocol allows only `topology` | `flow` | `custom`. Put the diagram-design type name in `meta.title` or `meta` extension fields the host ignores, not in `kind` unless it matches the enum.

## Style roles → Graph*Style

| Role | Node (`data.*` + label) | Group (`style.*`) | Edge |
|---|---|---|---|
| default | `data.fill: #ffffff`, `data.stroke: #2d3142`, `label.color: #000000` | `fill: #eef0f3`, `stroke: #2d3142`, `label.color: #000000` | `stroke: #2d3142` |
| muted | `data.fill: #eef0f3`, `data.stroke: #6b7280`, `label.color: #000000` | — | `stroke: #6b7280` |
| focal / accent | `data.fill` or `data.stroke: #bf4520` (1–2 nodes); keep black label on light fill | — | `stroke: #bf4520` |
| group band | — | `fill: #eef0f3`, `stroke: #2d3142` | — |

Do not emit arbitrary hex outside this table unless the project style-guide was customized. Map skill label/layout look through the Label principle table, not by changing engine defaults.
