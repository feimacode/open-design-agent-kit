/// <reference lib="dom" />
// The preview MCP App page (openspec add-mcp-app-preview, add-mcp-app-pickers):
// shown inline in hosts that render MCP Apps (Claude Desktop Chat) for
// show_feima_design_artifact, the picker tools and show_feima_design_questions
// (add-mcp-app-ask-view). The structured result's `view` picks the renderer:
// an artifact, an exploration, the example gallery, the design-system tiles,
// a campaign sheet or questions. Every pick is a chat message naming the tool
// the agent should call, or the answers in a fixed form.
// The design renders in a nested, sandboxed frame from its standalone export
// with the preview bridge injected; Comment mode reuses the browser preview's
// comment controller over the MCP Apps transport. Exports and "Send to chat"
// post chat messages: the host refuses downloads. Bundled by the MCP
// server's build as mcp-app.js and inlined into the `ui://` resource.
import { localLinkTarget } from '../localLink';
import { App } from '@modelcontextprotocol/ext-apps';
import { createCommentController } from '../commentController';
import { steerCommentMessage } from '../../generation/steeringVerbs';
import { icon } from '../dom/icons';
import { escapeHtml, highlightBox, hostRectOf, selectionGuides } from '../overlays';
import { fitDeviceShell, mountDeviceShell } from '../deviceShell';
import { mountView } from '../views/mountView';
import { Presenter } from '../present/presenter';
import { availableViews, defaultView } from '../views/registry';
import { buildScene } from '../views/scenes';
import type { BoardReply } from '../board/protocol';
import { BRIDGE_TAG, isBridgeMessage, type BridgeRect, type ElementSnapshot, type FromBridge, type ToBridge, type Untagged } from '../protocol';
import {
  applyCommentsMessage,
  continueDesignMessage,
  ASK_MAX_TEXT_CHARS,
  ASK_YOU_PICK,
  askAnswersMessage,
  exportRequestMessage,
  FEEDBACK_CHIPS,
  feedbackChipMessage,
  parseAskSchema,
  fixCampaignPieceMessage,
  pickDirectionMessage,
  remixExampleMessage,
  saveTileMessage,
  SHOW_ARTIFACT_TOOL,
  useDesignSystemMessage,
  type AskAnswers,
  type AskSchema,
  type FeedbackChipId,
  type PreviewAppArtifactState,
  type PreviewAppCampaignState,
  type PreviewAppDesignSystemsState,
  type PreviewAppExample,
  type PreviewAppExamplesState,
  type PreviewAppExplorationState,
  type PreviewAppHome,
  type PreviewAppHomeRecent,
  type ShowTarget,
} from './protocol';
import { createMcpAppTransport, type MessageOptions } from './transport';

type Mode = 'view' | 'comment';

const EXPORT_LABELS: Record<string, string> = { png: 'PNG', pdf: 'PDF', standalone: 'HTML file', pptx: 'PowerPoint', 'photo-order': 'Photos in order' };
/** A photo book's PDF export makes the interior and the cover. */
const BOOK_EXPORT_LABELS: Record<string, string> = { ...EXPORT_LABELS, pdf: 'Print PDFs' };

const root = document.getElementById('root')!;
const app = new App({ name: 'Feima Design preview', version: '1.0.0' });
const transport = createMcpAppTransport(app);

const toastEl = document.createElement('div');
toastEl.className = 'od-toast';
toastEl.hidden = true;
toastEl.setAttribute('role', 'status');
document.body.appendChild(toastEl);
let toastTimer = 0;
function toast(text: string): void {
  toastEl.textContent = text;
  toastEl.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => {
    toastEl.hidden = true;
  }, 4000);
}

const errorText = (err: unknown): string => (err instanceof Error ? err.message : String(err));

function showMessage(text: string): void {
  root.innerHTML = `<div class="od-message">${escapeHtml(text)}</div>`;
}

// ── Host context: theme and display mode ──────────────────────────────────
function applyHostContext(): void {
  const ctx = app.getHostContext();
  const dark = ctx?.theme ? ctx.theme === 'dark' : window.matchMedia('(prefers-color-scheme: dark)').matches;
  document.body.classList.toggle('od-dark', dark);
  const mode = currentDisplayMode();
  document.body.classList.toggle('od-fullscreen', mode === 'fullscreen');
  const fullscreen = document.getElementById('od-fullscreen');
  if (fullscreen) {
    fullscreen.hidden = !canGoFullscreen();
    fullscreen.setAttribute('aria-pressed', String(mode === 'fullscreen'));
  }
}

// Display mode (openspec chatgpt-mcp-apps-compat): the MCP Apps spec's
// request-display-mode first; ChatGPT's window.openai.requestDisplayMode only
// when the host lists no display modes. Feature-detected, never by host name.
interface OpenAiDisplayExtras {
  displayMode?: string;
  requestDisplayMode?: (args: { mode: string }) => Promise<unknown>;
}
function openAiExtras(): OpenAiDisplayExtras | undefined {
  const openai = (window as unknown as { openai?: OpenAiDisplayExtras }).openai;
  return openai && typeof openai.requestDisplayMode === 'function' ? openai : undefined;
}
function specListsFullscreen(): boolean {
  return (app.getHostContext()?.availableDisplayModes ?? []).includes('fullscreen');
}
function canGoFullscreen(): boolean {
  return specListsFullscreen() || openAiExtras() !== undefined;
}
let requestedMode: string | undefined;
function currentDisplayMode(): string | undefined {
  return app.getHostContext()?.displayMode ?? openAiExtras()?.displayMode ?? requestedMode;
}
function requestDisplayMode(mode: 'inline' | 'fullscreen'): Promise<unknown> {
  if (specListsFullscreen()) return app.requestDisplayMode({ mode });
  const extras = openAiExtras();
  if (!extras?.requestDisplayMode) return Promise.reject(new Error('This app can\'t change the view.'));
  return extras.requestDisplayMode({ mode }).then((result) => {
    requestedMode = mode;
    applyHostContext();
    return result;
  });
}

function fullscreenButton(): string {
  return `<button id="od-fullscreen" class="od-btn" title="Fullscreen" aria-pressed="false" hidden>${icon('expand')}<span class="od-label">Fullscreen</span></button>`;
}

/** Shown when another view opened this one (a campaign tile opening its piece). */
function backButton(): string {
  return backStack.length ? `<button id="od-back" class="od-icon-btn" title="Back" aria-label="Back">${icon('arrowLeft')}</button>` : '';
}

function wireFullscreen(): void {
  document.getElementById('od-back')?.addEventListener('click', () => goBack());
  document.getElementById('od-fullscreen')?.addEventListener('click', () => {
    const next = currentDisplayMode() === 'fullscreen' ? 'inline' : 'fullscreen';
    requestDisplayMode(next).catch((err) => toast(`Couldn't change the view: ${errorText(err)}`));
  });
  applyHostContext();
}

/** The footer link to the public gallery (openspec link-public-gallery): only while it is live and where the host opens links. */
function galleryLink(url: string | undefined, compareUrl?: string): string {
  if (!transport.canOpenLinks() || (!url && !compareUrl)) return '';
  const compare = compareUrl ? `<a id="od-gallery-compare" class="od-btn" href="${escapeHtml(compareUrl)}">Compare in the gallery</a>` : '';
  const all = url ? `<a id="od-gallery" class="od-btn" href="${escapeHtml(url)}">See them all in the gallery</a>` : '';
  return `<div class="od-more">${compare}${all}</div>`;
}

function wireGalleryLink(url: string | undefined, compareUrl?: string): void {
  for (const [id, href] of [['od-gallery', url], ['od-gallery-compare', compareUrl]] as const) {
    document.getElementById(id)?.addEventListener('click', (e) => {
      e.preventDefault();
      if (href) transport.openLink(href).catch((err) => toast(`Couldn't open the gallery: ${errorText(err)}`));
    });
  }
}

// Labels name no host: the view runs in Claude, ChatGPT and other MCP Apps hosts. When the host
// refuses the message, the same text is copied for the person to paste (openspec add-comments-on-every-route).
// Opened from the sidebar (openspec add-sidebar-home-page), picks start a new chat where the host can.
let picksStartNewChat = false;

async function send(text: string, done: string, options?: MessageOptions): Promise<boolean> {
  const opts = options ?? (picksStartNewChat && transport.messageOptions().newChat ? { target: 'new' as const } : undefined);
  try {
    await transport.sendToChat(text, opts);
    toast(opts?.target === 'new' && !options ? 'Started a new chat.' : done);
    return true;
  } catch (err) {
    if (await copyForChat(text)) {
      toast('Copied. Paste it into the chat.');
      return true;
    }
    toast(`Couldn't send it to the chat: ${errorText(err)}`);
    return false;
  }
}

