// Display fonts from the command line (openspec add-display-fonts): build a
// font folder of SVG glyphs into an OTF, a WOFF2, font.css and a specimen.
import * as path from 'node:path';
import { buildFont, formatFontBuildResult } from '@feimacode/open-design-agent-kit-core';

export interface FontCliOptions {
  workspace?: string;
  installTo?: string;
}

/** `font build <folder>`: the folder holds font.json and glyphs/*.svg. */
export async function runFontBuild(folder: string, flags: FontCliOptions, cwd = process.cwd()): Promise<number> {
  const root = path.resolve(cwd, flags.workspace ?? '.');
  try {
    const result = await buildFont({
      workspaceRoot: root,
      folder: path.relative(root, path.resolve(cwd, folder)) || '.',
      installTo: flags.installTo ? path.relative(root, path.resolve(cwd, flags.installTo)) : undefined,
    });
    console.log(formatFontBuildResult(result));
    return result.findings.some((f) => f.severity === 'error') ? 1 : 0;
  } catch (err) {
    console.error(err instanceof Error ? err.message : String(err));
    return 1;
  }
}
