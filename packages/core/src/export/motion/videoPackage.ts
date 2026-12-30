// A video hand-off package (openspec add-video-editor-handoff): one ZIP a video editor can open, with the film,
// its captions as .vtt and .srt, each sound track as a WAV stem, a clear-background MOV per element marked
// data-od-layer, the film's MOTION.md and a README with the specs, a cue list and import notes for five editors.
import { promises as fs } from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import JSZip from 'jszip';
import { readMotionDoc } from '../../generation/motionDoc';
import { readArtifact } from '../../vendored/artifactCreate';
import { toSrt } from './captions';
import { findFfmpeg } from './ffmpeg';
import { exportMotion, type MotionExportOptions, type MotionExportResult } from './motionExport';

/** data-od-layer names in page order (a bare attribute gets layer-<n>). */
export function layersInHtml(html: string): string[] {
  const out: string[] = [];
  for (const m of html.matchAll(/<[a-z][a-z0-9-]*\b[^>]*\bdata-od-layer(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+)))?[^>]*>/gi)) {
    const name = (m[1] ?? m[2] ?? m[3] ?? '').trim() || `layer-${out.length + 1}`;
    if (!out.includes(name)) out.push(name);
  }
  return out;
}

const tc = (ms: number, fps: number): string => {
  const total = Math.max(0, ms) / 1000;
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = Math.floor(total % 60);
  const f = Math.floor((total % 1) * fps + 1e-6);
  return [h, m, s, f].map((n) => String(n).padStart(2, '0')).join(':');
};

/** The package README: specs, contents, a cue list with timecodes (HH:MM:SS:FF) and import notes per editor. */
export function packageReadme(input: { title: string; video: string; width: number; height: number; fps: number; durationMs: number; files: string[]; captions?: Array<{ startMs: number; endMs: number; text: string }>; soundCues?: Array<{ cue: string; at: number }>; stems?: Array<{ file: string; src: string }>; layers?: string[] }): string {
  const cues = [
    ...(input.captions ?? []).map((c) => ({ ms: c.startMs, line: `${tc(c.startMs, input.fps)}  caption  ${c.text.replace(/\s+/g, ' ')} (to ${tc(c.endMs, input.fps)})` })),
    ...(input.soundCues ?? []).map((c) => ({ ms: c.at * 1000, line: `${tc(c.at * 1000, input.fps)}  sound    ${c.cue}` })),
  ].sort((a, b) => a.ms - b.ms);
  return [
    `${input.title} — video hand-off package`,
    '',
    `Film: ${input.video}, ${input.width}×${input.height}, ${input.fps} fps, ${(input.durationMs / 1000).toFixed(2)} s. Timecodes are HH:MM:SS:FF at ${input.fps} fps, from 00:00:00:00.`,
    '',
    'Contents:',
    ...input.files.map((f) => `- ${f}`),
    input.stems?.length ? `\nSound stems (each as long as the film, placed at its time, not loudness-normalised; together they make the film's mix before normalisation):\n${input.stems.map((s) => `- ${s.file}: ${s.src}`).join('\n')}` : '',
    input.layers?.length ? `\nLayers (ProRes 4444 MOV with alpha, as long as the film, the rest of the frame clear): ${input.layers.map((l) => `layers/${l}.mov`).join(', ')}` : '',
    '',
    'Cue list:',
    ...(cues.length ? cues.map((c) => c.line) : ['(no captions or sound cues)']),
    '',
    'Bring it into an editor:',
    '- Descript: create a project, drag in the MP4; import the .srt as captions (or let Descript transcribe the stems); drop the WAV stems on their own tracks.',
    '- CapCut: import the MP4 and stems into the media panel; Text > Local captions > import the .srt; put each layer MOV on a track above the film.',
    '- Premiere Pro: File > Import the folder; drag the MP4 to a new sequence (it matches size and rate); File > Import the .srt as a caption track; stems on audio tracks from 00:00:00:00; layer MOVs on video tracks above, alpha kept.',
    '- DaVinci Resolve: import into the Media Pool; create a timeline from the MP4; File > Import > Subtitle for the .srt; stems and layer MOVs at the start of the timeline (ProRes 4444 alpha is read automatically).',
    '- Final Cut Pro: File > Import > Media; add the MP4 to a project; File > Import > Captions for the .srt (or the .vtt as iTT/SRT); connect the stems and layer MOVs at the start.',
    '',
    'Made with Feima Design. MOTION.md, when present, records how the film is built (OpenMotion Motion.md format).',
  ]
    .filter((l, i, all) => !(l === '' && all[i - 1] === ''))
    .join('\n');
}

