/**
 * Edge label attachments placed by arc-length ratio along the polyline.
 */

import {
  hitRect,
  inverseRotatePointAround,
  normalizeAngleDegrees,
  rotatedAabbOfRectAbout,
  type Point,
  type Rect,
} from '../../geom.ts'
import {
  Attachment,
  isEdgeAttachmentCtx,
  type AttachmentValidateCtx,
} from './attachment.ts'
import { applyTextOffsetY, resolveMaxChars, truncateText } from './label-attachment.ts'
import { estimateTextSize } from './position.ts'
import { placeAlongPath, samplePolylineAt } from './path.ts'
import type { AttachmentPaintOp } from './types.ts'

const DEFAULT_COLOR = '#000000'
const DEFAULT_FONT = 11
/** Default maxChars for GraphEdge labels when style.maxChars is omitted. */
const DEFAULT_EDGE_MAX_CHARS = 18

/**
 * Compose edge-label paint angle (degrees, 0..360).
 * Base = 0 unless rotatable; then atan2(tangent) with optional keep-upright flip; then extra.
 * @param tangent - unit path tangent at the label sample.
 * @param rotatable - follow path tangent.
 * @param extraDeg - fixed degrees added last.
 * @param keepUpright - when rotatable, flip 180° if cosine of base &lt; 0.
 */
export function resolveEdgeLabelAngle(
  tangent: Point,
  rotatable: boolean,
  extraDeg: number,
  keepUpright: boolean,
): number {
  let base = 0
  if (rotatable) {
    base = (Math.atan2(tangent.y, tangent.x) * 180) / Math.PI
    if (keepUpright) {
      const rad = (base * Math.PI) / 180
      if (Math.cos(rad) < 0) base += 180
    }
  }
  const extra = Number.isFinite(extraDeg) ? extraDeg : 0
  return normalizeAngleDegrees(base + extra)
}

/** EdgeLabelAttachment — GraphEdge.label along the path. */
export class EdgeLabelAttachment extends Attachment {
  private text = ''
  private color = DEFAULT_COLOR
  private fontSize = DEFAULT_FONT
  private paintAngle = 0

  override get bounds(): Rect {
    return rotatedContentBounds(this.cachedBounds, this.paintAngle)
  }

  validate(ctx: AttachmentValidateCtx): void {
    if (!isEdgeAttachmentCtx(ctx)) return
    const style = ctx.edge.style
    this.color = style?.label?.color ?? DEFAULT_COLOR
    this.fontSize = style?.label?.fontSize ?? DEFAULT_FONT
    this.text = truncateText(
      ctx.edge.label ?? '',
      resolveMaxChars(style?.label, DEFAULT_EDGE_MAX_CHARS),
    )
    const at = style?.labelAt ?? 0.5
    const { tangent } = samplePolylineAt(ctx.points, at)
    const size = estimateTextSize(this.text, this.fontSize)
    this.cachedBounds = applyTextOffsetY(
      placeAlongPath(
        ctx.points,
        at,
        size.width,
        size.height,
        style?.labelGap,
        style?.labelSide ?? 'pathLeft',
      ),
      style?.label?.offsetY,
    )
    this.paintAngle = resolveEdgeLabelAngle(
      tangent,
      style?.labelRotatable === true,
      style?.labelAngle ?? 0,
      style?.labelKeepUpright !== false,
    )
  }

  toPaintOp(_hovered: boolean): AttachmentPaintOp | undefined {
    if (this.text.length === 0) return undefined
    return {
      kind: 'label',
      layer: 'scene',
      bounds: this.cachedBounds,
      text: this.text,
      color: this.color,
      fontSize: this.fontSize,
      ...(this.paintAngle !== 0 ? { angle: this.paintAngle } : {}),
    }
  }

  override hit(point: Point): boolean {
    return hitRotatedContent(point, this.cachedBounds, this.paintAngle)
  }
}

/** EdgeLabel2Attachment — GraphEdge.label2 along the path. */
export class EdgeLabel2Attachment extends Attachment {
  private text = ''
  private color = '#374151'
  private fontSize = 10
  private paintAngle = 0

  override get bounds(): Rect {
    return rotatedContentBounds(this.cachedBounds, this.paintAngle)
  }

  validate(ctx: AttachmentValidateCtx): void {
    if (!isEdgeAttachmentCtx(ctx)) return
    const style = ctx.edge.style
    this.color = style?.label2?.color ?? '#374151'
    this.fontSize = style?.label2?.fontSize ?? 10
    this.text = truncateText(
      ctx.edge.label2 ?? '',
      resolveMaxChars(style?.label2, DEFAULT_EDGE_MAX_CHARS),
    )
    const at = style?.label2At ?? 0.15
    const { tangent } = samplePolylineAt(ctx.points, at)
    const size = estimateTextSize(this.text, this.fontSize)
    this.cachedBounds = applyTextOffsetY(
      placeAlongPath(
        ctx.points,
        at,
        size.width,
        size.height,
        style?.label2Gap,
        style?.label2Side ?? 'pathRight',
      ),
      style?.label2?.offsetY,
    )
    this.paintAngle = resolveEdgeLabelAngle(
      tangent,
      style?.label2Rotatable === true,
      style?.label2Angle ?? 0,
      style?.label2KeepUpright !== false,
    )
  }

  toPaintOp(_hovered: boolean): AttachmentPaintOp | undefined {
    if (this.text.length === 0) return undefined
    return {
      kind: 'label2',
      layer: 'scene',
      bounds: this.cachedBounds,
      text: this.text,
      color: this.color,
      fontSize: this.fontSize,
      ...(this.paintAngle !== 0 ? { angle: this.paintAngle } : {}),
    }
  }

  override hit(point: Point): boolean {
    return hitRotatedContent(point, this.cachedBounds, this.paintAngle)
  }
}

function rotatedContentBounds(content: Rect, angleDeg: number): Rect {
  if (normalizeAngleDegrees(angleDeg) === 0) return content
  const pivot = {
    x: content.x + content.width / 2,
    y: content.y + content.height / 2,
  }
  return rotatedAabbOfRectAbout(content, pivot, angleDeg)
}

function hitRotatedContent(point: Point, content: Rect, angleDeg: number): boolean {
  if (normalizeAngleDegrees(angleDeg) === 0) return hitRect(point, content)
  const pivot = {
    x: content.x + content.width / 2,
    y: content.y + content.height / 2,
  }
  return hitRect(inverseRotatePointAround(point, pivot, angleDeg), content)
}