async function copyForChat(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const area = document.createElement('textarea');
    area.value = text;
    area.setAttribute('readonly', '');
    area.style.cssText = 'position:fixed;top:0;left:0;width:1px;height:1px;opacity:0';
    document.body.appendChild(area);
    area.select();
    let ok = false;
    try {
      ok = document.execCommand('copy');
    } catch {
      ok = false;
    }
    area.remove();
    return ok;
  }
}

// ── An artifact ───────────────────────────────────────────────────────────
function renderArtifact(state: PreviewAppArtifactState, reload: () => void): void {
  const { entryPath } = state;
  const labels = state.book ? BOOK_EXPORT_LABELS : EXPORT_LABELS;
  // Design views (openspec add-design-views): the design's kind frame by default, other frames and mockups on request.
  const facts = state.facts;
  const views = facts ? availableViews(facts) : [];
  let currentView = facts ? defaultView(facts) : 'plain';
  const exportButtons = state.exports
    .map((f) => `<button class="od-btn" data-export="${escapeHtml(f)}" title="Ask in the chat to export it as ${escapeHtml(labels[f] ?? f)}">${icon('export')}<span class="od-label">${escapeHtml(labels[f] ?? f)}</span></button>`)
    .join('');
  root.innerHTML = `
  <div class="od-toolbar" role="toolbar" aria-label="Preview">
    ${backButton()}
    <div class="od-segmented" role="radiogroup" aria-label="Mode"${state.html ? '' : ' hidden'}>
      <button data-mode="view" class="od-seg-btn active" role="radio" aria-checked="true" title="View">${icon('eye')}<span class="od-label">View</span></button>
      <button data-mode="comment" class="od-seg-btn" role="radio" aria-checked="false" tabindex="-1" title="Comment on elements">${icon('comment')}<span class="od-label">Comment</span></button>
    </div>
    <span class="od-title" title="${escapeHtml(entryPath)}">${escapeHtml(state.title)}</span>
    ${state.html && views.length > 1 ? `<select id="od-view" class="od-select" aria-label="View" title="How the design is shown. The design itself never changes.">${views.map((v) => `<option value="${escapeHtml(v.id)}"${v.id === currentView ? ' selected' : ''}>${escapeHtml(v.label)}</option>`).join('')}</select>` : ''}
    ${state.html && facts?.channel === 'deck' ? `<button id="od-present" class="od-btn" title="Present this deck">${icon('monitor')}<span class="od-label">Present</span></button>` : ''}
    <span class="od-toolbar-spacer"></span>
    <button id="od-apply" class="od-btn od-btn-primary" title="Send the open comments to the chat" hidden>${icon('send')}<span class="od-label">Send to chat</span><span id="od-apply-count" class="od-count"></span></button>
    ${exportButtons ? `<div class="od-export-group">${exportButtons}</div>` : ''}
    <button id="od-refresh" class="od-icon-btn" title="Reload the design" aria-label="Reload the design">${icon('refresh')}</button>
    ${fullscreenButton()}
  </div>
  <div class="od-stage">
    <div id="od-errors" class="od-errors" role="status" hidden>
      <div class="od-errors-text"><strong>This design has errors</strong><span id="od-errors-list"></span></div>
      <button id="od-errors-close" class="od-panel-close" aria-label="Dismiss">×</button>
    </div>
    ${
      state.html
        ? '<iframe id="od-preview" class="od-preview" title="Design" sandbox="allow-scripts allow-popups allow-forms"></iframe>'
        : `<div class="od-fallback"><p>${escapeHtml(state.fallback ?? '')}</p>${
            state.checkImages.length
              ? state.checkImages.map((img) => `<figure><img src="${img.src}" alt="${escapeHtml(img.label)}"><figcaption>${escapeHtml(img.label)}</figcaption></figure>`).join('')
              : '<p>No check screenshot yet. Ask in the chat for a check.</p>'
          }</div>`
    }
    <div id="od-pins" class="od-pins"></div>
  </div>
  <div class="od-feedback" role="group" aria-label="Quick replies">${FEEDBACK_CHIPS.map((c) => `<button class="od-chip" data-feedback="${c.id}">${escapeHtml(c.label)}</button>`).join('')}</div>
  <div id="od-panel" class="od-panel" hidden></div>`;

  wireFullscreen();
  document.getElementById('od-refresh')!.addEventListener('click', reload);
  root.querySelectorAll<HTMLButtonElement>('[data-feedback]').forEach((btn) =>
    btn.addEventListener('click', () => void send(feedbackChipMessage(entryPath, btn.dataset.feedback as FeedbackChipId), 'Sent to the chat.')),
  );
  root.querySelectorAll<HTMLButtonElement>('[data-export]').forEach((btn) =>
    btn.addEventListener('click', () => void send(exportRequestMessage(entryPath, btn.dataset.export!), 'Asked the chat to export it.')),
  );

  const applyBtn = document.getElementById('od-apply') as HTMLButtonElement;
  const applyCount = document.getElementById('od-apply-count')!;
  const iframe = document.getElementById('od-preview') as HTMLIFrameElement | null;
  const panel = document.getElementById('od-panel')!;
  const pinsLayer = document.getElementById('od-pins')!;
  let mode: Mode = 'view';

  const comments = createCommentController({
    panel,
    // Pins are only drawn when there is a frame to anchor them to.
    iframe: iframe ?? document.createElement('iframe'),
    host: 'mcp-app',
    pinDetails: true,
    bookData: async () => state.bookPicker,
    persist: (changed, deletedIds) => {
      transport.persist(entryPath, changed, deletedIds).catch((err) => toast(`Couldn't save the comment: ${errorText(err)}`));
    },
    // A verb button asks Claude for a steering edit on that part right away (openspec add-steering-edits).
    sendVerb: (comment) => {
      void send(steerCommentMessage(entryPath, comment), 'Sent to the chat.').then((sent) => {
        if (sent) comments.patch(comment.id, { status: 'sent' });
      });
    },
    closePanel: () => closePanel(),
    onListChanged: () => {
      updateApply();
      toBridge({ type: 'set-comments', comments: comments.forBridge() });
      renderOverlays();
    },
  });

  function updateApply(): void {
    const open = comments.open().length;
    applyBtn.hidden = mode !== 'comment' && open === 0;
    applyBtn.disabled = open === 0;
    applyCount.textContent = open ? String(open) : '';
  }

  applyBtn.addEventListener('click', async () => {
    const open = comments.open();
    if (open.length === 0) return;
    if (await send(applyCommentsMessage(entryPath, open, boardCanvasActive), 'Sent to the chat.')) comments.markOpenSent();
  });

  comments.setComments(state.comments);
  if (!iframe) return;

  let hoverRect: BridgeRect | null = null;
  let selection: ElementSnapshot | null = null;
  let selectionRect: BridgeRect | null = null;
  let pinRects: { commentId: string; rect: BridgeRect | null }[] = [];
  let bridgeReady = false;

  // The frame is sandboxed without same-origin, so its origin is opaque ("null"): address it by window, not origin.
  function toBridge(message: Untagged<ToBridge>): void {
    iframe?.contentWindow?.postMessage({ od: BRIDGE_TAG, ...message }, '*');
  }

  function closePanel(): void {
    panel.hidden = true;
    selection = null;
    selectionRect = null;
    toBridge({ type: 'clear-selection' });
    renderOverlays();
  }

  function renderOverlays(): void {
    pinsLayer.innerHTML = '';
    if (mode === 'view' || !iframe) return;
    if (hoverRect) pinsLayer.appendChild(highlightBox(hostRectOf(iframe, hoverRect), 'od-hover-box'));
    if (selection && selectionRect) {
      const rect = hostRectOf(iframe, selectionRect);
      selectionGuides(iframe, rect).forEach((line) => pinsLayer.appendChild(line));
      pinsLayer.appendChild(highlightBox(rect, 'od-select-box'));
    }
    comments.pins(pinRects).forEach((pin) => pinsLayer.appendChild(pin));
  }

  const modeButtons = Array.from(root.querySelectorAll<HTMLButtonElement>('.od-seg-btn[data-mode]'));
  function setMode(next: Mode): void {
    if (next === 'comment' && currentView.startsWith('mockup:')) {
      toast('Comments are off in mockups: pick a frame or Plain in the View menu to comment.');
      return;
    }
    if (next !== 'view' && !bridgeReady) {
      toast("Comment isn't available: the design's page didn't start the preview helper, usually because one of its scripts failed.");
      return;
    }
    mode = next;
    modeButtons.forEach((btn) => {
      const active = btn.dataset.mode === next;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-checked', String(active));
      btn.tabIndex = active ? 0 : -1;
    });
    panel.hidden = true;
    selection = null;
    selectionRect = null;
    hoverRect = null;
    pinRects = [];
    updateApply();
    toBridge({ type: 'set-mode', mode: next });
    toBridge({ type: 'set-comments', comments: comments.forBridge() });
    renderOverlays();
  }
  modeButtons.forEach((btn) => btn.addEventListener('click', () => setMode(btn.dataset.mode as Mode)));

  const errorsBanner = document.getElementById('od-errors')!;
  const errorsList = document.getElementById('od-errors-list')!;
  const previewErrors: string[] = [];
  document.getElementById('od-errors-close')!.addEventListener('click', () => {
    errorsBanner.hidden = true;
  });

  // Messages from the design are untrusted: only this frame's window, and only the bridge's shapes.
  window.addEventListener('message', (event) => {
    if (event.source !== iframe.contentWindow) return;
    if (typeof event.data?.odPreviewError === 'string') {
      const text = event.data.odPreviewError as string;
      if (!previewErrors.includes(text) && previewErrors.length < 20) {
        previewErrors.push(text);
        errorsBanner.hidden = false;
        errorsList.innerHTML = previewErrors
          .slice(0, 3)
          .map((e) => `<code>${escapeHtml(e)}</code>`)
          .join('');
      }
      return;
    }
    if (!isBridgeMessage(event.data)) return;
    const message = event.data as FromBridge;
    switch (message.type) {
      case 'present-info':
      case 'present-key':
        presenter?.bridge(message);
        break;
      case 'ready':
        bridgeReady = true;
        if (presenter?.active) {
          toBridge({ type: 'present', action: 'start', index: presenter.state.index });
          break;
        }
        // A board's canvas follows changes itself (openspec add-board-canvas): no reloads under it.
        boardCanvasActive = message.board === true;
        // The device the page declares gets the kit's frame around it (openspec add-platform-shells),
        // other designs their kind's frame (openspec add-design-views).
        deviceSpec = message.device;
        deviceTitle = message.title;
        applyView();
        // A phone or tablet frame fits the inline view and fullscreen (openspec improve-preview-stage).
        fitDeviceShell(iframe);
        toBridge({ type: 'set-mode', mode });
        toBridge({ type: 'set-comments', comments: comments.forBridge() });
        break;
      case 'select':
        if (mode === 'view') break;
        selection = message.element;
        selectionRect = message.element.rect;
        hoverRect = null;
        renderOverlays();
        comments.openInput(selection);
        break;
      case 'rects':
        hoverRect = message.hover;
        selectionRect = selection ? message.selection : null;
        pinRects = Array.isArray(message.pins) ? message.pins : [];
        renderOverlays();
        break;
      case 'board-request': {
        const requestId = String(message.requestId);
        const request = message.request;
        const answer = (reply: BoardReply) => toBridge({ type: 'board-reply', requestId, reply });
        if (request.kind === 'ask') {
          // The Ask box puts the words in the chat, where the agent answers them.
          const sel = Array.isArray(request.selected) && request.selected.length ? ` (selected on the board: ${request.selected.join(', ')})` : '';
          transport
            .sendToChat(`On the board ${entryPath}${sel}: ${request.text}`)
            .then(() => answer({ ok: true, version: 0, changed: false, message: 'Sent to the chat.' }))
            .catch(() => transport.boardRequest(entryPath, request).then(answer, (err) => answer({ ok: false, version: 0, errors: [errorText(err)] })));
          break;
        }
        transport.boardRequest(entryPath, request).then(answer, (err) => answer({ ok: false, version: 0, errors: [errorText(err)] }));
        break;
      }
      case 'open-local-link': {
        // A link to another screen of a flow (openspec add-linked-flows) opens it here; Back returns.
        const next = localLinkTarget(entryPath, String(message.href ?? ''));
        if (next) navigate({ view: 'artifact', entryPath: next, title: next });
        else toast('Links to other files open in the browser preview (open_feima_design_preview).');
        break;
      }
    }
  });
  let deviceSpec: Parameters<typeof mountDeviceShell>[2];
  let deviceTitle = '';
  function applyView(): void {
    if (!iframe) return;
    // mountView keeps a view that is already up, so the design isn't reloaded each time it says ready.
    const framed = !!facts && currentView !== 'plain' && currentView !== 'device';
    if (framed) {
      mountDeviceShell(document, iframe, undefined);
      const scene = currentView.startsWith('mockup:') ? buildScene(currentView, facts!) : undefined;
      mountView(document, iframe, { view: currentView, facts: facts!, ...(scene ? { scene } : {}) });
    } else {
      mountView(document, iframe, undefined);
      mountDeviceShell(document, iframe, currentView === 'plain' && facts ? undefined : deviceSpec, deviceTitle);
    }
    fitDeviceShell(iframe);
    renderOverlays();
  }
  // Presenting in place (openspec add-presenter-mode): fullscreen where the host allows it, notes in a drawer (N).
  let wentFullscreen = false;
  const presenter = iframe
    ? new Presenter({
        doc: document,
        iframe,
        title: state.title,
        rehearsed: state.rehearsed,
        send: (m) => toBridge(m),
        prepare: () => {
          if (mode !== 'view') setMode('view');
          mountView(document, iframe, undefined);
          mountDeviceShell(document, iframe, undefined);
          if (canGoFullscreen() && currentDisplayMode() !== 'fullscreen') {
            wentFullscreen = true;
            requestDisplayMode('fullscreen').catch(() => (wentFullscreen = false));
          }
        },
        restore: () => {
          applyView();
          if (wentFullscreen) requestDisplayMode('inline').catch(() => undefined);
          wentFullscreen = false;
        },
      })
    : undefined;
  document.getElementById('od-present')?.addEventListener('click', () => presenter?.start(0));
  document.getElementById('od-view')?.addEventListener('change', (event) => {
    currentView = (event.target as HTMLSelectElement).value;
    // Comments can't follow a design drawn in perspective.
    if (currentView.startsWith('mockup:') && mode === 'comment') setMode('view');
    applyView();
  });
  iframe.addEventListener('load', () => {
    toBridge({ type: 'hello' });
    renderOverlays();
  });
  window.addEventListener('resize', () => {
    fitDeviceShell(iframe);
    renderOverlays();
  });
  iframe.srcdoc = state.html!;
}

