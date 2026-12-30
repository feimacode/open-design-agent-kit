#!/usr/bin/env -S npx tsx
// Refreshes bundled brand systems from VoltAgent/awesome-design-md and imports
// new brands, through a person's decision per brand and field (openspec
// refresh-brands-from-awesome-design-md, add-awesome-design-md-brands).
//
//   npx tsx scripts/import-awesome-design-md.ts [--src <checkout>]
//       convert every `refresh` and `import` brand at the pinned commit, write
//       packages/content/design-system-refresh/proposals.json and review.md
//   npx tsx scripts/import-awesome-design-md.ts --accept <id,…|all>
//       copy those brands' suggestions into local/design-system-refresh.json
//   npx tsx scripts/import-awesome-design-md.ts --apply
//       write local/design-systems/<id>/refresh.json for decided bundled brands
//       and local/design-systems/<id>/{DESIGN.md,tokens.css,manifest.json} for
//       decided new brands; then run `npm run apply-overlay` and `npm run sync-content`
//   npx tsx scripts/import-awesome-design-md.ts --check
//       fail when the files in local/ don't match the decisions (run by `npm run lint`)
//
// The source is the commit pinned in local/awesome-design-md.json, never main.
// Without --src it is fetched once into the system temp folder (sparse, design-md/ only).
import { execFileSync } from 'node:child_process';
import { existsSync, promises as fs } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { ContentIndex } from '../packages/core/src/content/contentIndex';
import { resolveDesignSystemDetailTokens } from '../packages/core/src/generation/designSystemPreview';
import {
  importedPackage,
  proposeBrand,
  refreshFileFor,
  reviewTable,
  suggestedDecisions,
  type BrandDecisions,
  type BrandProposal,
} from '../packages/core/src/generation/awesomeDesignMd';

const ROOT = path.resolve(__dirname, '..');
const CONTENT = path.join(ROOT, 'packages/content');
const LOCAL = path.join(CONTENT, 'local');
const ASSETS = path.join(CONTENT, 'assets/open-design');
const CONFIG = path.join(LOCAL, 'awesome-design-md.json');
const DECISIONS = path.join(LOCAL, 'design-system-refresh.json');
const OUT = path.join(CONTENT, 'design-system-refresh');
const PROPOSALS = path.join(OUT, 'proposals.json');
const REVIEW = path.join(OUT, 'review.md');

interface Config {
  repo: string;
  commit: string;
  brands: Record<string, { id: string; status: 'refresh' | 'import' | 'available'; name?: string; category?: string; licence?: string }>;
}
interface DecisionsFile {
  $comment?: string;
  commit: string;
  brands: Record<string, BrandDecisions>;
}

const readJson = async <T>(p: string): Promise<T> => JSON.parse(await fs.readFile(p, 'utf8')) as T;
const writeJson = (p: string, v: unknown) => fs.writeFile(p, `${JSON.stringify(v, null, 2)}\n`);

async function sourceDir(config: Config, src: string | undefined): Promise<string> {
  if (src) return path.resolve(src);
  const dir = path.join(os.tmpdir(), `awesome-design-md-${config.commit.slice(0, 12)}`);
  if (existsSync(path.join(dir, 'design-md'))) return dir;
  await fs.rm(dir, { recursive: true, force: true });
  await fs.mkdir(dir, { recursive: true });
  const git = (...args: string[]) => execFileSync('git', args, { cwd: dir, stdio: 'pipe' });
  git('init', '-q');
  git('remote', 'add', 'origin', config.repo.endsWith('.git') ? config.repo : `${config.repo}.git`);
  git('sparse-checkout', 'set', 'design-md');
  git('fetch', '-q', '--depth', '1', 'origin', config.commit);
  git('checkout', '-q', 'FETCH_HEAD');
  return dir;
}

async function loadDecisions(config: Config): Promise<DecisionsFile> {
  if (!existsSync(DECISIONS)) {
    return {
      $comment:
        'Decisions for refreshing bundled brands and importing new ones from awesome-design-md (openspec refresh-brands-from-awesome-design-md). Per brand id and field: {"use": "ours" | "theirs" | "<CSS value>", "reason": "…"}. Fields: accent, accentInk, background, text, fontBody, fontDisplay, radius, components, prose. A brand or field with no decision keeps its current value. See packages/content/design-system-refresh/review.md.',
      commit: config.commit,
      brands: {},
    };
  }
  return readJson<DecisionsFile>(DECISIONS);
}

