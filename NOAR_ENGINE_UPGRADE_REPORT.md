# NOAR Browser Engine Upgrade: audit report (13 Dec 2026)

**Status: NOT COMPLETE.** Do not merge to production yet.

The audit environment had no network access, so `npm install` and `npm run build` were never run. There was also no Safari/iOS device or branded Google Chrome.

## Changed
- Removed `react-konva`, `konva`, `fabric`, `lottie-web`: no code imports them (checked by search). The latest `react-konva` 19.x requires React 19 and the project uses React 18, so this is very likely an `npm install` (ERESOLVE) failure. This is from the package's published metadata, not reproduced here.
- Added `src/render/ffmpegFallback.ts`: when the MediaRecorder path does not produce H.264 + AAC, convert with FFmpeg.wasm. On failure or a file over 200 MB, the original file is kept. Core 0.12.10 loads from jsDelivr (about 31 MB download). The `@ffmpeg/core` build includes GPL components; check licensing before commercial distribution.
- `vite.config.ts`: excluded the FFmpeg packages from dependency pre-bundling.
- Creative Engine Lab: WaveSurfer instance and object URL are now released; tool list and note updated.

## Tool status
| Tool | In production workflow | Verified |
|---|---|---|
| FFmpeg.wasm | Yes (fallback only) | Flow only, using a stand-in that runs native FFmpeg. The WASM itself has **not** run |
| GSAP | No, demo page only | No |
| Three.js | No, demo page only | No |
| WaveSurfer.js | No, demo page only | No |
| Mediabunny | No, not imported anywhere | No |

No tool other than the FFmpeg fallback was connected to the AI Director or render pipeline.

## Export test (headless Chromium 158, Linux, 6 s clip)
The render code was bundled with esbuild (not Vite), with API calls stubbed. This Chromium has no AAC encoder, so it used the MediaRecorder path.

| Run | Result |
|---|---|
| Before conversion | File named `.mp4` but contained **VP9 + Opus**; only about 30 of 180 frames |
| With fallback (stand-in) | H.264 + AAC, 720x1280, 6.12 s, 177 frames (mostly duplicates of the dropped ones, so motion is choppy) |
| Forced fallback failure | Original file kept, job finished with a warning |

Audio: beeps scheduled at 1, 3, 5 s ended about 0.16 s later than their nominal start, consistent across conversion. Part is the 0.15 s recording lead-in. **Lip/picture sync was not measured.** The low frame rate may be due to software rendering in this environment; check on a real device.

## Tests
Passed after changes: test-render, test-engine, test-hud, test-vocab, test-quality-gate.

Failed (already failing before any change, not fixed):
- test-admin: visual batches return 0/3 shots; job does not finish
- test-audio: expected HTTP 429, got 200
- test-auth: expected 3, got 2
- test-brain: visuals 0/32 (brain file 404 also logged)
- test-director: more model calls than expected
- test-modes: neuron total is twice the expected value

Whether these are stale tests or real bugs is not determined. Check the 429 and neuron-budget ones before launching paid tiers.

## Not done
- `npm install`, `npm run build`, Vite production bundle
- Full TypeScript check (React and library types missing here)
- Primary WebCodecs export path (needs AAC)
- Desktop Chrome, iOS Safari
- GSAP, Three.js, Mediabunny, WaveSurfer integration

## Next checks
1. In Codespaces, on a new branch: `npm install && npm run build`. Commit the new `package-lock.json`.
2. Open the Cloudflare preview URL in desktop Chrome and iPhone Safari.
3. Export a full-length clip. Check that it plays in Photos, the voice matches the captions at start and end, and motion is smooth.
