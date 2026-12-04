/**
 * AITopo protocol types — Document / Patch / Alarm vocabulary shared by hosts and models.
 */

/** Alarm severity shown on nodes or edges. */
export type AlarmLevel = 'info' | 'warn' | 'error'

/** One alarm attached to a graph element. */
export interface Alarm {
  readonly id: string
  readonly level: AlarmLevel
  readonly message: string
  readonly ts?: string
}

/** Optional document metadata. */
export interface GraphMeta {
  readonly title?: string
  readonly kind?: 'topology' | 'flow' | 'custom'
  readonly [key: string]: unknown
}

/**
 * Document paint / interaction layer (twaver Layer ideas; clean-room).
 * {@link GraphDocument.layers} array order = paint bottom → top.
 * Omitted flags ≡ `true`. Elements omit `layerId` → `"default"`.
 */
export interface GraphLayer {
  readonly id: string
  readonly name?: string
  /** When false, elements on this layer are not painted and not hit. Omitted ≡ `true`. */
  readonly visible?: boolean
  /** When false, drag-move skips elements on this layer. Omitted ≡ `true`. */
  readonly movable?: boolean
  /** When false, edit chrome (resize / rotate / vertices) skips this layer. Omitted ≡ `true`. */
  readonly editable?: boolean
}

/** Viewport camera snapshot when persisted in the document. */
export interface GraphViewport {
  readonly x: number
  readonly y: number
  readonly zoom: number
}

/**
 * World pose; angles in degrees (match GraphNode.angle).
 * `x`/`y`/`z` required when `pose` is present. Omitted `yaw`/`pitch`/`roll` ≡ `0`.
 */
export interface GraphPose {
  readonly x: number
  readonly y: number
  readonly z: number
  readonly yaw?: number
  readonly pitch?: number
  readonly roll?: number
}

/** 3D box extents in world units. Omitted → derive from `w`/`h` + default depth (`h ?? 50`). */
export interface GraphSize3 {
  readonly w: number
  readonly h: number
  readonly d: number
}

/** Optional 3D camera snapshot on the document (per-mode session caches may mirror). */
export interface GraphCamera3 {
  readonly position: { readonly x: number; readonly y: number; readonly z: number }
  readonly target: { readonly x: number; readonly y: number; readonly z: number }
  readonly up?: { readonly x: number; readonly y: number; readonly z: number } // default +Y
  readonly fov?: number // degrees; default 50
}

/** Fixed attachment anchor relative to the node/group body (free offsets later). */
export type AttachmentPosition =
  | 'top'
  | 'bottom'
  | 'left'
  | 'right'
  | 'topLeft'
  | 'topRight'
  | 'bottomLeft'
  | 'bottomRight'
  | 'center'
  /** Inside the body, top edge, horizontally centered. */
  | 'insideTop'
  /** Inside the body, upper-left (classic group band title). */
  | 'insideTopLeft'
  /** Inside the body, upper-right. */
  | 'insideTopRight'
  /** Inside the body, bottom edge, horizontally centered (card subtitle). */
  | 'insideBottom'

/** Text paint overrides for label / label2 / tooltip attachments. */
export interface GraphTextStyle {
  readonly color?: string
  readonly fontSize?: number
  /** Canvas font weight. Omitted → `normal`. */
  readonly fontWeight?: 'normal' | 'bold'
  /**
   * Max characters before ellipsis. `0` = never truncate.
   * Omitted → host default (nodes/groups `0`, i.e. unlimited; edges `18`).
   */
  readonly maxChars?: number
  /** Extra world-px shift after attachment placement (+Y = down). Omitted → `0`. */
  readonly offsetY?: number
}

/** Selection or hover chrome around the node body. */
export interface GraphChromeStyle {
  readonly color?: string
  readonly width?: number
  readonly padding?: number
  /**
   * Soft outer glow (twaver `outer.style: glow` idea).
   * Selection defaults to `true` when omitted and paints under the body fill on
   * the root canvas; hover defaults to `false` (dashed overlay ring only unless
   * `glow: true`).
   */
  readonly glow?: boolean
  /** Glow blur radius in world px. Omitted → `16`. */
  readonly glowBlur?: number
  /**
   * Whole-element opacity while this chrome is active (Path / ShapeNode / Node).
   * Omitted → keep the element's base `style.alpha` (nodes default opaque).
   */
  readonly alpha?: number
}

