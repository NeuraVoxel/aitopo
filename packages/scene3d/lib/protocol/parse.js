import { sceneDocumentSchema } from "./schema.js";
/** Identity orientation (no rotation). */
export const IDENTITY_ORIENTATION = { x: 0, y: 0, z: 0, w: 1 };
/** Origin position. */
export const IDENTITY_POSITION = { x: 0, y: 0, z: 0 };
/** Default pose for frames and entities. */
export const IDENTITY_POSE = {
    position: IDENTITY_POSITION,
    orientation: IDENTITY_ORIENTATION,
};
/**
 * Validate and return a SceneDocument.
 * @param input - unknown JSON value.
 * @returns parsed document.
 * @throws when validation fails.
 */
export function parseSceneDocument(input) {
    const result = sceneDocumentSchema.safeParse(input);
    if (!result.success) {
        const issue = result.error.issues[0];
        const path = issue?.path.join('.') || '(root)';
        const message = issue?.message ?? 'invalid document';
        throw new Error(`SceneDocument parse failed at ${path}: ${message}`);
    }
    const doc = result.data;
    assertUniqueEntityIds(doc.entities);
    assertUniqueFrameIds(doc.frames ?? []);
    assertFrameParentIds(doc.frames ?? []);
    return doc;
}
function assertUniqueEntityIds(entities) {
    const seen = new Set();
    for (const entity of entities) {
        if (seen.has(entity.id)) {
            throw new Error(`duplicate entity id "${entity.id}"`);
        }
        seen.add(entity.id);
    }
}
function assertUniqueFrameIds(frames) {
    const seen = new Set();
    for (const frame of frames) {
        if (seen.has(frame.id)) {
            throw new Error(`duplicate frame id "${frame.id}"`);
        }
        seen.add(frame.id);
    }
}
function assertFrameParentIds(frames) {
    const byId = new Map(frames.map(f => [f.id, f]));
    for (const frame of frames) {
        if (frame.parentId === undefined)
            continue;
        if (!byId.has(frame.parentId)) {
            throw new Error(`SceneFrame ${frame.id}: parentId ${frame.parentId} not found`);
        }
    }
}
//# sourceMappingURL=parse.js.map