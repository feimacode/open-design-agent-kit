// Saving a rehearsal into the deck's manifest (openspec add-presenter-mode):
// `metadata.rehearsal` = seconds per slide and when, used by later estimates
// and by get_feima_design_artifact.
import { promises as fs } from 'node:fs';
import * as path from 'node:path';
import { writeArtifactManifest } from '../../vendored/artifactCreate';
import { deckSlidesFromHtml } from './report';
import { formatClock, validRehearsal } from './timing';

export async function saveDeckRehearsal(input: { workspaceRoot: string; entryPath: string; seconds: unknown }): Promise<{ ok: true; message: string } | { ok: false; message: string }> {
  const abs = path.resolve(input.workspaceRoot, input.entryPath);
  const html = await fs.readFile(abs, 'utf8').catch(() => undefined);
  if (html === undefined) return { ok: false, message: `No design at ${input.entryPath}.` };
  const manifestText = await fs.readFile(`${abs}.artifact.json`, 'utf8').catch(() => undefined);
  if (!manifestText) return { ok: false, message: `${input.entryPath} isn't registered.` };
  const count = deckSlidesFromHtml(html).length;
  const rehearsal = validRehearsal({ seconds: input.seconds }, count || undefined);
  if (!rehearsal) return { ok: false, message: `A rehearsal needs seconds for each of the ${count} slides.` };
  const manifest = JSON.parse(manifestText) as Record<string, unknown>;
  const metadata = manifest.metadata && typeof manifest.metadata === 'object' ? (manifest.metadata as Record<string, unknown>) : {};
  await writeArtifactManifest({ workspaceRoot: input.workspaceRoot, entryPath: input.entryPath, artifactManifest: { ...manifest, metadata: { ...metadata, rehearsal } } as never });
  const total = rehearsal.seconds.reduce((a, b) => a + b, 0);
  return { ok: true, message: `Rehearsal saved: ${formatClock(total)} over ${count} slides. Estimates now use these times.` };
}
