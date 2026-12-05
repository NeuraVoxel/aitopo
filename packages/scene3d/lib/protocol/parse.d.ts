import type { SceneDocument } from './types.ts';
/** Identity orientation (no rotation). */
export declare const IDENTITY_ORIENTATION: {
    readonly x: 0;
    readonly y: 0;
    readonly z: 0;
    readonly w: 1;
};
/** Origin position. */
export declare const IDENTITY_POSITION: {
    readonly x: 0;
    readonly y: 0;
    readonly z: 0;
};
/** Default pose for frames and entities. */
export declare const IDENTITY_POSE: {
    readonly position: {
        readonly x: 0;
        readonly y: 0;
        readonly z: 0;
    };
    readonly orientation: {
        readonly x: 0;
        readonly y: 0;
        readonly z: 0;
        readonly w: 1;
    };
};
/**
 * Validate and return a SceneDocument.
 * @param input - unknown JSON value.
 * @returns parsed document.
 * @throws when validation fails.
 */
export declare function parseSceneDocument(input: unknown): SceneDocument;
//# sourceMappingURL=parse.d.ts.map