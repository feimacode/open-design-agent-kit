// One zip of a folder export (site, Claude Design, Claude Slides), so the hosted
// server can hand out a single download link for it (openspec fix-hosted-download-links).
import JSZip from 'jszip';
import { promises as fs } from 'node:fs';
import * as path from 'node:path';

async function filesUnder(dir: string, prefix = ''): Promise<string[]> {
  const out: string[] = [];
  for (const entry of await fs.readdir(dir, { withFileTypes: true })) {
    if (entry.name.startsWith('.')) continue;
    const rel = prefix ? `${prefix}/${entry.name}` : entry.name;
    if (entry.isDirectory()) out.push(...(await filesUnder(path.join(dir, entry.name), rel)));
    else if (entry.isFile()) out.push(rel);
  }
  return out;
}

/** Writes `<folder>.zip` beside the folder with its files (hidden files and symlinks skipped); returns the zip's absolute path. */
export async function zipFolder(folderAbs: string): Promise<string> {
  const zip = new JSZip();
  for (const rel of (await filesUnder(folderAbs)).sort()) zip.file(rel, await fs.readFile(path.join(folderAbs, ...rel.split('/'))));
  const zipAbs = `${folderAbs.replace(/[\\/]+$/, '')}.zip`;
  await fs.writeFile(zipAbs, await zip.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE' }));
  return zipAbs;
}

/** Writes one zip of the given files (paths relative to rootAbs, kept as their names in the zip); returns zipAbs. */
export async function zipFiles(rootAbs: string, rels: string[], zipAbs: string): Promise<string> {
  const zip = new JSZip();
  for (const rel of [...rels].sort()) zip.file(rel, await fs.readFile(path.join(rootAbs, ...rel.split('/'))));
  await fs.writeFile(zipAbs, await zip.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE' }));
  return zipAbs;
}
