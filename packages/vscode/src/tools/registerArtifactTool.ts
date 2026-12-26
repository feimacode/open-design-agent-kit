import { promises as fs } from 'node:fs';
import * as path from 'node:path';
import * as vscode from 'vscode';
import { getOutputDirectory, getWorkspaceRoot, registerArtifact } from '../workspace/artifactWriter';
import {
  prepareSvgDesign,
  SVG_ROLES,
  svgRoleOf,
  carryLineage,
  creditedMetadata,
  critiqueSummary,
  exportsForKind,
  getFormat,
  posterRegistrationMetadata,
  prepareCritiqueRecord,
  unknownFormatError,
  formatSourceRegistration,
  prepareSourceRegistration,
  recordDesignHistory,
  refreshExplorationCompare,
  resolveArtifactComments,
  validateRegisteredBrief,
  withBriefMetadata,
  registeredFlow,
  withFlowMetadata,
  validatePortfolioInput,
  portfolioKindForSkill,
  withPortfolioMetadata,
  withCritique,
  validateMoments,
  withMomentsMetadata,
  withProductMetadata,
  validateProductInput,
  momentsRegisterNote,
  readArtifact,
} from '@feimacode/open-design-agent-kit-core';
import { COMPARE_PAGE_NOTE } from './explorationTools';

interface RegisterArtifactInput {
  entryPath: string;
  kind: string;
  title: string;
  supportingFiles?: string[];
  sourceSkillId?: string;
  designSystemId?: string;
  collectionId?: string;
  collectionName?: string;
  screenIndex?: number;
  screenRole?: string;
  flow?: unknown;
  explorationId?: string;
  directionId?: string;
  sources?: string[];
  format?: string;
  resolvedCommentIds?: string[];
  brief?: unknown;
  critique?: unknown;
  portfolio?: unknown;
  moments?: unknown;
  product?: unknown;
  svgRole?: string;
  basedOn?: string;
  dropCredit?: boolean;
}

/** metadata.svg.role on an SVG design (openspec add-logo-and-icon-designs). */
function withSvgRoleMetadata<T>(metadata: T, role: string | undefined): T {
  if (!role) return metadata;
  const m = (metadata ?? {}) as Record<string, unknown>;
  const svg = m.svg && typeof m.svg === 'object' ? (m.svg as Record<string, unknown>) : {};
  return { ...m, svg: { ...svg, role } } as T;
}

const KIND_TO_RENDERER: Record<string, string> = {
  html: 'html',
  deck: 'deck-html',
  'react-component': 'react-component',
  'markdown-document': 'markdown',
  svg: 'svg',
  diagram: 'diagram',
  'code-snippet': 'code',
  'mini-app': 'mini-app',
  'design-system': 'design-system',
};

export class RegisterArtifactTool implements vscode.LanguageModelTool<RegisterArtifactInput> {
  async prepareInvocation(
    options: vscode.LanguageModelToolInvocationPrepareOptions<RegisterArtifactInput>,
  ): Promise<vscode.PreparedToolInvocation> {
    return {
      invocationMessage: `Registering Feima Design artifact at ${options.input.entryPath}`,
    };
  }

