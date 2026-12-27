#!/usr/bin/env node
import { Command } from 'commander';
import * as path from 'node:path';
import { checkbox } from '@inquirer/prompts';
import { ALL_TOOL_IDS, buildToolChoices, InvalidToolsArgError, parseToolsArg, type ToolId } from './toolSelection';
import { getClaudeSkillsAssetRoot, getCodexSkillsAssetRoot } from './env';
import { mergeClaudeLaunchConfig, mergeClaudeMcpConfig, writeClaudeSkills } from './claudeSetup';
import { codexConfigSnippet, ensureCodexMcpConfig, writeCodexSkills } from './codexSetup';
import { runCheck, type CheckCliOptions } from './checkCommand';
import { runReference, type ReferenceCliOptions } from './referenceCommand';
import { runExport, runRenderVideo, type ExportCliOptions } from './exportCommand';
import { runPreview, type PreviewCliOptions } from './previewCommand';
import { cliHelpEpilogue } from './docsLinks';
import { runInstallChatGpt, runUninstallChatGpt } from './chatgptCommand';
import { runPhotoBookRender, runPhotosImport, runPhotosShow, type PhotoCliOptions } from './photoCommands';
import { runMenuRender, runMenuSync, type MenuCliOptions } from './menuCommands';
import { runExamples, runRemix } from './exampleCommands';
import { runFontBuild, type FontCliOptions } from './fontCommands';

async function resolveTools(toolsFlag: string | undefined): Promise<ToolId[]> {
  if (toolsFlag !== undefined) return parseToolsArg(toolsFlag);

  if (!process.stdin.isTTY || !process.stdout.isTTY) {
    throw new Error(
      `Not running in an interactive terminal and no --tools flag was given. Pass --tools <${ALL_TOOL_IDS.join('|')}|all> to run non-interactively.`,
    );
  }

  const selected = await checkbox<ToolId>({
    message: 'Select which tools to set up',
    choices: buildToolChoices(),
  });
  if (selected.length === 0) throw new Error('At least one tool must be selected.');
  return selected;
}

async function runInit(targetPathArg: string, toolsFlag: string | undefined): Promise<void> {
  const targetPath = path.resolve(targetPathArg);
  const tools = await resolveTools(toolsFlag);

  if (tools.includes('claude')) {
    const { writtenCount } = await writeClaudeSkills(targetPath, getClaudeSkillsAssetRoot());
    const { created } = await mergeClaudeMcpConfig(targetPath);
    const launch = await mergeClaudeLaunchConfig(targetPath);
    console.log(
      `Claude Code: wrote ${writtenCount} skills to .claude/skills/, ${created ? 'created' : 'updated'} .mcp.json, ${launch.outcome === 'unchanged' ? 'kept' : launch.outcome} .claude/launch.json (feima-design-preview, for Claude Desktop's Browser pane)`,
    );
  }

  if (tools.includes('codex')) {
    const { writtenCount } = await writeCodexSkills(targetPath, getCodexSkillsAssetRoot());
    console.log(`Codex: wrote ${writtenCount} skills to .agents/skills/`);

    const result = await ensureCodexMcpConfig(targetPath);
    if (result.outcome === 'created') {
      console.log('Codex: created .codex/config.toml with the feima-design MCP server registered');
    } else if (result.outcome === 'already-registered') {
      console.log(`Codex: ${result.configPath} already registers feima-design — nothing to do`);
    } else if (result.legacy) {
      console.log(
        `Codex: ${result.configPath} registers the server under its old name, open-design, and was left untouched (existing TOML files are never rewritten). Replace the [mcp_servers.open-design] table with this:\n\n${codexConfigSnippet()}`,
      );
    } else {
      console.log(
        `Codex: ${result.configPath} already exists and was left untouched (existing TOML files are never rewritten). Add this yourself:\n\n${codexConfigSnippet()}`,
      );
    }
  }

  console.log('\nDone.');
}

const program = new Command();
program
  .name('open-design-agent-kit')
  .description("Set up Feima Design's Claude Code and/or Codex integration in your project, and export or render Feima Design artifacts")
  .addHelpText('after', cliHelpEpilogue());

program
  .command('init [path]')
  .description('Write Feima Design skill files and MCP registration into the given project (default: current directory)')
  .option('--tools <list>', `Comma-separated tool ids (${ALL_TOOL_IDS.join(', ')}) or "all"; omit to be prompted interactively`)
  .action(async (targetPath: string = '.', options: { tools?: string }) => {
    try {
      await runInit(targetPath, options.tools);
    } catch (err) {
      const message = err instanceof InvalidToolsArgError || err instanceof Error ? err.message : String(err);
      console.error(`Error: ${message}`);
      process.exitCode = 1;
    }
  });