// ── An exploration ────────────────────────────────────────────────────────
function renderExploration(state: PreviewAppExplorationState, reload: () => void): void {
  root.innerHTML = `
  <div class="od-toolbar" role="toolbar" aria-label="Exploration">
    ${backButton()}
    <span class="od-title">${escapeHtml(state.title)}</span>
    <span class="od-toolbar-spacer"></span>
    <button id="od-refresh" class="od-icon-btn" title="Reload" aria-label="Reload">${icon('refresh')}</button>
    ${fullscreenButton()}
  </div>
  <div class="od-stage"><div class="od-directions">${state.directions
    .map(
      (d) => `<article class="od-direction${d.id === state.chosenDirectionId ? ' chosen' : ''}">
      <div class="od-direction-frame" data-direction="${escapeHtml(d.id)}">${
        d.html ? '' : d.image ? `<img src="${d.image}" alt="${escapeHtml(d.label)}">` : `<div class="od-message">${d.entryPath ? 'No preview yet.' : 'Not built yet.'}</div>`
      }</div>
      <div class="od-direction-body">
        <h2>${escapeHtml(d.label)}</h2>
        <p>${escapeHtml(d.summary)}</p>
        ${
          d.id === state.chosenDirectionId
            ? '<p>Chosen</p>'
            : `<div class="od-card-actions"><button class="od-btn od-btn-primary" data-pick="${escapeHtml(d.id)}">${icon('check')}<span class="od-label">Take this one</span></button>${
                state.styleTiles ? `<button class="od-btn" data-save-tile="${escapeHtml(d.id)}">${icon('palette')}<span class="od-label">Use as design system</span></button>` : ''
              }</div>`
        }
      </div>
    </article>`,
    )
    .join('')}</div></div>`;

  wireFullscreen();
  document.getElementById('od-refresh')!.addEventListener('click', reload);
  // View-only frames, scaled to the card's width: no bridge and no scripts' access to this page.
  for (const d of state.directions) {
    if (d.html) scaledFrame(root.querySelector<HTMLElement>(`[data-direction="${CSS.escape(d.id)}"]`)!, d.html, d.label);
  }
  root.querySelectorAll<HTMLButtonElement>('[data-pick]').forEach((btn) =>
    btn.addEventListener('click', () => {
      const direction = state.directions.find((d) => d.id === btn.dataset.pick);
      if (direction) void send(pickDirectionMessage(state.explorationId, direction), `Sent "${direction.label}" to the chat.`);
    }),
  );
  root.querySelectorAll<HTMLButtonElement>('[data-save-tile]').forEach((btn) =>
    btn.addEventListener('click', () => {
      const direction = state.directions.find((d) => d.id === btn.dataset.saveTile);
      if (direction) void send(saveTileMessage(state.explorationId, direction), `Asked the chat to save "${direction.label}" as a design system.`);
    }),
  );
}

