/// <reference lib="dom" />
// The probe page: records how it was opened (sidebar, thread tab or a model
// call), what the host offers, and whether the page can call the server and
// send prompts into a thread. Saves its report through probe_report and shows
// it with a Copy button.
import { App } from '@modelcontextprotocol/ext-apps';

const $ = (id: string) => document.getElementById(id) as HTMLElement;
const report: Record<string, unknown> = { startedAt: new Date().toISOString(), userAgent: navigator.userAgent, events: [] as string[] };
const events = report.events as string[];
const note = (text: string) => {
  events.push(`${new Date().toISOString().slice(11, 19)} ${text}`);
  $('log').textContent = events.join('\n');
};

const app = new App({ name: 'Feima Probe', version: '0.1.0' });
app.ontoolinput = (p) => {
  report.toolInput = p;
  note(`tool input: ${JSON.stringify(p)}`);
};
app.ontoolresult = (p) => {
  report.toolResult = (p as { structuredContent?: unknown }).structuredContent ?? null;
  note(`tool result: ${JSON.stringify(report.toolResult)}`);
  const by = (report.toolResult as { openedBy?: string } | null)?.openedBy;
  if (by) $('how').textContent = { probe_home: 'the sidebar (global entrypoint)', probe_tray: 'a thread tab (thread entrypoint)', probe_show_home: 'a model tool call' }[by] ?? by;
};

async function save(): Promise<void> {
  try {
    const r = await app.callServerTool({ name: 'probe_report', arguments: { report } });
    note(((r.content?.[0] as { text?: string } | undefined)?.text) ?? 'saved');
  } catch (err) {
    note(`save failed: ${String(err)}`);
  }
}

async function attempt(label: string, fn: () => Promise<unknown>): Promise<void> {
  try {
    const r = await fn();
    report[label] = { ok: true, result: r ?? null };
    note(`${label}: ok ${JSON.stringify(r ?? null).slice(0, 200)}`);
  } catch (err) {
    report[label] = { ok: false, error: String(err) };
    note(`${label}: FAILED ${String(err)}`);
  }
  await save();
}

const prompt = (text: string, meta?: Record<string, unknown>) =>
  app.sendMessage({ role: 'user', content: [{ type: 'text', text }], ...(meta ? { _meta: { 'openai/message': meta } } : {}) } as never);

$('send-active').onclick = () => attempt('messageActive', () => prompt('Feima Probe: say "sidebar message received" and nothing else.'));
$('send-new').onclick = () => attempt('messageNew', () => prompt('Feima Probe: say "new chat message received" and nothing else.', { target: 'new' }));
$('draft-new').onclick = () => attempt('draftNew', () => prompt('Feima Probe draft: design a poster for a jazz night', { target: 'new', send: false }));
$('context').onclick = () => attempt('updateModelContext', () => app.updateModelContext({ content: [{ type: 'text', text: 'Feima Probe page is open.' }] }));
$('link').onclick = () => attempt('openLink', () => app.openLink({ url: 'https://feimacode.github.io/open-design-agent-kit/' }));
$('copy').onclick = () => {
  const text = JSON.stringify(report, null, 2);
  const ta = document.createElement('textarea');
  ta.value = text;
  document.body.appendChild(ta);
  ta.select();
  let ok = false;
  try {
    ok = document.execCommand('copy');
  } catch {
    ok = false;
  }
  ta.remove();
  if (!ok) void navigator.clipboard?.writeText(text).catch(() => undefined);
  $('copy').textContent = ok ? 'Copied' : 'Copy tried (select the log below if it failed)';
};

async function run(): Promise<void> {
  note('connecting');
  try {
    await app.connect();
    report.connected = true;
  } catch (err) {
    report.connected = false;
    report.connectError = String(err);
  }
  report.hostVersion = app.getHostVersion();
  report.hostCapabilities = app.getHostCapabilities();
  report.hostContext = app.getHostContext();
  const ctx = report.hostContext as { displayMode?: string; availableDisplayModes?: unknown; containerDimensions?: unknown } | undefined;
  note(`host ${JSON.stringify(report.hostVersion)}; display ${ctx?.displayMode ?? '?'} of ${JSON.stringify(ctx?.availableDisplayModes ?? null)}`);
  note(`host capabilities: ${JSON.stringify(report.hostCapabilities)}`);
  try {
    const r = await app.callServerTool({ name: 'probe_recent', arguments: {} });
    const designs = (r.structuredContent as { designs?: string[] } | undefined)?.designs ?? [];
    report.callServerTool = { ok: true, designs };
    $('recent').textContent = designs.join(' · ');
    note('callServerTool: ok');
  } catch (err) {
    report.callServerTool = { ok: false, error: String(err) };
    $('recent').textContent = `couldn't load: ${String(err)}`;
    note(`callServerTool: FAILED ${String(err)}`);
  }
  await save();
  note('ready: press the buttons, then Copy report');
}

void run();
