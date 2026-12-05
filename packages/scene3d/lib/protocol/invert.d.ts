/**
 * Compute inverse ScenePatch ops from a pre-apply document snapshot.
 */
import { type ScenePatch, type ScenePatchOp } from './patch.ts';
import type { SceneDocument } from './types.ts';
/**
 * Inverse of one op against the document state before that op runs.
 * @param beforeDoc - document prior to `op`.
 * @param op - forward op.
 * @returns one op, several ops, or `[]` when undo is not representable.
 */
export declare function invertSceneOp(beforeDoc: SceneDocument, op: ScenePatchOp): ScenePatchOp | ScenePatchOp[];
/**
 * Inverse ops for a whole patch (reverse order, each against its pre-op doc).
 * @param beforeDoc - document prior to the patch.
 * @param patch - forward patch.
 * @returns inverse ops (may be empty when every forward op is skipped).
 */
export declare function invertScenePatch(beforeDoc: SceneDocument, patch: ScenePatch): ScenePatchOp[];
//# sourceMappingURL=invert.d.ts.map