async function propose(config: Config, dir: string): Promise<{ proposals: BrandProposal[]; heldForLicence: string[] }> {
  const index = new ContentIndex(ASSETS);
  const proposals: BrandProposal[] = [];
  const heldForLicence: string[] = [];
  for (const [folder, b] of Object.entries(config.brands)) {
    if (b.status === 'available') continue;
    // A file that states its own licence (the getdesign.md License, not the repo's MIT) is left out: that licence forbids republishing it in a public repository or collection.
    if (b.licence && b.licence !== config.licence) { heldForLicence.push(folder); continue; }
    const file = path.join(dir, 'design-md', folder, 'DESIGN.md');
    if (!existsSync(file)) {
      console.warn(`${folder}: no DESIGN.md at the pinned commit; skipped.`);
      continue;
    }
    const designMd = await fs.readFile(file, 'utf8');
    let ours: Map<string, string> | undefined;
    if (b.status === 'refresh') {
      const detail = await index.getDesignSystem(b.id);
      if (!detail) throw new Error(`${folder}: maps to bundled "${b.id}", which doesn't exist.`);
      // Compare with what ships today, without an earlier refresh's values.
      ours = resolveDesignSystemDetailTokens({ ...detail, tokensOverrideCss: detail.tokensOverrideCss?.split(/(?:^|\n)\/\* from awesome-design-md@/)[0] || undefined }).tokens;
    }
    proposals.push(proposeBrand({ folder, id: b.id, status: b.status, designMd, ours, name: b.name }));
  }
  if (heldForLicence.length) console.log(`Left out for their own licence (not converted): ${heldForLicence.join(', ')}.`);
  return { proposals, heldForLicence };
}

/** What --apply writes, path relative to local/ → text. */
async function expectedFiles(config: Config, decisions: DecisionsFile, proposals: BrandProposal[], dir: string | undefined): Promise<Map<string, string>> {
  const out = new Map<string, string>();
  for (const [id, d] of Object.entries(decisions.brands)) {
    const p = proposals.find((x) => x.id === id);
    if (!p) throw new Error(`${path.relative(ROOT, DECISIONS)}: "${id}" isn't a refresh or import brand in ${path.relative(ROOT, CONFIG)}.`);
    if (p.status === 'refresh') {
      const refresh = refreshFileFor(p, d, config.commit);
      if (refresh) out.set(path.join('design-systems', id, 'refresh.json'), `${JSON.stringify(refresh, null, 2)}\n`);
    } else {
      if (!dir) throw new Error(`${id}: importing a new brand needs the source; run without --check first.`);
      const b = Object.values(config.brands).find((x) => x.id === id)!;
      const designMd = await fs.readFile(path.join(dir, 'design-md', p.folder, 'DESIGN.md'), 'utf8');
      const files = importedPackage({ proposal: p, designMd, decisions: d, category: b.category ?? 'Productivity & SaaS', repo: config.repo, commit: config.commit });
      for (const [name, text] of Object.entries(files)) out.set(path.join('design-systems', id, name), text);
    }
  }
  return out;
}

