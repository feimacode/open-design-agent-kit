// Host-agnostic hand-written prompts from local/prompts/ (copied into
// assets/open-design/prompts/ by apply-local-overlay.mjs). One source file per
// prompt; each host renders it with its own way of passing the user's brief,
// substituted for the `{{brief}}` placeholder. Used by every host's generator
// (and at runtime by the MCP server), so the prompt text lives in one place.
import { promises as fs } from 'node:fs';
import path from 'node:path';
import matter from 'gray-matter';
import { VOICE_PLACEHOLDER, loadVoice } from './voice.mjs';

export const BRIEF_PLACEHOLDER = '{{brief}}';

/** Every prompt under `<assetsRoot>/prompts/`, sorted by name, with the shared voice block filled in. */
export async function loadLocalPrompts(assetsRoot) {
  const dir = path.join(assetsRoot, 'prompts');
  let names;
  try {
    names = (await fs.readdir(dir)).filter((n) => n.endsWith('.md'));
  } catch {
    return [];
  }
  const voice = await loadVoice(assetsRoot);
  const prompts = [];
  for (const file of names.sort()) {
    const { data, content } = matter(await fs.readFile(path.join(dir, file), 'utf8'));
    if (typeof data.name !== 'string' || typeof data.description !== 'string') {
      throw new Error(`prompts/${file} needs string "name" and "description" frontmatter.`);
    }
    if (!content.includes(BRIEF_PLACEHOLDER)) throw new Error(`prompts/${file} must contain ${BRIEF_PLACEHOLDER}.`);
    if (!content.includes(VOICE_PLACEHOLDER)) throw new Error(`prompts/${file} must contain ${VOICE_PLACEHOLDER}.`);
    if (!HOSTED_VALUES.includes(data.hosted)) {
      throw new Error(`prompts/${file} needs "hosted" frontmatter: one of ${HOSTED_VALUES.join(', ')} (openspec add-hosted-skill-sets).`);
    }
    const regionProblems = variantRegionProblems(content);
    if (regionProblems.length > 0) throw new Error(`prompts/${file}: ${regionProblems.join('; ')}`);
    prompts.push({
      name: data.name,
      description: data.description,
      argumentHint: typeof data.argument_hint === 'string' ? data.argument_hint : undefined,
      // When the model should reach for this prompt's skill on its own (appended to skill descriptions).
      modelTrigger: typeof data.model_trigger === 'string' ? data.model_trigger : undefined,
      placeholder: typeof data.placeholder === 'string' ? data.placeholder : 'Describe what you want.',
      // Hosts that get this prompt (vscode, claude, codex, mcp); all when absent.
      hosts: Array.isArray(data.hosts) ? data.hosts.map(String) : undefined,
      // How the skill behaves on the hosted server: full, partial or none (openspec add-hosted-skill-sets).
      hosted: data.hosted,
      body: content.split(VOICE_PLACEHOLDER).join(voice).trim(),
    });
  }
  return prompts;
}

// Text only Claude can act on (its Artifact tool), between these comments.
// Kept for the claude and mcp hosts, removed with the comments for the
// others (openspec add-artifact-preview).
const CLAUDE_ONLY_RE = /\n?<!-- claude-only -->[\s\S]*?<!-- \/claude-only -->\n?/g;
const CLAUDE_HOSTS = new Set(['claude', 'mcp']);

/** `text` as `host` sees it: claude-only blocks dropped unless host is claude or mcp. */
export function forHost(text, host) {
  if (CLAUDE_HOSTS.has(host)) return text;
  const trailing = text.match(/\s*$/)[0];
  return text.replace(CLAUDE_ONLY_RE, '\n').replace(/\n{3,}/g, '\n\n').trimEnd() + trailing;
}

export function renderPromptBody(prompt, briefText, host, variant = 'local') {
  return forVariant(forHost(prompt.body.split(BRIEF_PLACEHOLDER).join(briefText), host), variant);
}

// How a skill behaves on the hosted server (openspec add-hosted-skill-sets):
// `full` as is, `partial` with its hosted text, `none` left out of hosted builds.
export const HOSTED_VALUES = ['full', 'partial', 'none'];
export const VARIANTS = ['local', 'hosted'];

const REGION_NAMES = ['local-only', 'hosted-only'];
const REGION_MARKER_RE = /<!-- (\/?)(local-only|hosted-only) -->/g;

/** Unclosed, unopened or nested local-only / hosted-only regions in `text`, as messages. */
export function variantRegionProblems(text) {
  const problems = [];
  let open;
  for (const match of text.matchAll(REGION_MARKER_RE)) {
    const [, closing, name] = match;
    if (!closing) {
      if (open) problems.push(`<!-- ${name} --> opens inside <!-- ${open} --> (regions don't nest)`);
      open = name;
    } else if (open !== name) {
      problems.push(`<!-- /${name} --> closes a region that isn't open`);
    } else {
      open = undefined;
    }
  }
  if (open) problems.push(`<!-- ${open} --> is never closed`);
  return problems;
}

function regionRe(name, inline) {
  return inline
    ? new RegExp(`<!-- ${name} -->[^\\n]*?<!-- \\/${name} -->`, 'g')
    : new RegExp(`\\n?[ \\t]*<!-- ${name} -->[\\s\\S]*?<!-- \\/${name} -->[ \\t]*\\n?`, 'g');
}

/**
 * `text` as the `variant` build sees it: the other variant's regions dropped,
 * this variant's markers removed and their text kept. A region inside one line
 * drops just that text; one over several lines drops those lines.
 */
export function forVariant(text, variant) {
  if (!VARIANTS.includes(variant)) throw new Error(`Unknown variant "${variant}"`);
  const drop = variant === 'local' ? 'hosted-only' : 'local-only';
  const keep = variant === 'local' ? 'local-only' : 'hosted-only';
  const trailing = text.match(/\s*$/)[0];
  let out = text.replace(regionRe(drop, true), '').replace(regionRe(drop, false), '\n');
  out = out.replace(new RegExp(`^[ \\t]*<!-- \\/?${keep} -->[ \\t]*\\n`, 'gm'), '').replace(new RegExp(`<!-- \\/?${keep} -->`, 'g'), '');
  if (out === text) return text;
  return out.replace(/\n{3,}/g, '\n\n').trimEnd() + trailing;
}

/** Whether a build of `variant` carries this prompt's skill. */
export function promptIsForVariant(prompt, variant) {
  return variant === 'local' || prompt.hosted !== 'none';
}

export { REGION_NAMES };

/** Whether `host` (vscode, claude, codex or mcp) gets this prompt. */
export function promptIsForHost(prompt, host) {
  return !prompt.hosts || prompt.hosts.includes(host);
}
