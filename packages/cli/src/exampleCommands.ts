// Remixable examples from the command line (openspec add-community-designs):
// list the bundled ones and the gallery's community designs, and start from one.
import { CommunityDesignError, licenceName, placeExample, remixCreditNote, writeArtifactManifest, type ContentIndex } from '@feimacode/open-design-agent-kit-core';
import { getContentIndex } from './env';
import { photoWorkspace, type PhotoCliOptions } from './photoCommands';

/** `examples [query]`: one line each, the community's with who made it. */
export async function runExamples(query: string | undefined, flags: { community?: boolean }, index: ContentIndex = getContentIndex()): Promise<number> {
  const found = await index.listSkills(query, undefined, flags.community ? 'community' : undefined, true);
  if (!found.length) {
    console.log(flags.community ? 'No community designs to show. They come from the Feima Design gallery once it is open, unless OPEN_DESIGN_COMMUNITY turns them off.' : 'No remixable examples match.');
    return 0;
  }
  for (const s of found) console.log(`${s.id}  ${s.name}${s.community ? `  (community, by @${s.community.login}, ${licenceName(s.community.licence)})` : ''}`);
  console.log(`\n${found.length} example${found.length === 1 ? '' : 's'}. Start from one with: remix <id>`);
  return 0;
}

/** `remix <id>`: a copy in the designs folder, registered, with its credit. */
export async function runRemix(id: string, flags: PhotoCliOptions, cwd = process.cwd(), index: ContentIndex = getContentIndex()): Promise<number> {
  const { root, outputDir } = await photoWorkspace(flags, cwd);
  const skill = await index.getSkill(id);
  if (!skill) {
    // The rest of that answer is for an assistant, which has the list tool.
    console.error(`${(await index.unknownSkillMessage(id)).split(' Call list_feima_design_skills')[0]} The ids are in: examples`);
    return 1;
  }
  if (!skill.exampleArtifactPath || skill.exampleSource) {
    console.error(skill.exampleSource ? `${id} is made from a data file, so remix it in an assistant with Feima Design.` : `${id} has no page to start from.`);
    return 1;
  }
  try {
    const { entryPath, artifactManifest } = await placeExample({ contentIndex: index, skill, skillId: id, workspaceRoot: root, outputDir });
    await writeArtifactManifest({ workspaceRoot: root, entryPath, artifactManifest });
    console.log(`Copied ${skill.name} to ${entryPath}. See it with: preview ${entryPath}`);
    if (skill.community && remixCreditNote(await index.getRemixSource(id))) console.log(`Made by @${skill.community.login} and shared under ${licenceName(skill.community.licence)}: sharing your version needs credit to them. Exported web pages carry it already.`);
    return 0;
  } catch (err) {
    if (!(err instanceof CommunityDesignError)) throw err;
    console.error(`${err.message} Nothing was written.`);
    return 1;
  }
}