/** Canvas shadow used once on the node body. */
export interface GraphShadowStyle {
  readonly color?: string
  readonly blur?: number
  readonly offsetX?: number
  readonly offsetY?: number
}

/**
 * Node/group alarm badge chrome.
 * - `dot` (default): filled circle at `alarmPosition` (demo-stable topRight).
 * - `tag`: outline pill for short codes (skill third-title / eyebrow).
 */
export type AlarmVariant = 'dot' | 'tag'

/** Optional per-node visual overrides (one-level merge on updateNode). */
export interface GraphNodeStyle {
  readonly labelPosition?: AttachmentPosition
  readonly label2Position?: AttachmentPosition
  readonly tooltipPosition?: AttachmentPosition
  /**
   * Alarm badge anchor. Omitted → `topRight` (demo default).
   * Skill third-titles use `insideTopLeft` with `alarmVariant: "tag"`.
   */
  readonly alarmPosition?: AttachmentPosition
  /** Alarm chrome. Omitted → `dot`. */
  readonly alarmVariant?: AlarmVariant
  /** Default `hover` — overlay only; `always` joins scene + union bounds. */
  readonly tooltipMode?: 'hover' | 'always'
  /**
   * Whole-node opacity in `[0, 1]` (twaver `whole.alpha`). Default `1`.
   * Applies to body, scene attachments, and overlay chrome/tooltip for this node.
   */
  readonly alpha?: number
  /**
   * Whether to paint IconsAttachment. Default `true` when omitted
   * (Network may supply a host default via `showNodeIcons`).
   */
  readonly showIcon?: boolean
  /**
   * Discrete state key for {@link GraphNode.vectorImage} drawers
   * (binding stand-in; declarative animate DSL deferred).
   */
  readonly vectorImageState?: string
  readonly label?: GraphTextStyle
  readonly label2?: GraphTextStyle
  readonly tooltip?: GraphTextStyle
  /** Alarm badge text overrides (`color` / `fontSize` / `maxChars`). */
  readonly alarm?: GraphTextStyle
  /** Canvas setLineDash segments in world px for the body outline. */
  readonly strokeDash?: readonly number[]
  readonly select?: GraphChromeStyle
  readonly hover?: GraphChromeStyle
  /**
   * Body drop shadow. Omitted → engine default soft shadow.
   * Explicit `null` disables the default (dense grids / flat cells).
   */
  readonly shadow?: GraphShadowStyle | null
}

/**
 * Relative rotation pivot inside originalBounds (`u`/`v` in `[0, 1]`).
 * Omitted on elements ≡ `{ u: 0.5, v: 0.5 }` (center).
 */
export interface GraphAngleAnchor {
  readonly u: number
  readonly v: number
}

