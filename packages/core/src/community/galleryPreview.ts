// preview_feima_design_for_gallery (openspec add-gallery-preview-skill): shows a
// design the way the gallery would, before anything is shared, with the readiness
// list beside it. It writes a preview page in the workspace and publishes nothing.
import { promises as fs } from 'node:fs';
import * as path from 'node:path';
import { exportsForKind } from '../export/exportFormats';
import { writeArtifactManifest } from '../vendored/artifactCreate';
import { galleryReadiness, isGalleryReady, readinessMarkdown, type ReadinessLine } from './galleryReadiness';
import type { CommunityKind } from './communityRecords';
import { packCommunitySubmission, type CommunityShareContext, type CommunityShareInput } from './shareToCommunity';

/** What a card calls a design of each kind; the gallery's grid uses the same words (scripts/galleryDesigns.ts). */
export const COMMUNITY_KIND_LABELS: Readonly<Record<CommunityKind, string>> = {
  slides: 'Slides', poster: 'Poster', social: 'Social post', web: 'Website', app: 'App', card: 'Card', document: 'Document', dashboard: 'Dashboard', menu: 'Menu', motion: 'Film', brand: 'Brand', effect: 'Effect',
};

/** What the Share button gives for each app (docs/guides/create-for-the-gallery.md#share-your-work). */
export const GALLERY_SHARE_APPS: ReadonlyArray<{ app: string; gives: string }> = [
  { app: 'Email, X, Reddit, LinkedIn', gives: 'The app opens with the link, which shows a preview picture by itself' },
  { app: 'Instagram', gives: 'Each card or slide as 1080×1350 pictures, or a 1080×1920 story' },
  { app: 'Xiaohongshu', gives: '1080×1440 pictures with no web address on them, and text in Chinese' },
  { app: 'WeChat', gives: 'A QR code, and a set for Moments with the code on the first picture' },
  { app: 'YouTube', gives: 'Square pictures for a post' },
];

export interface GalleryPreviewInput extends CommunityShareInput {
  /** The critic's verdict on the design's latest check, when there is one. */
  critic?: { verdict: 'ship' | 'polish' | 'rework'; fixes?: string[] };
  /** The person said the design is theirs to share under CC BY 4.0. */
  confirmed?: boolean;
  /** Leave out the design check, which needs a browser. */
  skipCheck?: boolean;
}

export interface GalleryPreviewContext extends CommunityShareContext {
  /** The kit's design check on the original page. */
  check?: (entryPath: string) => Promise<{ errors: string[]; failure?: string }>;
}

const esc = (v: string): string => v.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

const STATE_LABEL = { pass: 'Passed', fail: 'Needs a fix', 'not-checked': 'Not checked yet' } as const;

function readinessHtml(lines: readonly ReadinessLine[]): string {
  return `<ol class="ready">${lines
    .map((l) => `<li class="${l.state}"><span class="state">${STATE_LABEL[l.state]}</span><span class="rule">${esc(l.rule)}</span>${l.state === 'fail' ? `<ul>${l.details.slice(0, 10).map((d) => `<li>${esc(d)}</li>`).join('')}</ul><p class="fix">${esc(l.fix)}</p>` : ''}</li>`)
    .join('')}</ol>`;
}

