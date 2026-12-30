// A throwaway static file server rooted at the workspace, used to load an
// artifact for export. Serving over http rather than file:// makes ES modules
// and fetch() of sibling files work, lets sandboxed browsers (e.g. snap
// Chromium) reach files under hidden directories, and keeps relative
// references outside the artifact's own folder (`../shared.css`) resolving.
// GET/HEAD only, paths confined to the root, closed right after capture.
//
// Host selection is the caller's decision and nothing here reads the
// environment: the default is loopback-only (127.0.0.1). A caller whose pages
// are loaded by a *remote* browser passes `bindHost`/`publicHost`/`pathToken`
// explicitly — see remoteServing.ts. Keeping that opt-in at the call site is
// what keeps the long-lived preview server loopback-only when
// OPEN_DESIGN_BROWSER_URL is set.
import { promises as fs } from 'node:fs';
import * as http from 'node:http';
import type { AddressInfo } from 'node:net';
import * as path from 'node:path';
import { renderSvgStage, fontGuidesForFile } from '../preview/svgStage';
import { hasIncludes, resolveIncludes } from './flowIncludes';

const CONTENT_TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.htm': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.webp': 'image/webp',
  '.avif': 'image/avif',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
  '.otf': 'font/otf',
  '.mp4': 'video/mp4',
  '.webm': 'video/webm',
  '.mp3': 'audio/mpeg',
  '.wav': 'audio/wav',
  '.txt': 'text/plain; charset=utf-8',
};

function hostForUrl(host: string): string {
  // IPv6 literals need brackets in a URL authority.
  return host.includes(':') && !host.startsWith('[') ? `[${host}]` : host;
}

export interface StaticServer {
  /** Base URL with a trailing slash, e.g. http://127.0.0.1:43123/ (plus the path token, when there is one) */
  baseUrl: string;
  close(): Promise<void>;
}

export interface StaticServerOptions {
  /** Root-relative path of the artifact's entry file — the only file transformEntry applies to. */
  entryPath?: string;
  /** Rewrites the entry document as served (never the file on disk), e.g. to inject the <deck-stage> fallback. */
  transformEntry?: (html: string) => string;
  /** Rewrites every HTML document as served (after transformEntry), e.g. to inject the preview bridge into any page the preview navigates to. */
  transformHtml?: (html: string, relPath: string) => string;
  /**
   * A secret first path segment every request must carry (`/<token>/…`).
   * For long-lived servers (the VS Code served preview), so another local
   * process that finds the port still can't read the workspace.
   */
  pathToken?: string;
  /**
   * SVG designs (openspec add-logo-and-icon-designs): a page navigation to a .svg file (Accept: text/html, no ?raw)
   * gets the stage page (light and dark grounds, 16/32/128 px copies) instead of the bare file; <img> and fetch get the file.
   */
  svgStage?: boolean;
  /** Address to bind. Defaults to 127.0.0.1; a remote-browser caller opts in explicitly. */
  bindHost?: string;
  /** Host used in baseUrl. Defaults to 127.0.0.1; a remote-browser caller opts in explicitly. */
  publicHost?: string;
}

export async function startStaticServer(root: string, options: StaticServerOptions = {}): Promise<StaticServer> {
  const absRoot = path.resolve(root);
  const absEntry = options.entryPath ? path.resolve(absRoot, options.entryPath) : undefined;
  const bindHost = options.bindHost ?? '127.0.0.1';
  const publicHost = options.publicHost ?? '127.0.0.1';
  const server = http.createServer(async (req, res) => {
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      res.writeHead(405).end();
      return;
    }
    let rel: string;
    try {
      rel = decodeURIComponent(new URL(req.url ?? '/', 'http://127.0.0.1').pathname);
    } catch {
      res.writeHead(400).end();
      return;
    }
    if (options.pathToken) {
      const prefix = `/${options.pathToken}/`;
      if (!rel.startsWith(prefix)) {
        res.writeHead(404).end();
        return;
      }
      rel = rel.slice(prefix.length - 1);
    }
    const abs = path.resolve(absRoot, '.' + rel);
    const within = path.relative(absRoot, abs);
    if (within.startsWith('..') || path.isAbsolute(within)) {
      res.writeHead(403).end();
      return;
    }
    try {
      const stat = await fs.stat(abs);
      const file = stat.isDirectory() ? path.join(abs, 'index.html') : abs;
      let body = await fs.readFile(file);
      const url = new URL(req.url ?? '/', 'http://127.0.0.1');
      if (options.svgStage && /\.svg$/i.test(file) && !url.searchParams.has('raw') && /text\/html/.test(String(req.headers.accept ?? ''))) {
        let page = renderSvgStage(body.toString('utf8'), path.basename(file), undefined, undefined, await fontGuidesForFile(file));
        if (options.transformHtml) page = options.transformHtml(page, path.relative(absRoot, file).split(path.sep).join('/'));
        body = Buffer.from(page, 'utf8');
        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Content-Length': body.length, 'Cache-Control': 'no-store' });
        res.end(req.method === 'HEAD' ? undefined : body);
        return;
      }
      if (options.transformEntry && file === absEntry) body = Buffer.from(options.transformEntry(body.toString('utf8')), 'utf8');
      if (/\.html?$/i.test(file) && hasIncludes(body.toString('utf8'))) body = Buffer.from((await resolveIncludes(body.toString('utf8'), file, absRoot)).html, 'utf8');
      if (options.transformHtml && /\.html?$/i.test(file)) body = Buffer.from(options.transformHtml(body.toString('utf8'), path.relative(absRoot, file).split(path.sep).join('/')), 'utf8');
      res.writeHead(200, {
        'Content-Type': CONTENT_TYPES[path.extname(file).toLowerCase()] ?? 'application/octet-stream',
        'Content-Length': body.length,
        'Cache-Control': 'no-store',
      });
      res.end(req.method === 'HEAD' ? undefined : body);
    } catch {
      res.writeHead(404).end();
    }
  });

  await new Promise<void>((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, bindHost, () => resolve());
  });
  const { port } = server.address() as AddressInfo;
  return {
    baseUrl: `http://${hostForUrl(publicHost)}:${port}/${options.pathToken ? `${options.pathToken}/` : ''}`,
    close: () =>
      new Promise<void>((resolve) => {
        server.closeAllConnections?.();
        server.close(() => resolve());
      }),
  };
}

/** URL for a workspace-relative path, segment-encoded. */
export function urlForPath(baseUrl: string, relPath: string): string {
  return baseUrl + relPath.split(/[\\/]+/).filter(Boolean).map(encodeURIComponent).join('/');
}
