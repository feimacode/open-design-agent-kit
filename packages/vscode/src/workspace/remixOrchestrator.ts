import { CommunityDesignError, placeExample, remixSourceExample, type ContentIndex, type PlacedExample } from '@feimacode/open-design-agent-kit-core';
import { browserPath, designSystems } from '../tools/menuTools';
import { getWorkspaceRoot, getOutputDirectory, registerArtifact } from './artifactWriter';

export interface RemixResult {
  entryPath: string;
  displayName: string;
  instructions: string;
  manifest: unknown;
}

export type RemixOutcome = { ok: true; result: RemixResult } | { ok: false; error: string };

/**
 * Shared by remixExampleTool.ts (the languageModelTool) and
 * browseGalleryCommand.ts (the QuickPick command), so the actual copy +
 * register logic exists once. Kept out of the tool class itself so the
 * command doesn't need to go through vscode.lm.invokeTool's confirmation
 * ceremony just to reuse it.
 */
export async function performRemix(
  contentIndex: ContentIndex,
  skillId: string,
  values?: Record<string, unknown>,
): Promise<RemixOutcome> {
  const skill = await contentIndex.getSkill(skillId);
  if (!skill) {
    return { ok: false, error: await contentIndex.unknownSkillMessage(skillId) };
  }

  if (!skill.exampleArtifactPath) {
    return {
      ok: false,
      error: `"${skillId}" has no remixable starting artifact. Check each result's 'exampleArtifactPath' field via list_feima_design_skills, or use prepare_feima_design_brief to generate from scratch instead.`,
    };
  }

  const workspaceRoot = getWorkspaceRoot();

  // A menu or photo book example remixes through its render tool (openspec add-source-file-examples).
  if (skill.exampleSource) {
    const remixed = await remixSourceExample({
      workspaceRoot,
      outputDir: getOutputDirectory(),
      assetsRoot: await contentIndex.exampleRoot(skill),
      skillId,
      name: skill.name,
      brief: skill.examplePrompt,
      source: skill.exampleSource,
      remixSource: await contentIndex.getRemixSource(skillId),
      designSystem: designSystems(contentIndex),
      printHouse: (id) => contentIndex.getPrintHouse(id),
      browserPath: browserPath(),
    });
    if (!remixed.entryPath) return { ok: false, error: remixed.instructions };
    return { ok: true, result: { entryPath: remixed.entryPath, displayName: skill.name, instructions: remixed.instructions, manifest: { kind: remixed.kind, outputs: remixed.outputs, source: remixed.sourcePath } } };
  }

  let placed: PlacedExample;
  try {
    placed = await placeExample({ contentIndex, skill, skillId, workspaceRoot, outputDir: getOutputDirectory(), values });
  } catch (err) {
    if (err instanceof CommunityDesignError) return { ok: false, error: `${err.message} Nothing was written.` };
    throw err;
  }
  const { entryPath, artifactManifest } = placed;
  const manifest = await registerArtifact({ entryPath, artifactManifest });
  const instructions = await placed.instructions(' Its preview has already been opened automatically in the Feima Design Artifact Preview editor — do not also open the file yourself (e.g. in Simple Browser or via a file:// URL) to show the result.');

  return { ok: true, result: { entryPath, displayName: skill.name, instructions, manifest } };
}
