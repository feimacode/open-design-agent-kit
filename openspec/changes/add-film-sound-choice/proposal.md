Roadmap area: Import and export

## Why

Kit films only use sound files the user supplies, and the export refuses to make music. Claude Motion makes music and sound effects in code, with no samples or licensed tracks, and many users have no track to hand. Iven decided (doc comment, 25 December 2026) that sound is the user's call: they supply their own audio, or they ask the agent to make one.

From the motion gap study (25 December 2026), recommendation 6.

## What Changes

- **The sound choice is asked, not assumed.** When a brief asks for sound and no file is in the workspace, the agent asks once: use your own file, or have the agent make sound for the film. The answer goes in MOTION.md (Materials and sound).
- **Agent-made sound in code.** A small Web Audio cue library in the kit (`whoosh`, `tick`, `pop`, `hit`, `riser`, `soft-bed`, `pulse-bed`) placed with `<audio-cue data-cue data-start data-volume>` or composed by the agent in a `<script data-od-sound>` block. The export renders it offline on the same virtual clock (OfflineAudioContext), mixes it with any supplied tracks and normalises loudness as today.
- **Made, not fetched.** No samples, loops or downloads; nothing leaves the machine. The result records `sound: "made"`, `"supplied"` or `"both"`, and the made sound is noted as kit-made in the export result and the hand-off ZIP.
- **Tied to motion.** Cue presets read the design system's motion tokens, so a `whoosh` lasts `--motion-base` and a `hit` lands on a beat start.
- **Supplied files keep their rule.** A supplied track still needs the user's confirmation that they may use it.

Not in this change: AI music or voice models, voiceover, text-to-speech.

## Capabilities

### New Capabilities
- None.

### Modified Capabilities
- `motion-export`: "Supplied Sound Only" becomes "Sound Is the User's Choice"; adds made sound in code.

## Impact

- Core: `export/motion/soundtrack.ts` (offline render of made sound), a cue library in content, brief line for the sound question.
- Skills: HyperFrames recipe and film craft doc (the sound question, cue use); MOTION.md template field.
- Docs: tools reference, CHANGELOG, ROADMAP.
