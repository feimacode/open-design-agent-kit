import { buildExamplePreview, injectScriptNonce, loadExampleHtml, type ContentIndex, type SkillDetail } from '@feimacode/open-design-agent-kit-core';

/** An example's page for a webview's `srcdoc` frame. A community design comes with its files inside and its own policy (openspec add-community-designs). */
export async function exampleHtmlFor(contentIndex: ContentIndex, id: string, skill: SkillDetail, nonce: string): Promise<string> {
  if (!skill.community) return injectScriptNonce(await loadExampleHtml(await contentIndex.exampleRoot(skill), skill.exampleArtifactPath!), nonce);
  const built = await buildExamplePreview(contentIndex, id);
  if (!built.ok) throw new Error(built.message);
  return injectScriptNonce(built.preview.html ?? '', nonce);
}
