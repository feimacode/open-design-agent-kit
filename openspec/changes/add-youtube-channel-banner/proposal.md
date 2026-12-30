Roadmap area: Import and export

## Why

[#322](https://github.com/feimacode/open-design-agent-kit/issues/322) asks for a static YouTube channel banner format, which is distinct from a video thumbnail.

## What changes

- Add `yt-banner` to the screen canvas catalog: 2560×1440 px, a conservative 509 px uniform safe inset, and a 6,000,000-byte budget. The [YouTube Help source](https://support.google.com/youtube/answer/10456525) gives the safe rectangle at the minimum upload size; scale it to the recommended size and round the larger inset upward.
- Expose the format in each host's format lists and social/campaign guidance. Use the existing poster recipe, export and preflight, not a new crop engine.

## Capability

Update `poster-formats`. Exact per-device crops, video banners and YouTube upload are out of scope.