program
  .command('install <app>')
  .description('Install Feima Design into a desktop app outside any project. Only "chatgpt" for now: unpacks the ChatGPT desktop plugin into ~/.codex/plugins/feima-design and lists it in ~/.agents/plugins/marketplace.json (writes in your home folder)')
  .option('--from <file.zip>', 'Use this plugin zip instead of downloading the release that matches this CLI')
  .option('--check', 'Install nothing: check the installed plugin and say why its tools may be missing in ChatGPT (plugin folder, marketplace entry, Node.js, uploaded copies, WSL, server start)')
  .action(async (app: string, options: { from?: string; check?: boolean }) => {
    process.exitCode = await runInstallChatGpt(app, options);
  });

program
  .command('uninstall <app>')
  .description('Remove what `install` added. Only "chatgpt": deletes ~/.codex/plugins/feima-design and its entry in ~/.agents/plugins/marketplace.json, nothing else')
  .action(async (app: string) => {
    process.exitCode = await runUninstallChatGpt(app);
  });

program
  .command('export <entryPath>')
  .description('Export a registered Feima Design artifact to PNG/JPEG image(s), a deck to PPTX/PDF, a page to PDF (these need an installed Chrome, Edge, or Chromium), or package it as a self-contained HTML file or a deploy-ready site folder (no browser needed), under its exports/ folder')
  .option('--width <px>', 'Viewport width (give with --height); default: the source skill\'s size')
  .option('--height <px>', 'Viewport height (give with --width)')
  .option('--scale <n>', 'Device scale factor, 1-3 (default 2 for deck pdf/pptx, else 1)')
  .option('--format <png|jpeg|pdf|pptx|standalone|site|email|paste|mp4|webm|gif|mov|video-package|hyperframes|photo-order>', 'Output format (default png); pptx is for decks, pdf works for decks and pages, standalone is one self-contained .html, site is a deploy-ready folder, email is an inbox-ready HTML email, paste is HTML to paste into another editor (with --target). A photo book takes pdf (the default: print interior, plus the cover when the spine is known) or photo-order (its photos in book order, as a zip)')
  .option('--target <wechat|notion|newsletter|generic>', 'paste: where it will be pasted')
  .option('--base-url <https-url>', 'site, email, paste: where the files will be hosted, so image and link URLs become absolute')
  .option('--embed-assets', 'standalone: download the remote 3D assets the page declares (HDRIs, textures, models) and embed them, so it works offline and as a Claude artifact')
  .option('--max-resolution <1k|2k|4k>', 'With --embed-assets: the highest Poly Haven texture and HDRI resolution to fetch (default 1k)')
  .option('--quality <1-100>', 'JPEG quality (default 90)')
  .option('--selector <css>', 'Export each matching element as its own numbered image, e.g. "[data-od-card]" (with --format svg: each drawing as its own .svg)')
  .option('--part <id>', 'svg only: one drawing by its data-od-id')
  .option('--svg-profile <target>', 'svg only: web (default), office, figma, canva or print')
  .option('--max-bytes <n>', 'Per-file byte budget; over-budget images are re-encoded as JPEG until they fit')
  .option('--deck', 'Treat the artifact as a slide deck (auto-detected for decks registered as kind "deck")')
  .option('--slides <list>', 'Decks: comma-separated 1-based slide numbers to export, e.g. 1,3')
  .option('--editable', 'Decks with --format pptx: an editable PowerPoint (text boxes, shapes and pictures) written as <name>-editable.pptx, instead of one picture per slide')
  .option('--preset <format>', 'Canvas format id: screen (x-image, ig-square, ig-portrait, story, xhs-card, yt-thumbnail, yt-banner) fills in size, card selector and byte budget; print (a4, a3, a2, a1, a0, a5, a6, a7, letter, tabloid, poster-18x24, poster-24x36, postcard-4x6, business-card, business-card-us, and cards with rounded corners trading-card, tarot-card, mini-card) makes a print-ready PDF with bleed')
  .option('--bleed <mm>', 'Print PDFs: bleed in mm on every side (default: the format\'s)')
  .option('--crop-marks', 'Print PDFs: add crop marks in a slug around the page')
  .option('--dpi <150-600>', 'Print images (--format png or jpeg of a print format): resolution, default 300; written into the file')
  .option('--print-house <id>', 'Write each card face at a print house\'s exact upload size, e.g. boardgamesmaker')
  .option('--check', 'Run preflight checks only; write no files')
  .option('--data <file>', 'CSV, XLSX or JSON-array file: one output per row, filling [data-od-field] elements')
  .option('--sheet <name>', 'XLSX data: the sheet to read (default: the first)')
  .option('--name-field <column>', 'Data column that names each row\'s file')
  .option('--presets <list>', 'Fluid designs: several canvas shapes in one export, comma-separated, e.g. a3,ig-portrait,story')
  .option('--fps <n>', 'mp4/webm/gif: frames per second, 1-60 (default 30, 15 for gif)')
  .option('--duration <seconds>', 'mp4/webm/gif/mov: length, 0.5 to the film length cap (default: from the page)')
  .option('--scene <n|id>', 'mp4/webm/gif/mov: export one scene (a frame number from 1 or a frame\'s data-od-id)')
  .option('--range <start,end>', 'mp4/webm/gif/mov: export only these seconds of the film')
  .option('--max-film-seconds <n>', 'mp4/webm/gif/mov: film length cap, 1-300 (default: OPEN_DESIGN_MAX_FILM_SECONDS, else 300)')
  .option('--loop', 'gif: loop forever (the default)')
  .option('--no-loop', 'gif: play once')
  .option('--audio <file>', 'mp4/webm: an audio file laid under the whole film (a file you may use; never downloaded)')
  .option('--audio-volume <0-1>', 'mp4/webm: volume of --audio (default 1)')
  .option('--captions <file>', 'mp4/webm/gif/mov: SRT, WebVTT or JSON transcript captions, drawn in and written as a .vtt sidecar')
  .option('--no-burn-captions', 'mp4/webm/gif: write only the .vtt sidecar')
  .option('--caption-style <style>', 'Films: plain, boxed, lower-third, karaoke, pop or outline (karaoke and pop need word times)')
  .option('--caption-position <bottom|middle|top>', 'Films: where captions sit (default bottom)')
  .option('--caption-size <s|m|l>', 'Films: caption size (default m)')
  .option('--captions-by-language <lang=file,...>', 'Films: one video and .vtt per language, e.g. en=en.vtt,es=es.vtt')
  .option('--ffmpeg <path>', 'ffmpeg executable (default: OPEN_DESIGN_FFMPEG_PATH, then auto-detect)')
  .option('--transparent', 'png, mov, webm: capture without the page background (cut-outs, a logo sting over footage)')
  .option('--campaign-sheet', 'Fluid designs: also write campaign-sheet.png, every shape plus the other pieces in the collection')
  .option('--shape-sheet', 'Fluid designs: also write <name>-shapes.png showing the design at every shape (all formats unless --presets)')
  .option('--split', 'PDF data exports: one PDF per row instead of one multi-page PDF')
  .option('--badge', 'standalone/site: add the "Made with Feima Design" footer badge (default: on for site, off for standalone)')
  .option('--no-badge', 'standalone/site: leave the footer badge out')
  .option('--browser <path>', 'Browser executable (default: OPEN_DESIGN_BROWSER_PATH, then auto-detect)')
  .option('--workspace <dir>', 'Workspace root (default: nearest ancestor containing .open-design/)')
  .action(async (entryPath: string, options: ExportCliOptions) => {
    try {
      process.exitCode = await runExport(entryPath, options);
    } catch (err) {
      console.error(`Error: ${err instanceof Error ? err.message : String(err)}`);
      process.exitCode = 1;
    }
  });