/** The preview page: the card, the design page, the creator's page and what Share gives, with the readiness list. */
export function galleryPreviewPage(v: { title: string; description: string; kind?: CommunityKind; name: string; login?: string; lineage: ReadonlyArray<{ title: string; creator?: { login: string } }>; slides: boolean; lines: readonly ReadinessLine[] }): string {
  const ready = isGalleryReady(v.lines);
  const failed = v.lines.filter((l) => l.state === 'fail').length;
  const kind = v.kind ? `<span class="badge kind">${esc(COMMUNITY_KIND_LABELS[v.kind])}</span>` : '';
  const frame = (cls: string): string => `<iframe class="${cls}" src="design/index.html" title="${esc(v.title)}" sandbox="allow-scripts" loading="lazy"></iframe>`;
  const remixed = v.lineage.length ? `<p class="meta">Remixed from ${v.lineage.map((e) => `“${esc(e.title)}”${e.creator ? ` by @${esc(e.creator.login)}` : ''}`).join(', ')}</p>` : '';
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Gallery preview: ${esc(v.title)}</title>
<style>
:root{color-scheme:light dark;--ink:#16161a;--soft:#5c5c66;--line:#e3e3e8;--bg:#fff;--card:#f6f6f8;--ok:#13794a;--bad:#b42318;--todo:#7a5d00;font:16px/1.5 system-ui,sans-serif}
@media (prefers-color-scheme:dark){:root{--ink:#f2f2f5;--soft:#a6a6b0;--line:#33333b;--bg:#121216;--card:#1c1c22;--ok:#5bd39a;--bad:#ff8a7a;--todo:#f2c94c}}
body{margin:0;background:var(--bg);color:var(--ink)}main{max-width:1200px;margin:0 auto;padding:24px}
h1{font-size:1.6rem;margin:0 0 4px}h2{font-size:1.15rem;margin:32px 0 12px}.lede{color:var(--soft);margin:0 0 16px}
.verdict{display:inline-block;padding:4px 12px;border-radius:999px;font-weight:600;background:var(--card)}.verdict.yes{color:var(--ok)}.verdict.no{color:var(--bad)}
.ready{list-style:none;padding:0;margin:0;display:grid;gap:8px}.ready>li{padding:10px 14px;border:1px solid var(--line);border-radius:10px;display:grid;gap:2px}
.state{font-size:.8rem;font-weight:700;text-transform:uppercase;letter-spacing:.04em}.pass .state{color:var(--ok)}.fail .state{color:var(--bad)}.not-checked .state{color:var(--todo)}
.fix{margin:4px 0 0;color:var(--soft)}.ready ul{margin:4px 0 0;padding-left:20px}
.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(260px,1fr));gap:20px}
.card{background:var(--card);border-radius:14px;overflow:hidden;max-width:320px}.shot{position:relative;display:block;aspect-ratio:4/5;overflow:hidden;background:#fff}
.shot iframe{position:absolute;inset:0;width:400%;height:400%;transform:scale(.25);transform-origin:0 0;border:0;pointer-events:none}
.badges{position:absolute;top:8px;left:8px;display:flex;gap:6px}.foot{position:absolute;bottom:8px;left:8px}
.badge{font-size:.75rem;font-weight:600;padding:2px 8px;border-radius:999px;background:rgba(255,255,255,.92);color:#16161a}.badge.theirs{background:#16161a;color:#fff}
.title{display:block;padding:10px 12px 0;font-weight:600}.by{display:block;padding:0 12px 12px;color:var(--soft);font-size:.9rem}
.page{border:1px solid var(--line);border-radius:14px;overflow:hidden}.page iframe{display:block;width:100%;height:70vh;border:0;background:#fff}
.pagebar{display:flex;flex-wrap:wrap;gap:12px;align-items:center;justify-content:space-between;padding:12px 16px;border-top:1px solid var(--line)}
.buttons span{display:inline-block;padding:6px 12px;border-radius:8px;border:1px solid var(--line);margin-left:6px}
.meta{color:var(--soft);margin:4px 0 0;font-size:.9rem}table{border-collapse:collapse;width:100%}td,th{text-align:left;padding:8px;border-bottom:1px solid var(--line);vertical-align:top}
.creator{display:flex;gap:16px;align-items:center}.avatar{width:64px;height:64px;border-radius:50%;background:var(--card);display:grid;place-items:center;font-weight:700;font-size:1.4rem}
.sticker{display:inline-block;padding:4px 10px;border-radius:999px;background:var(--card);font-size:.85rem;margin-top:6px}
</style>
</head>
<body><main>
<h1>${esc(v.title)} in the gallery</h1>
<p class="lede">A preview on your computer. Nothing has been shared.</p>
<p class="verdict ${ready ? 'yes' : 'no'}">${ready ? 'Ready to share' : failed ? `${failed} thing${failed === 1 ? '' : 's'} to fix before sharing` : 'Some rules are not checked yet'}</p>
<h2>Ready for the gallery?</h2>
${readinessHtml(v.lines)}
<h2>The card in the grid</h2>
<div class="grid"><div class="card"><span class="shot">${frame('thumb')}<span class="badges"><span class="badge theirs">Community</span></span><span class="foot">${kind}</span></span><span class="title">${esc(v.title)}</span><span class="by">by ${esc(v.name)}</span></div></div>
<h2>The design's page</h2>
<div class="page">${frame('full')}<div class="pagebar"><div><strong>${esc(v.title)}</strong><p class="meta">${esc(v.description)}</p><p class="meta">by ${esc(v.name)} · CC BY 4.0</p>${remixed}</div><div class="buttons"><span>Remix</span><span>Open in Claude</span><span>Share</span></div></div></div>
${v.slides ? '<p class="meta">Its link opens the slide view: the design alone, one slide at a time.</p>' : ''}
<h2>Your page</h2>
<div class="creator"><span class="avatar" aria-hidden="true">${esc(v.name.slice(0, 1).toUpperCase())}</span><div><strong>${esc(v.name)}</strong>${v.login ? `<p class="meta">@${esc(v.login)} on GitHub; your photo, bio and website come from your GitHub profile</p>` : '<p class="meta">Your name and GitHub details show here once you share.</p>'}<span class="sticker">First design</span> <span class="meta">if this is your first; badges are worked out when the gallery is next built</span></div></div>
<h2>What Share gives</h2>
<table><tbody>${GALLERY_SHARE_APPS.map((a) => `<tr><th>${esc(a.app)}</th><td>${esc(a.gives)}</td></tr>`).join('')}</tbody></table>
</main></body>
</html>
`;
}

/** Packs the design as the gallery would get it, checks it and writes the preview page. */
export async function previewForGallery(ctx: GalleryPreviewContext, input: GalleryPreviewInput): Promise<string> {
  const packed = await packCommunitySubmission(ctx, input, []);
  if (!packed.ok) return packed.reply;
  const { slug, files, parts, lineage } = packed;
  const check = !input.skipCheck && ctx.check ? await ctx.check(packed.entryPath).catch((err: unknown) => ({ errors: [], failure: err instanceof Error ? err.message : String(err) })) : undefined;
  const lines = galleryReadiness({
    found: { details: parts.details, files: parts.layout, size: parts.size, pictures: parts.pictures, safe: parts.safety },
    ...(check ? { check } : {}),
    ...(input.critic ? { critic: input.critic } : {}),
    confirmed: input.confirmed,
  });
  const title = packed.record?.title ?? packed.title;
  const at = path.posix.join(ctx.outputDir, 'gallery-preview', slug);
  const root = path.join(ctx.workspaceRoot, at);
  await fs.rm(root, { recursive: true, force: true });
  for (const f of files) {
    const to = path.join(root, 'design', f.path);
    await fs.mkdir(path.dirname(to), { recursive: true });
    await fs.writeFile(to, f.data);
  }
  const entryPath = `${at}/index.html`;
  await fs.writeFile(path.join(ctx.workspaceRoot, entryPath), galleryPreviewPage({ title, description: input.description ?? '', kind: input.kind as CommunityKind | undefined, name: input.github?.name?.trim() || input.github?.login || 'You', login: input.github?.login, lineage, slides: input.kind === 'slides', lines }));
  await writeArtifactManifest({ workspaceRoot: ctx.workspaceRoot, entryPath, artifactManifest: { kind: 'html', renderer: 'html', exports: exportsForKind('html'), title: `Gallery preview: ${title}`, supportingFiles: files.map((f) => `design/${f.path}`), metadata: { galleryPreview: { of: packed.entryPath } } } });
  const ready = isGalleryReady(lines);
  return [
    `# ${ready ? 'Ready for the gallery' : 'Not ready for the gallery yet'}: ${title}`,
    `The gallery preview is at \`${entryPath}\`: open it in the preview (open_feima_design_preview with that entryPath), or show it where the host has no browser preview. Nothing has been shared.`,
    '## Readiness',
    readinessMarkdown(lines, 'ask the user, or run the check or the critic'),
    ready
      ? 'Tell the user it is ready and offer to share it in the gallery.'
      : 'Tell the user what failed in plain words, offer to fix what you can in the design (keep a copy first if a fix changes how it looks), then call this tool again. Ask the user for what only they know: where a picture came from, and whether it is theirs to share.',
  ].join('\n\n');
}
