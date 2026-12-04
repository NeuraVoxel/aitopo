/**
 * @neuravoxel/aitopo — dual-face Canvas topology engine for AI graphs.
 */

export type {
  Alarm,
  AlarmLevel,
  AttachmentPosition,
  EdgeArrowShape,
  EdgeCorner,
  EdgeLabelSide,
  EdgeLoopedDirection,
  EdgeLoopedType,
  EdgeRoute,
  EdgeShapeKind,
  GraphAngleAnchor,
  GraphCamera3,
  GraphChromeStyle,
  GraphDocument,
  GraphEdge,
  GraphEdgeArrowStyle,
  GraphEdgeStyle,
  GraphGroup,
  GraphGroupStyle,
  GraphLayer,
  GraphMeta,
  GraphNode,
  GraphNodeStyle,
  GraphPath,
  GraphPathStyle,
  GraphPose,
  GraphShadowStyle,
  GraphShapeNode,
  GraphShapeNodeStyle,
  GraphSize3,
  GraphTextStyle,
  GraphViewport,
  GraphEvent,
  GraphPatch,
  GraphPatchOp,
  PathShapeKind,
} from './protocol/index.ts'

export {
  parseDocument,
  applyPatch,
  invertOp,
  invertPatch,
  PatchHistory,
  graphDocumentSchema,
  graphPatchSchema,
} from './protocol/index.ts'

export { GraphScene } from './model/index.ts'
export { Network, Viewport, contentBounds, MIN_ZOOM, MAX_ZOOM } from './network/index.ts'
export { Canvas2DRenderer } from './render/index.ts'
export type { Renderer, ViewportState } from './render/index.ts'
export {
  PresentationRegistry,
  installGeometric2dDefaults,
  installGeometric3dDefaults,
  installGeometricWebglDefaults,
  presenterKeyForEdge,
  presenterKeyForGroup,
  presenterKeyForNode,
} from './presentation/index.ts'
export type {
  BaseKind,
  HitResult,
  MissingPresenterInfo,
  Presenter,
  PresentationRegistryOptions,
  RenderMode,
} from './presentation/index.ts'
export { getIcon, registerIcon } from './ui/attachment/icon-registry.ts'
export type { IconDefinition } from './ui/attachment/icon-registry.ts'
export {
  getVectorImage,
  registerVectorImage,
  vectorImagePaintCtx,
} from './ui/vector-image-registry.ts'
export type {
  VectorImageDefinition,
  VectorImagePaintCtx,
} from './ui/vector-image-registry.ts'
export {
  EXTERNAL_DROP_MIME_AITOPO,
  EXTERNAL_DROP_MIME_PLAIN,
  CreateEdgeInteraction,
  CreatePathInteraction,
  CreateShapeNodeInteraction,
  DeleteEdgeInteraction,
  ExternalDropInteraction,
  MarqueeSelectInteraction,
  MoveEdgeBendInteraction,
  MoveNodeInteraction,
  MovePathVertexInteraction,
  MoveShapeNodeVertexInteraction,
  ResizeNodeInteraction,
  RotateElementInteraction,
  PanZoomInteraction,
  OrbitCameraInteraction,
  DEFAULT_CAMERA3,
  SelectActivateInteraction,
  type CreateEdgeInteractionOptions,
  type CreatePathInteractionOptions,
  type CreateShapeNodeInteractionOptions,
  type EdgeRubberBand,
  type HitKind,
  type Interaction,
  type InteractionBusHost,
  type InteractionCameraHost,
  type InteractionChromeHost,
  type InteractionEditHost,
  type InteractionHitHost,
  type InteractionHost,
  type InteractionQueryHost,
  type InteractionSelectionHost,
  type MoveNodeInteractionOptions,
  type OrbitCameraHost,
  type OverlayChrome,
} from './interaction/index.ts'
export { layoutGrid, layoutFlowColumns } from './layout/index.ts'
export type { AngleAnchor, Point, Rect } from './geom.ts'
export { unionRect, hitRect, intersectsRect, containsRect, growRect } from './geom.ts'
export {
  anglePivot,
  clampUnitInterval,
  inverseRotatePointAround,
  normalizeAngleDegrees,
  resolveAngleAnchor,
  rotateCanvasAbout,
  rotatePointAround,
  rotatedAabbFromPoints,
  rotatedAabbFromRect,
  rotatedAabbOfRectAbout,
} from './geom.ts'
