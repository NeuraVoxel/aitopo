/**
 * Immutable ScenePatch application on SceneDocument.
 */
import { type ScenePatch, type ScenePatchOp } from './schema.ts';
import type { SceneDocument } from './types.ts';
export type { ScenePatch, ScenePatchOp };
/**
 * Apply a structural patch to a scene document; returns a new document.
 * @param doc - current document (not mutated).
 * @param patch - ops list (validated).
 * @returns next document.
 * @throws on invalid patch or missing referents.
 */
export declare function applyScenePatch(doc: SceneDocument, patch: unknown): SceneDocument;
//# sourceMappingURL=patch.d.ts.map