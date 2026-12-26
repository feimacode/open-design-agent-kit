# Export animations

Turn an animated design (a title card, a logo reveal, an animated chart, a sprite or WebGL animation, a storyboard of timed frames) into an MP4, a WebM, a GIF or a MOV, frame-exact and the same on every run.

## Before you start

- An installed Chrome, Edge or Chromium ([why](export-images.md#before-you-start)).
- An installed **ffmpeg** with the encoder for your format. A full build does everything; Playwright's bundled copy only makes WebM. Check with `ffmpeg -version`, and see [`OPEN_DESIGN_FFMPEG_PATH`](../reference/settings-and-env.md#open_design_ffmpeg_path) if it's somewhere unusual.

## Start

> Export the logo reveal as an MP4.

> Make a 3-second GIF of the animated chart for our README, under 5 MB.

Any animated design works: the motion templates in the gallery's **Animation** tile, or anything you've built with CSS animations, `requestAnimationFrame` or timers.

## How it works

1. **The agent checks a few moments first.** [`check_feima_design_artifact`](../reference/tools.md#check_feima_design_artifact) with `at`, for example `[0, 1.5, 3]`, returns screenshots of those moments, so it can see the start, middle and end before exporting.
2. **The page runs on a virtual clock.** Before any page script runs, the exporter takes over time: `performance.now`, `Date`, `requestAnimationFrame`, timers, and CSS and Web Animations. It then advances exactly one frame at a time. A slow machine produces the same frames as a fast one, and two exports of the same design are identical.
3. **The length comes from the page.** In order:
   - the `duration` you ask for;
   - the sum of the frames' `data-duration` values (storyboards);
   - a 3D scene's `window.odScene.duration`: a [camera flythrough](3d-scenes.md)'s length, or one full turn of a [3D object](3d-objects.md)'s turntable;
   - the longest CSS or Web animation;
   - 6 seconds, for designs that only loop.

   The maximum is the [film length cap](#film-length). The result says which rule was used.
4. **Frames are encoded with ffmpeg** to `exports/<name>.mp4` (H.264), `.webm` (VP9, or VP8), `.gif` (two-pass palette, looping by default) or `.mov` (ProRes, for video editors). The size comes from `width`/`height`, a canvas `preset` such as `story` or `ig-square`, or the design's own size.

| Option | Meaning |
|---|---|
| `format` | `mp4`, `webm`, `gif` or `mov` |
| `fps` | 1–60. Default 30 (15 for GIF) |
| `duration` | Seconds, 0.5 to the film length cap |
| `scene` | One scene: a frame number from 1 or a frame's `data-od-id` |
| `range` | `[start, end]` seconds of the film |
| `transparent` | `mov` and `webm`: keep a clear background |
| `loop` | GIF only. Default true |
| `maxBytes` | Re-encode smaller to fit a platform limit: lower bitrate for video; fewer frames, then a narrower image, for GIF |
| `audio` | MP4, WebM and MOV: a sound file in your workspace laid under the whole film, trimmed to it with a 0.5 s fade out |
| `audioVolume` | Volume of `audio`, 0 to 1. Default 1 |
| `captions` | An SRT, WebVTT or JSON transcript file in your workspace |
| `captionStyle`, `captionPosition`, `captionSize` | How captions look and where they sit; see [Captions](#captions) |
| `captionsByLanguage` | One video and `.vtt` per language |
| `burnCaptions` | `false` writes only the `.vtt` file, without drawing captions into the frames. Default true |

Capturing takes roughly 8 frames per second on a laptop, so a 30-second, 30 fps MP4 takes a couple of minutes.

## Clips

> Make a 40-second product demo from these two screen recordings.

A frame can hold a screen recording or footage:

```html
<section data-duration="5000">
  <video data-od-clip src="assets/demo.mp4" data-in="3" data-out="13" data-rate="2"></video>
</section>
```

- `data-in` and `data-out` are seconds in the source, and `data-rate` is the speed (2 plays it twice as fast). The clip starts with its frame, or at its own `data-start` (seconds).
- The file must be in the design's folder: MP4, MOV or WebM. At most 12 clips and 60 seconds of each source. Links are never fetched.
- The clip's sound is mixed in, at its speed, unless the element has `muted`.
- The export cuts the used part into frames with ffmpeg and shows the right one at each moment on the virtual clock, so two exports are identical and MP4 clips work in any browser.
- The check fails for a missing clip, a link or a file outside the folder, and warns `clip-timing-mismatch` when a frame's `data-duration` and its clip's `(out − in) / rate` differ by more than 0.1 s. Without `data-duration`, the film lasts until the last clip ends.

The motion film craft doc gives the agent device frames, timed zooms, cursor highlights and callouts for recordings, timed with the design system's motion tokens.

## Film length

A film can run up to 300 seconds (5 minutes) on your own computer. On the hosted gateway the cap is 60 seconds, because render time there is limited. Set the cap with [`OPEN_DESIGN_MAX_FILM_SECONDS`](../reference/settings-and-env.md#open_design_max_film_seconds), the VS Code setting [`openDesign.export.maxFilmSeconds`](../reference/settings-and-env.md#opendesignexportmaxfilmseconds) or the CLI's `--max-film-seconds`. A longer film is cut at the cap, and the result says what the cap is and where it is set.

Films over 60 seconds are captured and encoded in segments of 30 seconds, then joined without encoding the picture again. A segment that fails is tried once more on its own. The frames are the same as in one pass.

## One scene or part of a film

> Export just the third scene of the launch film.

`scene` exports one `data-duration` frame, by its number from 1 or its `data-od-id`, as `exports/<name>-scene-<n>.<ext>`. `range: [12, 18]` exports seconds 12 to 18 as `exports/<name>-12s-18s.<ext>`. Sound and captions are trimmed to the part and start at 0, so a track that was already playing picks up mid-way.

## Clear background

> Export the logo sting as a MOV with a clear background for Premiere.

`transparent: true` drops the page background, as for a [transparent PNG](export-images.md), and keeps an alpha channel: `mov` is ProRes 4444 and `webm` is VP9 with alpha. Lay it over footage in Premiere Pro, Final Cut, DaVinci Resolve or CapCut. MP4 and GIF have no alpha channel and refuse it. The ffmpeg must have `prores_ks` (MOV) or `libvpx-vp9` (WebM); otherwise the export fails with `ffmpeg-missing-encoder`.

## Hand off to a video editor

> Package the launch film for our editor in Premiere.

`format: "video-package"` writes one ZIP, `exports/<name>-package.zip`, that a video editor can open:

- the film as MP4;
- its captions as `.vtt` and `.srt`, when it has captions;
- each sound track alone as a WAV stem (your files, clip sound and sound made in code), as long as the film and placed at its time, before loudness normalisation;
- a clear-background MOV (ProRes 4444) for each element marked `data-od-layer="name"`, such as a logo or a lower third, with everything else hidden;
- the film's `MOTION.md`, when there is one;
- `README.txt` with the size, frame rate and length, a cue list in `HH:MM:SS:FF` timecode, and import steps for Descript, CapCut, Premiere Pro, DaVinci Resolve and Final Cut Pro.

It takes the same film options as `mp4` (scene, range, captions, sound, size), but not `transparent`. On the hosted gateway the ZIP comes back as a download link. [`list_feima_design_integrations`](../reference/tools.md#list_feima_design_integrations) lists the five editors as file hand-offs: nothing to connect. Sending a film to Canva through its connector is not offered yet; download the MP4 and upload it in Canva.

## Sound

> Add the music in `assets/theme.wav` under the launch film and a whoosh when the logo lands.

A film can carry music, voice and sound effects. **Sound is your choice:** your own file, or sound the agent makes in code. When you ask for sound and there's no file, the agent asks you once which you want and writes the answer in the film's `MOTION.md`. The kit never downloads or bundles music, and after an export with a file of yours it reminds the agent to check that you may use it where the film will be published.

### Your own files

Sound is placed in the page with the same markup as upstream Open Design, so its motion templates work unchanged:

```html
<meta name="od-motion-audio" content="required">
<audio src="assets/theme.wav" data-start="0" data-volume="0.3" data-fade-out="1"></audio>
<audio src="assets/whoosh.wav" data-start="4.2" data-duration="0.6"></audio>
```

- `data-start` and `data-duration` are seconds (a track without `data-duration` plays to its end or the film's end), `data-volume` is 0 to 1, and `data-fade-in` / `data-fade-out` are seconds.
- Files must be in the design's folder. A web address or a file outside the folder is skipped with a warning.
- `od-motion-audio` records the decision: `required` makes the export fail with `no-audio-track` when no track can be played, and `none` (or upstream's `silent`) is a deliberate silent film.
- You can also pass `audio` for a music bed under the whole film.

The frames are still captured silently on the virtual clock. ffmpeg then mixes the tracks in one pass, in sync with the frames, and normalises the mix to about −14 LUFS with a −1 dB peak ceiling, the level YouTube, Instagram and TikTok play at. The exporter then probes the file: the result gives the measured loudness, and a film whose sound came out missing or silent fails when sound is `required`. A track cut off mid-sound at the end of the film is reported as `audio-clipped`. GIFs have no sound; the export says so.

### Sound made in code

> Add a whoosh when the logo lands and a soft bed under the whole film.

The agent places cues from the kit's cue library in the page:

```html
<audio-cue data-cue="soft-bed" data-start="0" data-volume="0.4"></audio-cue>
<audio-cue data-cue="whoosh" data-start="4.2"></audio-cue>
<audio-cue data-cue="hit" data-start="4.8" data-volume="0.8"></audio-cue>
```

| Cue | Sound |
|---|---|
| `whoosh` | A filtered noise sweep, as long as `--motion-scene` |
| `tick` | A short click |
| `pop` | A quick falling blip, as long as `--motion-fast` |
| `hit` | A low thump, as long as `--motion-slow` |
| `riser` | A rising sweep (`data-duration`, default three scene lengths) |
| `soft-bed` | A quiet chord progression, one chord every 2.4 s (`data-root` in Hz) |
| `pulse-bed` | A soft chord with a pulse (`data-bpm`, default 100) |

`data-start` and `data-duration` are seconds, `data-volume` is 0 to 1 and `data-pan` is −1 to 1. For anything else, a `<script type="text/od-sound" data-od-sound>` block is the body of a function given `ctx` (an `OfflineAudioContext` as long as the film), `out` (a gain node to connect to) and `film` (`duration`, the motion `tokens` and a seeded `random`).

The export renders it in the page, faster than real time, on the film's own timeline, and mixes it with any files before loudness normalisation. Everything is synthesised from oscillators and seeded noise, so two exports give the same audio. The result reports `sound` as `made`, `supplied`, `both` or `none`; the check reports `audio-cue-unknown` for a cue name that isn't in the library.

MP4 uses AAC and WebM uses Opus (or Vorbis). Without those encoders the video is written silent with a warning, or fails when sound is `required`.

## Captions

> Export the reel with the captions in `captions.srt`.

Pass `captions` with an SRT, WebVTT or JSON transcript file, or mark cues in the page:

```html
<p data-od-caption data-start="1.5" data-duration="2.5">Launching Tuesday</p>
```

Captions are drawn into the frames in the design system's body font and colours, centred inside the safe area. In a 9:16 frame they sit above the bottom fifth, where Reels, Shorts and TikTok put their buttons. `exports/<name>.vtt` is written beside the video either way, for players and platforms that take a captions file; `burnCaptions: false` writes only that file.

### Caption styles

> Export the explainer with lower-third captions. Make the reel's captions pop, word by word.

| `captionStyle` | Looks like |
|---|---|
| `plain` (default) | Text on a dark band |
| `boxed` | Text on a band in the system's surface colour |
| `lower-third` | A left-aligned strip with an accent bar |
| `karaoke` | The whole cue, each word turning the accent colour as it is spoken |
| `pop` | One or two words at a time, large and centred |
| `outline` | Outlined text, no band |

`captionPosition` is `bottom` (default), `middle` or `top`, and `captionSize` is `s`, `m` (default) or `l`. Every colour comes from the design system's readable colour pairs.

`karaoke` and `pop` need **word times**: WebVTT inline timestamps (`Launching <00:00:01.600>next <00:00:02.100>Tuesday`) or a JSON transcript with words, such as Whisper's output. The kit never transcribes audio: word times come from a transcript you or your tools made. Without them, captions are drawn `plain` and the export warns `caption-no-word-times`.

### Captions in several languages

> Make English and Spanish versions of the reel.

The agent translates the cue text itself, keeping every cue time and speaker, and passes `captionsByLanguage: {"en": "en.vtt", "es": "es.vtt"}`. The export writes `exports/<name>-en.mp4`, `<name>-es.mp4` and a `.vtt` for each, with the same picture, sound and timing. The speech isn't translated, and the result doesn't claim it is.

### Caption checks

The check reports `caption-too-fast` for a cue over 20 characters a second, and the export reports `caption-outside-safe-area` for one too long to fit, `caption-low-contrast` for one under 4.5:1 against the frame under it, and `caption-covers-focus` for one over an element marked `data-od-focus` (a product, a face, a chart's key number). Captions marked in the page appear in the check's timed screenshots (`at`), as they will in the film.

## The film's MOTION.md

> Make another one like the launch film for our new product.

After the first build of a film with three or more beats, the agent writes `MOTION.md` in its folder. It records how the film is built: its hook and shot order, each shot's start, length, transition and easing (as motion tokens), its sound, what must stay when the content changes (invariants) and what can change (replaceable inputs). It uses the sections of [OpenMotion](https://github.com/nexu-io/openmotion)'s Motion.md, so OpenMotion can read the kit's and the kit reads OpenMotion's. Colours, type and logo stay in the design system: the Brand Kit and Design sections name it instead of copying its values.

- The check compares the shot table with the page and reports `motion-doc-drift` for a shot more than 0.25 s off, so retiming a beat means updating the table.
- Remixing an example or an earlier film that has one copies it, and the brief lists its invariants as rules and its replaceable inputs as what to change or ask for.
- A video export names it in the result.

## HyperFrames

The kit follows [HyperFrames](https://github.com/heygen-com/hyperframes) 0.10.70 markup.

- **Film a composition:** a page with a `data-composition-id` root (its `data-duration` in seconds) and GSAP timelines on `window.__timelines` exports as `mp4`, `webm`, `gif` or `mov` like any film. The kit seeks the timelines to each frame's time and shows only the clips live then, so two exports give the same frames. Give clip starts in seconds. HyperShader shader transitions composite through HyperFrames' own engine, which the kit doesn't run: they may show as plain cuts and the export warns `shader-transition-fallback`; render with `npx hyperframes@0.10.70 render` for the shader look.
- **Send to HyperFrames or OpenMotion:** `format: "hyperframes"` writes `exports/<name>-hyperframes.zip` with `index.html` as a composition (a kit film's frames become clips one after another), `meta.json`, `hyperframes.json`, the design's files, `MOTION.md` and a README; the kit page rides along under `feima/`. CSS animations in a kit film are not seeked by HyperFrames; the README lists what didn't carry.
- **Bring one in:** [`import_feima_design_file`](../reference/tools.md#import_feima_design_file) takes a HyperFrames project ZIP (from HyperFrames, OpenMotion or the kit) and makes one motion design under `imports/hyperframes-<name>/`. A ZIP the kit made comes back exactly as it was.

## Start from a reference video

> Here's a promo I like (`refs/promo.mp4`). Make one like it for our brand.

Attach the video as a file in the workspace (`.mp4`, `.mov`, `.m4v`, `.webm` or `.mkv`, up to 200 MB and 3 minutes). Links to YouTube, Vimeo or TikTok aren't downloaded: download the video and attach it.

1. **The agent measures it.** [`inspect_feima_design_reference_video`](../reference/tools.md#inspect_feima_design_reference_video) finds the shot cuts with ffmpeg's scene detection and pulls a frame early in each shot, a contact sheet and the soundtrack. Timing is measured, never eyeballed: guessing beats from stills has been off by more than a second in a 15-second film.
2. **The agent writes the motion document.** The inspection also writes `MOTION.draft.md`, one shot per cut marked observed. The agent fills in the transitions, invariants and replaceable inputs and saves it as the film's `MOTION.md` before building.
3. **The brief carries the measurements.** With the `referenceId`, the brief lists the cuts and adds the rules for building from a reference. "Like this" keeps the reference's rhythm, beat structure, motion and composition and takes colours, type and motion from your design system. The reference's logos, people, footage and words aren't reused unless you say it's your own material or you have the right to; ask for "the same film" only then.
4. **The check compares them.** Checking with the `referenceId` pairs each reference frame with your film at the same moment, in one image, and reports `reference-timing-drift` for a beat more than 0.25 s from the nearest cut.

The reference's soundtrack goes into your film only when you confirm you own it or may use it. Otherwise give the agent a track of your own, or the film is silent.

## Limits

- **Web Workers** keep real time, and `<video>` elements without `data-od-clip` show whatever frame they're on. The export warns when a page has either.
- **WebGL** renders in software (SwiftShader) during export, so it works without a GPU, just more slowly.
- **HyperFrames compositions** built with the HyperFrames framework render with its own CLI; see [YouTube videos](youtube-video.md).

> **From the CLI:** `npx @feimacode/open-design-agent-kit export .open-design/outro/outro.html --format gif --fps 15 --duration 3 --max-bytes 5000000`, or with sound and captions: `--format mp4 --audio assets/theme.wav --audio-volume 0.4 --captions captions.srt`

## Related

- [Export images](export-images.md)
- [Social media posts](social-posts.md), for still versions of the same design