program
  .command('reference <video>')
  .description('Measure a reference video file (.mp4, .mov, .m4v, .webm, .mkv; up to 200 MB and 180 s) with the installed ffmpeg: duration, size, fps, sound and shot cuts, with frames, a contact sheet and the soundtrack under .open-design/.references/<id>/. Files only; links are not downloaded')
  .option('--ffmpeg <path>', 'ffmpeg executable (default: OPEN_DESIGN_FFMPEG_PATH, then auto-detect)')
  .option('--json', 'Print facts.json instead of text')
  .option('--workspace <dir>', 'Workspace root (default: nearest ancestor containing .open-design/)')
  .action(async (video: string, options: ReferenceCliOptions) => {
    try {
      process.exitCode = await runReference(video, options);
    } catch (err) {
      console.error(`Error: ${err instanceof Error ? err.message : String(err)}`);
      process.exitCode = 1;
    }
  });

program
  .command('check <entryPath>')
  .description('Render a registered Feima Design artifact (needs an installed Chrome, Edge, or Chromium) and print its preflight findings: pages at desktop and mobile widths, card designs at their format size, decks slide by slide. Saves the run under .open-design/.checks/ (for the preview\'s Checks panel); writes screenshots elsewhere only with --screenshots')
  .option('--viewport <name:WxH>', 'Pages: a viewport to check instead of desktop 1440x900 and mobile 390x844; repeat for several', (value: string, previous: string[] = []) => [...previous, value])
  .option('--slides <list>', 'Decks: comma-separated 1-based slide numbers to check, e.g. 1,3')
  .option('--max-images <n>', 'Screenshots to write with --screenshots, 0-6 (default 3)')
  .option('--at <seconds>', 'Animations: also capture these moments, comma-separated, e.g. 0,1.5,3 (needs --screenshots to see them)')
  .option('--reference <id>', 'Animations: pair the design with a reference video measured by `reference` and report timing drift (needs --screenshots to see the pairs)')
  .option('--filmstrip', 'Animations: one image of up to 12 key frames at the beats (needs --screenshots to see it)')
  .option('--views <list|none>', '3D scenes exposing odScene handles: review views on the sheet, comma-separated from overview,closeup,low,wireframe (default all), or none')
  .option('--no-states', 'Pages: skip the hover and focus, tap-target, 320 px reflow and reduced-motion checks (a faster check)')
  .option('--screenshots <dir>', 'Write the screenshots (JPEG) to this directory')
  .option('--fail-on <error|warning>', 'Exit 1 when a finding at or above this severity exists (for CI)')
  .option('--json', 'Print the result as JSON (findings, saved run, screenshot files) instead of text; same as --format json')
  .option('--format <text|json|github>', 'Output: text (default), json, or github (one workflow annotation per finding, titled with its quality rule)')
  .option('--browser <path>', 'Browser executable (default: OPEN_DESIGN_BROWSER_PATH, then auto-detect)')
  .option('--workspace <dir>', 'Workspace root (default: nearest ancestor containing .open-design/)')
  .action(async (entryPath: string, options: CheckCliOptions) => {
    try {
      process.exitCode = await runCheck(entryPath, options);
    } catch (err) {
      console.error(`Error: ${err instanceof Error ? err.message : String(err)}`);
      process.exitCode = 1;
    }
  });