/** A view-only frame holding `html` at a 1280px layout width, scaled to its holder. `sandbox` "" runs no scripts at all. */
function scaledFrame(holder: HTMLElement, html: string, title: string, sandbox = 'allow-scripts'): void {
  const frame = document.createElement('iframe');
  frame.title = title;
  frame.setAttribute('sandbox', sandbox);
  frame.srcdoc = html;
  holder.replaceChildren(frame, ...Array.from(holder.querySelectorAll('button')));
  const fit = (): void => {
    frame.style.transform = `scale(${holder.clientWidth / 1280})`;
  };
  fit();
  new ResizeObserver(fit).observe(holder);
}

/** Runs at most `limit` loads at once: one app-only call per visible card. */
function loadQueue(limit: number): (job: () => Promise<void>) => void {
  let running = 0;
  const waiting: Array<() => Promise<void>> = [];
  const next = (): void => {
    while (running < limit && waiting.length) {
      const job = waiting.shift()!;
      running++;
      void job().finally(() => {
        running--;
        next();
      });
    }
  };
  return (job) => {
    waiting.push(job);
    next();
  };
}

// ── The example gallery ───────────────────────────────────────────────────
/**
 * A large view of one page over the current view: the page at desktop width,
 * scaled to fit the width and scrollable, with one action (Remix this, Open).
 */
function openLightbox(
  title: string,
  load: () => Promise<{ html?: string; image?: string; fallback?: string }>,
  action?: { label: string; icon: Parameters<typeof icon>[0]; run: () => void },
): void {
  document.querySelector('.od-lightbox')?.remove();
  const box = document.createElement('div');
  box.className = 'od-lightbox';
  box.setAttribute('role', 'dialog');
  box.setAttribute('aria-label', title);
  box.innerHTML = `
    <div class="od-toolbar">
      <button class="od-icon-btn" data-close title="Close" aria-label="Close">${icon('arrowLeft')}</button>
      <span class="od-title">${escapeHtml(title)}</span>
      <span class="od-toolbar-spacer"></span>
      ${action ? `<button class="od-btn od-btn-primary" data-action>${icon(action.icon)}<span class="od-label">${escapeHtml(action.label)}</span></button>` : ''}
    </div>
    <div class="od-lightbox-stage"><div class="od-message">Loading the preview…</div></div>`;
  document.body.appendChild(box);
  const close = (): void => {
    box.remove();
    document.removeEventListener('keydown', onKey);
  };
  const onKey = (e: KeyboardEvent): void => {
    if (e.key === 'Escape') close();
  };
  document.addEventListener('keydown', onKey);
  box.querySelector('[data-close]')!.addEventListener('click', close);
  box.querySelector('[data-action]')?.addEventListener('click', () => {
    close();
    action!.run();
  });
  const stage = box.querySelector<HTMLElement>('.od-lightbox-stage')!;
  load()
    .then((preview) => {
      if (!preview.html && preview.image?.startsWith('data:image/')) {
        // A design too large to inline: its latest check screenshot, scrollable.
        const img = Object.assign(document.createElement('img'), { src: preview.image, alt: title, className: 'od-lightbox-image' });
        stage.classList.add('od-lightbox-scroll');
        stage.replaceChildren(img);
        return;
      }
      if (!preview.html) {
        stage.innerHTML = `<div class="od-message">${escapeHtml(preview.fallback ?? 'No preview.')}</div>`;
        return;
      }
      const frame = document.createElement('iframe');
      frame.title = title;
      frame.setAttribute('sandbox', 'allow-scripts');
      frame.srcdoc = preview.html;
      stage.replaceChildren(frame);
      // Desktop width scaled to the stage, as tall as the stage so the page scrolls inside.
      const fit = (): void => {
        const scale = Math.min(1, stage.clientWidth / 1280);
        frame.style.transform = `scale(${scale})`;
        frame.style.height = `${stage.clientHeight / scale}px`;
      };
      fit();
      new ResizeObserver(fit).observe(stage);
    })
    .catch((err) => {
      stage.innerHTML = `<div class="od-message">No preview: ${escapeHtml(errorText(err))}</div>`;
    });
}

function renderExamples(state: PreviewAppExamplesState, reload: () => void): void {
  if (target?.view !== 'examples') return;
  const current = target;
  const chips = ['', ...state.modes]
    .map((m) => {
      const active = (state.filters.mode ?? '') === m;
      return `<button class="od-chip${active ? ' active' : ''}" data-mode-filter="${escapeHtml(m)}" aria-pressed="${active}">${escapeHtml(m || 'All')}</button>`;
    })
    .join('');
  root.innerHTML = `
  <div class="od-toolbar" role="toolbar" aria-label="Examples">
    ${backButton()}
    <span class="od-title">${escapeHtml(state.title)}</span>
    <span class="od-toolbar-note">${state.total} example${state.total === 1 ? '' : 's'}</span>
    <span class="od-toolbar-spacer"></span>
    <button id="od-refresh" class="od-icon-btn" title="Reload" aria-label="Reload">${icon('refresh')}</button>
    ${fullscreenButton()}
  </div>
  <div class="od-stage od-scroll">
    ${state.modes.length > 1 ? `<div class="od-chips" role="group" aria-label="Filter by mode">${chips}</div>` : ''}
    ${state.examples.length ? '<div id="od-cards" class="od-cards"></div>' : '<div class="od-message">No remixable examples match. Ask in the chat for a broader search.</div>'}
    <div class="od-more"><button id="od-more" class="od-btn" hidden>Show more</button></div>
    ${galleryLink(state.galleryUrl)}
  </div>`;
  wireFullscreen();
  wireGalleryLink(state.galleryUrl);
  document.getElementById('od-refresh')!.addEventListener('click', reload);
  root.querySelectorAll<HTMLButtonElement>('[data-mode-filter]').forEach((btn) =>
    btn.addEventListener('click', () => {
      const next = { ...current };
      if (btn.dataset.modeFilter) next.mode = btn.dataset.modeFilter;
      else delete next.mode;
      target = next;
      void render();
    }),
  );

  const cards = document.getElementById('od-cards');
  const more = document.getElementById('od-more') as HTMLButtonElement;
  const enqueue = loadQueue(4);
  const observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        const holder = entry.target as HTMLElement;
        observer.unobserve(holder);
        enqueue(async () => {
          try {
            const preview = await transport.loadExamplePreview(holder.dataset.example!);
            if (preview.html) scaledFrame(holder, preview.html, holder.dataset.name ?? '');
            else holder.innerHTML = `<div class="od-message">${escapeHtml(preview.fallback ?? 'No preview.')}</div>`;
          } catch (err) {
            holder.innerHTML = `<div class="od-message">No preview: ${escapeHtml(errorText(err))}</div>`;
          }
        });
      }
    },
    { rootMargin: '200px' },
  );

  const addCards = (examples: PreviewAppExample[]): void => {
    if (!cards) return;
    for (const ex of examples) {
      const card = document.createElement('article');
      card.className = 'od-card';
      card.innerHTML = `
        <div class="od-card-frame" data-example="${escapeHtml(ex.id)}" data-name="${escapeHtml(ex.name)}"><div class="od-message">Loading the preview…</div>
          <button class="od-card-enlarge" data-enlarge="${escapeHtml(ex.id)}" title="View larger" aria-label="View ${escapeHtml(ex.name)} larger">${icon('expand')}</button></div>
        <div class="od-card-body">
          <h2>${escapeHtml(ex.name)}</h2>
          <span class="od-card-meta">${ex.by ? `<strong>Community</strong> by ${escapeHtml(ex.by)}` : escapeHtml(ex.mode)}</span>
          <p>${escapeHtml(ex.summary)}</p>
          <button class="od-btn od-btn-primary" data-remix="${escapeHtml(ex.id)}">${icon('layers')}<span class="od-label">Remix this</span></button>
        </div>`;
      cards.appendChild(card);
      const frame = card.querySelector<HTMLElement>('.od-card-frame')!;
      observer.observe(frame);
      const remix = (): void => void send(remixExampleMessage(ex), `Sent "${ex.name}" to the chat.`);
      card.querySelector('[data-remix]')!.addEventListener('click', remix);
      // A larger view of the example (Iven, 23 Dec 2026: the cards were too small to judge).
      const enlarge = (): void => openLightbox(ex.name, () => transport.loadExamplePreview(ex.id), { label: 'Remix this', icon: 'layers', run: remix });
      frame.addEventListener('click', enlarge);
    }
  };
  let cursor = state.nextCursor;
  more.hidden = !cursor;
  more.addEventListener('click', async () => {
    if (!cursor) return;
    more.disabled = true;
    try {
      const page = await transport.loadState(current, cursor);
      if (page.view !== 'examples') return;
      addCards(page.examples);
      cursor = page.nextCursor;
    } catch (err) {
      toast(`Couldn't load more: ${errorText(err)}`);
    } finally {
      more.disabled = false;
      more.hidden = !cursor;
    }
  });
  addCards(state.examples);
}

