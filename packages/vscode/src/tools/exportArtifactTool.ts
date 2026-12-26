import * as vscode from 'vscode';
import { creditLineNote, exportArtifact, exportCredit, exportMenu, formatExportMenuResult, isMenu, menuMetadata, readArtifact, exportPhotoBook, formatExportPhotoBookResult, isPhotoBook, exportCollectionPrototype, formatCollectionPrototypeResult, formatExportResult, resolvePrintHouse, type AssetResolution, type ContentIndex, type ExportFormat, type PasteTarget, type SvgProfileId } from '@feimacode/open-design-agent-kit-core';
import { getOutputDirectory, getWorkspaceRoot } from '../workspace/artifactWriter';

interface ExportArtifactInput {
  entryPath: string;
  collectionId?: string;
  format?: ExportFormat;
  quality?: number;
  width?: number;
  height?: number;
  scale?: number;
  selector?: string;
  part?: string;
  svgProfile?: SvgProfileId;
  maxBytes?: number;
  deck?: boolean;
  slides?: number[];
  editable?: boolean;
  badge?: boolean;
  baseUrl?: string;
  embedAssets?: boolean;
  maxResolution?: AssetResolution;
  preset?: string;
  bleed?: number;
  cropMarks?: boolean;
  dpi?: number;
  printHouse?: string;
  checkOnly?: boolean;
  data?: string;
  sheet?: string;
  nameField?: string;
  split?: boolean;
  presets?: string[];
  shapeSheet?: boolean;
  target?: PasteTarget;
  campaignSheet?: boolean;
  transparent?: boolean;
  fps?: number;
  duration?: number;
  loop?: boolean;
  audio?: string;
  audioVolume?: number;
  captions?: string;
  burnCaptions?: boolean;
  moment?: string;
  moments?: 'all';
}

export class ExportArtifactTool implements vscode.LanguageModelTool<ExportArtifactInput> {
  constructor(private readonly contentIndex: ContentIndex) {}

  async prepareInvocation(
    options: vscode.LanguageModelToolInvocationPrepareOptions<ExportArtifactInput>,
  ): Promise<vscode.PreparedToolInvocation> {
    const { entryPath, format, preset, presets, checkOnly, collectionId } = options.input;
    if (collectionId) return { invocationMessage: `Exporting ${collectionId} as a clickable prototype` };
    if (presets) return { invocationMessage: `${checkOnly ? 'Checking' : 'Exporting'} ${entryPath} at ${presets.join(', ')}` };
    if (checkOnly) return { invocationMessage: `Checking ${entryPath}${preset ? ` as ${preset}` : ''}` };
    return { invocationMessage: `Exporting ${entryPath} to ${preset ?? (format ?? 'png').toUpperCase()}` };
  }

  async invoke(
    options: vscode.LanguageModelToolInvocationOptions<ExportArtifactInput>,
    token: vscode.CancellationToken,
  ): Promise<vscode.LanguageModelToolResult> {
    // The credit a remixed community design needs (openspec add-remix-credit).
    const remixSource = (id: string) => this.contentIndex.getRemixSource(id);
    const creditNote = async () => {
      const credit = await exportCredit({ workspaceRoot: getWorkspaceRoot(), entryPath: options.input.entryPath, remixSource });
      return credit ? `\n${creditLineNote(credit)}` : '';
    };
    if (options.input.collectionId) {
      return new vscode.LanguageModelToolResult([new vscode.LanguageModelTextPart(formatCollectionPrototypeResult(await exportCollectionPrototype(getWorkspaceRoot(), getOutputDirectory(), options.input.collectionId, remixSource)))]);
    }
    const config = vscode.workspace.getConfiguration('openDesign');
    const browserPath = config.get<string>('export.browserPath', '') || undefined;
    const ffmpegPath = config.get<string>('export.ffmpegPath', '') || undefined;
    if (options.input.entryPath && (options.input.format === undefined || (options.input.format as string) === 'pdf') && (await isMenu(getWorkspaceRoot(), options.input.entryPath))) {
      const art = await readArtifact({ workspaceRoot: getWorkspaceRoot(), entryPath: options.input.entryPath }).catch(() => null);
      if (menuMetadata(art?.manifest)?.kind === 'print') {
        const menu = await exportMenu({ workspaceRoot: getWorkspaceRoot(), outputDir: getOutputDirectory(), entryPath: options.input.entryPath, cropMarks: options.input.cropMarks, browserPath });
        return new vscode.LanguageModelToolResult([new vscode.LanguageModelTextPart(formatExportMenuResult(menu) + (menu.ok ? await creditNote() : ''))]);
      }
    }
    if (options.input.entryPath && ((options.input.format as string | undefined) === 'photo-order' || (await isPhotoBook(getWorkspaceRoot(), options.input.entryPath)))) {
      const format = (options.input.format as string | undefined) ?? 'pdf';
      if (format !== 'pdf' && format !== 'photo-order') return new vscode.LanguageModelToolResult([new vscode.LanguageModelTextPart(`A photo book exports as format "pdf" or "photo-order", not "${format}".`)]);
      const book = await exportPhotoBook({ workspaceRoot: getWorkspaceRoot(), outputDir: getOutputDirectory(), entryPath: options.input.entryPath, format, cropMarks: options.input.cropMarks, browserPath, printHouse: (id) => this.contentIndex.getPrintHouse(id) });
      return new vscode.LanguageModelToolResult([new vscode.LanguageModelTextPart(formatExportPhotoBookResult(book) + (book.ok ? await creditNote() : ''))]);
    }
    const packaging = options.input.format === 'standalone' || options.input.format === 'site';
    const { printHouse: printHouseId, ...input } = options.input;
    delete input.collectionId;
    const house = printHouseId !== undefined ? await resolvePrintHouse(this.contentIndex, printHouseId) : undefined;
    if (house && !house.ok) return new vscode.LanguageModelToolResult([new vscode.LanguageModelTextPart(house.error)]);
    const result = await exportArtifact({
      ...input,
      printHouse: house?.printHouse,
      workspaceRoot: getWorkspaceRoot(),
      outputDir: getOutputDirectory(),
      browserPath,
      ...(['mp4', 'webm', 'gif', 'mov', 'video-package'].includes(options.input.format ?? '') ? { ffmpegPath, maxFilmSeconds: config.get<number>('export.maxFilmSeconds', 300), isCancelled: () => token.isCancellationRequested } : {}),
      badgeSetting: packaging ? config.get<boolean>('share.badge', true) : undefined,
      remixSource,
      lookupAspectHint: async (id) => (await this.contentIndex.getSkill(id))?.aspectHint,
    });
    if (token.isCancellationRequested) return new vscode.LanguageModelToolResult([new vscode.LanguageModelTextPart('Export cancelled.')]);
    return new vscode.LanguageModelToolResult([new vscode.LanguageModelTextPart(formatExportResult(result))]);
  }
}
