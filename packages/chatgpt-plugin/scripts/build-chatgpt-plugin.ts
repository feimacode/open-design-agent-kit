// Builds the ChatGPT desktop plugin, open-design-chatgpt-plugin-<version>.zip
// (openspec add-chatgpt-desktop-plugin):
//   plugin.json   OpenAI's portable manifest, rendered with the server's version
//   mcp.json      one stdio server: node -e <rootMcpBootstrap> ${PLUGIN_ROOT}, which
//                 starts server/out/index.js whether or not the host fills in
//                 ${PLUGIN_ROOT} (see rootMcpJson)
//   .codex-plugin/plugin.json + .codex-mcp.json
//                 the same plugin in the layout Codex reads (openspec
//                 add-chatgpt-install-check): Codex 0.146 (ChatGPT desktop
//                 26.727) and 0.177 find no server in the root plugin.json /
//                 mcp.json layout, and expand no placeholder here, so the
//                 server path is relative with "cwd": "." (as in #261)
//   skills/       the repo's generated .agents/skills/ (the same files Codex uses)
//   server/       the bundled server and content (../../desktop-extension/scripts/stageServer.ts)
//   assets/       the icon
// A local stdio server makes the plugin "Desktop only" in ChatGPT. Nothing is
// fetched from the network.
//
//   npm run build --workspace=packages/chatgpt-plugin -- --content <content.tgz> --out <file.zip>
//
// --hosted <https://…/mcp> builds the directory-listing variant instead
// (openspec deploy-hosted-gateway): mcp.json names the hosted gateway and the
// zip has no server/. It is only for the ChatGPT plugin directory submission;
// the release zip people install themselves stays local. Its skills/ is the
// hosted render of the Codex skills (openspec add-hosted-skill-sets): skills
// marked hosted: none are left out and the rest carry their hosted text.
//
//   npm run build --workspace=packages/chatgpt-plugin -- --hosted https://open-design.feimacode.com/mcp --out <file.zip>
import { execFileSync } from 'node:child_process';
import { promises as fs } from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { pathToFileURL } from 'node:url';
import { repoRoot, serverVersion, stageBundledServer } from '../../desktop-extension/scripts/stageServer';

const packageRoot = path.resolve(__dirname, '..');

/**
 * The Codex manifest (.codex-plugin/plugin.json) from the portable one: the
 * same name, version and listing, with skills and the server file named the
 * way Codex expects.
 */
export function codexManifest(portable: Record<string, any>): Record<string, unknown> {
  const ui = portable.extensions?.['com.openai']?.interface ?? {};
  const { longDescription: _long, defaultPrompt: _prompts, ...iface } = ui;
  return {
    name: portable.name,
    version: portable.version,
    description: portable.description,
    author: portable.author,
    homepage: portable.homepage,
    repository: portable.repository,
    license: portable.license,
    keywords: portable.keywords,
    skills: './skills/',
    mcpServers: './.codex-mcp.json',
    interface: iface,
  };
}

/** .codex-mcp.json: the stdio server with a path relative to the plugin folder, started there. */
export function codexMcpJson(portable: { mcpServers: Record<string, { command: string; args?: string[]; env?: Record<string, string> }> }): Record<string, unknown> {
  const mcpServers: Record<string, unknown> = {};
  for (const [name, server] of Object.entries(portable.mcpServers)) {
    mcpServers[name] = {
      command: server.command,
      args: (server.args ?? []).map((a) => a.replace('${PLUGIN_ROOT}/', './')),
      cwd: '.',
      ...(server.env ? { env: server.env } : {}),
    };
  }
  return { mcpServers };
}

/**
 * The root mcp.json's server start, a short script for `node -e`. ChatGPT
 * desktop rebuilds a plugin uploaded in its own Plugins screen from the root
 * plugin.json and mcp.json: it writes our mcp.json entry to .mcp.json and
 * points .codex-plugin/plugin.json at it, ignoring our .codex-plugin/ and
 * .codex-mcp.json. Codex (0.146 and 0.177) takes .mcp.json literally, with
 * no ${PLUGIN_ROOT} filled in and no working folder of the plugin's, so
 * `node ${PLUGIN_ROOT}/server/out/index.js` looked for the server under the
 * ChatGPT app's own install folder and exited (seen in ChatGPT desktop 26.727
 * on Windows, 2026-12-13). The script finds the plugin folder from, in turn:
 * its argument (${PLUGIN_ROOT}, where the host fills it in), the working
 * folder (where the host starts it in the plugin), then Codex's plugin cache
 * (CODEX_HOME or ~/.codex: plugins/cache/<marketplace>/feima-design/<version>,
 * this version first). It then runs the server from there, as .codex-mcp.json
 * does with "cwd": ".". The entry keeps to type, command, args and env:
 * a root entry with "cwd" is dropped by that upload, leaving no server.
 */
