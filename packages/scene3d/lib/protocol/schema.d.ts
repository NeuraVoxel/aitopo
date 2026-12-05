import { z } from 'zod';
import type { SceneDocument } from './types.ts';
export declare const sceneDocumentSchema: z.ZodType<SceneDocument>;
declare const scenePatchOpSchema: z.ZodDiscriminatedUnion<[z.ZodObject<{
    op: z.ZodLiteral<"addEntity">;
    entity: z.ZodObject<{
        id: z.ZodString;
        kind: z.ZodUnion<readonly [z.ZodEnum<{
            group: "group";
            mesh: "mesh";
            instances: "instances";
            axes: "axes";
        }>, z.ZodString]>;
        frameId: z.ZodOptional<z.ZodString>;
        layerId: z.ZodOptional<z.ZodString>;
        pose: z.ZodOptional<z.ZodObject<{
            position: z.ZodObject<{
                x: z.ZodNumber;
                y: z.ZodNumber;
                z: z.ZodNumber;
            }, z.core.$strip>;
            orientation: z.ZodObject<{
                x: z.ZodNumber;
                y: z.ZodNumber;
                z: z.ZodNumber;
                w: z.ZodNumber;
            }, z.core.$strip>;
        }, z.core.$strip>>;
        visible: z.ZodOptional<z.ZodBoolean>;
        pickable: z.ZodOptional<z.ZodBoolean>;
        params: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodUnknown>>;
        data: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodUnknown>>;
    }, z.core.$strip>;
}, z.core.$strip>, z.ZodObject<{
    op: z.ZodLiteral<"updateEntity">;
    id: z.ZodString;
    patch: z.ZodObject<{
        pose: z.ZodOptional<z.ZodOptional<z.ZodObject<{
            position: z.ZodObject<{
                x: z.ZodNumber;
                y: z.ZodNumber;
                z: z.ZodNumber;
            }, z.core.$strip>;
            orientation: z.ZodObject<{
                x: z.ZodNumber;
                y: z.ZodNumber;
                z: z.ZodNumber;
                w: z.ZodNumber;
            }, z.core.$strip>;
        }, z.core.$strip>>>;
        visible: z.ZodOptional<z.ZodOptional<z.ZodBoolean>>;
        pickable: z.ZodOptional<z.ZodOptional<z.ZodBoolean>>;
        kind: z.ZodOptional<z.ZodUnion<readonly [z.ZodEnum<{
            group: "group";
            mesh: "mesh";
            instances: "instances";
            axes: "axes";
        }>, z.ZodString]>>;
        frameId: z.ZodOptional<z.ZodOptional<z.ZodString>>;
        layerId: z.ZodOptional<z.ZodOptional<z.ZodString>>;
        params: z.ZodOptional<z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodUnknown>>>;
        data: z.ZodOptional<z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodUnknown>>>;
    }, z.core.$strip>;
}, z.core.$strip>, z.ZodObject<{
    op: z.ZodLiteral<"removeEntity">;
    id: z.ZodString;
}, z.core.$strip>, z.ZodObject<{
    op: z.ZodLiteral<"upsertFrame">;
    frame: z.ZodObject<{
        id: z.ZodString;
        parentId: z.ZodOptional<z.ZodString>;
        pose: z.ZodObject<{
            position: z.ZodObject<{
                x: z.ZodNumber;
                y: z.ZodNumber;
                z: z.ZodNumber;
            }, z.core.$strip>;
            orientation: z.ZodObject<{
                x: z.ZodNumber;
                y: z.ZodNumber;
                z: z.ZodNumber;
                w: z.ZodNumber;
            }, z.core.$strip>;
        }, z.core.$strip>;
    }, z.core.$strip>;
}, z.core.$strip>, z.ZodObject<{
    op: z.ZodLiteral<"removeFrame">;
    id: z.ZodString;
}, z.core.$strip>, z.ZodObject<{
    op: z.ZodLiteral<"setCamera">;
    camera: z.ZodObject<{
        mode: z.ZodLiteral<"orbit">;
        target: z.ZodObject<{
            x: z.ZodNumber;
            y: z.ZodNumber;
            z: z.ZodNumber;
        }, z.core.$strip>;
        position: z.ZodObject<{
            x: z.ZodNumber;
            y: z.ZodNumber;
            z: z.ZodNumber;
        }, z.core.$strip>;
        up: z.ZodOptional<z.ZodObject<{
            x: z.ZodNumber;
            y: z.ZodNumber;
            z: z.ZodNumber;
        }, z.core.$strip>>;
    }, z.core.$strip>;
}, z.core.$strip>, z.ZodObject<{
    op: z.ZodLiteral<"setLayer">;
    layer: z.ZodObject<{
        id: z.ZodString;
        visible: z.ZodOptional<z.ZodBoolean>;
        pickable: z.ZodOptional<z.ZodBoolean>;
    }, z.core.$strip>;
}, z.core.$strip>], "op">;
/** Validated scene patch payload: ordered ops applied atomically. */
export declare const scenePatchSchema: z.ZodObject<{
    ops: z.ZodArray<z.ZodDiscriminatedUnion<[z.ZodObject<{
        op: z.ZodLiteral<"addEntity">;
        entity: z.ZodObject<{
            id: z.ZodString;
            kind: z.ZodUnion<readonly [z.ZodEnum<{
                group: "group";
                mesh: "mesh";
                instances: "instances";
                axes: "axes";
            }>, z.ZodString]>;
            frameId: z.ZodOptional<z.ZodString>;
            layerId: z.ZodOptional<z.ZodString>;
            pose: z.ZodOptional<z.ZodObject<{
                position: z.ZodObject<{
                    x: z.ZodNumber;
                    y: z.ZodNumber;
                    z: z.ZodNumber;
                }, z.core.$strip>;
                orientation: z.ZodObject<{
                    x: z.ZodNumber;
                    y: z.ZodNumber;
                    z: z.ZodNumber;
                    w: z.ZodNumber;
                }, z.core.$strip>;
            }, z.core.$strip>>;
            visible: z.ZodOptional<z.ZodBoolean>;
            pickable: z.ZodOptional<z.ZodBoolean>;
            params: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodUnknown>>;
            data: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodUnknown>>;
        }, z.core.$strip>;
    }, z.core.$strip>, z.ZodObject<{
        op: z.ZodLiteral<"updateEntity">;
        id: z.ZodString;
        patch: z.ZodObject<{
            pose: z.ZodOptional<z.ZodOptional<z.ZodObject<{
                position: z.ZodObject<{
                    x: z.ZodNumber;
                    y: z.ZodNumber;
                    z: z.ZodNumber;
                }, z.core.$strip>;
                orientation: z.ZodObject<{
                    x: z.ZodNumber;
                    y: z.ZodNumber;
                    z: z.ZodNumber;
                    w: z.ZodNumber;
                }, z.core.$strip>;
            }, z.core.$strip>>>;
            visible: z.ZodOptional<z.ZodOptional<z.ZodBoolean>>;
            pickable: z.ZodOptional<z.ZodOptional<z.ZodBoolean>>;
            kind: z.ZodOptional<z.ZodUnion<readonly [z.ZodEnum<{
                group: "group";
                mesh: "mesh";
                instances: "instances";
                axes: "axes";
            }>, z.ZodString]>>;
            frameId: z.ZodOptional<z.ZodOptional<z.ZodString>>;
            layerId: z.ZodOptional<z.ZodOptional<z.ZodString>>;
            params: z.ZodOptional<z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodUnknown>>>;
            data: z.ZodOptional<z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodUnknown>>>;
        }, z.core.$strip>;
    }, z.core.$strip>, z.ZodObject<{
        op: z.ZodLiteral<"removeEntity">;
        id: z.ZodString;
    }, z.core.$strip>, z.ZodObject<{
        op: z.ZodLiteral<"upsertFrame">;
        frame: z.ZodObject<{
            id: z.ZodString;
            parentId: z.ZodOptional<z.ZodString>;
            pose: z.ZodObject<{
                position: z.ZodObject<{
                    x: z.ZodNumber;
                    y: z.ZodNumber;
                    z: z.ZodNumber;
                }, z.core.$strip>;
                orientation: z.ZodObject<{
                    x: z.ZodNumber;
                    y: z.ZodNumber;
                    z: z.ZodNumber;
                    w: z.ZodNumber;
                }, z.core.$strip>;
            }, z.core.$strip>;
        }, z.core.$strip>;
    }, z.core.$strip>, z.ZodObject<{
        op: z.ZodLiteral<"removeFrame">;
        id: z.ZodString;
    }, z.core.$strip>, z.ZodObject<{
        op: z.ZodLiteral<"setCamera">;
        camera: z.ZodObject<{
            mode: z.ZodLiteral<"orbit">;
            target: z.ZodObject<{
                x: z.ZodNumber;
                y: z.ZodNumber;
                z: z.ZodNumber;
            }, z.core.$strip>;
            position: z.ZodObject<{
                x: z.ZodNumber;
                y: z.ZodNumber;
                z: z.ZodNumber;
            }, z.core.$strip>;
            up: z.ZodOptional<z.ZodObject<{
                x: z.ZodNumber;
                y: z.ZodNumber;
                z: z.ZodNumber;
            }, z.core.$strip>>;
        }, z.core.$strip>;
    }, z.core.$strip>, z.ZodObject<{
        op: z.ZodLiteral<"setLayer">;
        layer: z.ZodObject<{
            id: z.ZodString;
            visible: z.ZodOptional<z.ZodBoolean>;
            pickable: z.ZodOptional<z.ZodBoolean>;
        }, z.core.$strip>;
    }, z.core.$strip>], "op">>;
}, z.core.$strip>;
export type ScenePatchOp = z.infer<typeof scenePatchOpSchema>;
export type ScenePatch = z.infer<typeof scenePatchSchema>;
export {};
//# sourceMappingURL=schema.d.ts.map