import * as esbuild from 'esbuild';
import { cheerioLoadParsePlugin } from '../core/build/cheerioLoadParsePlugin';
import { copyFontWasm, copyPdfjs } from '../core/build/previewBundles';

const isWatch = process.argv.includes('--watch');
const isDev = process.argv.includes('--dev');

async function buildContext(options: esbuild.BuildOptions) {
  return esbuild.context({
    bundle: true,
    sourcemap: isDev,
    minify: !isDev,
    logLevel: 'info',
    ...options,
  });
}

async function main() {
  const extensionCtx = await buildContext({
    entryPoints: ['src/extension/extension.ts'],
    platform: 'node',
    format: 'cjs',
    target: 'node18',
    outdir: 'dist',
    external: ['vscode'],
    plugins: [cheerioLoadParsePlugin],
  });

  // Browser-target bundle(s) for webview client scripts. Neither touches the
  // `vscode` API directly (only postMessage), so nothing needs to be
  // external. Explicit `out` names keep both outputs flat in dist/webview/
  // regardless of their nested source paths (esbuild would otherwise mirror
  // src/webview/gallery/main.ts's directory structure into the output).
  const webviewCtx = await buildContext({
    entryPoints: [
      { in: 'src/webview/main.ts', out: 'main' },
      // Injected into the previewed page itself (openspec add-preview-bridge;
      // shared with the browser preview, openspec add-browser-preview).
      { in: '../core/src/preview/bridge.ts', out: 'bridge' },
      { in: 'src/webview/gallery/main.ts', out: 'gallery' },
      // The Gallery panel (openspec add-vscode-home-gallery): its host page and the shared MCP App page it hosts.
      { in: 'src/webview/home/main.ts', out: 'home' },
      { in: '../core/src/preview/mcpApp/main.ts', out: 'mcp-app' },
      { in: 'src/webview/preview/main.ts', out: 'preview' },
      { in: 'src/webview/designSystem/main.ts', out: 'designSystem' },
    ],
    platform: 'browser',
    format: 'iife',
    target: 'es2020',
    outdir: 'dist/webview',
  });

  const contexts = [extensionCtx, webviewCtx];
  // pdf.js for reading PDFs in the file import (openspec add-design-file-import), beside dist/extension.js.
  await copyPdfjs('dist/preview/pdfjs');
  // Skia PathKit for building display fonts (openspec add-display-fonts).
  await copyFontWasm('dist/preview/fontwasm');

  if (isWatch) {
    await Promise.all(contexts.map((ctx) => ctx.watch()));
  } else {
    await Promise.all(contexts.map((ctx) => ctx.rebuild()));
    await Promise.all(contexts.map((ctx) => ctx.dispose()));
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
