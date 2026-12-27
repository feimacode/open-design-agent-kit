// The gallery's words about other people's work (openspec open-public-gallery):
// the line on a design system named after a brand, and the Licences and credits page.
import { promises as fs } from 'node:fs';
import * as path from 'node:path';

/** The company or product a design system is named after. A genre such as "Tetris" shares a name but wasn't modelled on the company. */
export interface Brand {
  name: string;
  inspired: boolean;
}

export function brandNotice(brand: Brand): string {
  return `${brand.inspired ? `Inspired by ${brand.name}. ` : ''}Not affiliated with or endorsed by ${brand.name}. Names and trademarks belong to their owners.`;
}

/** A row of notices/sources.json: a project whose work is bundled, and the file with its licence text. */
export interface NoticeSource {
  id: string;
  name: string;
  url?: string;
  licence: string;
  file: string;
  used: string;
  gallery: boolean;
}

export interface FontNotice {
  name: string;
  file: string;
}

export async function readNoticeSources(assets: string): Promise<NoticeSource[]> {
  const { sources } = JSON.parse(await fs.readFile(path.join(assets, 'notices/sources.json'), 'utf8')) as { sources: NoticeSource[] };
  return sources.filter((s) => s.gallery);
}

const SPELLED: Record<string, string> = { dm: 'DM', ibm: 'IBM', jetbrains: 'JetBrains' };

/** "dm-sans-OFL.txt" → "DM Sans" */
function fontName(file: string): string {
  const words = path.basename(file).replace(/[-_]?OFL\.txt$/i, '').split(/[-_]+/).filter(Boolean);
  return words.map((w) => SPELLED[w.toLowerCase()] ?? w[0].toUpperCase() + w.slice(1)).join(' ');
}

/** Each font's licence once, by name. Where copies carry different copyright lines, its file has every version. */
export async function fontNotices(dirs: string[]): Promise<Array<FontNotice & { text: string }>> {
  const texts = new Map<string, Map<string, string>>();
  for (const dir of dirs) {
    const files = (await fs.readdir(dir, { recursive: true }).catch(() => [] as string[])).filter((f) => /OFL\.txt$/i.test(f)).sort();
    for (const f of files) {
      const text = (await fs.readFile(path.join(dir, f), 'utf8')).trim();
      const versions = texts.get(fontName(f)) ?? new Map<string, string>();
      const copyright = text.split('\n', 1)[0].toLowerCase();
      if (!versions.has(copyright)) versions.set(copyright, text);
      texts.set(fontName(f), versions);
    }
  }
  return [...texts]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([name, versions]) => ({ name, file: `OFL-${name.toLowerCase().replace(/ /g, '-')}.txt`, text: `${[...versions.values()].join(`\n\n${'='.repeat(60)}\n\n`)}\n` }));
}
