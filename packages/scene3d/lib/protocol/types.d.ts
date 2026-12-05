export interface Vec3 {
    readonly x: number;
    readonly y: number;
    readonly z: number;
}
export interface Quat {
    readonly x: number;
    readonly y: number;
    readonly z: number;
    readonly w: number;
}
export interface Pose {
    readonly position: Vec3;
    readonly orientation: Quat;
}
export interface SceneFrame {
    readonly id: string;
    readonly parentId?: string;
    readonly pose: Pose;
}
export interface SceneLayer {
    readonly id: string;
    readonly visible?: boolean;
    readonly pickable?: boolean;
}
export type SceneEntityKind = 'group' | 'mesh' | 'instances' | 'axes' | (string & {});
export interface SceneEntity {
    readonly id: string;
    readonly kind: SceneEntityKind;
    readonly frameId?: string;
    readonly layerId?: string;
    readonly pose?: Pose;
    readonly visible?: boolean;
    readonly pickable?: boolean;
    readonly params?: Readonly<Record<string, unknown>>;
    readonly data?: Readonly<Record<string, unknown>>;
}
export interface SceneCamera {
    readonly mode: 'orbit';
    readonly target: Vec3;
    readonly position: Vec3;
    readonly up?: Vec3;
}
export interface SceneDocument {
    readonly version: 1;
    readonly meta?: {
        readonly title?: string;
        readonly units?: 'm';
    };
    readonly layers?: readonly SceneLayer[];
    readonly frames?: readonly SceneFrame[];
    readonly entities: readonly SceneEntity[];
    readonly camera?: SceneCamera;
}
//# sourceMappingURL=types.d.ts.map