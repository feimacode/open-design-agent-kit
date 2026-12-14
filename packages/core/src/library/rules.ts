// Register rules for designs in a library (openspec add-artifact-library):
// files a design uses must be inside its library, names must survive Windows,
// case-insensitive disks and S3, and entries never sit in reserved folders.
import { promises as fs } from 'node:fs';
import * as path from 'node:path';
import { isWithin, toPosix } from './fsUtil';
import { reservedFolderOf } from './marker';

export interface LibraryFinding {
  id: 'library-outside-path' | 'library-name-portable' | 'library-reserved-folder';
  severity: 'error' | 'warning';
  message: string;
  fix: string;
}

const WINDOWS_RESERVED = /^(con|prn|aux|nul|com[1-9]|lpt[1-9])(\..*)?$/i;
// eslint-disable-next-line no-control-regex
const BAD_CHARS = /[<>:"|?*\\\u0000-\u001f]/;

/** Why a path segment isn't portable, or undefined. */
export function nonPortableSegment(segment: string): string | undefined {
  if (BAD_CHARS.test(segment)) return `"${segment}" has a character Windows or S3 refuse (< > : " | ? * \\ or a control character)`;
  if (/[. ]$/.test(segment)) return `"${segment}" ends with a dot or a space, which Windows drops`;
  if (WINDOWS_RESERVED.test(segment)) return `"${segment}" is a reserved name on Windows`;
  return undefined;
}

/** Relative references in HTML and CSS (src, href, url()), skipping URLs, anchors and data. */
export function relativeReferences(text: string): string[] {
  const refs = new Set<string>();
  const patterns = [/\b(?:src|href|poster|data-src)\s*=\s*["']([^"']+)["']/gi, /url\(\s*["']?([^"')]+)["']?\s*\)/gi, /\bsrcset\s*=\s*["']([^"']+)["']/gi];
  for (const re of patterns) {
    for (const match of text.matchAll(re)) {
      const raw = match[1].trim();
      const values = re.source.includes('srcset') ? raw.split(',').map((part) => part.trim().split(/\s+/)[0]) : [raw];
      for (const value of values) {
        if (!value || /^(?:[a-z][a-z0-9+.-]*:|\/\/|#|\{\{)/i.test(value)) continue;
        refs.add(value.split(/[?#]/)[0]);
      }
    }
  }
  return [...refs].filter(Boolean);
}

async function siblingNames(dir: string): Promise<string[]> {
  try {
    return await fs.readdir(dir);
  } catch {
    return [];
  }
}

export async function checkLibraryRules(input: { libraryRoot: string; entryAbs: string; supportingFiles?: string[] }): Promise<LibraryFinding[]> {
  const findings: LibraryFinding[] = [];
  const entryRel = toPosix(path.relative(input.libraryRoot, input.entryAbs));
  const reserved = reservedFolderOf(entryRel);
  if (reserved) {
    findings.push({
      id: 'library-reserved-folder',
      severity: 'error',
      message: `${entryRel} is inside ${reserved}/, which the library keeps for its own records.`,
      fix: `Put the design in its own folder, such as <product>/<group>/<design>/ or <design>/.`,
    });
  }
  for (const segment of entryRel.split('/')) {
    const why = nonPortableSegment(segment);
    if (why) findings.push({ id: 'library-name-portable', severity: 'warning', message: why, fix: 'Rename it with letters, digits, - and _ only.' });
  }
  // Names that clash by case only break on macOS and Windows, and in git.
  const base = path.basename(input.entryAbs);
  const clash = (await siblingNames(path.dirname(input.entryAbs))).find((n) => n !== base && n.toLowerCase() === base.toLowerCase());
  if (clash) findings.push({ id: 'library-name-portable', severity: 'warning', message: `${base} and ${clash} differ only by case.`, fix: 'Rename one so the names differ by more than case.' });

  const designDir = path.dirname(input.entryAbs);
  const files = [input.entryAbs, ...(input.supportingFiles ?? []).map((f) => path.resolve(designDir, f))];
  const outside = new Set<string>();
  for (const file of files) {
    if (!isWithin(input.libraryRoot, file)) {
      outside.add(file);
      continue;
    }
    if (!/\.(html?|css|svg)$/i.test(file)) continue;
    const text = await fs.readFile(file, 'utf8').catch(() => '');
    for (const ref of relativeReferences(text)) {
      const abs = ref.startsWith('/') ? ref : path.resolve(path.dirname(file), decodeURIComponent(ref));
      if (!isWithin(input.libraryRoot, abs)) outside.add(ref);
    }
  }
  for (const ref of outside) {
    findings.push({
      id: 'library-outside-path',
      severity: 'warning',
      message: `${ref} is outside the library, so it won't travel with the design.`,
      fix: `Copy it into the design's assets/ folder and point to it there.`,
    });
  }
  return findings;
}

export function formatLibraryFindings(findings: LibraryFinding[]): string {
  return findings.map((f) => `- [${f.severity}] ${f.id}: ${f.message} ${f.fix}`).join('\n');
}

/** A folder name for a product or group: lower-case words joined by hyphens. */
export function placementSlug(value: string): string {
  return (
    value
      .normalize('NFKD')
      .replace(/[̀-ͯ]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 60) || 'unsorted'
  );
}

/** Default placement for a new design: <product>/<group>/<design>/ when a product is known (openspec add-artifact-library). */
export function defaultPlacement(input: { designsDir: string; design: string; product?: string; group?: string }): string {
  const parts = [input.designsDir.replace(/\\/g, '/').replace(/\/$/, '') || '.'];
  if (input.product) {
    parts.push(placementSlug(input.product));
    if (input.group) parts.push(placementSlug(input.group));
  }
  parts.push(placementSlug(input.design));
  return path.posix.join(...parts);
}
