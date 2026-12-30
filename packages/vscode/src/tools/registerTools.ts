import * as vscode from 'vscode';
import type { ContentIndex } from '@feimacode/open-design-agent-kit-core';
import type { ILogService } from '../extension/log/logService';
import { ListSkillsTool } from './listSkillsTool';
import { ListDesignSystemsTool } from './listDesignSystemsTool';
import { RecommendDesignSystemsTool } from './recommendDesignSystemsTool';
import { ScanAppTool } from './scanAppTool';
import { PrepareBriefTool } from './prepareBriefTool';
import { RegisterArtifactTool } from './registerArtifactTool';
import { GetArtifactTool } from './getArtifactTool';
import { SetActiveDesignSystemTool } from './setActiveDesignSystemTool';
import { RemixExampleTool } from './remixExampleTool';
import { CreateCustomDesignSystemTool } from './createCustomDesignSystemTool';
import { AuditSiteTool } from './auditSiteTool';
import { BeforeAfterTool } from './beforeAfterTool';
import { ShowcaseTool } from './showcaseTool';
import { ImportClaudeArtifactTool } from './importClaudeArtifactTool';
import { ImportDesignFileTool } from './importDesignFileTool';
import { CreateBoardTool, ExportBoardTool, GetBoardTool, ImportBoardTool, ShareBoardTool, StopSharingBoardTool, UpdateBoardTool } from './boardTools';
import { ReferenceVideoTool } from './referenceVideoTool';
import { GetLibraryTool, ImportWorkTool, SaveProjectTool, SaveTargetTool } from './workLibraryTools';
import { EditPhotoBookTool, GetPhotoSetTool, ImportPhotosTool, RenderPhotoBookTool } from './photoTools';
import { EditMenuTool, RenderMenuTool, SyncMenuTool } from './menuTools';
import { BuildFontTool } from './buildFontTool';
import { ProofPrintTool } from './proofPrintTool';
import { ReviewImportTool } from './reviewImportTool';
import { FillTemplateTool, SaveTemplateTool } from './templateTools';
import { PrepareEditTool } from './prepareEditTool';
import { ExtractDesignSystemTool } from './extractDesignSystemTool';
import { ExportDesignSystemTool } from './exportDesignSystemTool';
import { GetIconsTool } from './getIconsTool';
import { PortToAppCodeTool } from './portToAppCodeTool';
import { PrepareComponentLibraryTool } from './prepareComponentLibraryTool';
import { ShareToCommunityTool } from './shareToCommunityTool';
import { PreviewForGalleryTool } from './previewForGalleryTool';
import { PublishCanvaTemplateTool } from './publishCanvaTemplateTool';
import { PublishToShopTool } from './publishToShopTool';
import { PullFigmaFrameTool } from './pullFigmaFrameTool';
import { CheckArtifactTool } from './checkArtifactTool';
import { ListIntegrationsTool } from './listIntegrationsTool';
import { ListPrintHousesTool } from './listPrintHousesTool';
import { Find3dAssetsTool } from './find3dAssetsTool';
import { PushFigmaTool } from './pushFigmaTool';
import { ExportArtifactTool } from './exportArtifactTool';
import { AdaptArtifactTool } from './adaptArtifactTool';
import { AddDiagramRuntimeTool } from './addDiagramRuntimeTool';
import { CreateQrCodeTool } from './createQrCodeTool';
import { ReadSourceTool } from './readSourceTool';
import { PublishArtifactTool } from './publishArtifactTool';
import { ChooseDirectionTool, CompareExplorationTool, PrepareExplorationTool } from './explorationTools';
import { LoggingTool } from './loggingTool';

