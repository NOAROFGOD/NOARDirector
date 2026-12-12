# NOAR Browser Creative Engine Upgrade

## What changed
- Added `/creative-tools` as an isolated Creative Engine Lab.
- Added lazy-loaded GSAP motion demo, Three.js WebGL scene demo, and WaveSurfer audio waveform demo.
- Added browser capability checks for WebCodecs, WebGL, OffscreenCanvas, and cross-origin isolation.
- Added optional dependency registry for Mediabunny, GSAP, Three.js, WaveSurfer, Lottie Web, Fabric.js, Konva/React-Konva, and FFmpeg.wasm.
- Existing production schema, AI Director, audio pipeline, and current WebCodecs/MediaRecorder renderer are not replaced.

## Important engineering limits
- “Free” means the listed libraries can be used without per-render API charges under their respective license terms. It does not mean AI image/video generation, hosting, storage, or bandwidth is free.
- Browser CPU/GPU/RAM, battery, thermal throttling, codec support, memory limits, and tab suspension still apply.
- FFmpeg.wasm is a fallback candidate, not enabled as the default encoder. Multithreaded builds require cross-origin isolation and appropriate COOP/COEP headers; mobile memory limits can make large jobs fail.
- Mediabunny is registered as the media I/O adapter candidate. Do not replace the existing MP4 muxer until parity tests cover H.264/AAC, audio priming, faststart, resume, and large files.
- Lottie, Fabric, and Konva are optional UI/scene tools. Do not load all of them on every page; lazy-load only for a feature that needs them.
- Motion Canvas, ComfyUI, WhisperX, AudioCraft, Demucs, Librosa, rembg, RobustVideoMatting, Upscayl, Auto-Editor, and yt-dlp are not browser drop-in libraries. They need separate runtime/compute, model assets, native/WASM builds, or server-side execution. They are intentionally not falsely represented as integrated browser features.

## Install
Run `npm install` after pulling this update. Then run:
- `npm run typecheck`
- `npm run build`
- `npm run test:render`

## Manual browser QA
1. Open `/creative-tools` on desktop Chrome/Edge and verify GSAP, Three.js, and audio waveform demos.
2. Repeat on iOS Safari. Verify graceful fallback when WebCodecs or WebGL features are missing.
3. Run the existing Render Center export test and compare MP4 duration, audio sync, moov/mdat layout, resume behavior, and memory use.
4. Only promote a candidate adapter into the production render path after tests pass on desktop and mobile.

## Rollback
Remove the `/creative-tools` route and its navigation item, remove `src/pages/CreativeTools.tsx` and `src/creative/toolkit.ts`, and revert the optional dependency additions. The original renderer and production data remain unchanged.