/** One node in a graph document. */
export interface GraphNode {
  readonly id: string
  readonly type: string
  readonly label: string
  /** Secondary label (Label2Attachment); not derived from `status`. */
  readonly label2?: string
  /** IconRegistry key for IconsAttachment; omitted → default `node`, or `subnetwork` when `networkId` is set. Unknown keys fall back to `node`. */
  readonly icon?: string
  /**
   * Registered vector body image key (`registerVectorImage`).
   * Painted in body space after fill/stroke; unknown keys skip the overlay.
   * Distinct from {@link icon} (IconsAttachment badge).
   */
  readonly vectorImage?: string
  /** TooltipAttachment text when set. */
  readonly tooltip?: string
  readonly status?: string
  readonly x?: number
  readonly y?: number
  /**
   * Body width in world px. Omitted → engine default `50` (twaver `NODE_WIDTH`).
   * Change at runtime with `updateNode` `{ w }` or resize interactions.
   */
  readonly w?: number
  /**
   * Body height in world px. Omitted → engine default `50` (twaver `NODE_HEIGHT`).
   * Change at runtime with `updateNode` `{ h }` or resize interactions.
   */
  readonly h?: number
  /**
   * World pose for 3D Presenters. Omitted ≡ 2D-only placement (`x`/`y` + z=0 fallback).
   * When present, writers keep `x`/`y` mirrored to `pose.x`/`pose.y` (apply normalizes).
   */
  readonly pose?: GraphPose
  /**
   * 3D box extents. Omitted → derive from `w`/`h` + default depth (`h ?? 50`).
   */
  readonly size3?: GraphSize3
  /**
   * Body rotation in degrees about {@link angleAnchor}. Omitted ≡ `0`.
   * Writers normalize into `[0, 360)`.
   * Independent of {@link GraphPose.yaw} in v1.
   */
  readonly angle?: number
  /** Relative pivot in original body bounds. Omitted ≡ center. */
  readonly angleAnchor?: GraphAngleAnchor
  readonly parentId?: string
  readonly groupId?: string
  /** Child SubNetwork id keyed in the **current** document's `networks` (stack may nest). */
  readonly networkId?: string
  /** When true, move and membership edits skip this node. */
  readonly locked?: boolean
  /**
   * When set, this element translates by the same `(dx, dy)` as the host
   * whenever the host moves (preview + commit). Host may be a Node, Group,
   * Path, or ShapeNode id. Cycles and missing hosts fail loud at parse/apply.
   * Host delete clears this field on followers.
   */
  readonly followHostId?: string
  /**
   * Paint / hit layer id ({@link GraphDocument.layers}).
   * Omitted → `"default"`. Unknown ids fail loud at parse / apply.
   */
  readonly layerId?: string
  readonly alarms?: readonly Alarm[]
  readonly style?: GraphNodeStyle
  readonly data?: Readonly<Record<string, unknown>>
}

/** Arrow head silhouette (twaver `arrow.*.shape` ideas; clean-room names). */
export type EdgeArrowShape =
  | 'standard'
  | 'delta'
  | 'diamond'
  | 'short'
  | 'slant'

/** Shared arrow head paint for both ends of an edge. */
export interface GraphEdgeArrowStyle {
  readonly size?: number
  readonly fill?: string
  readonly stroke?: string
  /** Omitted → `standard`. */
  readonly shape?: EdgeArrowShape
}

/**
 * Offset side for edge path labels (`label` / `label2`).
 * - `pathLeft`: left normal along travel (L→R → below). Primary label default.
 * - `pathRight`: right normal along travel (L→R → above). Secondary label default.
 * - `aboveOrRight`: screen space — horizontal segment → above; vertical → right.
 * - `belowOrLeft`: screen space — horizontal segment → below; vertical → left
 *   (mirror of `aboveOrRight`).
 */
export type EdgeLabelSide = 'pathLeft' | 'pathRight' | 'aboveOrRight' | 'belowOrLeft'

/** Polyline corner treatment (twaver `link.corner` ideas). */
export type EdgeCorner = 'none' | 'round' | 'bevel'

/** Self-loop path family when `from === to`. */
export type EdgeLoopedType = 'arc' | 'rectangle'

/** Self-loop exit quadrant. */
export type EdgeLoopedDirection =
  | 'north'
  | 'south'
  | 'east'
  | 'west'
  | 'northeast'
  | 'northwest'
  | 'southeast'
  | 'southwest'

/** ShapeLink segment interpolation (`shapelink.type` ideas). */
export type EdgeShapeKind = 'lineto' | 'quadto' | 'cubicto' | 'orthogonalto'

/**
 * Edge path geometry mode.
 * - `orthogonal` (default): auto H/V polyline (demo + skill corridors).
 * - `orthogonalHV` / `orthogonalVH`: fixed corridor order.
 * - `orthogonalHorizontal` / `orthogonalVertical`: side-to-side / top-to-bottom split.
 * - `flexional` (+ H/V): stub-out then fold (twaver flexional ideas).
 * - `extend*`: route around a shared outer side.
 * - `straight`: chord between anchors.
 * - `arc`: circular arc around {@link GraphEdgeStyle.arcCenter} (ring layouts).
 * - `bundleArc` / `triangle` / `parallel`: chord bulge (twaver link.type arc/triangle/parallel).
 * - `shape`: author path via {@link GraphEdge.shapePoints} + {@link GraphEdgeStyle.shapeKind}.
 */