// ── The sidebar home page (openspec add-sidebar-home-page) ───────────────
/** Each starter's icon and colour on the home page. */
const STARTER_LOOK: Record<string, { icon: Parameters<typeof icon>[0]; color: string }> = {
  poster: { icon: 'image', color: 'var(--od-home-coral)' },
  social: { icon: 'phone', color: '#ec4899' },
  slides: { icon: 'monitor', color: '#f59e0b' },
  landing: { icon: 'grid', color: 'var(--od-home-sky)' },
  dashboard: { icon: 'sliders', color: '#22c55e' },
  logo: { icon: 'pencil', color: 'var(--od-home-violet)' },
};

const HOME_DATE = new Intl.DateTimeFormat(undefined, { day: 'numeric', month: 'short' });

/**
 * Reloads the home page's recent designs when the page comes back into view, and every 20 s while
 * it shows (Iven, 23 Dec 2026: a design made in a chat didn't appear on the open page).
 */
let homeRefreshArmed = false;
function armHomeRefresh(): void {
  if (homeRefreshArmed) return;
  homeRefreshArmed = true;
  const refresh = async (): Promise<void> => {
    const home = target;
    if (!home || home.view !== 'home' || document.hidden || document.querySelector('.od-lightbox')) return;
    const fresh = await transport.loadHomeRecent().catch(() => undefined);
    if (!fresh || target !== home) return;
    const recent = fresh.filter((r) => r && typeof r.title === 'string' && typeof r.path === 'string');
    if (JSON.stringify(recent) === JSON.stringify(home.recent ?? [])) return;
    const scroller = document.querySelector<HTMLElement>('.od-home');
    const top = scroller?.scrollTop ?? 0;
    const pageTop = window.scrollY;
    target = { ...home, recent };
    renderHome(target);
    document.querySelector<HTMLElement>('.od-home')?.scrollTo(0, top);
    window.scrollTo(0, pageTop);
  };
  document.addEventListener('visibilitychange', () => void refresh());
  window.addEventListener('focus', () => void refresh());
  window.setInterval(() => void refresh(), 20_000);
}

function renderHome(home: Extract<ShowTarget, { view: 'home' }>): void {
  armHomeRefresh();
  const { newChat, draft } = transport.messageOptions();
  const fromSidebar = home.entry === 'global';
  const starterNote = draft ? (fromSidebar ? 'Opens a draft in a new chat for you to finish.' : 'Puts a draft in this chat for you to finish.') : 'Copies a prompt for you to paste and finish.';
  const recent = home.recent ?? [];
  const featured = home.featured ?? [];
  // The chat each design was made in (Iven, 23 Dec 2026), where the host opens links.
  const canOpenChat = transport.canOpenLinks();
  const links = transport.canOpenLinks()
    ? `<div class="od-home-links">${home.galleryUrl ? `<a class="od-btn" data-link="${escapeHtml(home.galleryUrl)}" href="${escapeHtml(home.galleryUrl)}">${icon('grid')}<span class="od-label">Gallery</span></a>` : ''}
        <a class="od-btn" data-link="${escapeHtml(home.docsUrl)}" href="${escapeHtml(home.docsUrl)}">${icon('file')}<span class="od-label">How it works</span></a>
        <a class="od-btn" data-link="${escapeHtml(home.issuesUrl)}" href="${escapeHtml(home.issuesUrl)}">${icon('comment')}<span class="od-label">Tell us what's missing</span></a></div>`
    : '';
  root.innerHTML = `
  <div class="od-stage od-scroll od-home">
    <header class="od-home-hero">
      ${links}
      <p class="od-home-brand">Feima Design</p>
      <h1>What will you <span>design</span> today?</h1>
      <div class="od-chips od-home-starters" role="group" aria-label="Start a design">
        ${home.starters.map((st) => `<button class="od-chip" data-starter="${escapeHtml(st.id)}" style="--chip-color: ${STARTER_LOOK[st.id]?.color ?? 'var(--od-home-violet)'}">${icon(STARTER_LOOK[st.id]?.icon ?? 'pencil', 14)}${escapeHtml(st.label)}</button>`).join('')}
      </div>
      <p class="od-home-note">${escapeHtml(starterNote)}</p>
    </header>
    <section class="od-home-browse" aria-label="Browse">
      <button class="od-home-card" data-browse="examples" style="--card-color: var(--od-home-coral)"><span class="od-home-card-icon">${icon('layers', 24)}</span><span class="od-home-card-text"><strong>Remixable examples</strong><span>Posters, decks, pages and posts to start from.</span></span></button>
      <button class="od-home-card" data-browse="design-systems" style="--card-color: var(--od-home-violet)"><span class="od-home-card-icon">${icon('palette', 24)}</span><span class="od-home-card-text"><strong>Design systems</strong><span>Colours, fonts and spacing in one style.</span></span></button>
    </section>
    ${
      featured.length
        ? `<section class="od-home-featured" aria-label="Examples to remix"><div class="od-home-section-head"><h2>Start from an example</h2><button class="od-link-btn" data-browse="examples">See all</button></div><div class="od-cards">${featured
            .map(
              (ex) => `<article class="od-card">
              <div class="od-card-frame" data-featured="${escapeHtml(ex.id)}"><div class="od-message">Loading the preview…</div>
                <button class="od-card-enlarge" title="View larger" aria-label="View ${escapeHtml(ex.name)} larger">${icon('expand')}</button></div>
              <div class="od-card-body"><h2>${escapeHtml(ex.name)}</h2>
              <button class="od-btn od-btn-primary" data-remix="${escapeHtml(ex.id)}">${icon('layers')}<span class="od-label">Remix this</span></button></div></article>`,
            )
            .join('')}</div></section>`
        : ''
    }
    ${
      recent.length
        ? `<section class="od-home-recent" aria-label="Recent designs"><h2>Recent designs</h2><div class="od-home-recent-grid">${recent
            .map(
              (r, i) => `<article class="od-home-recent-card">
              <button class="od-home-thumb" data-open="${i}" title="Open ${escapeHtml(r.title)}" aria-label="Open ${escapeHtml(r.title)}"><div class="od-message">Loading…</div></button>
              <div class="od-home-recent-body"><span class="od-home-recent-title">${escapeHtml(r.title)}</span>
              <span class="od-card-meta">${escapeHtml([r.kind, r.updatedAt ? HOME_DATE.format(new Date(r.updatedAt)) : '', r.entryPath ? '' : r.library].filter(Boolean).join(' · '))}</span></div>
              <div class="od-home-recent-actions"><button class="od-btn" data-continue="${i}">Continue</button>${
                canOpenChat && r.chatUrl && /^codex:\/\/threads\/[A-Za-z0-9-]+$/.test(r.chatUrl)
                  ? `<a class="od-btn od-btn-quiet" data-link="${escapeHtml(r.chatUrl)}" href="${escapeHtml(r.chatUrl)}" title="Open the chat that made ${escapeHtml(r.title)}">${icon('comment')}<span class="od-label">Open chat</span></a>`
                  : ''
              }</div></article>`,
            )
            .join('')}</div></section>`
        : ''
    }
  </div>`;
  root.querySelectorAll<HTMLButtonElement>('[data-starter]').forEach((btn) =>
    btn.addEventListener('click', async () => {
      const starter = home.starters.find((st) => st.id === btn.dataset.starter);
      if (!starter) return;
      if (draft || newChat) {
        const options: MessageOptions = { target: fromSidebar && newChat ? 'new' : 'active', ...(draft ? { send: false } : {}) };
        await send(starter.prompt, draft ? (fromSidebar ? 'Opened a draft in a new chat.' : 'Added a draft to this chat.') : 'Started a new chat.', options);
      } else if (await copyForChat(starter.prompt)) toast('Copied. Paste it into a chat and fill in the brackets.');
      else toast("Couldn't copy the prompt.");
    }),
  );
  root.querySelectorAll<HTMLButtonElement>('[data-browse]').forEach((btn) =>
    btn.addEventListener('click', () =>
      navigate(btn.dataset.browse === 'examples' ? { view: 'examples', title: 'Examples to remix' } : { view: 'design-systems', title: 'Design systems' }),
    ),
  );
  const enqueue = loadQueue(2);
  // A few typical examples to remix (Iven, 23 Dec 2026), each with a larger view.
  for (const ex of featured) {
    const frame = root.querySelector<HTMLElement>(`[data-featured="${CSS.escape(ex.id)}"]`);
    const card = frame?.closest('.od-card');
    if (!frame || !card) continue;
    const remix = (): void => void send(remixExampleMessage(ex), `Sent "${ex.name}" to the chat.`);
    card.querySelector('[data-remix]')!.addEventListener('click', remix);
    frame.addEventListener('click', () => openLightbox(ex.name, () => transport.loadExamplePreview(ex.id), { label: 'Remix this', icon: 'layers', run: remix }));
    enqueue(async () => {
      try {
        const preview = await transport.loadExamplePreview(ex.id);
        if (preview.html) scaledFrame(frame, preview.html, ex.name);
        else frame.querySelector('.od-message')!.textContent = preview.fallback ?? 'No preview.';
      } catch {
        frame.querySelector('.od-message')!.textContent = 'No preview.';
      }
    });
  }
  // Thumbnails of the designs in this library (Iven, 23 Dec 2026), loaded two at a time;
  // a click opens the design here, with comments, and Back returns home.
  root.querySelectorAll<HTMLButtonElement>('[data-open]').forEach((btn) => {
    const design = recent[Number(btn.dataset.open)];
    if (!design) return;
    const continueIt = (): void => void send(continueDesignMessage(design), `Asked the chat to open "${design.title}".`);
    const load = (): Promise<{ html?: string; image?: string; fallback?: string }> => transport.loadDesignPreview(design.path);
    // A design in this folder's library opens here with comments; one in another library opens larger, view only.
    btn.addEventListener('click', () =>
      design.entryPath ? navigate({ view: 'artifact', entryPath: design.entryPath, title: design.title }) : openLightbox(design.title, load, { label: 'Continue', icon: 'send', run: continueIt }),
    );
    enqueue(async () => {
      try {
        const preview = await load();
        if (preview.html) scaledFrame(btn, preview.html, design.title);
        else if (preview.image?.startsWith('data:image/')) btn.replaceChildren(Object.assign(document.createElement('img'), { src: preview.image, alt: '', className: 'od-home-thumb-image' }));
        else btn.replaceChildren(Object.assign(document.createElement('div'), { className: 'od-message', textContent: preview.fallback ?? 'No preview' }));
      } catch {
        btn.replaceChildren(Object.assign(document.createElement('div'), { className: 'od-message', textContent: 'No preview' }));
      }
    });
  });
  root.querySelectorAll<HTMLButtonElement>('[data-continue]').forEach((btn) =>
    btn.addEventListener('click', () => {
      const design = recent[Number(btn.dataset.continue)];
      if (design) void send(continueDesignMessage(design), `Asked the chat to open "${design.title}".`);
    }),
  );
  root.querySelectorAll<HTMLAnchorElement>('[data-link]').forEach((a) =>
    a.addEventListener('click', (e) => {
      e.preventDefault();
      transport.openLink(a.dataset.link!).catch((err) => toast(`Couldn't open it: ${errorText(err)}`));
    }),
  );
}

