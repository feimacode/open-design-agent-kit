// Community design systems (openspec add-community-design-systems): a creator's
// DESIGN.md and tokens.css in community/design-systems/<name>/, with the same
// credit and licence as community designs, and checks of their own: the two
// files agree, the colour pairs read, no font or outside file is shipped, and
// the system isn't named after a real company.
import { contrastRatio } from '../generation/colorMix';
import { deriveColourPairs, literalColour, MIN_TEXT_CONTRAST } from '../generation/colourPairs';
import { parseTokensCss } from '../generation/designSystemTokens';
import { COMMUNITY_LICENCE, COMMUNITY_LIMITS, isCommunitySlug, readDesignSystemRecord, type CommunityCreatorRecord, type CommunityDesignSystemRecord } from './communityRecords';
import { communitySafetyProblems, type CommunityFile } from './communitySafety';

/** `community-ds:<name>`: a community design system's id in every app. */
export const COMMUNITY_DS_PREFIX = 'community-ds:';
/** The files a design system's folder may hold. */
export const DESIGN_SYSTEM_FILES = ['DESIGN.md', 'tokens.css', 'design-system.json', 'NOTICES.md'] as const;
export const DESIGN_SYSTEM_MAX_BYTES = 200 * 1024;

export interface CommunityDesignSystem {
  slug: string;
  /** `community-ds:<slug>`. */
  id: string;
  record: CommunityDesignSystemRecord;
  creator: CommunityCreatorRecord;
  files: CommunityFile[];
}

/** The slug in `community-ds:<slug>`, or undefined for any other id. */
export function communityDesignSystemSlug(id: string): string | undefined {
  if (!id.startsWith(COMMUNITY_DS_PREFIX)) return undefined;
  const slug = id.slice(COMMUNITY_DS_PREFIX.length);
  return isCommunitySlug(slug) ? slug : undefined;
}

