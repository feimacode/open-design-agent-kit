#!/usr/bin/env tsx
// The example scorecard (openspec add-example-gallery-tiers): runs the kit's
// own check on every remixable example, the way a user gets one from
// remix_feima_design_example, and writes per-example error and warning counts.
//
//   npm run check:examples                       every example, report only
//   npm run check:examples -- --only a,b         some examples
//   npm run check:examples -- --write            also update packages/content/local/example-scorecard.json
//   npm run check:examples -- --format github    annotations for featured examples with errors
//   npm run check:examples -- --featured         the featured examples (with --only: those as well)
//
// Network-independent: the CDN scripts examples load (Tailwind's play CDN,
// three, gsap and chart.js on jsDelivr) are served from pinned npm copies
// installed once into node_modules/.cache/check-examples. Remote images and
// fonts are left alone, so a broken one shows up as a finding.
//
// Exits 1 when a featured example has a check error or its check failed to run.
import { execFileSync } from 'node:child_process';
import { promises as fs } from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { ContentIndex, type SkillSummary } from '../packages/core/src/content/contentIndex';
import { checkArtifact } from '../packages/core/src/export/checkArtifact';
import { exportsForKind } from '../packages/core/src/export/exportFormats';
import { copyExampleArtifact } from '../packages/core/src/workspace/remixExample';
import { writeArtifactManifest } from '../packages/core/src/vendored/artifactCreate';

const ROOT = path.resolve(__dirname, '..');
const ASSETS = path.join(ROOT, 'packages/content/assets/open-design');
const SCORECARD = path.join(ROOT, 'packages/content/local/example-scorecard.json');
const VENDOR = path.join(ROOT, 'node_modules/.cache/check-examples');
/** The packages the substitutes come from, pinned to what the examples ask for. */
const VENDOR_PACKAGES = ['@tailwindcss/browser@4.3.5', 'three@0.160.0', 'gsap@3.13.0', 'chart.js@4.4.0'];

interface Options {
  only?: string[];
  featured: boolean;
  jobs: number;
  write: boolean;
  format: 'text' | 'github';
  out: string;
}

export interface ScorecardRow {
  mode: string;
  tier: 'featured' | 'listed' | 'hidden';
  /** false when the check itself couldn't run (the error is in `failure`). */
  ok: boolean;
  errors: number;
  warnings: number;
  /** Finding counts by check code, errors and warnings only. */
  codes: Record<string, number>;
  /** CDN scripts served from local copies for this run. */
  substitutes?: string[];
  failure?: string;
}

export interface Scorecard {
  $comment: string;
  generatedAt: string;
  pin?: string;
  examples: Record<string, ScorecardRow>;
}

function parseArgs(argv: string[]): Options {
  const opts: Options = { jobs: 3, featured: false, write: false, format: 'text', out: path.join(ROOT, '.tmp/example-scorecard') };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--only') opts.only = argv[++i].split(',').map((s) => s.trim()).filter(Boolean);
    else if (a === '--jobs') opts.jobs = Math.max(1, Number.parseInt(argv[++i], 10) || 1);
    else if (a === '--write') opts.write = true;
    else if (a === '--featured') opts.featured = true;
    else if (a === '--format') opts.format = argv[++i] === 'github' ? 'github' : 'text';
    else if (a === '--out') opts.out = path.resolve(argv[++i]);
    else throw new Error(`Unknown option ${a}`);
  }
  return opts;
}

// ── CDN substitutes ───────────────────────────────────────────────────────