export type EdgeRoute =
  | 'orthogonal'
  | 'orthogonalHV'
  | 'orthogonalVH'
  | 'orthogonalHorizontal'
  | 'orthogonalVertical'
  | 'flexional'
  | 'flexionalHorizontal'
  | 'flexionalVertical'
  | 'extendTop'
  | 'extendLeft'
  | 'extendBottom'
  | 'extendRight'
  | 'straight'
  | 'arc'
  | 'bundleArc'
  | 'triangle'
  | 'parallel'
  | 'shape'

/** Optional per-edge visual overrides (one-level merge on updateEdge). */
export interface GraphEdgeStyle {
  readonly stroke?: string
  readonly strokeHover?: string
  readonly lineWidth?: number
  /** Canvas setLineDash segments in world px. */
  readonly strokeDash?: readonly number[]
  /**
   * Whole-edge opacity in `[0, 1]`. Default `1`.
   * Applies to path, arrows, scene attachments, and overlay chrome/tooltip.
   */
  readonly alpha?: number
  /**
   * Path geometry. Omitted → `orthogonal`.
   * `arc` requires `arcCenter`; `shape` requires `shapePoints` (parse fails loud).
   */
  readonly route?: EdgeRoute
  /** Circle center for `route: "arc"` (world). */
  readonly arcCenter?: { readonly x: number; readonly y: number }
  /**
   * Circle radius for `route: "arc"`. Omitted → mean of endpoint distances to center.
   * Prefer an explicit shared radius for ring layouts so endpoints project onto one circle.
   */
  readonly arcRadius?: number
  /**
   * Sweep direction for `route: "arc"`. Default `true` (clockwise on canvas y-down).
   */
  readonly arcClockwise?: boolean
  /**
   * Flexional stub length / extend outer distance (world px). Omitted → `20`.
   */
  readonly routeExtend?: number
  /**
   * Perpendicular chord offset for `bundleArc` / `triangle` / `parallel` when alone
   * (or added on top of auto bundle fan). Omitted → `0`.
   */
  readonly routeOffset?: number
  /** Corner join. Omitted → `round` (current Canvas default). */
  readonly corner?: EdgeCorner
  /** Corner radius / bevel inset (world px). Omitted → `8`. */
  readonly cornerRadius?: number
  /** Animate dash offset along the stroke. Default `false`. */
  readonly flow?: boolean
  /** Reverse flow direction. Default `false`. */
  readonly flowConverse?: boolean
  /** Self-loop geometry when `from === to`. Omitted → `arc`. */
  readonly loopedType?: EdgeLoopedType
  /** Self-loop quadrant. Omitted → `northwest`. */
  readonly loopedDirection?: EdgeLoopedDirection
  /** Self-loop size gap (world px). Omitted → `6` (+ box-derived radius). */
  readonly loopedGap?: number
  /**
   * Participate in same-endpoint multi-edge fan-out. Omitted → `true`.
   * Set `false` to keep the geometric route without sibling offset.
   */
  readonly bundle?: boolean
  /** Sibling gap (world px). Omitted → `12`. */
  readonly bundleGap?: number
  /** Chord inset before bulge for bundle shapes. Omitted → `20`. */
  readonly bundleOffset?: number
  /** ShapeLink interpolation when `route: "shape"`. Omitted → `lineto`. */
  readonly shapeKind?: EdgeShapeKind
  /** Arc-length ratio along the polyline for label (0=from, 1=to). Default `0.5`. */
  readonly labelAt?: number
  /** Default `0.15`. */
  readonly label2At?: number
  /** Default `0.85`. */
  readonly alarmAt?: number
  /** Default `0.5`. */
  readonly tooltipAt?: number
  /** Default `hover` — overlay only; `always` joins scene + union bounds. */
  readonly tooltipMode?: 'hover' | 'always'
  /**
   * Primary label offset relative to the path. Omitted → `pathLeft`
   * (below a left-to-right segment; twaver `label.position` bottom idea).
   * Skill diagrams set `aboveOrRight` (H above / V right); pair with
   * `belowOrLeft` on the other label for screen-space opposition.
   */
  readonly labelSide?: EdgeLabelSide
  /**
   * Secondary label offset relative to the path. Omitted → `pathRight`
   * (above a left-to-right segment; twaver `label2.position` top idea).
   * Independent of {@link labelSide}. Use `belowOrLeft` to mirror
   * `aboveOrRight` in screen space across orthogonal bends.
   */
  readonly label2Side?: EdgeLabelSide
  /**
   * World px from the stroke to the primary label box center.
   * Omitted → engine default `8`.
   */
  readonly labelGap?: number
  /**
   * World px from the stroke to the secondary label box center.
   * Omitted → engine default `8`. Independent of {@link labelGap}.
   */
  readonly label2Gap?: number
  /**
   * Primary label follows path tangent at {@link labelAt}.
   * Omitted → `false` (axis-aligned).
   */
  readonly labelRotatable?: boolean
  /**
   * Secondary label follows path tangent at {@link label2At}.
   * Omitted → `false`. Independent of {@link labelRotatable}.
   */
  readonly label2Rotatable?: boolean
  /**
   * Extra primary label degrees (world, clockwise-positive like Node `angle`).
   * Added after tangent / keep-upright. Omitted → `0`.
   */
  readonly labelAngle?: number
  /**
   * Extra secondary label degrees. Omitted → `0`. Independent of {@link labelAngle}.
   */
  readonly label2Angle?: number
  /**
   * When tangent-driven, add 180° if text would read upside-down.
   * Omitted → `true`. Only applies when {@link labelRotatable} is true.
   */
  readonly labelKeepUpright?: boolean
  /**
   * Keep-upright for secondary. Omitted → `true`. Independent of {@link labelKeepUpright}.
   */
  readonly label2KeepUpright?: boolean
  readonly label?: GraphTextStyle
  readonly label2?: GraphTextStyle
  readonly tooltip?: GraphTextStyle
  readonly select?: GraphChromeStyle
  readonly hover?: GraphChromeStyle
  /** Draw arrow at `from`. Default `false`. */
  readonly arrowFrom?: boolean
  /** Draw arrow at `to`. Default `true`. */
  readonly arrowTo?: boolean
  readonly arrow?: GraphEdgeArrowStyle
}

