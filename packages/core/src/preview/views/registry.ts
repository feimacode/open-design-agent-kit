// The view registry (openspec add-design-views): which frames, overlays and
// scenes apply to a design, and which view it opens in. Browser-safe.
import { mockupOptions } from './scenes';
import type { DesignFacts, FrameId, ViewOption } from './types';

interface FrameLayer {
  id: FrameId;
  label: string;
  appliesTo(facts: DesignFacts): boolean;
}

/** Every frame, in menu order. The device frame is the device shell (preview/deviceShell.ts). */
export const FRAME_LAYERS: readonly FrameLayer[] = [
  { id: 'device', label: 'Device', appliesTo: (f) => f.channel === 'device' },
  { id: 'paper', label: 'Paper', appliesTo: (f) => !!f.card && (f.channel === 'print' || f.channel === 'screen-card' || f.channel === 'social') },
  { id: 'slide', label: 'Slide', appliesTo: (f) => f.channel === 'deck' },
  { id: 'feed-card', label: 'Feed post', appliesTo: (f) => f.channel === 'social' && !!f.card },
  { id: 'inbox', label: 'Inbox', appliesTo: (f) => f.channel === 'email' },
];

/** The overlays a design offers: print guides for print formats. */
export function overlayIds(facts: DesignFacts): string[] {
  return facts.print ? ['guides'] : [];
}

const DEFAULT_FRAME: Partial<Record<DesignFacts['channel'], FrameId>> = {
  device: 'device',
  print: 'paper',
  'screen-card': 'paper',
  social: 'feed-card',
  deck: 'slide',
  email: 'inbox',
};

/** The view a design opens in: its channel's frame, else the plain page. */
export function defaultView(facts: DesignFacts): string {
  const frame = DEFAULT_FRAME[facts.channel];
  return frame && FRAME_LAYERS.find((l) => l.id === frame)!.appliesTo(facts) ? frame : 'plain';
}

/** Every view a design offers, for a View menu: plain, its frames, then its mockups. */
export function availableViews(facts: DesignFacts): ViewOption[] {
  return [
    { id: 'plain', type: 'plain', label: facts.channel === 'device' ? 'Screen only' : 'Plain' },
    ...FRAME_LAYERS.filter((l) => l.appliesTo(facts)).map((l) => ({ id: l.id, type: 'frame' as const, label: l.label })),
    ...mockupOptions(facts).map((m) => ({ id: m.id, type: 'scene' as const, label: `Mockup: ${m.label}` })),
    ...originalOptions(facts),
  ];
}

/** The Original overlay's modes, for imported designs with a reference picture (openspec add-import-diff-review). */
export const ORIGINAL_VIEWS = [
  { id: 'original:side', label: 'Original: side by side' },
  { id: 'original:onion', label: 'Original: onion skin' },
  { id: 'original:swipe', label: 'Original: swipe' },
  { id: 'original:heatmap', label: 'Original: differences' },
] as const;

export function originalOptions(facts: DesignFacts): ViewOption[] {
  return facts.original ? ORIGINAL_VIEWS.map((v) => ({ id: v.id, type: 'overlay' as const, label: v.label })) : [];
}

/** True when `view` is one this design offers. */
export function isAvailableView(facts: DesignFacts, view: string): boolean {
  return availableViews(facts).some((v) => v.id === view);
}

/** A view id as the agent or a link gives it: `frame` means the design's default frame. */
export function resolveViewId(facts: DesignFacts, view: string): string {
  const v = view.trim();
  return v === 'frame' ? defaultView(facts) : v;
}

/**
 * A view's frame size in whole CSS px from a size in px that may be fractional (mm sizes
 * rarely land on a pixel). Rounds up, so the frame is never a fraction smaller than the
 * design: that sliver showed scrollbars inside frames and mockups at some screen scales.
 */
export function cardPx(px: number): number {
  return Math.ceil(px - 0.001);
}

/**
 * The facts for a fluid design previewed at another shape (the VS Code shape picker): the
 * card follows the shape, with no bleed. A print shape keeps the print guides, sized to
 * it without folds; a screen shape drops them.
 */
export function factsForShape(facts: DesignFacts, shape: { width: number; height: number; unit: string }): DesignFacts {
  const mm = shape.unit === 'mm';
  const px = (v: number): number => cardPx(mm ? (v * 96) / 25.4 : v);
  const next: DesignFacts = { ...facts, card: { width: px(shape.width), height: px(shape.height), count: facts.card?.count ?? 1 } };
  if (facts.print && mm) next.print = { ...facts.print, trimWidthMm: shape.width, trimHeightMm: shape.height, bleedMm: 0, folds: { axis: facts.print.folds.axis, atMm: [] } };
  else delete next.print;
  return next;
}