async function main() {
  const args = process.argv.slice(2);
  const flag = (name: string) => {
    const i = args.indexOf(name);
    return i >= 0 ? (args[i + 1] ?? '') : undefined;
  };
  const config = await readJson<Config>(CONFIG);
  const decisions = await loadDecisions(config);

  if (args.includes('--check')) {
    // Offline: decisions are checked against the committed proposals and the files they wrote.
    if (!existsSync(PROPOSALS)) return console.log('No awesome-design-md proposals yet.');
    const proposals = (await readJson<{ commit: string; brands: BrandProposal[] }>(PROPOSALS)).brands;
    const problems: string[] = [];
    for (const [id, d] of Object.entries(decisions.brands)) {
      const p = proposals.find((x) => x.id === id);
      if (!p) {
        problems.push(`${id}: decided but has no proposal`);
        continue;
      }
      if (p.status !== 'refresh') {
        for (const name of ['DESIGN.md', 'tokens.css', 'manifest.json']) if (!existsSync(path.join(LOCAL, 'design-systems', id, name))) problems.push(`${id}: decided new brand without local/design-systems/${id}/${name}`);
        continue;
      }
      const want = refreshFileFor(p, d, decisions.commit);
      const file = path.join(LOCAL, 'design-systems', id, 'refresh.json');
      const have = existsSync(file) ? await fs.readFile(file, 'utf8') : undefined;
      if ((want ? `${JSON.stringify(want, null, 2)}\n` : undefined) !== have) problems.push(`${id}: local/design-systems/${id}/refresh.json doesn't match its decisions`);
    }
    for (const id of await fs.readdir(path.join(LOCAL, 'design-systems'))) {
      if (existsSync(path.join(LOCAL, 'design-systems', id, 'refresh.json')) && !decisions.brands[id]) problems.push(`${id}: refresh.json without a decision`);
    }
    if (problems.length) {
      console.error(`awesome-design-md refresh (${problems.length}):\n  ${problems.join('\n  ')}\nRun \`npx tsx scripts/import-awesome-design-md.ts --apply\`.`);
      process.exit(1);
    }
    console.log(`awesome-design-md refresh: ${Object.keys(decisions.brands).length} decided brand(s), files current.`);
    return;
  }

  const dir = await sourceDir(config, flag('--src'));
  const { proposals, heldForLicence } = await propose(config, dir);

  const accept = flag('--accept');
  if (accept !== undefined) {
    const ids = accept === 'all' ? proposals.map((p) => p.id) : accept.split(',').map((s) => s.trim()).filter(Boolean);
    for (const id of ids) {
      const p = proposals.find((x) => x.id === id);
      if (!p) throw new Error(`--accept: "${id}" isn't a refresh or import brand.`);
      if (!p.readable) continue;
      decisions.brands[id] = { ...suggestedDecisions(p), ...decisions.brands[id] };
    }
    decisions.brands = Object.fromEntries(Object.entries(decisions.brands).sort(([a], [b]) => a.localeCompare(b)));
    await writeJson(DECISIONS, decisions);
    console.log(`Accepted suggestions for ${ids.length} brand(s) into ${path.relative(ROOT, DECISIONS)} (decisions already there kept).`);
  }

  if (args.includes('--apply')) {
    decisions.commit = config.commit;
    const files = await expectedFiles(config, decisions, proposals, dir);
    // Drop refresh files whose decision is gone.
    for (const id of await fs.readdir(path.join(LOCAL, 'design-systems'))) {
      const rel = path.join('design-systems', id, 'refresh.json');
      if (!files.has(rel)) await fs.rm(path.join(LOCAL, rel), { force: true });
    }
    for (const [rel, text] of files) {
      await fs.mkdir(path.dirname(path.join(LOCAL, rel)), { recursive: true });
      await fs.writeFile(path.join(LOCAL, rel), text);
    }
    await writeJson(DECISIONS, decisions);
    console.log(`Wrote ${files.size} file(s) under packages/content/local/. Next: npm run apply-overlay --workspace=@feimacode/open-design-agent-kit-content && npm run sync-content.`);
  }

  await fs.mkdir(OUT, { recursive: true });
  await writeJson(PROPOSALS, { commit: config.commit, brands: proposals });
  const held = heldForLicence.length
    ? `\n## Left out for their own licence (${heldForLicence.length})\n\nThese files state the getdesign.md License, not the repository's MIT licence. It forbids republishing them in a public repository or collection, so they aren't converted: ${heldForLicence.map((f) => `\`${f}\``).join(', ')}.\n`
    : '';
  await fs.writeFile(REVIEW, `${reviewTable(proposals, config.commit, decisions.brands)}\n${held}`);
  const counts = { refresh: proposals.filter((p) => p.status === 'refresh').length, import: proposals.filter((p) => p.status === 'import').length, unreadable: proposals.filter((p) => !p.readable).length };
  console.log(`Converted ${counts.refresh} bundled and ${counts.import} new brand(s) (${counts.unreadable} unreadable); review table at ${path.relative(ROOT, REVIEW)}.`);
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