/** Directed edge between two endpoint ids (node or group). */
export interface GraphEdge {
  readonly id: string
  /** Source endpoint: node id or group id. */
  readonly from: string
  /** Target endpoint: node id or group id. */
  readonly to: string
  readonly kind?: string
  /**
   * Intermediate bend points between auto endpoint anchors.
   * Absent or empty → orthogonal auto-route from node boxes.
   */
  readonly waypoints?: readonly { readonly x: number; readonly y: number }[]
  /**
   * Interior control / path points for `style.route: "shape"` (between endpoint anchors).
   * Required when route is `shape` (parse fails loud when missing or empty).
   */
  readonly shapePoints?: readonly { readonly x: number; readonly y: number }[]
  /**
   * Pin the source anchor. Omitted → auto from relative box position.
   * Four sides + four box corners (twaver `link.from.position` corner idea).
   * `"radial"` — exit point of the center→peer ray on this box (ring spokes).
   */
  readonly fromAnchor?:
    | 'top'
    | 'bottom'
    | 'left'
    | 'right'
    | 'topLeft'
    | 'topRight'
    | 'bottomLeft'
    | 'bottomRight'
    | 'radial'
  /**
   * Pin the target anchor. Omitted → auto from relative box position.
   * Same enum as `fromAnchor` (sides, corners, or `"radial"`).
   */
  readonly toAnchor?:
    | 'top'
    | 'bottom'
    | 'left'
    | 'right'
    | 'topLeft'
    | 'topRight'
    | 'bottomLeft'
    | 'bottomRight'
    | 'radial'
  /**
   * Nudge a `"radial"` `fromAnchor` outward along the ray (world px, toward peer).
   * Default `0` (exactly on the box edge).
   */
  readonly fromOutset?: number
  /**
   * Nudge a `"radial"` `toAnchor` outward along the ray (world px, toward peer).
   * Default `0`. Lake hub spokes in the 八环节 ring use ~`6` to match reference.
   */
  readonly toOutset?: number
  /** Primary label along the path (EdgeLabelAttachment). */
  readonly label?: string
  /** Secondary label along the path (EdgeLabel2Attachment). */
  readonly label2?: string
  /** EdgeTooltipAttachment text when set. */
  readonly tooltip?: string
  /**
   * Paint / hit layer id ({@link GraphDocument.layers}).
   * Omitted → `"default"`. Unknown ids fail loud at parse / apply.
   */
  readonly layerId?: string
  readonly alarms?: readonly Alarm[]
  readonly style?: GraphEdgeStyle
  /** Business bag only — renderer does not read visual keys from `data`. */
  readonly data?: Readonly<Record<string, unknown>>
}