program
  .command('preview [entryPath]')
  .description('Show a registered Feima Design artifact in a live browser preview (reloads on change; click to comment), or the list of designs without an entry. Runs until Ctrl-C')
  .option('--no-open', 'Print the URL without opening a browser')
  .option('--port <n>', 'Port for the preview (default: a free one)')
  .option('--browser <path>', 'Browser executable (default: OPEN_DESIGN_BROWSER_PATH, then auto-detect)')
  .option('--workspace <dir>', 'Workspace root (default: nearest ancestor containing .open-design/)')
  .option('--root-redirect', "Redirect the port's bare / to the preview (for Claude Desktop's .claude/launch.json)")
  .option('--root-latest', "Redirect the port's bare / to the newest design (for Claude Desktop's Browser pane)")
  .action(async (entryPath: string | undefined, options: PreviewCliOptions) => {
    try {
      process.exitCode = await runPreview(entryPath, options);
    } catch (err) {
      console.error(`Error: ${err instanceof Error ? err.message : String(err)}`);
      process.exitCode = 1;
    }
  });

program
  .command('examples [query]')
  .description("List the designs you can start from: the bundled examples, and those shared in the Feima Design gallery's community once the gallery is open")
  .option('--community', 'Only the community designs')
  .action(async (query: string | undefined, options: { community?: boolean }) => {
    process.exitCode = await runExamples(query, options);
  });

program
  .command('remix <id>')
  .description('Copy an example or a community design (community:<name>) into the designs folder and register it. Community designs are downloaded from the gallery, checked, and keep their creator\'s credit')
  .option('--output-dir <dir>', 'Designs folder relative to the workspace (default: "Open Design" when it exists, else .open-design)')
  .option('--workspace <dir>', 'Workspace root (default: the current folder)')
  .action(async (id: string, options: PhotoCliOptions) => {
    process.exitCode = await runRemix(id, options);
  });

const photos = program.command('photos').description('Photo sets for albums: import photos and see them');
photos
  .command('import <set> <paths...>')
  .description('Import photos (files, folders in the workspace, or direct image links) into a numbered photo set under <designs folder>/photos/<set>/, with capture dates, duplicate groups, quality flags and contact sheets. Camera and location data is removed from every stored copy')
  .option('--title <text>', 'The set\'s title, e.g. "Japan, April 2026"')
  .option('--allow-place', 'Keep GPS positions in set.json for grouping by place (never in any output)')
  .option('--browser <path>', 'Browser executable for thumbnails, upright turns and quality readings (default: OPEN_DESIGN_BROWSER_PATH, then auto-detect)')
  .option('--output-dir <dir>', 'Designs folder relative to the workspace (default: "Open Design" when it exists, else .open-design)')
  .option('--workspace <dir>', 'Workspace root (default: the current folder)')
  .action(async (set: string, paths: string[], options: PhotoCliOptions & { title?: string; allowPlace?: boolean }) => {
    process.exitCode = await runPhotosImport(set, paths, options);
  });