  async invoke(
    options: vscode.LanguageModelToolInvocationOptions<RegisterArtifactInput>,
  ): Promise<vscode.LanguageModelToolResult> {
    const { entryPath, kind, title, supportingFiles, sourceSkillId, designSystemId, collectionId, collectionName, screenIndex, screenRole, flow, explorationId, directionId, sources, format, resolvedCommentIds, brief, critique, portfolio, moments, product, svgRole } =
      options.input;

    if (format !== undefined && !getFormat(format)) {
      return new vscode.LanguageModelToolResult([new vscode.LanguageModelTextPart(unknownFormatError(format))]);
    }

    const registered = registeredFlow(flow, collectionId, screenRole);
    if (!registered.ok) return new vscode.LanguageModelToolResult([new vscode.LanguageModelTextPart(registered.error)]);
    const registeredBrief = validateRegisteredBrief(brief);
    if (!registeredBrief.ok) return new vscode.LanguageModelToolResult([new vscode.LanguageModelTextPart(registeredBrief.error)]);
    const registeredMoments = moments === undefined ? undefined : validateMoments(moments, { tasks: registered.record?.plan.tasks });
    if (registeredMoments && !registeredMoments.ok) return new vscode.LanguageModelToolResult([new vscode.LanguageModelTextPart(`Failed to register artifact: ${registeredMoments.error}`)]);
    const portfolioRecord = portfolio === undefined ? undefined : validatePortfolioInput(portfolio, portfolioKindForSkill(sourceSkillId ?? (kind === 'deck' ? 'deck' : undefined)));
    if (portfolioRecord && !portfolioRecord.ok) return new vscode.LanguageModelToolResult([new vscode.LanguageModelTextPart(`Failed to register artifact: ${portfolioRecord.error}`)]);
    const productRecord = product === undefined ? undefined : validateProductInput(product);
    if (productRecord && !productRecord.ok) return new vscode.LanguageModelToolResult([new vscode.LanguageModelTextPart(`Failed to register artifact: ${productRecord.error}`)]);

    const renderer = KIND_TO_RENDERER[kind];
    const exportsList = exportsForKind(kind);
    if (!renderer || !exportsList) {
      return new vscode.LanguageModelToolResult([
        new vscode.LanguageModelTextPart(`Unsupported kind "${kind}". Allowed: ${Object.keys(KIND_TO_RENDERER).join(', ')}`),
      ]);
    }

    // SVG designs (openspec add-logo-and-icon-designs): an .svg entry is kind svg, cleaned and given part ids on registration.
    const svgEntry = /\.svg$/i.test(entryPath);
    if (svgEntry && kind !== 'svg') return new vscode.LanguageModelToolResult([new vscode.LanguageModelTextPart(`Failed to register artifact: an .svg entry registers with kind "svg" (got "${kind}").`)]);
    if (svgRole !== undefined && !(SVG_ROLES as readonly string[]).includes(svgRole)) return new vscode.LanguageModelToolResult([new vscode.LanguageModelTextPart(`Failed to register artifact: svgRole must be one of ${SVG_ROLES.join(', ')}.`)]);
    let svgNote = '';
    if (svgEntry) {
      try {
        const abs = path.join(getWorkspaceRoot(), entryPath);
        const prepared = prepareSvgDesign(await fs.readFile(abs, 'utf8'));
        if (prepared.changed) await fs.writeFile(abs, prepared.svg, 'utf8');
        svgNote = [prepared.removed.length ? `Removed from the SVG for safety: ${prepared.removed.join(', ')}.` : '', prepared.named.length ? `Parts you can point at (data-od-id): ${prepared.named.slice(0, 12).join(', ')}.` : '', ...prepared.notes].filter(Boolean).join(' ');
      } catch (err) {
        return new vscode.LanguageModelToolResult([new vscode.LanguageModelTextPart(`Failed to register artifact: ${entryPath} ${err instanceof Error ? err.message : String(err)}.`)]);
      }
    }

    try {
      // Checked before anything is written, so a rejected critique leaves the manifest as it was.
      const critiqueRecord = critique === undefined ? undefined : await prepareCritiqueRecord(getWorkspaceRoot(), getOutputDirectory(), entryPath, critique);
      if (critiqueRecord && !critiqueRecord.ok) {
        return new vscode.LanguageModelToolResult([new vscode.LanguageModelTextPart(`Failed to register artifact: ${critiqueRecord.error}`)]);
      }
      const sourceRegistration = sources?.length
        ? await prepareSourceRegistration({ workspaceRoot: getWorkspaceRoot(), outputDir: getOutputDirectory(), entryPath, sourcePaths: sources })
        : undefined;
      const previousManifest = (await readArtifact({ workspaceRoot: getWorkspaceRoot(), entryPath }).catch(() => null))?.manifest;
      const credited = await creditedMetadata(getWorkspaceRoot(), options.input.basedOn);
      if (!credited.ok) return new vscode.LanguageModelToolResult([new vscode.LanguageModelTextPart(`Failed to register artifact: ${credited.error}`)]);
      const metadata = withProductMetadata(
        withMomentsMetadata(
          withPortfolioMetadata(
            withFlowMetadata(withBriefMetadata(carryLineage(await posterRegistrationMetadata(getWorkspaceRoot(), entryPath, format), credited.metadata), registeredBrief.brief), registered.record),
            portfolioRecord?.ok ? portfolioRecord.value : undefined,
          ),
          registeredMoments?.ok ? registeredMoments.moments : undefined,
          previousManifest,
        ),
        productRecord?.ok ? productRecord.value : undefined,
        previousManifest?.metadata,
      );
      const manifest = await registerArtifact({
        entryPath,
        dropCredit: options.input.dropCredit === true,
        artifactManifest: {
          kind,
          renderer,
          exports: exportsList,
          title,
          supportingFiles,
          sourceSkillId,
          designSystemId,
          collectionId,
          collectionName,
          screenIndex,
          screenRole,
          explorationId,
          directionId,
          sources: sourceRegistration?.sources.length ? sourceRegistration.sources : undefined,
          metadata: withSvgRoleMetadata(critiqueRecord?.ok ? withCritique(metadata, critiqueRecord.record) : metadata, svgEntry ? (svgRole ?? svgRoleOf(previousManifest?.metadata)) : undefined),
        },
      });
      await recordDesignHistory(getWorkspaceRoot(), { entryPath, title, skillId: sourceSkillId, designSystemId, collectionId, explorationId, directionId });
      const sourceNote = (sourceRegistration ? `\n\n${formatSourceRegistration(sourceRegistration)}` : '') + (svgNote ? `\n\n${svgNote}` : '');

      const isHtml = /\.(html|svg)$/i.test(entryPath);
      if (isHtml) {
        const uri = vscode.Uri.file(path.join(getWorkspaceRoot(), entryPath));
        vscode.commands.executeCommand('openDesign.openArtifactPreview', uri).then(undefined, () => {
          // Non-fatal: registration already succeeded even if the preview couldn't be opened.
        });
      }

      // The model otherwise has a natural, unwanted next instinct: "show the
      // result" by opening the raw file itself (e.g. VS Code's Simple
      // Browser on a `file://` URL) — which VS Code blocks as an untrusted
      // local file and surfaces a confusing "Forbidden" page to the user.
      // Stating the preview already opened, right at this response, heads
      // that off at the one moment it would otherwise be decided.
      const openNote = isHtml
        ? '\n\nIts preview has already been opened automatically in the Feima Design Artifact Preview editor. Do not also open the file yourself (e.g. in Simple Browser or any other browser view, or via a file:// URL) — that is not how previews are shown in this extension and will be blocked.'
        : '';

      let commentsNote = '';
      if (resolvedCommentIds?.length) {
        const { resolved, unknown } = await resolveArtifactComments(getWorkspaceRoot(), entryPath, resolvedCommentIds);
        commentsNote = `\n\nMarked ${resolved.length} comment(s) resolved.${unknown.length ? ` No comment with id ${unknown.join(', ')}.` : ''}`;
      }

      const flowNote = registered.note ? `\n\n${registered.note}` : '';
      const critiqueNote = critiqueRecord?.ok ? `\n\nRecorded the critique (${critiqueSummary(critiqueRecord.record)}) as metadata.critique.` : '';

      let explorationNote = '';
      if (explorationId) {
        const compare = await refreshExplorationCompare(getWorkspaceRoot(), getOutputDirectory(), explorationId);
        explorationNote = compare.ok
          ? `\n\nExploration comparison page updated: ${compare.comparePath} (${compare.registered.length} of ${compare.plan.directions.length} directions registered${compare.missing.length > 0 ? `; still missing: ${compare.missing.join(', ')}` : '; all registered, so call compare_feima_design_exploration next'}).${COMPARE_PAGE_NOTE}`
          : `\n\nWarning: ${compare.warning}`;
      }

      return new vscode.LanguageModelToolResult([
        new vscode.LanguageModelTextPart(
          `Artifact registered at ${entryPath}.artifact.json\n\n${JSON.stringify(manifest, null, 2)}${openNote}${flowNote}${momentsRegisterNote(manifest)}${commentsNote}${critiqueNote}${explorationNote}${sourceNote}`,
        ),
      ]);
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      return new vscode.LanguageModelToolResult([new vscode.LanguageModelTextPart(`Failed to register artifact: ${message}`)]);
    }
  }
}