/** Optional paint overrides for a group band outline/fill. */
export interface GraphGroupStyle {
  readonly stroke?: string
  readonly strokeWidth?: number
  /** Canvas setLineDash segments in world px. */
  readonly strokeDash?: readonly number[]
  readonly fill?: string
  /**
   * Whole-group opacity in `[0, 1]`. Default `1`.
   * Applies to band body, scene attachments, and overlay chrome/tooltip.
   */
  readonly alpha?: number
  /** Uniform padding around member union when auto-fitting (world px). */
  readonly padding?: number
  /**
   * Top padding when auto-fitting (world px). Omitted → same as `padding`.
   * Set explicitly (e.g. skill insideTop titles) so labels clear members.
   */
  readonly paddingTop?: number
  /**
   * When expanded, grow the band from member body bounds + padding.
   * Default `true` when omitted.
   */
  readonly autoFit?: boolean
  /** Band outline shape. Only `rectangle` this release. */
  readonly shape?: 'rectangle'
  /**
   * Title anchor when expanded. Omitted → `top` (outside the band).
   * Collapsed titles use {@link collapsedLabelPosition} instead.
   */
  readonly labelPosition?: AttachmentPosition
  /**
   * Title anchor when collapsed. Omitted → `bottom` (node-like caption).
   * Expand/collapse does not rewrite this field.
   */
  readonly collapsedLabelPosition?: AttachmentPosition
  readonly label2Position?: AttachmentPosition
  readonly tooltipPosition?: AttachmentPosition
  /** Alarm badge anchor. Omitted → `topRight`. */
  readonly alarmPosition?: AttachmentPosition
  /** Alarm chrome. Omitted → `dot`. */
  readonly alarmVariant?: AlarmVariant
  /** Default `hover` — overlay only; `always` joins scene + union bounds. */
  readonly tooltipMode?: 'hover' | 'always'
  readonly label?: GraphTextStyle
  readonly label2?: GraphTextStyle
  readonly tooltip?: GraphTextStyle
  /** Alarm badge text overrides (`color` / `fontSize` / `maxChars`). */
  readonly alarm?: GraphTextStyle
  /**
   * Whether to paint IconsAttachment when collapsed. Default `true` when omitted.
   * Skill cards that mirror node chrome set `false`.
   */
  readonly showIcon?: boolean
  readonly select?: GraphChromeStyle
  readonly hover?: GraphChromeStyle
  /** Collapsed-body drop shadow. Omitted → none (groups do not invent a default). `null` clears. */
  readonly shadow?: GraphShadowStyle | null
}

/** Freestanding path segment interpolation (no edge endpoints). */
export type PathShapeKind = 'lineto' | 'quadto' | 'cubicto'