// ── Design systems ────────────────────────────────────────────────────────
function renderDesignSystems(state: PreviewAppDesignSystemsState, reload: () => void): void {
  const tiles = state.systems
    .map(
      (s) => `<button class="od-ds-tile${s.active ? ' active' : ''}" data-ds="${escapeHtml(s.id)}" title="Open ${escapeHtml(s.name)}">
      <span class="od-swatches">${s.swatches.map((c) => `<span style="background:${escapeHtml(c)}"></span>`).join('')}</span>
      <span class="od-ds-name">${escapeHtml(s.name)}${s.active ? ' <span class="od-badge">Active</span>' : ''}</span>
      ${s.category ? `<span class="od-card-meta">${escapeHtml(s.category)}</span>` : ''}
      ${s.displayFont || s.bodyFont ? `<span class="od-ds-fonts">${escapeHtml([s.displayFont, s.bodyFont].filter((f, i, a) => f && a.indexOf(f) === i).join(' / '))}</span>` : ''}
    </button>`,
    )
    .join('');
  root.innerHTML = `
  <div class="od-toolbar" role="toolbar" aria-label="Design systems">
    ${backButton()}
    <span class="od-title">${escapeHtml(state.title)}</span>
    <span class="od-toolbar-note">${state.systems.length}</span>
    <span class="od-toolbar-spacer"></span>
    <button id="od-refresh" class="od-icon-btn" title="Reload" aria-label="Reload">${icon('refresh')}</button>
    ${fullscreenButton()}
  </div>
  <div class="od-stage">
    <div class="od-scroll">
      ${state.unknownIds?.length ? `<div class="od-message">Not found: ${escapeHtml(state.unknownIds.join(', '))}</div>` : ''}
      ${state.systems.length ? `<div class="od-ds-tiles">${tiles}</div>` : '<div class="od-message">No design systems match.</div>'}
      ${galleryLink(state.galleryUrl, state.compareUrl)}
    </div>
    <div id="od-ds-detail" class="od-ds-detail" hidden></div>
  </div>`;
  wireFullscreen();
  wireGalleryLink(state.galleryUrl, state.compareUrl);
  document.getElementById('od-refresh')!.addEventListener('click', reload);
  const detail = document.getElementById('od-ds-detail')!;
  root.querySelectorAll<HTMLButtonElement>('[data-ds]').forEach((btn) =>
    btn.addEventListener('click', async () => {
      const system = state.systems.find((s) => s.id === btn.dataset.ds);
      if (!system) return;
      detail.hidden = false;
      detail.innerHTML = `
        <div class="od-ds-detail-bar">
          <button class="od-icon-btn" data-close title="All design systems" aria-label="All design systems">${icon('arrowLeft')}</button>
          <span class="od-title">${escapeHtml(system.name)}</span>
          <span class="od-toolbar-spacer"></span>
          ${system.active ? '<span class="od-badge">Active</span>' : `<button class="od-btn od-btn-primary" data-use>${icon('check')}<span class="od-label">Use this design system</span></button>`}
        </div>
        <div class="od-ds-frame"><div class="od-message">Loading ${escapeHtml(system.name)}…</div></div>`;
      detail.querySelector('[data-close]')!.addEventListener('click', () => {
        detail.hidden = true;
        detail.innerHTML = '';
      });
      detail.querySelector('[data-use]')?.addEventListener('click', () => void send(useDesignSystemMessage(system), `Asked the chat to use ${system.name}.`));
      const holder = detail.querySelector<HTMLElement>('.od-ds-frame')!;
      try {
        const preview = await transport.loadDesignSystemPreview(system.id);
        // The Visualize page is script-free: an empty sandbox runs nothing.
        if (holder.isConnected) scaledFrame(holder, preview.html, system.name, '');
      } catch (err) {
        holder.innerHTML = `<div class="od-message">Couldn't load it: ${escapeHtml(errorText(err))}</div>`;
      }
    }),
  );
}