/** Wrong files, too large, or unsafe. */
export function designSystemFolderProblems(files: readonly CommunityFile[]): string[] {
  const p: string[] = [];
  for (const f of ['DESIGN.md', 'tokens.css', 'design-system.json']) if (!files.some((x) => x.path === f)) p.push(`${f}: missing`);
  for (const f of files) if (!(DESIGN_SYSTEM_FILES as readonly string[]).includes(f.path)) p.push(`${f.path}: a design system holds only ${DESIGN_SYSTEM_FILES.join(', ')}; fonts are named, not shipped`);
  const total = files.reduce((n, f) => n + f.data.length, 0);
  if (total > DESIGN_SYSTEM_MAX_BYTES) p.push(`files total ${Math.ceil(total / 1024)} KB; at most ${DESIGN_SYSTEM_MAX_BYTES / 1024} KB`);
  const css = files.find((f) => f.path === 'tokens.css')?.data.toString('utf8') ?? '';
  if (/@import\b/i.test(css)) p.push('tokens.css: no @import; name fonts in --font-* and let each design load them');
  if (/@font-face\b|url\s*\(/i.test(css)) p.push('tokens.css: no @font-face or url(); a design system names its fonts and ships no files');
  p.push(...communitySafetyProblems(files).map((s) => `${s.file}:${s.line}: ${s.message}`));
  return p;
}

const HEX = /#(?:[0-9a-f]{6}|[0-9a-f]{3})\b/gi;
const full = (hex: string): string => {
  const h = hex.toLowerCase();
  return h.length === 4 ? `#${h[1]}${h[1]}${h[2]}${h[2]}${h[3]}${h[3]}` : h;
};
/** Which token a DESIGN.md line is about, from the words before its colour. */
const ROLE_WORDS: ReadonlyArray<[RegExp, string]> = [
  [/\b(primary|accent|brand)\b/i, '--accent'],
  [/\b(background|canvas|page)\b/i, '--bg'],
  [/\b(surface|card|panel)\b/i, '--surface'],
  [/\b(text|foreground|ink|body)\b/i, '--fg'],
];
export const REQUIRED_TOKENS = ['--bg', '--fg', '--accent'] as const;

/**
 * Where DESIGN.md and tokens.css disagree, and colour pairs that don't read: every colour DESIGN.md
 * names is a value in tokens.css, the core roles are set, text reads on the background, and any
 * declared pair passes the bar.
 */
export function designSystemTokenProblems(designMd: string, tokensCss: string): string[] {
  const p: string[] = [];
  const tokens = parseTokensCss(tokensCss);
  for (const t of REQUIRED_TOKENS) if (!literalColour(tokens, t)) p.push(`tokens.css: ${t} is missing, or isn't a solid colour`);
  const values = new Set([...tokens.values()].flatMap((v) => (v.match(HEX) ?? []).map(full)));
  const missing = new Map<string, string>();
  for (const line of designMd.split('\n')) {
    for (const hex of line.match(HEX) ?? []) {
      const h = full(hex);
      if (values.has(h) || missing.has(h)) continue;
      const role = ROLE_WORDS.find(([re]) => re.test(line))?.[1];
      const has = role ? tokens.get(role) : undefined;
      missing.set(h, `DESIGN.md names ${h}${role ? ` for ${role.slice(2)}` : ''}, which tokens.css doesn't have${has ? `; tokens.css has ${role}: ${has}` : ''}`);
    }
  }
  p.push(...[...missing.values()].slice(0, 8));
  if (missing.size > 8) p.push(`and ${missing.size - 8} more colours DESIGN.md names that tokens.css doesn't have`);
  const fg = literalColour(tokens, '--fg');
  const bg = literalColour(tokens, '--bg');
  const ratio = fg && bg ? contrastRatio(fg, bg) : undefined;
  if (ratio !== undefined && ratio < MIN_TEXT_CONTRAST) p.push(`tokens.css: --fg ${fg} on --bg ${bg} has a contrast of ${ratio.toFixed(2)}; text needs at least ${MIN_TEXT_CONTRAST}`);
  for (const name of deriveColourPairs(tokens).adjusted) p.push(`tokens.css: ${name} (${tokens.get(name)}) doesn't read on its colour; it needs a contrast of at least ${MIN_TEXT_CONTRAST}`);
  return p;
}

/** Brand ids that are common words too, so a style called "Clay" or "Linear" isn't refused. */
const COMMON_WORDS = new Set(['arc', 'cal', 'clay', 'cursor', 'expo', 'linear', 'loom', 'meta', 'notion', 'sanity', 'sentry', 'signal', 'slack', 'warp', 'wise', 'wired', 'things 3', 'resend', 'framer', 'kraken', 'lovable', 'together ai']);

/** Brand names to refuse, from the ids of the kit's brand-inspired systems ("apple-music-ios" gives "apple music" and "apple"). */
export function brandNames(brandIds: readonly string[]): string[] {
  const names = new Set<string>();
  for (const id of brandIds) {
    const name = id.replace(/-(ios|app)$/, '').replace(/-/g, ' ');
    if (!COMMON_WORDS.has(name)) names.add(name);
    const first = name.split(' ')[0];
    if (first.length >= 4 && !COMMON_WORDS.has(first)) names.add(first);
  }
  return [...names].sort();
}

/** The real company a design system is named after, judged from its name, slug and DESIGN.md's first heading. */
export function brandProblem(slug: string, record: { title: string }, designMd: string, brands: readonly string[]): string | undefined {
  const heading = /^#\s+(.+)$/m.exec(designMd)?.[1] ?? '';
  const text = ` ${[slug.replace(/-/g, ' '), record.title, heading].join(' ').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ')} `;
  const found = [...brands].sort((a, b) => b.length - a.length).find((b) => text.includes(` ${b} `));
  return found ? `named after a real company ("${found}"): a design system taken from a company's brand describes that brand and can't be shared under CC BY; see "Design systems" in docs/guides/create-for-the-gallery.md` : undefined;
}

/** Everything wrong with one design system's folder except its creator. */
export function designSystemProblems(slug: string, files: readonly CommunityFile[], brands: readonly string[], licence: string = COMMUNITY_LICENCE): { record?: CommunityDesignSystemRecord; problems: string[] } {
  const problems = designSystemFolderProblems(files);
  const text = (f: string): string => files.find((x) => x.path === f)?.data.toString('utf8') ?? '';
  let raw: unknown;
  try {
    raw = JSON.parse(text('design-system.json') || 'null');
  } catch {
    problems.push("design-system.json: isn't valid JSON");
  }
  const read = raw === undefined ? undefined : readDesignSystemRecord(raw, licence);
  if (read && !read.ok) problems.push(...read.problems.map((x) => `design-system.json: ${x}`));
  const designMd = text('DESIGN.md');
  if (designMd && text('tokens.css')) problems.push(...designSystemTokenProblems(designMd, text('tokens.css')));
  if (designMd.length > COMMUNITY_LIMITS.total) problems.push('DESIGN.md: too long');
  const record = read?.ok ? read.value : undefined;
  const brand = brandProblem(slug, record ?? { title: '' }, designMd, brands);
  if (brand) problems.push(`design-system.json: ${brand}`);
  return { ...(record ? { record } : {}), problems };
}
