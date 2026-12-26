// The kit's own check on a community design, shared by the submission check
// (check-community.ts) and the gallery build, so both give it the same level
// (openspec add-community-designs).
import { promises as fs } from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import type { CommunityDesign } from '../packages/core/src/community/communityFolder';
import { checkArtifact } from '../packages/core/src/export/checkArtifact';
import { exportsForKind } from '../packages/core/src/export/exportFormats';
import { writeArtifactManifest } from '../packages/core/src/vendored/artifactCreate';

export interface DesignCheck {
  errors: string[];
  warnings: number;
  /** Set when the check itself couldn't run, which counts as an error. */
  failure?: string;
}

/** Copies the design into a folder of its own and checks it as a user's artifact. */
export async function checkCommunityDesign(design: Pick<CommunityDesign, 'slug' | 'record' | 'files'>): Promise<DesignCheck> {
  const workspace = await fs.mkdtemp(path.join(os.tmpdir(), 'od-community-'));
  try {
    for (const f of design.files) {
      const to = path.join(workspace, design.slug, f.path);
      await fs.mkdir(path.dirname(to), { recursive: true });
      await fs.writeFile(to, f.data);
    }
    const entryPath = `${design.slug}/index.html`;
    const kind = design.record.kind === 'slides' ? 'deck' : 'html';
    await writeArtifactManifest({
      workspaceRoot: workspace,
      entryPath,
      artifactManifest: { kind, renderer: kind === 'deck' ? 'deck-html' : 'html', exports: exportsForKind(kind), title: design.record.title, supportingFiles: design.files.map((f) => f.path).filter((f) => f.startsWith('assets/')) },
    });
    const result = await checkArtifact({ workspaceRoot: workspace, entryPath, maxImages: 0, saveRun: false, ...(process.env.OPEN_DESIGN_BROWSER_PATH ? { browserPath: process.env.OPEN_DESIGN_BROWSER_PATH } : {}) });
    if (!result.ok) return { errors: [], warnings: 0, failure: `${result.code}: ${result.error}` };
    return {
      errors: result.findings.filter((f) => f.severity === 'error').map((f) => `${f.check}: ${f.message}`),
      warnings: result.findings.filter((f) => f.severity === 'warning').length,
    };
  } catch (err) {
    return { errors: [], warnings: 0, failure: err instanceof Error ? err.message : String(err) };
  } finally {
    await fs.rm(workspace, { recursive: true, force: true });
  }
}
