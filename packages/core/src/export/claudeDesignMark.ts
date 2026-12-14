// The export mark on Claude Design artboards (openspec add-claude-design-canvas-export):
// shared by the canvas export and import_feima_design_canvas.
import { createHash } from 'node:crypto';

/**
 * The content hash of an artboard: its <x-dc> contents with the export mark
 * dropped, upload URLs and placeholders made equal and whitespace collapsed,
 * so uploading and the canvas's own reformatting don't count as edits.
 */
export function artboardContentHash(source: string): string {
  const m = /<x-dc\b[^>]*>([\s\S]*)<\/x-dc>/i.exec(source);
  const inner = (m ? m[1]! : source)
    .replace(/\sdata-od-export="[^"]*"/g, '')
    .replace(/\/_blob\/[A-Za-z0-9_.-]+|__od_upload_\d+__/g, 'U')
    .replace(/\s+/g, ' ')
    .trim();
  return createHash('sha256').update(inner).digest('hex').slice(0, 16);
}

/** The export mark on an artboard root: the kit entry and the hash at export. */
export function readExportMark(source: string): { entry: string; hash: string } | undefined {
  const m = /data-od-export="([^"]*)"/.exec(source);
  if (!m) return undefined;
  const value = m[1]!.replace(/&amp;/g, '&').replace(/&quot;/g, '"');
  const at = value.lastIndexOf('#');
  if (at <= 0) return undefined;
  return { entry: value.slice(0, at), hash: value.slice(at + 1) };
}