/** Optional per-path visual overrides. */
export interface GraphPathStyle {
  readonly stroke?: string
  readonly lineWidth?: number
  readonly strokeDash?: readonly number[]
  readonly alpha?: number
  /** Segment interpolation. Omitted → `lineto`. */
  readonly shapeKind?: PathShapeKind
  /** Interior fill when `closed` (open paths ignore fill). */
  readonly fill?: string
  readonly label?: GraphTextStyle
  readonly select?: GraphChromeStyle
  readonly hover?: GraphChromeStyle
}

/**
 * Freestanding path element (not an edge — no `from`/`to`).
 * Point arity vs {@link GraphPathStyle.shapeKind}:
 * - `lineto` (default): ≥2
 * - `quadto`: odd count ≥3 (start + control/end pairs)
 * - `cubicto`: count ≡ 1 (mod 3), ≥4 (start + c1/c2/end triples)
 */
export interface GraphPath {
  readonly id: string
  readonly points: readonly { readonly x: number; readonly y: number }[]
  readonly closed?: boolean
  readonly label?: string
  readonly tooltip?: string
  readonly locked?: boolean
  /** Rotation degrees about {@link angleAnchor}. Omitted ≡ `0`. */
  readonly angle?: number
  /** Relative pivot in original path AABB. Omitted ≡ center. */
  readonly angleAnchor?: GraphAngleAnchor
  /**
   * Translate with host on host move. See {@link GraphNode.followHostId}.
   */
  readonly followHostId?: string
  /**
   * Paint / hit layer id ({@link GraphDocument.layers}).
   * Omitted → `"default"`. Unknown ids fail loud at parse / apply.
   */
  readonly layerId?: string
  readonly style?: GraphPathStyle
  readonly data?: Readonly<Record<string, unknown>>
}

/** Optional per-shape-node visual overrides. */
export interface GraphShapeNodeStyle {
  readonly stroke?: string
  readonly lineWidth?: number
  readonly strokeDash?: readonly number[]
  readonly fill?: string
  readonly alpha?: number
  /** Segment interpolation. Omitted → `lineto`. */
  readonly shapeKind?: PathShapeKind
  readonly label?: GraphTextStyle
  readonly select?: GraphChromeStyle
  readonly hover?: GraphChromeStyle
}

/**
 * Polygon / polyline node body (not a box `GraphNode`, not a freestanding `GraphPath`).
 * Point arity vs {@link GraphShapeNodeStyle.shapeKind} matches {@link GraphPath}:
 * - `lineto` (default): ≥2
 * - `quadto`: odd count ≥3
 * - `cubicto`: count ≡ 1 (mod 3), ≥4
 *
 * `closed` semantics differ from Path: **omitted ≡ closed (`true`)** for ShapeNode
 * (Path omitted ≡ open). Explicit `closed: false` is an open polyline body.
 * Runtime paint/hit treat `closed !== false` as closed.
 */
export interface GraphShapeNode {
  readonly id: string
  readonly points: readonly { readonly x: number; readonly y: number }[]
  /**
   * Whether the body closes to the first point.
   * Omitted ≡ closed (`true`) — opposite of {@link GraphPath.closed}.
   */
  readonly closed?: boolean
  readonly label?: string
  readonly label2?: string
  readonly tooltip?: string
  readonly locked?: boolean
  /** Rotation degrees about {@link angleAnchor}. Omitted ≡ `0`. */
  readonly angle?: number
  /** Relative pivot in original shape AABB. Omitted ≡ center. */
  readonly angleAnchor?: GraphAngleAnchor
  /** Group membership (dual bookkeeping with `GraphGroup.memberIds`). */
  readonly groupId?: string
  /**
   * Translate with host on host move. See {@link GraphNode.followHostId}.
   */
  readonly followHostId?: string
  /**
   * Paint / hit layer id ({@link GraphDocument.layers}).
   * Omitted → `"default"`. Unknown ids fail loud at parse / apply.
   */
  readonly layerId?: string
  readonly alarms?: readonly Alarm[]
  readonly style?: GraphShapeNodeStyle
  readonly data?: Readonly<Record<string, unknown>>
}

