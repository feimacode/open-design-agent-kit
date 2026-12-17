// Builds the browser preview's browser code (openspec add-browser-preview):
// the shell (shell.js), the in-page bridge (bridge.js) and the MCP App page's
// script (mcp-app.js, openspec add-mcp-app-preview) and a shared board's page
// script (room.js, openspec add-board-sharing), into
// <outDir>/preview/. Shared by the MCP server's and the CLI's esbuild
// configs; loadPreviewAssets() reads them back at runtime.
import { promises as fs } from 'node:fs';
import { createRequire } from 'node:module';
import * as path from 'node:path';
import * as esbuild from 'esbuild';

const SRC = path.join(__dirname, '..', 'src', 'preview');

export async function buildPreviewBundles(outDir: string, options: { minify?: boolean } = {}): Promise<void> {
  await esbuild.build({
    entryPoints: [
      { in: path.join(SRC, 'shell', 'main.ts'), out: 'shell' },
      { in: path.join(SRC, 'bridge.ts'), out: 'bridge' },
      { in: path.join(SRC, 'mcpApp', 'main.ts'), out: 'mcp-app' },
      { in: path.join(SRC, 'board', 'roomPage.ts'), out: 'room' },
    ],
    bundle: true,
    platform: 'browser',
    format: 'iife',
    target: 'es2020',
    outdir: path.join(outDir, 'preview'),
    minify: options.minify ?? true,
    logLevel: 'info',
  });
  await copyPdfjs(path.join(outDir, 'preview', 'pdfjs'));
  await copyFontWasm(path.join(outDir, 'preview', 'fontwasm'));
  await copyHeif(path.join(outDir, 'preview', 'heif'));
}

/**
 * pdf.js's two module files (Apache-2.0), loaded into the kit's browser to read
 * PDFs (openspec add-design-file-import); pdfLayout.ts reads them back from
 * <out>/preview/pdfjs/ in bundled hosts.
 */
export async function copyPdfjs(dest: string): Promise<void> {
  const build = path.join(path.dirname(createRequire(__filename).resolve('pdfjs-dist/package.json')), 'build');
  await fs.mkdir(dest, { recursive: true });
  for (const file of ['pdf.min.mjs', 'pdf.worker.min.mjs']) await fs.copyFile(path.join(build, file), path.join(dest, file));
  const licence = path.join(path.dirname(build), 'LICENSE');
  await fs.copyFile(licence, path.join(dest, 'LICENSE')).catch(() => undefined);
}

/**
 * Skia PathKit's WebAssembly (BSD-3-Clause), which outlines strokes and merges
 * overlaps when a display font is built (openspec add-display-fonts);
 * fontOutline.ts reads it back from <out>/preview/fontwasm/ in bundled hosts.
 */
export async function copyFontWasm(dest: string): Promise<void> {
  const bin = path.join(path.dirname(createRequire(__filename).resolve('pathkit-wasm/package.json')), 'bin');
  await fs.mkdir(dest, { recursive: true });
  await fs.copyFile(path.join(bin, 'pathkit.wasm'), path.join(dest, 'pathkit.wasm'));
  await fs.copyFile(path.join(path.dirname(bin), 'LICENSE'), path.join(dest, 'LICENSE')).catch(() => undefined);
}

/**
 * libheif-js's WASM decoder (LGPL-3.0), copied to <out>/preview/heif/ in
 * bundled hosts (matching copyPdfjs) so LGPL assets stay separate from the
 * MIT bundle and don't depend on node_modules at runtime.
 */
export async function copyHeif(dest: string): Promise<void> {
  const build = path.join(path.dirname(createRequire(__filename).resolve('libheif-js/package.json')), 'libheif-wasm');
  await fs.mkdir(dest, { recursive: true });
  for (const file of ['libheif.js', 'libheif.wasm', 'LICENSE']) await fs.copyFile(path.join(build, file), path.join(dest, file));
}
