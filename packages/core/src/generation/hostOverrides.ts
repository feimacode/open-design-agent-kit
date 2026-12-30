// Upstream skill text is vendored verbatim and never edited (see
// packages/content/local/README.md), but some of it assumes Open Design's
// daemon (`$OD_BIN media …`), which this project deliberately doesn't ship.
// Rather than patching vendored files, prepare_feima_design_brief appends a
// host-override section after the skill text: a daemon-free equivalent for
// skills we've adapted, or an explicit "not available here" notice for any
// other skill that still references the daemon — so the model neither
// hunts for a missing binary nor silently improvises a substitute.

import { HYPERFRAMES_RELEASE } from '../export/motion/hyperframes';

// Matches the daemon-invocation forms upstream skills actually use.
const DAEMON_REFERENCE = /\$\{?OD_(?:NODE_)?BIN\b|\$\{?OD_HYPERFRAMES_BIN\b|\bOD daemon\b|\bod media\b/i;

const HYPERFRAMES_OVERRIDE = `This host has **no Open Design daemon**. Ignore every instruction above that uses \`$OD_BIN\`, \`$OD_NODE_BIN\`, \`$OD_HYPERFRAMES_BIN\`, \`$OD_PROJECT_DIR\`, \`od media scaffold\` / \`generate\` / \`wait\`, or a \`.hyperframes-cache\` directory. Everything else in the skill (composition rules, timing attributes, GSAP timeline, visual guidance) still applies. The kit follows **HyperFrames ${HYPERFRAMES_RELEASE}**: pin that release in every command (\`npx hyperframes@${HYPERFRAMES_RELEASE} …\`) so the markup and the CLI agree.

1. **Composition directory = the artifact directory** from the Output section below (e.g. \`.open-design/<slug>/\`). The composition's \`index.html\` is the artifact's entry file.
2. **Scaffold** (fast path): \`npx hyperframes@${HYPERFRAMES_RELEASE} init <artifact-dir> --non-interactive --example blank\` (add \`--resolution portrait\` for 1080×1920 Shorts/Reels). Then edit only \`<artifact-dir>/index.html\`, as the skill's fast path describes. Write from scratch only when the skill says to. Give every clip's \`data-start\` in seconds (the kit doesn't resolve references such as \`"intro + 2"\`).
3. **Size and timing**: default to **1920×1080 at 30 fps** (YouTube landscape) unless the user asks for vertical (1080×1920) or square.
4. **Scene transitions**: for a shader transition between scenes, load \`@hyperframes/shader-transitions\` (pinned to ${HYPERFRAMES_RELEASE}) after GSAP, give each scene the \`scene\` class and an id, and pass \`HyperShader.init({ scenes, transitions: [{ time, shader, duration }], timeline })\` the main timeline. Omit \`shader\` for a cross-fade.
5. **Validate**: \`npx hyperframes@${HYPERFRAMES_RELEASE} check <artifact-dir>\` (it runs lint first). Fix any persistent findings before rendering.
6. **Register** the artifact now: call register_feima_design_artifact with \`<artifact-dir>/index.html\` as the entry path and kind \`html\`.
7. **Render with the kit** (preferred): call export_feima_design_artifact with \`format: "mp4"\` (or webm, gif, mov). The kit seeks the composition's timelines frame by frame on its virtual clock, so two exports give identical frames, and it adds the kit's captions and sound. It films shader transitions without HyperFrames' engine and warns \`shader-transition-fallback\`: when the user wants the shader look, render with HyperFrames (next step). It needs an installed ffmpeg: if it reports \`no-ffmpeg\`, tell the user what to install.
8. **Or render with HyperFrames** when the user asks for its renderer: \`npx hyperframes@${HYPERFRAMES_RELEASE} render <artifact-dir> --quality high --output <artifact-dir>/exports/<descriptive-name>.mp4\`. It can take minutes: run it as a long-running or background command. If the render hangs partway through frame capture under an agent sandbox, re-run it outside the sandbox, or ask the user to run it. If a flag is rejected, run \`npx hyperframes@${HYPERFRAMES_RELEASE} render --help\` and adapt.
9. To hand the project to HyperFrames' studio or OpenMotion, export \`format: "hyperframes"\` (a project ZIP); a HyperFrames ZIP comes in through import_feima_design_file.
10. Report the MP4's workspace-relative path to the user.`;

// Upstream's live-artifact and live-dashboard templates register through the daemon and read
// connectors (openspec add-dashboard-recipe). Here they become a dashboard drawn from a data file,
// which a recurring job can refresh.
const LIVE_DASHBOARD_OVERRIDE = `This host has **no Open Design daemon and no live connectors**. Ignore every instruction above that uses \`$OD_BIN\`, \`$OD_NODE_BIN\`, \`$OD_DAEMON_URL\`, \`$OD_TOOL_TOKEN\`, \`tools live-artifacts\` or \`tools connectors\`, and don't write \`artifact.json\`, \`provenance.json\` or \`template.html\` with \`{{…}}\` bindings. Build the same dashboard the kit's way instead, and tell the user plainly, in one sentence, that it is built from a file rather than a live connection:

1. Get the data as a workspace file: a CSV, XLSX or JSON export the user gives, pasted data saved as a CSV, or sample data with a visible "Sample data" label. If the user names a connector you can use with your own tools (Notion, Google Drive), you may pull the data with it and save it as a CSV in the workspace first.
2. Write the page as \`index.html\` (or a semantic name) with its data file beside it (\`<name>.data.json\`), naming the CSV as a collection (\`{ "rows": { "from": "data/tasks.csv" } }\`). Draw charts with \`data-od-chart\` and fill numbers and lists with \`data-od-bind\` and \`data-od-repeat\`, as the Charts section below says.
3. Register it with the data file as a source. To keep it up to date, offer a recurring job with \`refresh: data\` (the \`feima-design-recurring\` skill): each run swaps in the new file and keeps the design unchanged.

Everything else in the skill (layout, sections, visual guidance) still applies.`;

/** Skill dirId → daemon-free replacement for the skill's daemon-backed steps. */
export const HOST_OVERRIDES: Readonly<Record<string, string>> = {
  hyperframes: HYPERFRAMES_OVERRIDE,
  'live-artifact': LIVE_DASHBOARD_OVERRIDE,
  'live-dashboard': LIVE_DASHBOARD_OVERRIDE,
};

const DAEMON_UNAVAILABLE_NOTICE = `Some steps in the skill text above call Open Design's daemon (\`$OD_BIN\`, \`od media …\`, or "the OD daemon"), for example to generate images, video, or audio with a model provider, or to serve a live data connector. **That daemon doesn't exist in this host.** Do not look for it, install it, or substitute a different tool on your own. Build everything the skill describes that doesn't need the daemon (layout, HTML, CSS, copy). For any step that does need it, tell the user plainly that it isn't available here, and leave a clearly labelled placeholder in the artifact where its output would go.`;

export function referencesDaemon(skillBody: string): boolean {
  return DAEMON_REFERENCE.test(skillBody);
}

/**
 * The host-override markdown to append after a skill's text, or undefined
 * when none is needed. `skillDirId` is the bare catalog id (SkillDetail.id),
 * not the `od:<mode>:` public form.
 */
export function hostOverrideFor(skillDirId: string, skillBody: string): string | undefined {
  const override = HOST_OVERRIDES[skillDirId];
  if (override) return override;
  if (referencesDaemon(skillBody)) return DAEMON_UNAVAILABLE_NOTICE;
  return undefined;
}
