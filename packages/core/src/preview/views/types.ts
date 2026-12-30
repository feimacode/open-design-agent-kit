// Design views (openspec add-design-views): ways to look at a design that
// never change it. Browser-safe and dependency-free: the previews bundle it.

/** What a design is for, which decides its default frame. */
export type DesignChannel = 'print' | 'social' | 'screen-card' | 'email' | 'deck' | 'device' | 'page';

/** Facts about a design that views need, read from its manifest, its canvas format and its HTML (see facts.ts). */
export interface DesignFacts {
  kind?: string;
  channel: DesignChannel;
  title?: string;
  formatId?: string;
  formatLabel?: string;
  /** One card's size in CSS px (bleed included for print), and how many cards are stacked in the page. */
  card?: { width: number; height: number; count: number };
  /** Print formats: trim, bleed and safe area in mm, folds as distances from the left (x) or top (y) of the trim. */
  print?: { trimWidthMm: number; trimHeightMm: number; bleedMm: number; safeMm: number; folds: { axis: 'x' | 'y'; atMm: number[] }; cornerRadiusMm?: number };
  /** Email designs: what an inbox shows above the message. */
  email?: { subject?: string; preheader?: string; sender?: string };
  /** Device screens (data-od-device): the device frame is the device shell. */
  device?: string;
  /** The person's own mockup photos for this design (views/mockups/*.json beside it). */
  ownMockups?: OwnMockup[];
  /** Imported designs with a reference picture: the Original overlay (openspec add-import-diff-review). */
  original?: OriginalOverlay;
}

/** The original an imported design is compared with, and the last review's differences on its first page. */
export interface OriginalOverlay {
  /** The reference picture: workspace-relative on the server, a URL the preview can load in a client. */
  image: string;
  /** The review's heatmap overlay (transparent PNG at the page's size), when reviewed. */
  heatmap?: string;
  /** The page's size in CSS px. */
  width: number;
  height: number;
  /** The review's differences on this page, numbered as in the review. */
  marks: OriginalMark[];
}

export interface OriginalMark {
  n: number;
  fingerprint: string;
  label: string;
  property: string;
  original: string;
  rebuilt: string;
  open: boolean;
  snap: boolean;
  decision?: string;
  x: number;
  y: number;
  w: number;
  h: number;
}

/** A photo the person supplied, with the four corners of the surface the design goes on (clockwise from top left, in image px). */
export interface OwnMockup {
  id: string;
  label: string;
  /** A data: URL or a URL the preview can load. */
  image: string;
  width: number;
  height: number;
  corners: [number, number][];
}

export type LayerType = 'frame' | 'overlay' | 'scene';

/** A frame drawn around the design. `device` is the device shell. */
export type FrameId = 'paper' | 'slide' | 'feed-card' | 'inbox' | 'device';

/** One option in a View menu. */
export interface ViewOption {
  /** `plain`, a frame id, or `mockup:<scene id>` (`mockup:own:<id>` for the person's own photos). */
  id: string;
  type: LayerType | 'plain';
  label: string;
}

/** Everything mountView needs to draw a scene: computed ahead (scenes.ts), so mountView stays self-contained. */
export interface SceneSpec {
  id: string;
  label: string;
  width: number;
  height: number;
  /** Inline SVG markup for a kit-drawn scene, or an image URL for a photo. */
  background: { svg?: string; image?: string };
  /** CSS matrix3d placing the design (at its own size) onto the surface. */
  transform: string;
  /** The surface's corners, clockwise from top left, in scene px. */
  corners: [number, number][];
  /** Optional overlay drawn over the design (glare, shade), as inline SVG. */
  overlaySvg?: string;
}

/** What mountView draws. */
export interface ViewMount {
  view: string;
  /** Original overlay: the onion skin's opacity and the swipe's split, 0-100. */
  originalAmount?: number;
  facts: DesignFacts;
  guides?: boolean;
  /** Required for scene views. */
  scene?: SceneSpec;
  /** Slide frame: the current slide and the slide count, when known. */
  slide?: { index: number; total: number };
}