// ── A campaign sheet ──────────────────────────────────────────────────────
function renderCampaign(state: PreviewAppCampaignState, reload: () => void): void {
  const tiles = state.tiles
    .map(
      (t, i) => `<figure class="od-campaign-tile${t.errors.length ? ' bad' : ''}">
      <div class="od-campaign-image"${t.entryPath ? ` data-open="${i}" role="button" tabindex="0" title="Open ${escapeHtml(t.label)}"` : ''}>${
        t.image ? `<img src="${t.image}" alt="${escapeHtml(t.label)}">` : '<div class="od-message">No image</div>'
      }</div>
      <figcaption>
        <span class="od-tile-label"><span class="od-dot ${t.errors.length ? 'bad' : 'ok'}" aria-label="${t.errors.length ? `${t.errors.length} errors` : 'No errors'}"></span>${escapeHtml(t.label)}</span>
        <span class="od-card-meta">${escapeHtml(t.entryPath ?? t.shape ?? 'default size')}</span>
        ${t.errors.length ? `<ul class="od-tile-errors">${t.errors.map((e) => `<li><code>${escapeHtml(e.check)}</code> ${escapeHtml(e.message)}</li>`).join('')}</ul>` : ''}
        <div class="od-card-actions">
          ${t.entryPath ? `<button class="od-btn" data-open="${i}">${icon('eye')}<span class="od-label">Open</span></button>` : ''}
          <button class="od-btn${t.errors.length ? ' od-btn-primary' : ''}" data-fix="${i}">${icon('pencil')}<span class="od-label">Fix this piece</span></button>
        </div>
      </figcaption>
    </figure>`,
    )
    .join('');
  root.innerHTML = `
  <div class="od-toolbar" role="toolbar" aria-label="Campaign sheet">
    ${backButton()}
    <span class="od-title" title="${escapeHtml(state.entryPath)}">${escapeHtml(state.title)} — every piece</span>
    <span class="od-toolbar-spacer"></span>
    <button id="od-refresh" class="od-icon-btn" title="Reload" aria-label="Reload">${icon('refresh')}</button>
    ${fullscreenButton()}
  </div>
  <div class="od-stage od-scroll">
    ${state.message ? `<div class="od-message">${escapeHtml(state.message)}</div>` : ''}
    ${state.sheetImage ? `<img class="od-campaign-sheet" src="${state.sheetImage}" alt="Campaign sheet">` : ''}
    ${state.tiles.length ? `<div class="od-campaign-tiles">${tiles}</div>` : ''}
  </div>`;
  wireFullscreen();
  document.getElementById('od-refresh')!.addEventListener('click', reload);
  const open = (i: number): void => {
    const tile = state.tiles[i];
    if (tile?.entryPath) navigate({ view: 'artifact', entryPath: tile.entryPath, title: tile.label });
  };
  root.querySelectorAll<HTMLElement>('[data-open]').forEach((el) => {
    el.addEventListener('click', () => open(Number(el.dataset.open)));
    el.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') open(Number(el.dataset.open));
    });
  });
  root.querySelectorAll<HTMLButtonElement>('[data-fix]').forEach((btn) =>
    btn.addEventListener('click', () => {
      const tile = state.tiles[Number(btn.dataset.fix)];
      if (tile) void send(fixCampaignPieceMessage(state.entryPath, tile), `Asked the chat to fix ${tile.label}.`);
    }),
  );
}

// ── Questions ─────────────────────────────────────────────────────────────
type AskTarget = Extract<ShowTarget, { view: 'ask' }>;

function renderAsk(state: AskTarget): void {
  const schema: AskSchema = { title: state.title, questions: state.questions };
  const answers: AskAnswers = {};
  for (const q of schema.questions) if (q.default !== undefined) answers[q.id] = Array.isArray(q.default) ? [...q.default] : q.default;

  const option = (qid: string, id: string, label: string, imageRef?: string): string =>
    `<button type="button" class="od-ask-option${imageRef ? ' has-image' : ''}${id === ASK_YOU_PICK ? ' you-pick' : ''}" data-q="${escapeHtml(qid)}" data-option="${escapeHtml(id)}" aria-pressed="false">${
      imageRef ? `<span class="od-ask-image" data-image-ref="${escapeHtml(imageRef)}" data-name="${escapeHtml(label)}"></span>` : ''
    }<span class="od-ask-label">${escapeHtml(label)}</span></button>`;
  const questions = schema.questions
    .map((q) => {
      const input =
        q.kind === 'text'
          ? `<input class="od-ask-text" data-text="${escapeHtml(q.id)}" maxlength="${ASK_MAX_TEXT_CHARS}" aria-label="${escapeHtml(q.text)}" value="${escapeHtml(typeof q.default === 'string' ? q.default : '')}">`
          : `<div class="od-ask-options" role="group">${(q.options ?? []).map((o) => option(q.id, o.id, o.label, o.imageRef)).join('')}${option(q.id, ASK_YOU_PICK, 'You pick')}</div>`;
      return `<fieldset class="od-ask-question"><legend>${escapeHtml(q.text)}${q.kind === 'multi' ? ' <span class="od-card-meta">Pick any</span>' : ''}</legend>${input}</fieldset>`;
    })
    .join('');
  root.innerHTML = `
  <div class="od-toolbar" role="toolbar" aria-label="Questions">
    <span class="od-title">${escapeHtml(state.title)}</span>
    <span class="od-toolbar-spacer"></span>
    ${fullscreenButton()}
  </div>
  <div class="od-stage od-scroll">
    <div class="od-ask">
      ${questions}
      <div class="od-ask-footer">
        <button type="button" id="od-ask-send" class="od-btn od-btn-primary">${icon('send')}<span class="od-label">Send</span></button>
        <span id="od-ask-status" class="od-toolbar-note" role="status"></span>
      </div>
      <div id="od-ask-copy" class="od-ask-copy" hidden>
        <p>The chat didn't take the message. Copy your answers and paste them in the chat:</p>
        <textarea readonly rows="3"></textarea>
        <button type="button" class="od-btn" data-copy>${icon('clipboard')}<span class="od-label">Copy answers</span></button>
      </div>
    </div>
  </div>`;
  wireFullscreen();

  // Not a <form>: hosts sandbox the page without allow-forms, which blocks submit.
  const form = root.querySelector<HTMLElement>('.od-ask')!;
  const sendBtn = document.getElementById('od-ask-send') as HTMLButtonElement;
  const status = document.getElementById('od-ask-status')!;
  const copyBox = document.getElementById('od-ask-copy')!;
  const copyText = copyBox.querySelector('textarea')!;

  const picked = (qid: string): string[] => {
    const a = answers[qid];
    return a === undefined ? [] : Array.isArray(a) ? a : [a];
  };
  function sync(): void {
    root.querySelectorAll<HTMLButtonElement>('[data-option]').forEach((btn) => {
      const on = picked(btn.dataset.q!).includes(btn.dataset.option!);
      btn.classList.toggle('active', on);
      btn.setAttribute('aria-pressed', String(on));
    });
    sendBtn.disabled = !schema.questions.some((q) => picked(q.id).some((v) => v.trim()));
  }
  root.querySelectorAll<HTMLButtonElement>('[data-option]').forEach((btn) =>
    btn.addEventListener('click', () => {
      const q = schema.questions.find((x) => x.id === btn.dataset.q);
      const id = btn.dataset.option!;
      if (!q) return;
      const current = picked(q.id);
      if (q.kind === 'multi') {
        // "You pick" stands alone: it replaces the other picks, and a pick replaces it.
        const next = current.includes(id) ? current.filter((v) => v !== id) : id === ASK_YOU_PICK ? [id] : [...current.filter((v) => v !== ASK_YOU_PICK), id];
        if (next.length) answers[q.id] = next;
        else delete answers[q.id];
      } else if (current.includes(id)) delete answers[q.id];
      else answers[q.id] = id;
      sync();
    }),
  );
  root.querySelectorAll<HTMLInputElement>('[data-text]').forEach((input) => {
    const update = (): void => {
      if (input.value.trim()) answers[input.dataset.text!] = input.value;
      else delete answers[input.dataset.text!];
      sync();
    };
    input.addEventListener('input', update);
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') sendBtn.click();
    });
    update();
  });
  copyBox.querySelector('[data-copy]')!.addEventListener('click', async () => {
    copyText.select();
    try {
      await navigator.clipboard.writeText(copyText.value);
      toast('Copied. Paste it in the chat.');
    } catch {
      // The host may block the clipboard: the text is selected for a manual copy.
      toast('Press Ctrl+C or ⌘C to copy the selected answers.');
    }
  });
  sendBtn.addEventListener('click', async () => {
    if (sendBtn.disabled) return;
    const message = askAnswersMessage(schema, answers);
    sendBtn.disabled = true;
    if (await send(message, 'Sent your answers to the chat.')) {
      form.classList.add('sent');
      form.querySelectorAll<HTMLButtonElement | HTMLInputElement>('button, input').forEach((el) => (el.disabled = true));
      status.textContent = 'Sent.';
      copyBox.hidden = true;
    } else {
      sendBtn.disabled = false;
      copyText.value = message;
      copyBox.hidden = false;
    }
  });
  sync();

  // Option pictures come through the app-only state tool, a few at a time.
  const enqueue = loadQueue(3);
  root.querySelectorAll<HTMLElement>('[data-image-ref]').forEach((holder) =>
    enqueue(async () => {
      try {
        const picture = await transport.loadAskImage(holder.dataset.imageRef!);
        if (picture.swatches?.length) holder.innerHTML = `<span class="od-swatches">${picture.swatches.map((c) => `<span style="background:${escapeHtml(c)}"></span>`).join('')}</span>`;
        else if (picture.image) holder.innerHTML = `<img src="${picture.image}" alt="">`;
        else if (picture.html) scaledFrame(holder, picture.html, holder.dataset.name ?? '');
        else holder.classList.add('empty');
      } catch {
        holder.classList.add('empty');
      }
    }),
  );
}