/** A name or version as it goes between single quotes in the bootstrap: no quotes or backslashes, so Windows argument quoting never changes it. */
function quoteFree(value: string): string {
  if (!/^[A-Za-z0-9._+-]+$/.test(value)) throw new Error(`Unexpected plugin name or version "${value}"`);
  return value;
}

export function rootMcpBootstrap(name: string, version: string): string {
  return [
    "const p=require('path'),f=require('fs'),o=require('os')",
    "const s=p.join('server','out','index.js')",
    "const ok=(d)=>{try{return !!d&&f.statSync(p.join(d,s)).isFile()}catch{return false}}",
    "const c=[process.argv[1],process.cwd()]",
    "const h=p.join(process.env.CODEX_HOME||p.join(o.homedir(),'.codex'),'plugins','cache')",
    `const n='${quoteFree(name)}',v='${quoteFree(version)}'`,
    "let m=[];try{m=f.readdirSync(h)}catch{}",
    'for(const k of m)c.push(p.join(h,k,n,v))',
    "for(const k of m){let vs=[];try{vs=f.readdirSync(p.join(h,k,n))}catch{}for(const x of vs)c.push(p.join(h,k,n,x))}",
    'const r=c.find(ok)',
    "if(!r){console.error('[feima-design] server/out/index.js not found beside the plugin; reinstall Feima Design');process.exit(1)}",
    'process.chdir(r)',
    'process.argv=[process.argv[0],p.join(r,s)]',
    'require(p.join(r,s))',
  ].join(';');
}

/** The root mcp.json, from the template's entry (node ${PLUGIN_ROOT}/server/out/index.js), started through rootMcpBootstrap. */
export function rootMcpJson(template: { $schema?: string; mcpServers: Record<string, { type?: string; command: string; args?: string[]; env?: Record<string, string> }> }, name: string, version: string): Record<string, unknown> {
  const mcpServers: Record<string, unknown> = {};
  for (const [key, server] of Object.entries(template.mcpServers)) {
    mcpServers[key] = {
      ...(server.type ? { type: server.type } : {}),
      command: server.command,
      args: ['-e', rootMcpBootstrap(name, version), '${PLUGIN_ROOT}'],
      ...(server.env ? { env: server.env } : {}),
    };
  }
  return { ...(template.$schema ? { $schema: template.$schema } : {}), mcpServers };
}

export function parseArgs(argv: string[]): { content?: string; out?: string; hosted?: string; demo?: string } {
  const args: Record<string, string> = {};
  for (let i = 0; i < argv.length; i++) {
    const flag = argv[i];
    if (flag !== '--content' && flag !== '--out' && flag !== '--hosted' && flag !== '--demo') throw new Error(`Unknown argument ${flag}`);
    if (!argv[i + 1]) throw new Error(`${flag} needs a value`);
    const value = argv[++i];
    args[flag.slice(2)] = flag === '--hosted' || flag === '--demo' ? value : path.resolve(value);
  }
  if (args.hosted) {
    const url = new URL(args.hosted);
    if (url.protocol !== 'https:' || !url.pathname.endsWith('/mcp')) throw new Error('--hosted needs the gateway\'s https URL ending in /mcp');
    if (args.demo && new URL(args.demo).protocol !== 'https:') throw new Error('--demo needs an https URL');
    return { hosted: url.toString(), out: args.out, demo: args.demo };
  }
  if (!args.content) throw new Error('--content <tgz> is required: the content package tarball (npm pack --workspace=packages/content)');
  return { content: args.content, out: args.out };
}

/**
 * mcp.json for the directory-listing variant: the hosted gateway over streamable HTTP.
 * The directory requires extensions["com.openai"].auth.type on the server entry
 * (developers.openai.com/plugins/deploy/submission). The production gateway runs
 * without sign-in (its /healthz says signIn: false), so it is "none"; once sign-in
 * is on (anonymous still allowed) it becomes "mixed" with the OAuth endpoints.
 */
