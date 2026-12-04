// Settings layers (openspec add-artifact-library), as Claude Code layers its own:
// user (~/.config/open-design/settings.json), library (the marker's settings,
// shared with everyone using the library), folder (`.open-design/config.json`
// at the workspace root, never shared) and managed (reserved for
// organisations). Each layer overrides the one before.
import * as path from 'node:path';
import { readJson } from './fsUtil';
import type { FoundLibrary } from './marker';

export interface KitSettings {
  /** The active design system. The folder file calls it activeDesignSystemId; the library calls it defaultDesignSystemId. */
  designSystemId?: string;
  keepVersions?: number;
  commitDesigns?: boolean;
}

export type SettingsLayer = 'user' | 'library' | 'folder' | 'managed';

export interface ResolvedSettings extends KitSettings {
  /** Which layer each value came from. */
  from: Partial<Record<keyof KitSettings, SettingsLayer>>;
}

export const USER_SETTINGS_FILE = 'settings.json';

function pick(raw: Record<string, unknown> | undefined): KitSettings {
  if (!raw) return {};
  const ds = raw.activeDesignSystemId ?? raw.defaultDesignSystemId ?? raw.designSystemId;
  return {
    designSystemId: typeof ds === 'string' && ds.trim() ? ds.trim() : undefined,
    keepVersions: typeof raw.keepVersions === 'number' && raw.keepVersions > 0 ? Math.floor(raw.keepVersions) : undefined,
    commitDesigns: typeof raw.commitDesigns === 'boolean' ? raw.commitDesigns : undefined,
  };
}

export function mergeSettings(layers: Array<[SettingsLayer, KitSettings]>): ResolvedSettings {
  const out: ResolvedSettings = { from: {} };
  for (const [layer, settings] of layers) {
    for (const key of Object.keys(settings) as Array<keyof KitSettings>) {
      const value = settings[key];
      if (value === undefined) continue;
      (out as unknown as Record<string, unknown>)[key] = value;
      out.from[key] = layer;
    }
  }
  return out;
}

export async function readSettingsLayers(input: { configDir?: string; library?: FoundLibrary; workspaceRoot?: string }): Promise<ResolvedSettings> {
  const user = input.configDir ? pick(await readJson<Record<string, unknown>>(path.join(input.configDir, USER_SETTINGS_FILE))) : {};
  const library = pick(input.library?.marker.settings as Record<string, unknown> | undefined);
  const folder = input.workspaceRoot ? pick(await readJson<Record<string, unknown>>(path.join(input.workspaceRoot, '.open-design', 'config.json'))) : {};
  return mergeSettings([
    ['user', user],
    ['library', library],
    ['folder', folder],
  ]);
}