const TAILWIND_PLAY = /https:\/\/cdn\.tailwindcss\.com(?:\/[^"'\s)]*)?/g;
const JSDELIVR_NPM = /https:\/\/cdn\.jsdelivr\.net\/npm\/((?:@[a-z0-9-]+\/)?[a-z0-9.-]+)(?:@[^/"'\s)]+)?(\/[^"'\s)]*)?/g;
const SUBSTITUTED = new Set(['three', 'gsap', 'chart.js']);

/** Rewrites known CDN script URLs to `<prefix>/<package>/<path>`; returns the new HTML and what was substituted. */
export function substituteCdnScripts(html: string, prefix: string): { html: string; substitutes: string[] } {
  const used = new Set<string>();
  let out = html.replace(TAILWIND_PLAY, () => {
    used.add('tailwindcss (v4 browser build for the v3 play CDN)');
    return `${prefix}/@tailwindcss/browser/dist/index.global.js`;
  });
  out = out.replace(JSDELIVR_NPM, (match, pkg: string, rest: string | undefined) => {
    if (!SUBSTITUTED.has(pkg)) return match;
    used.add(pkg);
    // A bare package URL means its main file.
    const file = rest && rest !== '/' ? rest : pkg === 'chart.js' ? '/dist/chart.umd.js' : pkg === 'gsap' ? '/dist/gsap.min.js' : '/build/three.module.js';
    return `${prefix}/${pkg}${file}`;
  });
  return { html: out, substitutes: [...used].sort() };
}

async function ensureVendor(log: (m: string) => void): Promise<void> {
  const missing = [];
  for (const spec of VENDOR_PACKAGES) {
    const name = spec.slice(0, spec.lastIndexOf('@'));
    try {
      await fs.access(path.join(VENDOR, 'node_modules', name, 'package.json'));
    } catch {
      missing.push(spec);
    }
  }
  if (missing.length === 0) return;
  log(`Installing CDN substitutes into ${path.relative(ROOT, VENDOR)}: ${missing.join(', ')}`);
  await fs.mkdir(VENDOR, { recursive: true });
  execFileSync('npm', ['install', '--prefix', VENDOR, '--no-save', '--no-package-lock', '--no-audit', '--no-fund', ...VENDOR_PACKAGES], { stdio: 'inherit' });
}

// ── One example ───────────────────────────────────────────────────────────

function dirIdOf(s: SkillSummary): string {
  return path.posix.basename(path.posix.dirname(s.exampleArtifactPath ?? ''));
}

async function checkOne(index: ContentIndex, workspace: string, s: SkillSummary): Promise<ScorecardRow> {
  const dirId = dirIdOf(s);
  const tier = s.galleryTier ?? 'listed';
  const entryPath = `ex/${dirId}/example.html`;
  const base: ScorecardRow = { mode: s.mode, tier, ok: false, errors: 0, warnings: 0, codes: {} };
  try {
    const { supportingFiles } = await copyExampleArtifact({ assetsRoot: ASSETS, exampleArtifactPath: s.exampleArtifactPath!, workspaceRoot: workspace, entryPath });
    const abs = path.join(workspace, entryPath);
    const { html, substitutes } = substituteCdnScripts(await fs.readFile(abs, 'utf8'), '../../_vendor');
    await fs.writeFile(abs, html);
    const deck = s.mode === 'deck';
    await writeArtifactManifest({
      workspaceRoot: workspace,
      entryPath,
      artifactManifest: { kind: deck ? 'deck' : 'html', renderer: deck ? 'deck-html' : 'html', exports: exportsForKind(deck ? 'deck' : 'html'), title: s.name, supportingFiles, sourceSkillId: s.id },
    });
    const result = await checkArtifact({
      workspaceRoot: workspace,
      entryPath,
      maxImages: 0,
      saveRun: false,
      lookupAspectHint: async (id) => (await index.getSkill(id))?.aspectHint,
      ...(process.env.OPEN_DESIGN_BROWSER_PATH ? { browserPath: process.env.OPEN_DESIGN_BROWSER_PATH } : {}),
    });
    if (!result.ok) return { ...base, failure: `${result.code}: ${result.error}`, ...(substitutes.length ? { substitutes } : {}) };
    const row: ScorecardRow = { ...base, ok: true, ...(substitutes.length ? { substitutes } : {}) };
    for (const f of result.findings) {
      if (f.severity === 'error') row.errors++;
      else if (f.severity === 'warning') row.warnings++;
      else continue;
      row.codes[f.check] = (row.codes[f.check] ?? 0) + 1;
    }
    return row;
  } catch (err) {
    return { ...base, failure: err instanceof Error ? err.message : String(err) };
  }
}

// ── Report ────────────────────────────────────────────────────────────────

export function summaryMarkdown(card: Scorecard): string {
  const rows = Object.entries(card.examples);
  const withErrors = rows.filter(([, r]) => r.ok && r.errors > 0);
  const failed = rows.filter(([, r]) => !r.ok);
  const clean = rows.filter(([, r]) => r.ok && r.errors === 0 && r.warnings === 0);
  const codes = new Map<string, number>();
  for (const [, r] of rows) for (const [c, n] of Object.entries(r.codes)) codes.set(c, (codes.get(c) ?? 0) + n);
  const featured = rows.filter(([, r]) => r.tier === 'featured');
  const lines = [
    '# Example scorecard',
    '',
    `${rows.length} examples checked ${card.generatedAt}${card.pin ? ` (upstream ${card.pin})` : ''}: ${withErrors.length} with errors, ${rows.length - withErrors.length - failed.length - clean.length} with warnings only, ${clean.length} clean${failed.length ? `, ${failed.length} failed to check` : ''}.`,
    '',
    '## Featured',
    '',
    ...(featured.length ? featured.map(([id, r]) => `- ${r.ok && r.errors === 0 ? 'OK' : 'FAIL'} ${id}: ${r.ok ? `${r.errors} errors, ${r.warnings} warnings` : r.failure}`) : ['None yet.']),
    '',
    '## Most common findings',
    '',
    ...[...codes].sort((a, b) => b[1] - a[1]).slice(0, 15).map(([c, n]) => `- ${c}: ${n}`),
    '',
    '## Examples with errors',
    '',
    '| Example | Tier | Errors | Warnings | Top codes |',
    '| --- | --- | ---: | ---: | --- |',
    ...withErrors
      .sort((a, b) => b[1].errors - a[1].errors)
      .map(([id, r]) => `| ${id} | ${r.tier} | ${r.errors} | ${r.warnings} | ${Object.entries(r.codes).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([c]) => c).join(', ')} |`),
  ];
  if (failed.length) lines.push('', '## Failed to check', '', ...failed.map(([id, r]) => `- ${id}: ${r.failure}`));
  return `${lines.join('\n')}\n`;
}

/** Featured examples with errors or a failed run: what blocks a pull request. */
export function featuredProblems(card: Scorecard): string[] {
  return Object.entries(card.examples)
    .filter(([, r]) => r.tier === 'featured' && (!r.ok || r.errors > 0))
    .map(([id, r]) => (r.ok ? `${id}: featured but has ${r.errors} check error(s) (${Object.keys(r.codes).join(', ')})` : `${id}: featured but its check failed: ${r.failure}`));
}

async function main(): Promise<void> {
  const opts = parseArgs(process.argv.slice(2));
  const log = (m: string): void => console.error(m);
  await ensureVendor(log);
  const index = new ContentIndex(ASSETS);
  const listed = await index.listSkills(undefined, undefined, 'example', true);
  const all = [...listed, ...(await index.listHiddenExamples())].filter((s) => s.exampleArtifactPath && !s.stub);
  const picked = new Set(opts.only ?? []);
  if (opts.featured) for (const s of all) if (s.galleryTier === 'featured') picked.add(dirIdOf(s));
  const partial = !!opts.only || opts.featured;
  const wanted = partial ? all.filter((s) => picked.has(dirIdOf(s))) : all;
  if (wanted.length === 0) {
    log('Nothing to check.');
    return;
  }
  const unknown = (opts.only ?? []).filter((id) => !all.some((s) => dirIdOf(s) === id));
  // A changed folder can be a deleted example: say so and go on.
  if (unknown.length) log(`Not a remixable example (skipped): ${unknown.join(', ')}`);

  const workspace = await fs.mkdtemp(path.join(os.tmpdir(), 'od-check-examples-'));
  await fs.mkdir(path.join(workspace, '_vendor'), { recursive: true });
  for (const name of ['@tailwindcss/browser', 'three', 'gsap', 'chart.js']) {
    await fs.mkdir(path.dirname(path.join(workspace, '_vendor', name)), { recursive: true });
    await fs.symlink(path.join(VENDOR, 'node_modules', name), path.join(workspace, '_vendor', name), 'dir');
  }

  const rows = new Map<string, ScorecardRow>();
  let next = 0;
  let done = 0;
  const started = Date.now();
  async function worker(): Promise<void> {
    while (next < wanted.length) {
      const s = wanted[next++];
      const row = await checkOne(index, workspace, s);
      rows.set(dirIdOf(s), row);
      done++;
      log(`[${done}/${wanted.length}] ${dirIdOf(s)}: ${row.ok ? `${row.errors} errors, ${row.warnings} warnings` : `failed: ${row.failure}`}`);
    }
  }
  await Promise.all(Array.from({ length: Math.min(opts.jobs, wanted.length) }, worker));
  await fs.rm(workspace, { recursive: true, force: true });
  log(`Checked ${wanted.length} examples in ${Math.round((Date.now() - started) / 1000)} s.`);

  let pin: string | undefined;
  try {
    pin = JSON.parse(await fs.readFile(path.join(ASSETS, 'MANIFEST.json'), 'utf8')).sourceRef;
  } catch {
    pin = undefined;
  }
  const sorted = Object.fromEntries([...rows].sort(([a], [b]) => a.localeCompare(b)));
  const card: Scorecard = {
    $comment: 'Generated by scripts/check-examples.ts (npm run check:examples -- --write). Featured examples must have no errors here; see packages/content/local/README.md.',
    generatedAt: new Date().toISOString().slice(0, 10),
    ...(pin ? { pin } : {}),
    examples: sorted,
  };

  await fs.mkdir(opts.out, { recursive: true });
  await fs.writeFile(path.join(opts.out, 'scorecard.json'), `${JSON.stringify(card, null, 2)}\n`);
  await fs.writeFile(path.join(opts.out, 'scorecard.md'), summaryMarkdown(card));
  log(`Wrote ${path.relative(ROOT, opts.out)}/scorecard.json and scorecard.md`);

  if (opts.write) {
    let merged = card;
    if (partial) {
      // A partial run updates only the examples it checked.
      try {
        const previous = JSON.parse(await fs.readFile(SCORECARD, 'utf8')) as Scorecard;
        merged = { ...card, generatedAt: previous.generatedAt, examples: Object.fromEntries(Object.entries({ ...previous.examples, ...card.examples }).sort(([a], [b]) => a.localeCompare(b))) };
      } catch {
        // No committed scorecard yet: write this run.
      }
    }
    await fs.writeFile(SCORECARD, `${JSON.stringify(merged, null, 2)}\n`);
    log(`Updated ${path.relative(ROOT, SCORECARD)}`);
  }

  const problems = featuredProblems(card);
  if (opts.format === 'github') {
    for (const p of problems) console.log(`::error file=packages/content/local/example-tiers.json,title=Featured example fails the check::${p}`);
    const errs = Object.values(card.examples).filter((r) => r.ok && r.errors > 0).length;
    console.log(`::notice title=Example scorecard::${Object.keys(card.examples).length} examples checked, ${errs} with errors (only featured ones block).`);
  } else {
    process.stdout.write(summaryMarkdown(card));
  }
  if (problems.length) process.exitCode = 1;
}

if (require.main === module) {
  main().catch((err) => {
    console.error(err instanceof Error ? err.stack : err);
    process.exit(1);
  });
}