photos
  .command('show [set]')
  .description('List the photo sets, or one set\'s photos with their numbers, dates, sizes, duplicate groups and flags')
  .option('--output-dir <dir>', 'Designs folder relative to the workspace (default: "Open Design" when it exists, else .open-design)')
  .option('--workspace <dir>', 'Workspace root (default: the current folder)')
  .action(async (set: string | undefined, options: PhotoCliOptions) => {
    process.exitCode = await runPhotosShow(set, options);
  });

program
  .command('photobook <planFile>')
  .description('Lay out a photo book from an album plan (album.json) and register it; then `check` and `export` it (pdf or photo-order)')
  .option('--entry <file.html>', 'Where the book goes (default beside the plan)')
  .option('--output-dir <dir>', 'Designs folder relative to the workspace, where the photo sets are (default: "Open Design" when it exists, else .open-design)')
  .option('--workspace <dir>', 'Workspace root (default: the current folder)')
  .action(async (planFile: string, options: PhotoCliOptions & { entry?: string }) => {
    process.exitCode = await runPhotoBookRender(planFile, options);
  });

const menu = program.command('menu').description('Restaurant menus: a printed menu, web menu and menu board from one menu.json');
menu
  .command('render <file>')
  .description('Render a menu from menu.json, or from a CSV, XLSX or JSON of items (a Square item library export works); then `check` and `export` it')
  .option('--outputs <list>', 'Comma-separated: print, web, board (default the menu\'s own, or print)')
  .option('--variants <list>', 'Variant ids to render as their own printed menus, or "all"')
  .option('--sheet <name>', 'XLSX only: the sheet to read')
  .option('--restaurant <name>', 'From a data file: the restaurant\'s name')
  .option('--currency <code>', 'From a data file: the currency, e.g. AUD (default USD)')
  .option('--entry <file.html>', 'Where the printed menu goes (default beside menu.json)')
  .option('--browser <path>', 'Chrome, Edge or Chromium to fit the menu with')
  .option('--output-dir <dir>', 'Designs folder relative to the workspace (default: "Open Design" when it exists, else .open-design)')
  .option('--workspace <dir>', 'Workspace root (default: the current folder)')
  .action(async (file: string, options: MenuCliOptions) => {
    process.exitCode = await runMenuRender(file, options);
  });
menu
  .command('sync <entry>')
  .description('Render every output of a menu again from its menu.json and check they agree; --from-source re-imports the data file first')
  .option('--url <link>', 'The web menu\'s published link, for the QR code')
  .option('--from-source', 'Import the data file again first (stops on suspicious changes)')
  .option('--force', 'Go ahead past a refresh guard or a changed link')
  .option('--browser <path>', 'Chrome, Edge or Chromium to fit the menu with')
  .option('--output-dir <dir>', 'Designs folder relative to the workspace (default: "Open Design" when it exists, else .open-design)')
  .option('--workspace <dir>', 'Workspace root (default: the current folder)')
  .action(async (entry: string, options: PhotoCliOptions & { url?: string; fromSource?: boolean; force?: boolean }) => {
    process.exitCode = await runMenuSync(entry, options);
  });

const font = program.command('font').description('Display fonts: SVG glyphs to an OTF, a WOFF2, font.css and a specimen');
font
  .command('build <folder>')
  .description('Build a font folder (font.json and glyphs/*.svg, one SVG per character), then check it; exits 1 on errors')
  .option('--install-to <dir>', 'A design system folder (DESIGN.md, tokens.css) to install the font into as --font-display')
  .option('--workspace <dir>', 'Workspace root (default: the current folder)')
  .action(async (folder: string, options: FontCliOptions) => {
    process.exitCode = await runFontBuild(folder, options);
  });

program
  .command('render-video <compositionDir>')
  .description('Render a HyperFrames composition to MP4 via `npx hyperframes render` (needs FFmpeg)')
  .requiredOption('--output <file.mp4>', 'Output MP4 path')
  .option('--quality <draft|standard|high>', 'HyperFrames render quality (default high)')
  .action(async (compositionDir: string, options: { output: string; quality?: string }) => {
    process.exitCode = await runRenderVideo(compositionDir, options);
  });

program.parseAsync(process.argv).catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
