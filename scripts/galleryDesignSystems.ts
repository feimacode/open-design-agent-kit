// Community design systems in the gallery's checks and build (openspec
// add-community-design-systems).
import { promises as fs } from 'node:fs';
import * as path from 'node:path';
import { brandNames } from '../packages/core/src/community/communityDesignSystems';
import type { CommunityFolderChecks } from '../packages/core/src/community/communityFolder';
import type { ContentIndex } from '../packages/core/src/content/contentIndex';
import { literalColour } from '../packages/core/src/generation/colourPairs';
import { parseTokensCss } from '../packages/core/src/generation/designSystemTokens';

/** What the community check needs from the kit: its brand-inspired systems' names, and which ids it bundles. */
export async function communityFolderChecks(index: ContentIndex, assets: string): Promise<CommunityFolderChecks> {
  let brands: string[] = [];
  try {
    const { systems } = JSON.parse(await fs.readFile(path.join(assets, 'design-system-descriptors.json'), 'utf8')) as { systems: Record<string, { kind?: string }> };
    brands = brandNames(Object.entries(systems).flatMap(([id, d]) => (d.kind === 'brand' ? [id] : [])));
  } catch {
    // Without the descriptors, the maintainer's review is the brand check.
  }
  return { brands, knownDesignSystem: async (id) => (await index.getDesignSystem(id))?.source === 'built-in' };
}

/** The colours a card shows for a design system: its background, text, accent and surface. */
export function systemSwatches(tokensCss: string): string[] {
  const tokens = parseTokensCss(tokensCss);
  return ['--bg', '--fg', '--accent', '--surface'].flatMap((n) => literalColour(tokens, n) ?? []);
}

/** The prompt a visitor copies to use a community design system. */
export function useSystemPrompt(id: string, title: string): string {
  return `Use the community design system ${id} ("${title}") from the Feima Design gallery for my next design. Call get_feima_design_design_system_files with "${id}", follow its DESIGN.md and tokens.css, and keep the credit to its creator.`;
}