export function hostedMcpJson(url: string): string {
  return `${JSON.stringify({ $schema: 'https://agent-plugins.org/schemas/1.0.0/mcp.schema.json', mcpServers: { 'feima-design': { type: 'streamable-http', url, extensions: { 'com.openai': { auth: { type: 'none' } } } } } }, null, 2)}\n`;
}

/** The hosted variant's long description: no local install, no Documents folder, no Node.js. */
export const HOSTED_LONG_DESCRIPTION =
  'Feima Design gives ChatGPT design recipes, 198 design systems and remixable examples. Ask for a poster, a pitch deck, a landing page or an Instagram carousel: it\'s built as a real page in one consistent style, checked in a browser, and exported to PNG, PDF or PowerPoint with a download link. Nothing to install and no account needed; projects are kept for 7 days.';

/** plugin.json for the directory-listing variant: the hosted description plus review.json (test cases, release notes). */
export function hostedManifest(rendered: string, review: { review: unknown; publication: unknown }, demoUrl?: string): string {
  const manifest = JSON.parse(rendered);
  const openai = manifest.extensions['com.openai'];
  openai.interface.longDescription = HOSTED_LONG_DESCRIPTION;
  // OpenAI's review metadata (test cases, commerce) and release notes, for remote MCP plugins only.
  openai.review = demoUrl ? { ...(review.review as object), demo_recording_url: demoUrl } : review.review;
  openai.publication = review.publication;
  return `${JSON.stringify(manifest, null, 2)}\n`;
}

async function main(): Promise<void> {
  const args = parseArgs(process.argv.slice(2));
  const version = await serverVersion();
  const out = args.out ?? path.join(repoRoot, 'release', `open-design-chatgpt-plugin-${version}${args.hosted ? '-hosted' : ''}.zip`);
  const stage = await fs.mkdtemp(path.join(os.tmpdir(), 'od-chatgpt-plugin-'));
  try {
    if (!args.hosted) await stageBundledServer(stage, args.content!, version);
    if (args.hosted) {
      // A .mjs generator; imported at run time so the TypeScript build needs no declaration for it.
      const codexGenerator = path.join(repoRoot, 'packages', 'codex', 'scripts', 'generate-codex-skills.mjs');
      const { generateCodexSkills } = (await import(pathToFileURL(codexGenerator).href)) as { generateCodexSkills: (dir: string, variant: string) => Promise<void> };
      await generateCodexSkills(path.join(stage, 'skills'), 'hosted');
    } else {
      await fs.cp(path.join(repoRoot, '.agents', 'skills'), path.join(stage, 'skills'), { recursive: true });
    }
    await fs.mkdir(path.join(stage, 'assets'));
    await fs.copyFile(path.join(repoRoot, 'packages', 'claude-plugin', 'assets', 'icon.png'), path.join(stage, 'assets', 'icon.png'));
    const manifest = await fs.readFile(path.join(packageRoot, 'plugin.template.json'), 'utf8');
    const rendered = manifest.replace('"${VERSION}"', JSON.stringify(version));
    const review = args.hosted ? JSON.parse(await fs.readFile(path.join(packageRoot, 'review.json'), 'utf8')) : undefined;
    await fs.writeFile(path.join(stage, 'plugin.json'), args.hosted ? hostedManifest(rendered, review, args.demo) : rendered);
    if (args.hosted) await fs.writeFile(path.join(stage, 'mcp.json'), hostedMcpJson(args.hosted));
    else {
      const mcp = JSON.parse(await fs.readFile(path.join(packageRoot, 'mcp.template.json'), 'utf8'));
      await fs.writeFile(path.join(stage, 'mcp.json'), `${JSON.stringify(rootMcpJson(mcp, JSON.parse(rendered).name, version), null, 2)}\n`);
      await fs.mkdir(path.join(stage, '.codex-plugin'));
      await fs.writeFile(path.join(stage, '.codex-plugin', 'plugin.json'), `${JSON.stringify(codexManifest(JSON.parse(rendered)), null, 2)}\n`);
      await fs.writeFile(path.join(stage, '.codex-mcp.json'), `${JSON.stringify(codexMcpJson(mcp), null, 2)}\n`);
    }

    await fs.mkdir(path.dirname(out), { recursive: true });
    await fs.rm(out, { force: true });
    execFileSync('zip', ['-qrX', out, '.'], { cwd: stage, stdio: 'inherit' });
    console.log(`Built ${out}`);
  } finally {
    await fs.rm(stage, { recursive: true, force: true });
  }
}

if (require.main === module) main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
