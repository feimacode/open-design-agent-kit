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
  ];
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