// ── Start ─────────────────────────────────────────────────────────────────
let target: ShowTarget | undefined;
/** Views this one was opened from, newest last. */
const backStack: ShowTarget[] = [];

function navigate(next: ShowTarget): void {
  if (target) backStack.push(target);
  target = next;
  void render();
}

function goBack(): void {
  const previous = backStack.pop();
  if (!previous) return;
  target = previous;
  void render();
}

// ── Following edits (openspec inline-preview-in-place) ────────────────────
// The design, exploration or campaign sheet on screen reloads when its
// revision changes: checked every 3 s while visible, every 10 s after 2
// minutes without a change, never while the user is commenting.
const POLL_FAST_MS = 3000;
/** Set while a board canvas is on screen; it follows changes itself. */
let boardCanvasActive = false;
const POLL_SLOW_MS = 10000;
const POLL_IDLE_MS = 120000;
let pollToken = 0;
let lastActivity = Date.now();
document.addEventListener('click', () => {
  lastActivity = Date.now();
});

/** Commenting: a comment panel is open or Comment mode is on. A reload then would throw the user's work away. */
function userIsCommenting(): boolean {
  const panel = document.getElementById('od-panel');
  return (!!panel && !panel.hidden) || !!document.querySelector('[data-mode="comment"].active');
}

function followEdits(shown: ShowTarget): void {
  const token = ++pollToken;
  if (shown.view !== 'artifact' && shown.view !== 'exploration' && shown.view !== 'campaign') return;
  let revision: string | undefined;
  const changedAt = Date.now();
  const tick = async (): Promise<void> => {
    if (token !== pollToken) return;
    const idle = Date.now() - Math.max(changedAt, lastActivity) > POLL_IDLE_MS;
    if (document.visibilityState === 'visible') {
      let next: string;
      try {
        next = await transport.loadRevision(shown);
      } catch {
        // The server may have gone (a restarted chat); the reload button still works.
        return;
      }
      if (token !== pollToken) return;
      if (revision === undefined) revision = next;
      else if (next !== revision && boardCanvasActive) {
        revision = next;
      } else if (next !== revision && !userIsCommenting()) {
        // render() starts a fresh check against the new revision.
        await render();
        toast('Updated to the latest version.');
        return;
      }
    }
    window.setTimeout(() => void tick(), idle ? POLL_SLOW_MS : POLL_FAST_MS);
  };
  void tick();
}

async function render(): Promise<void> {
  if (!target) return;
  followEdits(target);
  // The questions arrive whole in the show tool's result: nothing to load.
  document.body.classList.toggle('od-ask-view', target.view === 'ask');
  if (target.view === 'ask') return renderAsk(target);
  if (target.view === 'home') return renderHome(target);
  const reload = (): void => void render();
  try {
    const state = await transport.loadState(target);
    switch (state.view) {
      case 'artifact':
        return renderArtifact(state, reload);
      case 'exploration':
        return renderExploration(state, reload);
      case 'examples':
        return renderExamples(state, reload);
      case 'design-systems':
        return renderDesignSystems(state, reload);
      case 'campaign':
        return renderCampaign(state, reload);
    }
  } catch (err) {
    showMessage(`Couldn't load it: ${errorText(err)}`);
  }
}

const str = (v: unknown): string | undefined => (typeof v === 'string' && v ? v : undefined);

function targetFrom(value: unknown): ShowTarget | undefined {
  const v = (value ?? {}) as Record<string, unknown>;
  const title = str(v.title);
  switch (v.view) {
    case 'artifact':
      return str(v.entryPath) ? { view: 'artifact', entryPath: v.entryPath as string, title: title ?? (v.entryPath as string) } : undefined;
    case 'exploration':
      return str(v.explorationId) ? { view: 'exploration', explorationId: v.explorationId as string, title: title ?? (v.explorationId as string) } : undefined;
    case 'campaign':
      return str(v.entryPath) ? { view: 'campaign', entryPath: v.entryPath as string, title: title ?? (v.entryPath as string) } : undefined;
    case 'examples': {
      const t: ShowTarget = { view: 'examples', title: title ?? 'Examples' };
      for (const key of ['query', 'mode', 'surface'] as const) if (str(v[key])) t[key] = v[key] as string;
      return t;
    }
    case 'ask': {
      // Checked again here: the page draws only what the schema allows.
      const parsed = parseAskSchema({ questions: v.questions, ...(title ? { title } : {}) });
      return parsed.ok ? { view: 'ask', title: parsed.schema.title ?? 'A few quick questions', questions: parsed.schema.questions } : undefined;
    }
    case 'home': {
      // The home data arrives whole in the tool result, like questions.
      if (!Array.isArray(v.starters) || typeof v.docsUrl !== 'string' || typeof v.issuesUrl !== 'string') return undefined;
      return {
        view: 'home',
        title: title ?? 'Feima Design',
        entry: v.entry === 'thread' ? 'thread' : 'global',
        starters: (v.starters as PreviewAppHome['starters']).filter((x) => x && typeof x.id === 'string' && typeof x.label === 'string' && typeof x.prompt === 'string'),
        recent: Array.isArray(v.recent) ? (v.recent as PreviewAppHomeRecent[]).filter((r) => r && typeof r.title === 'string' && typeof r.path === 'string') : undefined,
        featured: Array.isArray(v.featured) ? (v.featured as PreviewAppExample[]).filter((x) => x && typeof x.id === 'string' && typeof x.name === 'string') : undefined,
        galleryUrl: str(v.galleryUrl),
        docsUrl: v.docsUrl,
        issuesUrl: v.issuesUrl,
      };
    }
    case 'design-systems': {
      const t: ShowTarget = { view: 'design-systems', title: title ?? 'Design systems' };
      if (str(v.query)) t.query = v.query as string;
      if (str(v.category)) t.category = v.category as string;
      if (Array.isArray(v.ids)) t.ids = v.ids.filter((id): id is string => typeof id === 'string');
      return t;
    }
  }
  return undefined;
}

showMessage('Loading…');
app.ontoolinput = (params) => {
  // Shown before the result arrives; the result's target is the one the server checked.
  const args = params.arguments ?? {};
  if (typeof args.project === 'string') transport.setProject(args.project);
  if (!target && typeof args.entryPath === 'string') {
    target = args.campaign === true ? { view: 'campaign', entryPath: args.entryPath, title: args.entryPath } : { view: 'artifact', entryPath: args.entryPath, title: args.entryPath };
  } else if (!target && typeof args.explorationId === 'string') target = { view: 'exploration', explorationId: args.explorationId, title: args.explorationId };
};
app.ontoolresult = (result) => {
  const project = (result.structuredContent as { project?: unknown } | undefined)?.project;
  if (typeof project === 'string') transport.setProject(project);
  const next = targetFrom(result.structuredContent);
  if (!next) {
    const text = (result.content ?? []).find((c) => c.type === 'text');
    showMessage(text && 'text' in text ? String(text.text) : `${SHOW_ARTIFACT_TOOL} returned nothing to show.`);
    return;
  }
  backStack.length = 0;
  picksStartNewChat = next.view === 'home' && next.entry === 'global';
  target = next;
  void render();
};
app.onhostcontextchanged = () => applyHostContext();
app.onteardown = async () => ({});
app.connect().then(applyHostContext, (err) => showMessage(`Couldn't connect to the host: ${errorText(err)}`));

