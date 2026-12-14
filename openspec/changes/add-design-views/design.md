## Context

Today three things decorate a design without being part of it:

- `preview/deviceShell.ts` draws device frames in the browser preview, MCP App and VS Code, and `export/deviceShellImage.ts` captures a framed screen for image exports and portfolio share packs.
- VS Code's `applyShapeOverride` injects a preview-only style into the design document to show a fluid poster card as a page on a dark canvas.
- The overlays module (`preview/overlays.ts`) draws hover and selection boxes over the iframe, mapping bridge rectangles through the stage scale.

Each was built for its own case. Frames per kind, print guides and mockups would add three more. Iven asked for one general mechanism.

## Goals and non-goals

Goals: one registry; the same layer code in every preview and in export capture; designs and their normal exports never change; comments and overlays stay accurate in frame and overlay views.

Non-goals: editing inside a mockup; photoreal rendering (displacement maps, fabric folds); platform-branded chrome.

## Decisions

### Three layer types, one contract

| Type | Draws | Coordinates | Comments | Export |
|---|---|---|---|---|
| frame | around the design iframe | stage | yes | optional framed image |
| overlay | over the design | design (through the stage scale) | yes | never in print; optional in a proof image |
| scene | the design inside a picture | picture | off | optional mockup image |

```ts
interface ViewLayer {
  id: string;                 // 'paper', 'slide', 'feed-card', 'inbox', 'device', 'print-guides', 'mockup:poster-wall'
  type: 'frame' | 'overlay' | 'scene';
  label: string;
  appliesTo(design: DesignFacts): boolean;   // kind, format, sourceSkillId, device, card count
  mount(doc: Document, iframe: HTMLIFrameElement, design: DesignFacts, opts: LayerOptions): MountedLayer;
}
interface MountedLayer { scale?(s: number): void; contentRect(): DOMRect; unmount(): void }
```

A *view* is an ordered list of layer ids: `frame` (the kind's default frame), `frame+guides`, `plain`, `mockup:<id>`. The default view is the kind's frame. The person's last choice is remembered per design kind, as zoom and size are.

Like `mountDeviceShell`, every layer's `mount` is self-contained, so it can be inlined as source into the export browser and the one-file prototype.

### Layers wrap the iframe; they never inject into the design

`applyShapeOverride` writes a style into the design document. That leaks: the design's own `body` background is overridden, and a check or capture taken from the live preview can include it. All new layers draw outside the iframe (frames, scenes) or in a sibling element above it (overlays). The shape override for fluid cards stays (it resizes the card, which is real preview behaviour), but its canvas and shadow move to the paper frame.

### Facts from the manifest, not from the HTML

`DesignFacts` comes from the manifest and the design index: `kind`, `metadata.format` (looked up in the canvas format table for medium, trim, bleed, safe inset, folds), `sourceSkillId` (email and social skills), device, and the number of `[data-od-card]` elements reported by the bridge. A design without a format gets the plain view plus whatever its kind gives (a deck still gets the slide frame).

### Mockups use the live iframe with a perspective transform

| Option | Why not (or why) |
|---|---|
| Capture a PNG, warp it on a canvas | Stale until re-captured; a second code path for preview. |
| WebGL displacement | Heavy, and the preview bundles no WebGL code. |
| **CSS `matrix3d` from four corners on the live iframe** (chosen) | Same code in preview and export capture; updates live; the light map is a `mix-blend-mode: multiply` image on top. |

The design is rendered at its format size, transformed to the photo's quad, and clipped to it. Export uses the same page in the export browser and screenshots the scene. Fabric (T-shirt) and curved surfaces get a flat quad and a light map only; good enough for a pitch image, and said so in the mockup list.

### Mockup photos

Bundled photos are CC0, recorded in `mockups.json` with source URL and date, like `print-houses.json`. A content guard checks each entry has a licence, corners inside the image and a size range. A person's own photo is stored with the design (`views/mockups/`), never in the shared set.

### View exports are presentation images

`export_feima_design_artifact` with `view` writes `<name>.<view>.png` (or JPEG) under the design's exports, recorded in the manifest with `view`. Presets that feed print houses, shops or platforms refuse `view`. Share packs that today call `wrapInDeviceShell` call the generic view capture instead.

## Risks

- Comment pins in frame views must keep using `hostRectOf` with the frame's content rect; a test renders each frame and checks a pin lands on its element.
- Inbox and feed frames could look like real products. Keep them neutral and greyscale, with placeholder names; a test checks no platform names or logos appear.
- Mockup photos add package weight. Cap the set at about 8 photos and 2 MB.

## Open questions

1. Should the slide frame show presenter notes under the slide in the review view, or only in presenter mode?
2. Should a framed or mockup image be offered automatically at the end of a poster or social job, or only on request? Proposed: only on request, and in share packs.
