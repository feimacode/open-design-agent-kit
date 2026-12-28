// The badges a creator earns (openspec add-creator-badges). They are worked out from the
// community folder at each build, so there is nothing to award, store or ask a server for.
// The pictures are in gallery/badges/: `<id>.svg` for the gallery, and `<id>-label.svg`,
// which names the badge and the gallery, for a GitHub profile.
import { COMMUNITY_PREFIX } from '../packages/core/src/community/communityRecords';
import type { LineageEntry } from '../packages/core/src/workspace/lineage';

export const BADGES = [
  { id: 'first-design', title: 'First design', earned: 'Has a design in the gallery.' },
  { id: 'ten-designs', title: '10 designs', earned: 'Has ten designs in the gallery.' },
  { id: 'featured', title: 'Featured', earned: 'Has a design the gallery features.' },
  { id: 'remixed', title: 'Remixed', earned: 'Another creator published a remix of one of their designs.' },
] as const;
export type Badge = (typeof BADGES)[number];

/** Where the pictures are in the site. Every creator's badge is the same file, so one on a profile never goes missing. */
export const BADGES_AT = 'badges/';

/** A community design as the badges see it. */
export interface BadgeDesign {
  slug: string;
  creatorId: number;
  featured: boolean;
  lineage?: readonly LineageEntry[];
}

/** One creator's badges, from every design the gallery lists. Link-only designs must not be in `listed`: they count for nobody. */
export function badgesOf(creatorId: number, listed: readonly BadgeDesign[]): Badge[] {
  const own = listed.filter((d) => d.creatorId === creatorId);
  const ids = new Set(own.map((d) => COMMUNITY_PREFIX + d.slug));
  const has: Record<Badge['id'], boolean> = {
    'first-design': own.length >= 1,
    'ten-designs': own.length >= 10,
    featured: own.some((d) => d.featured),
    remixed: listed.some((d) => d.creatorId !== creatorId && d.lineage?.some((l) => ids.has(l.id))),
  };
  return BADGES.filter((b) => has[b.id]);
}

/** What a creator pastes into the README of their GitHub profile: the picture, linked to their page. */
export function badgeMarkdown(badge: Badge, creatorSlug: string, url: (rel: string) => string): string {
  return `[![${badge.title}, Feima Design gallery](${url(`${BADGES_AT}${badge.id}-label.svg`)})](${url(`creators/${creatorSlug}/`)})`;
}