export function registerTools(
  context: vscode.ExtensionContext,
  contentIndex: ContentIndex,
  log: ILogService,
  assetsRoot: string,
): void {
  const registrations: Array<[string, vscode.LanguageModelTool<any>]> = [
    ['list_feima_design_skills', new ListSkillsTool(contentIndex)],
    ['list_feima_design_design_systems', new ListDesignSystemsTool(contentIndex)],
    ['get_feima_design_icons', new GetIconsTool(contentIndex, assetsRoot)],
    ['recommend_feima_design_design_systems', new RecommendDesignSystemsTool(contentIndex)],
    ['scan_feima_design_app', new ScanAppTool(contentIndex)],
    ['read_feima_design_source', new ReadSourceTool()],
    ['prepare_feima_design_brief', new PrepareBriefTool(contentIndex)],
    ['prepare_feima_design_exploration', new PrepareExplorationTool(contentIndex)],
    ['compare_feima_design_exploration', new CompareExplorationTool(contentIndex)],
    ['choose_feima_design_direction', new ChooseDirectionTool(contentIndex)],
    ['register_feima_design_artifact', new RegisterArtifactTool()],
    ['get_feima_design_artifact', new GetArtifactTool(contentIndex)],
    ['set_active_design_system', new SetActiveDesignSystemTool(contentIndex)],
    ['remix_feima_design_example', new RemixExampleTool(contentIndex)],
    ['create_feima_design_design_system', new CreateCustomDesignSystemTool(contentIndex)],
    ['export_feima_design_design_system', new ExportDesignSystemTool(contentIndex)],
    ['extract_feima_design_design_system', new ExtractDesignSystemTool(contentIndex, context)],
    ['audit_feima_design_site', new AuditSiteTool()],
    ['compare_feima_design_before_after', new BeforeAfterTool()],
    ['showcase_feima_design', new ShowcaseTool()],
    ['import_feima_design_claude_artifact', new ImportClaudeArtifactTool()],
    ['import_feima_design_file', new ImportDesignFileTool()],
    ['create_feima_design_board', new CreateBoardTool()],
    ['get_feima_design_board', new GetBoardTool()],
    ['update_feima_design_board', new UpdateBoardTool()],
    ['import_feima_design_board', new ImportBoardTool()],
    ['export_feima_design_board', new ExportBoardTool()],
    ['share_feima_design_board', new ShareBoardTool()],
    ['stop_sharing_feima_design_board', new StopSharingBoardTool()],
    ['inspect_feima_design_reference_video', new ReferenceVideoTool()],
    ['save_feima_design_project', new SaveProjectTool(contentIndex)],
    ['save_feima_design_portfolio_target', new SaveTargetTool()],
    ['get_feima_design_portfolio', new GetLibraryTool()],
    ['import_feima_design_work', new ImportWorkTool(context)],
    ['import_feima_design_photos', new ImportPhotosTool()],
    ['get_feima_design_photo_set', new GetPhotoSetTool()],
    ['render_feima_design_photo_book', new RenderPhotoBookTool(contentIndex)],
    ['edit_feima_design_photo_book', new EditPhotoBookTool(contentIndex)],
    ['build_feima_design_font', new BuildFontTool()],
    ['render_feima_design_menu', new RenderMenuTool(contentIndex)],
    ['edit_feima_design_menu', new EditMenuTool(contentIndex)],
    ['sync_feima_design_menu', new SyncMenuTool(contentIndex)],
    ['proof_feima_design_print', new ProofPrintTool()],
    ['review_feima_design_import', new ReviewImportTool()],
    ['save_feima_design_template', new SaveTemplateTool()],
    ['fill_feima_design_template', new FillTemplateTool()],
    ['prepare_feima_design_edit', new PrepareEditTool(contentIndex)],
    ['port_feima_design_artifact_to_app', new PortToAppCodeTool(contentIndex)],
    ['prepare_feima_design_component_library', new PrepareComponentLibraryTool(contentIndex)],
    ['preview_feima_design_for_gallery', new PreviewForGalleryTool(contentIndex)],
    ['share_feima_design_artifact_to_community', new ShareToCommunityTool(contentIndex)],
    ['publish_feima_design_artifact_to_canva', new PublishCanvaTemplateTool()],
    ['publish_feima_design_artifact_to_shop', new PublishToShopTool()],
    ['pull_feima_design_figma_frame', new PullFigmaFrameTool(context)],
    ['push_feima_design_artifact_to_figma', new PushFigmaTool()],
    ['export_feima_design_artifact', new ExportArtifactTool(contentIndex)],
    ['check_feima_design_artifact', new CheckArtifactTool(contentIndex)],
    ['list_feima_design_integrations', new ListIntegrationsTool(contentIndex)],
    ['list_feima_design_print_houses', new ListPrintHousesTool(contentIndex)],
    ['find_feima_design_3d_assets', new Find3dAssetsTool()],
    ['adapt_feima_design_artifact', new AdaptArtifactTool()],
    ['create_feima_design_qr_code', new CreateQrCodeTool()],
    ['add_feima_design_diagram_runtime', new AddDiagramRuntimeTool()],
    ['publish_feima_design_artifact', new PublishArtifactTool(contentIndex)],
  ];

  for (const [name, tool] of registrations) {
    context.subscriptions.push(vscode.lm.registerTool(name, new LoggingTool(name, tool, log)));
    log.info(`Registered tool: ${name}`);
  }
}
