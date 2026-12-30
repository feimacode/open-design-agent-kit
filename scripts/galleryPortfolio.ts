// A creator's story in the gallery (openspec add-creator-story): "How it was made" on a
// design's page, from the kit's records only, and the public portfolio projects on the
// creator's page, each with a page of its own. Projects aren't remixable: their pages
// say so and offer no remix prompt.

import type { MakingOf } from '../packages/core/src/community/makingOf';
import type { CommunityProjectRecord } from '../packages/core/src/community/communityPortfolio';

const esc = (s: string): string => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');


/** The design page's section. `picture` is the picture's address from the page, when there is one. */
export function makingOfSection(m: MakingOf, name: string, picture?: string): string {
  const steps = m.steps.map((s) => `<li>${esc(s.text)}</li>`).join('');
  return `<section class="making-of" id="how-it-was-made"><h2>How it was made</h2><p class="note">From the records Feima Design kept while ${esc(name)} worked on it.</p><ol>${steps}</ol>${m.note ? `<blockquote>${esc(m.note)}</blockquote>` : ''}${m.picture && picture ? `<figure><a href="${esc(picture)}"><img src="${esc(picture)}" alt="${esc(m.picture.alt)}" loading="lazy"></a></figure>` : ''}</section>`;
}

export interface ProjectOnSite {
  slug: string;
  record: CommunityProjectRecord;
}

const when = (r: CommunityProjectRecord): string => (r.dates?.start || r.dates?.end ? `${r.dates.start ?? '?'} to ${r.dates.end ?? 'now'}` : '');
const at = (r: CommunityProjectRecord): string => [r.company, r.client ? `for ${r.client}` : ''].filter(Boolean).join(' ');

/** A project's card on the creator's page; `root` leads to the creator's folder. */
export function projectCard(p: ProjectOnSite): string {
  const pic = p.record.pictures[0];
  return `<li><a href="projects/${esc(p.slug)}/">${pic ? `<img src="projects/${esc(p.slug)}/${esc(pic.file)}" alt="" loading="lazy" decoding="async">` : '<span class="blank"></span>'}<span class="title">${esc(p.record.title)}</span><span class="small">${esc([p.record.role, at(p.record)].filter(Boolean).join(', '))}</span></a></li>`;
}

export function portfolioSection(projects: readonly ProjectOnSite[], name: string): string {
  if (!projects.length) return '';
  return `<h2>Portfolio</h2>\n<p class="note">Work ${esc(name)} did for clients and employers. It's shown here, not shared for remixing.</p>\n<ul class="projects">${projects.map(projectCard).join('')}</ul>`;
}

/** The licence line every project page carries. */
export function projectLicence(r: CommunityProjectRecord, name: string): string {
  return r.licence === 'all-rights-reserved' ? `© ${name}. All rights reserved: this project is shown, not shared, so it can't be remixed or reused.` : `Shared by ${name} under ${r.licence}. It isn't a gallery design, so there's no remix prompt.`;
}

/** creators/<slug>/projects/<project>/: the body of its page. */
export function projectBody(p: ProjectOnSite, creator: { name: string }): string {
  const r = p.record;
  const facts = [r.role, at(r), when(r), r.platforms?.join(', ')].filter(Boolean).map((x) => esc(x!));
  const pictures = r.pictures.map((pic) => `<figure><img src="${esc(pic.file)}" alt="${esc(pic.alt)}" loading="lazy">${pic.caption ? `<figcaption>${esc(pic.caption)}</figcaption>` : ''}</figure>`).join('');
  const decisions = r.decisions?.length ? `<section><h2>Decisions</h2><ul>${r.decisions.map((d) => `<li>${esc(d.choice)}${d.why ? `<br><span class="note">${esc(d.why)}</span>` : ''}</li>`).join('')}</ul></section>` : '';
  const outcomes = r.outcomes?.length ? `<section><h2>Outcomes</h2><ul>${r.outcomes.map((o) => `<li>${o.value ? `<strong>${esc(o.value)}</strong> ` : ''}${esc(o.text)} <span class="note">(${esc(o.source)})</span></li>`).join('')}</ul></section>` : '';
  const links = r.links?.length ? `<ul class="links">${r.links.map((l) => `<li><a href="${esc(l.url)}" rel="nofollow ugc noopener">${esc(l.label ?? new URL(l.url).hostname)}</a></li>`).join('')}</ul>` : '';
  return `<a class="back" href="../../">← ${esc(creator.name)}'s page</a>
<div class="topbar"><div class="what"><p class="kind">Portfolio project</p><h1>${esc(r.title)}</h1><p class="by">by <a href="../../">${esc(creator.name)}</a>${facts.length ? ` · ${facts.join(' · ')}` : ''}</p></div></div>
<div class="project-pictures">${pictures}</div>
<div class="about">${r.problem ? `<section><h2>The problem</h2><p>${esc(r.problem)}</p></section>` : ''}${decisions}${outcomes}
<section><h2>About this project</h2><p>${esc(projectLicence(r, creator.name))}</p>${links}</section></div>`;
}

export const PORTFOLIO_CSS = `.projects{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(260px,100%),1fr));gap:20px;list-style:none;padding:0;margin:0 0 24px}
.projects a{display:grid;gap:6px;text-decoration:none;color:var(--strong)}
.projects img,.projects .blank{display:block;width:100%;aspect-ratio:4/3;object-fit:cover;border-radius:12px;background:var(--panel);border:1px solid var(--line)}
.projects .title{font-weight:600}
.project-pictures{display:grid;gap:18px}
.project-pictures img{display:block;max-width:100%;height:auto;margin:0 auto;border-radius:12px;box-shadow:0 12px 36px rgba(0,0,0,.18)}
.project-pictures figcaption{text-align:center;font-size:14px;color:var(--muted);margin-top:8px}
.making-of ol{margin:0;padding-left:20px;display:grid;gap:6px;font-size:15px}
.making-of img{display:block;max-width:100%;height:auto;border-radius:10px;border:1px solid var(--line)}
.making-of figure{margin:6px 0 0}`;