/** Visual grouping band for member nodes. */
export interface GraphGroup {
  readonly id: string
  readonly label: string
  /**
   * Presenter lookup key (with mode). Omitted → `"group"` geometric default.
   */
  readonly kind?: string
  /** Secondary label (Label2Attachment). */
  readonly label2?: string
  /** TooltipAttachment text when set. */
  readonly tooltip?: string
  /**
   * Direct members: node ids, shapeNode ids, and/or child group ids.
   * Child groups also set `parentId` (dual bookkeeping, same as node/shapeNode `groupId`).
   */
  readonly memberIds: readonly string[]
  /**
   * Parent group id when nested. Omitted → root group.
   * Cycles fail loud at document load / patch apply.
   */
  readonly parentId?: string
  /**
   * Whether the band is expanded. Omitted → `false` (collapsed).
   * Open with `updateGroup` `{ expanded: true }` or host gesture.
   */
  readonly expanded?: boolean
  readonly x?: number
  readonly y?: number
  /**
   * Body width in world px when collapsed (or expanded with `autoFit: false`).
   * Omitted → engine default `50` (twaver `NODE_WIDTH`; Group paints as a Node when collapsed).
   * Expand/collapse gestures do not overwrite this; set via document or `updateGroup` `{ w }`.
   */
  readonly w?: number
  /**
   * Body height in world px when collapsed (or expanded with `autoFit: false`).
   * Omitted → engine default `50` (twaver `NODE_HEIGHT`).
   * Expand/collapse gestures do not overwrite this; set via document or `updateGroup` `{ h }`.
   */
  readonly h?: number
  /**
   * World pose for 3D Presenters. Omitted ≡ 2D-only placement.
   * When present, writers keep `x`/`y` mirrored to `pose.x`/`pose.y`.
   */
  readonly pose?: GraphPose
  /**
   * 3D box extents. Omitted → derive from `w`/`h` + default depth.
   */
  readonly size3?: GraphSize3
  /** Band rotation degrees about {@link angleAnchor}. Omitted ≡ `0`. */
  readonly angle?: number
  /** Relative pivot in original band bounds. Omitted ≡ center. */
  readonly angleAnchor?: GraphAngleAnchor
  /** When true, move and expand-toggle edits skip this group. */
  readonly locked?: boolean
  /**
   * Translate with host on host move. See {@link GraphNode.followHostId}.
   * Group followers move band origin only (members keep independent coords).
   */
  readonly followHostId?: string
  /**
   * Paint / hit layer id ({@link GraphDocument.layers}).
   * Omitted → `"default"`. Unknown ids fail loud at parse / apply.
   */
  readonly layerId?: string
  /**
   * IconRegistry key for collapsed IconsAttachment; omitted → `group`.
   * Unknown keys fall back to `group`.
   */
  readonly icon?: string
  readonly alarms?: readonly Alarm[]
  readonly style?: GraphGroupStyle
  /** Business bag only — renderer does not read visual keys from `data`. */
  readonly data?: Readonly<Record<string, unknown>>
}

/**
 * Full graph document (AI / plugin contract).
 * Nested `networks` hold SubNetwork child documents.
 */
export interface GraphDocument {
  readonly version: 1
  readonly meta?: GraphMeta
  /**
   * Paint layers bottom → top (twaver LayerBox order).
   * Omitted / empty → single implicit `"default"` layer.
   * Elements with omitted `layerId` use `"default"` (injected at bottom when
   * the declared list does not include it).
   */
  readonly layers?: readonly GraphLayer[]
  readonly nodes: readonly GraphNode[]
  readonly edges: readonly GraphEdge[]
  readonly groups?: readonly GraphGroup[]
  /** Freestanding paths. Omitted ≡ `[]`. */
  readonly paths?: readonly GraphPath[]
  /** Shape nodes (polygon / polyline bodies). Omitted ≡ `[]`. */
  readonly shapeNodes?: readonly GraphShapeNode[]
  readonly networks?: Readonly<Record<string, GraphDocument>>
  readonly viewport?: GraphViewport
  /**
   * Optional 3D camera. Omitted ≡ no persisted 3D camera (hosts may keep a session cache).
   */
  readonly camera3?: GraphCamera3
}
