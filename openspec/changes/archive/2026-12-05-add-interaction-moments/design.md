## Context

A design is an HTML file with a manifest. The check opens it in Chromium at desktop and phone sizes. The motion export drives a virtual clock so CSS and JS animations render frame by frame without real time. Flow plans keep tasks as `{ name, start, end, maxSteps? }` and the flow check finds the shortest path over real links.

## Goals / Non-Goals

**Goals:** a maker can say "these are the 2 or 3 things to try", the kit proves they still work after every edit, and the same moments can be played live (showcase) or as clips (PDF, email, hosts without links).

**Non-Goals:** a general browser automation language; recording on a device the kit doesn't control; moments that need real back ends (sign-in, payments). Moments run on the design as it is, with sample data.

## Decisions

### 1. Steps, not scripts

Moments are data (a small list of steps), never code. This keeps them checkable, editable by the agent without a runtime, and safe to replay on the hosted gateway. A step list of at most 12 steps covers the cases seen in app and landing page briefs.

### 2. Real time for clips, virtual clock off

Animations triggered by a click depend on real timers and transitions. The virtual clock exists for designs that animate on their own. Recording a moment runs in real time with screencast frames (`Page.startScreencast`), then encodes with the same ffmpeg path. Each step waits for the page to settle (no running animations, network idle, at most 2 s) before the next.

### 3. "No effect" is a pixel check in the target's region

A click that changes nothing visible is the most common broken moment. The check compares a screenshot of the target's region (grown by 200 px) and the viewport before and after each step. Navigation counts as an effect. A warning, not an error: some steps (a hover on a plain link) legitimately change little.

### 4. Tasks become moments, not the other way round

Flow tasks stay as they are (paths for the flow check). `fromTask: "<task name>"` makes a moment whose steps are the clicks along the task's shortest path. If the path changes, the moment follows on the next register.

## Risks / Trade-offs

- **Flaky replays** (timing, fonts loading late) → settle waits and one retry before reporting; findings name the step.
- **Clip size** → GIF capped at 8 MB and 15 fps; MP4 preferred where the destination allows.
- **Hosted render cost** → moments count toward the gateway's existing per-project render cap; recording all moments is opt-in.
