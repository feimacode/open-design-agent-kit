// Fidelity check for Canva imports (openspec add-canva-design-import): the
// shared check (importFidelity.ts) against Canva's PNG export of each page.
import type { Finding } from '../poster/preflight';
import { CANVA_FIDELITY_LABELS, checkImportFidelity } from './importFidelity';
import type { ImportedPage } from './layoutWriter';

export * from './importFidelity';

/** Renders each imported page and compares it with Canva's PNG export of it. */
export function checkCanvaFidelity(workspaceRoot: string, pages: ImportedPage[], options: { browserPath?: string } = {}): Promise<Finding[]> {
  return checkImportFidelity(workspaceRoot, pages, { ...options, labels: CANVA_FIDELITY_LABELS });
}