/**
 * Exports the film as MP4 with stems, each data-od-layer as a clear MOV, then zips them with the captions,
 * MOTION.md and a README into exports/<name>-package.zip.
 */
export async function exportVideoPackage(options: Omit<MotionExportOptions, 'format'>): Promise<MotionExportResult> {
  const artifact = await readArtifact({ workspaceRoot: options.workspaceRoot, entryPath: options.entryPath }).catch(() => null);
  if (!artifact) return { ok: false, code: 'not-found', error: `No artifact entry file found at ${options.entryPath}.` };
  const work = await fs.mkdtemp(path.join(os.tmpdir(), 'od-package-'));
  try {
    const stemsDir = path.join(work, 'stems');
    const film = await exportMotion({ ...options, format: 'mp4', stemsDir });
    if (!film.ok) return film;
    const layers = layersInHtml(artifact.entryContent);
    const warnings = [...film.warnings];
    const layerFiles: Array<{ name: string; abs: string }> = [];
    if (layers.length > 0) {
      const ff = await findFfmpeg('mov', { explicitPath: options.ffmpegPath, transparent: true });
      if (!ff.ok) warnings.push(`Layers not included: ${ff.message}`);
      else {
        for (const name of layers) {
          const one = await exportMotion({ ...options, format: 'mov', transparent: true, isolateLayer: name, silent: true, burnCaptions: false, outputSuffix: `-layer-${name.replace(/[^\w.-]+/g, '-')}`, recordExport: false, duration: film.durationMs / 1000, maxBytes: undefined, onProgress: undefined });
          if (!one.ok) {
            warnings.push(`Layer "${name}" not included: ${one.error}`);
            continue;
          }
          layerFiles.push({ name: name.replace(/[^\w.-]+/g, '-'), abs: path.join(options.workspaceRoot, one.files[0].path) });
          if (one.captions) await fs.rm(path.join(options.workspaceRoot, one.captions.path), { force: true });
        }
      }
    }
    const zip = new JSZip();
    const video = film.files[0];
    const videoName = path.posix.basename(video.path);
    const files: string[] = [videoName];
    zip.file(videoName, await fs.readFile(path.join(options.workspaceRoot, video.path)));
    if (film.captions) {
      const base = videoName.replace(/\.mp4$/, '');
      zip.file(`${base}.vtt`, await fs.readFile(path.join(options.workspaceRoot, film.captions.path)));
      zip.file(`${base}.srt`, toSrt(film.cueList ?? []));
      files.push(`${base}.vtt`, `${base}.srt`);
    }
    for (const s of film.stems ?? []) {
      zip.file(`stems/${s.file}`, await fs.readFile(path.join(stemsDir, s.file)));
      files.push(`stems/${s.file}`);
    }
    for (const l of layerFiles) {
      zip.file(`layers/${l.name}.mov`, await fs.readFile(l.abs));
      files.push(`layers/${l.name}.mov`);
      await fs.rm(l.abs, { force: true });
    }
    const motionDoc = await readMotionDoc(options.workspaceRoot, options.entryPath);
    if (motionDoc) {
      zip.file('MOTION.md', motionDoc.text);
      files.push('MOTION.md');
    }
    const title = (artifact.manifest && typeof artifact.manifest.title === 'string' ? artifact.manifest.title : undefined) ?? videoName.replace(/\.mp4$/, '');
    zip.file('README.txt', packageReadme({ title, video: videoName, width: video.width, height: video.height, fps: film.fps, durationMs: film.durationMs, files: [...files, 'README.txt'], captions: film.cueList, soundCues: film.soundCues, stems: film.stems, layers: layerFiles.map((l) => l.name) }));
    files.push('README.txt');
    const relZip = path.posix.join(path.posix.dirname(video.path), video.path.endsWith('.mp4') ? `${videoName.replace(/\.mp4$/, '')}-package.zip` : `${videoName}-package.zip`);
    const data = await zip.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE', compressionOptions: { level: 6 } });
    await fs.writeFile(path.join(options.workspaceRoot, relZip), data);
    return { ...film, files: [{ path: relZip, bytes: data.length, width: video.width, height: video.height }, ...film.files], warnings, package: { path: relZip, contents: files } };
  } finally {
    await fs.rm(work, { recursive: true, force: true }).catch(() => undefined);
  }
}
