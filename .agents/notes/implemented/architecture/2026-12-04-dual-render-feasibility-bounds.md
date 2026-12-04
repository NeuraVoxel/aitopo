# Agent Note: Dual render mode — feasibility, product shape, and fidelity bounds

Status: implemented

## Problem

The dual render stack ([Presenter mapping](2026-12-04-render-mode-presenter-stack.md)) ships one `GraphDocument` with `Network.setRenderMode` and a `PresentationRegistry`. HighTopo (HT for Web) validates the same broad pattern — one `DataModel`, `GraphView` + `Graph3dView` — but deeper 3D APIs on the data object and dual live views. Without an explicit product bound and fidelity contract, later work will either thicken `GraphDocument` toward HT-style “Node as half a 3D object,” promise freeform 3D scene editing the thin protocol cannot carry, treat Cube placeholders as “the same diagram in 3D,” or keep **Canvas2D and WebGL mixed as the long-term dual-mode path** when a single WebGL backend can serve both via projection.

## Decision

**Shared-model dual presentation is feasible and rational for topology products; aitopo keeps a thinner protocol than HT and compensates with Presenter + declared fidelity tiers. Dual-mode hosts target a unified WebGL backend; Canvas2D remains only for 2D-only hosts.**

### Product shape (locked)

- **In scope:** 3D as spatial presentation of the same topology (vehicles, lanes, cabinets, links). Primary authoring stays 2D or structured 3D placement that still emits `GraphPatch`.
- **Out of scope:** HT-style freeform room / CAD scene editing as a second truth. That path would require either thickening the protocol toward HT Node 3D APIs or reintroducing a Scene3D document (already rejected in the Presenter-stack note).

### Dual-mode backend target (locked)

- **Dual-mode hosts (need 2D ↔ 3D):** one WebGL paint backend for both. `2d` ≈ orthographic camera + pan/zoom-style interaction; `3d` ≈ perspective camera + orbit. Mode switch is **camera / projection / interaction**, not swapping Canvas2D for WebGL.
- **2D-only hosts (no 3D):** keep Canvas2D (`ViewSet` → `Canvas2DRenderer`, dirty-rect Waves). They never call `setRenderMode('3d')`.
- **Transitional shipped code:** [Presenter mapping](2026-12-04-render-mode-presenter-stack.md) still swaps Canvas2DRenderer ↔ WebGLRenderer inside one `Network`. That paint-backend swap is **not** the end state for dual-mode products; migrate toward always-on WebGL + projection swap in a later implementation plan.

### Feasibility relative to HT

- **Same core proposition as HT:** data in one place, presentation in more than one place — not two synced documents.
- **Difference kept on purpose:** Cube / Tube / mesh names stay in Presenter / WebGL; protocol only adds `pose` / `size3` / `camera3`. Business packs register via `install*(network)`.
- **View shape:** single `Network` mode-swap for dual-mode (target: projection swap). Document-driven multi-View (2D + 3D concurrent) needs a separate architecture note; Presenter / Registry can remain.

### Protocol vs Presenter hard line

- **Protocol carries cross-mode facts:** identity, topology, placement (`x`/`y` and mirrored `pose`), optional `size3` / `camera3`.
- **Presenter + asset packs carry pure visuals:** Cube / vehicle mesh / lane ribbon materials / themes.
- Pressure to stuff LOD meshes, material ids, or purely decorative fields into `GraphDocument` is rejected unless the field is a durable topological or spatial fact both modes must honor.

### 3D fidelity tiers (product contract)

| Tier | Meaning | Current commitment |
|------|---------|-------------------|
| **G — Geometric placeholder** | Default Cube / line / band; Path / ShapeNode may be absent | **Shipped** (WebGLRenderer v1; Path/ShapeNode 3D deferred) |
| **B — Business mesh** | `install*` Presenters map `type`/`kind` to domain visuals | **Exemplar** (`demo/lib/install-adas.ts` + `webgl-adas` sample); deepen when a real ADAS package cuts |
| **E — Editable 3D** | Structured 3D edits share Patch semantics with 2D | **Not promised**; do not imply via mode toggle alone |

Hosts and demos must name the tier they offer. A mode toggle at tier G must not claim tier B or E.

## Alternatives considered

- **Long-term dual-mode = Canvas2D and WebGL mixed (swap paint backends):** rejected — two hit/interaction/lifecycle stacks for one product; WebGL already covers “2D” via orthographic projection.
- **Retire Canvas2D entirely (WebGL-only for all hosts):** rejected for now — pure 2D hosts keep dirty-rect Canvas2D without a `three` peer; option 2 is out of scope.
- **Treat HT parity (deep Node 3D APIs + dual live views) as the near-term target:** rejected — maximizes protocol surface and Network lifecycle cost before topology presentation is proven at tiers G/B.
- **Fork Scene3DDoc when 3D fidelity grows:** rejected again — doubles authoring; contradicts the Presenter-stack decision unless product shape flips to freeform 3D editing.
- **Leave fidelity implicit (“same document ⇒ same diagram”):** rejected — tier-G placeholders already break that narrative; an explicit tier prevents false product claims.
- **Commit now to Document-driven multi-View:** deferred — single Network mode-swap matches the dual-mode product shape; multi-View is a later boundary change.

## Consequences

- Future dual-mode work cites this note for backend target (unified WebGL + projection) and the protocol/Presenter line; mechanism details of the transitional stack stay in [Presenter mapping](2026-12-04-render-mode-presenter-stack.md). Runtime + vertical-pack shape: [unified WebGL runtime](2026-12-04-unified-webgl-runtime.md).
- Raising fidelity means Presenter / WebGL / business packs first; protocol fields only when both modes need the fact.
- Until migration, dual-mode demos may still swap paint backends; new dual-mode features should not deepen Canvas2D↔WebGL coupling.
- After migration, ortho vs perspective still implies dual interaction (pan/zoom vs orbit) on one backend; each new gesture must state whether both projections share one Patch semantic.
- Canvas2D performance Waves stay the authority for **2D-only** hosts; they do not define the dual-mode end state. Dual render does not replace Wave N.
- Classic TWaver HTML5 3D (mono `DataBox` of Cube/Sphere) is **not** the product analog — HT shared `DataModel` + dual views is.

## Testing

- `pnpm run doc-sync` on this note pair and the cross-link from the Presenter-stack note.
