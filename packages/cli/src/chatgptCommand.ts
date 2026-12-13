import { promises as fs } from 'node:fs';
import * as path from 'node:path';
import { chatGptPaths, downloadPluginZip, installChatGptPlugin, isDevBuild, malformedMarketplaceHelp, pluginZipUrl, uninstallChatGptPlugin, type ChatGptPaths } from './chatgptSetup';
import { formatCheckItems, runChatGptChecks, startInstalledServer, type ServerStartResult } from './chatgptCheck';
import { cliVersion } from './packageVersion';

function unknownApp(app: string): number {
  console.error(`Error: unknown app "${app}". Supported: chatgpt.`);
  return 1;
}

export interface InstallChatGptOptions {
  from?: string;
  /** Check the install and say why the tools may be missing; writes nothing. */
  check?: boolean;
}

/** `install chatgpt --check`: one line per item, exit 1 when any item fails. */
export async function runCheckChatGpt(app: string, paths: ChatGptPaths = chatGptPaths()): Promise<number> {
  if (app !== 'chatgpt') return unknownApp(app);
  try {
    console.log('Checking Feima Design for ChatGPT desktop (this changes nothing)...\n');
    const items = await runChatGptChecks(paths);
    console.log(formatCheckItems(items));
    return items.some((i) => i.status === 'fail') ? 1 : 0;
  } catch (err) {
    console.error(`Error: ${err instanceof Error ? err.message : String(err)}`);
    return 1;
  }
}

export async function runInstallChatGpt(
  app: string,
  options: InstallChatGptOptions,
  paths: ChatGptPaths = chatGptPaths(),
  startServer: (paths: ChatGptPaths) => Promise<ServerStartResult> = (p) => startInstalledServer(p),
): Promise<number> {
  if (app !== 'chatgpt') return unknownApp(app);
  if (options.check) return runCheckChatGpt(app, paths);
  try {
    let zip: Uint8Array;
    if (options.from) {
      zip = new Uint8Array(await fs.readFile(path.resolve(options.from)));
      console.log(`Using ${path.resolve(options.from)}`);
    } else {
      console.log(`Downloading ${pluginZipUrl(cliVersion())}`);
      if (isDevBuild(cliVersion())) console.log('This is a dev build: it installs the newest dev build, which can be newer than this CLI.');
      zip = await downloadPluginZip(cliVersion());
    }
    const result = await installChatGptPlugin(zip, paths, { nodePath: process.execPath });
    console.log(`The plugin starts its server with ${process.execPath}`);
    const what =
      result.outcome === 'unchanged'
        ? `Feima Design ${result.version} was already installed; nothing changed in`
        : result.outcome === 'upgraded'
          ? `Upgraded Feima Design ${result.previousVersion} to ${result.version} in`
          : `Installed Feima Design ${result.version} in`;
    console.log(`${what} ${paths.pluginDir}`);
    if (result.marketplace === 'malformed') {
      console.log(malformedMarketplaceHelp(paths));
    } else {
      console.log(`${result.marketplace === 'unchanged' ? 'Kept' : result.marketplace === 'created' ? 'Created' : 'Updated'} ${paths.marketplace}`);
    }
    console.log('Starting the server the way ChatGPT desktop does...');
    const started = await startServer(paths);
    if (!started.ok) {
      console.error(`Error: the plugin is installed, but its server didn't start: ${started.error}`);
      console.error('ChatGPT would show no Feima Design tools. Run `install chatgpt --check` for the likely cause and its fix. The installed files are kept.');
      return 1;
    }
    console.log(`The server started and lists ${started.tools} tools.`);
    console.log(
      '\nNext: quit and reopen the ChatGPT desktop app, open Plugins, and turn on Feima Design under Personal. Then, in Work or Codex, ask for a design ("make a poster for our Saturday jazz night"). Designs are saved in Documents/Open Design. If you later move or remove this Node.js, run this command again.',
    );
    return 0;
  } catch (err) {
    console.error(`Error: ${err instanceof Error ? err.message : String(err)}`);
    return 1;
  }
}

export async function runUninstallChatGpt(app: string, paths: ChatGptPaths = chatGptPaths()): Promise<number> {
  if (app !== 'chatgpt') return unknownApp(app);
  try {
    const result = await uninstallChatGptPlugin(paths);
    console.log(result.folder === 'removed' ? `Removed ${paths.pluginDir}` : `${paths.pluginDir} wasn't there`);
    if (result.marketplace === 'malformed') console.log(`${paths.marketplace} isn't valid JSON, so it was left unchanged; remove the "feima-design" entry yourself.`);
    else console.log(result.marketplace === 'removed' ? `Removed the feima-design entry from ${paths.marketplace}` : `No feima-design entry in ${paths.marketplace}`);
    console.log('Restart the ChatGPT desktop app to finish. Your designs in Documents/Open Design are kept.');
    return 0;
  } catch (err) {
    console.error(`Error: ${err instanceof Error ? err.message : String(err)}`);
    return 1;
  }
}
