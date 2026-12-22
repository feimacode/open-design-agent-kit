#!/usr/bin/env node
// Builds the global entrypoint probe as a ChatGPT / Codex desktop plugin zip,
// in both layouts the desktop app reads (plugin.json + mcp.json for the
// Plugins-screen upload, .codex-plugin/plugin.json + .codex-mcp.json for Codex).
//
//   node scripts/probe-chatgpt-global-entrypoint/pack.mjs [out dir]   (default: dist/probe-chatgpt-global-entrypoint)
import { execFileSync } from 'node:child_process';
import { copyFileSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as esbuild from 'esbuild';

const HERE = dirname(fileURLToPath(import.meta.url));
const OUT = resolve(process.argv.slice(2).find((a) => !a.startsWith('--')) ?? join(HERE, '..', '..', 'dist', 'probe-chatgpt-global-entrypoint'));
const NAME = 'feima-entrypoint-probe';
const ICON_SVG = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="14" fill="#FF5A1F"/><path d="M22 16h22v8H31v6h11v8H31v10h-9z" fill="#fff"/></svg>';
const ICON = `data:image/svg+xml;base64,${Buffer.from(ICON_SVG).toString('base64')}`;

const view = await esbuild.build({ entryPoints: [join(HERE, 'view.ts')], bundle: true, write: false, format: 'iife', platform: 'browser', target: 'es2020', minify: true });
const html = readFileSync(join(HERE, 'page.html'), 'utf8')
  .replace('__ICON__', ICON)
  .replace('__SCRIPT__', () => view.outputFiles[0].text.replace(/<\/script/gi, '<\\/script'));

const root = join(OUT, NAME);
rmSync(OUT, { recursive: true, force: true });
mkdirSync(join(root, '.codex-plugin'), { recursive: true });
mkdirSync(join(root, 'assets'), { recursive: true });
await esbuild.build({ entryPoints: [join(HERE, 'server.ts')], bundle: true, platform: 'node', format: 'cjs', target: 'node18', outfile: join(root, 'server.js'), define: { VIEW_HTML: JSON.stringify(html), ICON_DATA_URI: JSON.stringify(ICON) } });
// The manifest icon is the kit's PNG (the desktop app's own plugins use PNG).
copyFileSync(join(HERE, '..', '..', 'packages', 'claude-plugin', 'assets', 'icon.png'), join(root, 'assets', 'icon.png'));

const manifest = {
  name: NAME,
  version: '0.2.0',
  description: 'Test tool: checks whether a local plugin can add a page to the sidebar (Feima Design).',
  author: { name: 'Feng Xu', url: 'https://github.com/feimacode' },
  extensions: { 'com.openai': { interface: { displayName: 'Feima Probe', shortDescription: 'Sidebar page test', developerName: 'Feng Xu', category: 'Developer tools', brandColor: '#FF5A1F', composerIcon: './assets/icon.png', logo: './assets/icon.png' } } },
};
const json = (v) => `${JSON.stringify(v, null, 2)}\n`;
writeFileSync(join(root, 'plugin.json'), json(manifest));
writeFileSync(join(root, 'mcp.json'), json({ mcpServers: { [NAME]: { type: 'stdio', command: 'node', args: ['${PLUGIN_ROOT}/server.js'], env: { OPEN_DESIGN_LAUNCHER: 'chatgpt-plugin' } } } }));
// Codex wants the listing as a top-level `interface` with all six fields.
const iface = { ...manifest.extensions['com.openai'].interface, longDescription: 'A Feima Design test tool. It checks whether a plugin installed on this computer can add its own page to the sidebar, open it in a thread tab, and send prompts from that page.', capabilities: ['Interactive', 'Read'] };
const { extensions: _ext, ...codexBase } = manifest;
writeFileSync(join(root, '.codex-plugin', 'plugin.json'), json({ ...codexBase, mcpServers: './.codex-mcp.json', interface: iface }));
writeFileSync(join(root, '.codex-mcp.json'), json({ mcpServers: { [NAME]: { command: 'node', args: ['./server.js'], cwd: '.', env: { OPEN_DESIGN_LAUNCHER: 'chatgpt-plugin' } } } }));

// --marketplace: also copy the plugin into marketplace/ so the branch can be
// added in ChatGPT desktop with Plugins -> Add -> Add a marketplace.
if (process.argv.includes('--marketplace')) {
  const dest = join(HERE, 'marketplace', NAME);
  rmSync(dest, { recursive: true, force: true });
  mkdirSync(dest, { recursive: true });
  execFileSync('cp', ['-r', `${root}/.`, dest]);
}

const zip = join(OUT, `${NAME}.zip`);
execFileSync('zip', ['-qr', zip, '.'], { cwd: root });
console.log(`Built ${zip}`);
