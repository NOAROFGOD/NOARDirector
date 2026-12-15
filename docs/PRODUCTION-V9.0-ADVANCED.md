# NOAR v9.0 — Advanced Production Integrity

## Implemented in this source release

### 1. Character DNA source guard
- Groups character SVG assets by the existing character asset ID convention (`a1`, `a11`, etc.).
- Captures per-asset palette and viewBox fingerprints plus shape-count ranges.
- Compares character identity before and after a Muse-directed SVG repair.
- Rejects a repair when an existing character asset has major palette drift or a changed viewBox.
- This is a source-level identity guard, not visual face recognition. Rendered identity still requires raster vision review.

### 2. Continuity and motion audit
- Detects long runs of identical camera/pose combinations without an explicit motion cue.
- Flags very short and very long shots for editorial review.
- Estimates narration density from Thai/Unicode character count per second.
- Flags background changes within the same scene when no transition is specified.
- Checks speaker references against the Character Bible.
- Findings are recommendations; the system does not silently rewrite the user's edit.

### 3. Audio buffer quality audit
- Samples decoded voice buffers in the browser.
- Reports peak, RMS, near-clipping ratio, silence ratio, sample rate, duration overrun, and missing voice tracks.
- Appears in Export Panel before rendering.
- Does not perform speech recognition, waveform-to-script alignment, phoneme alignment, or lip-sync measurement.

### 4. Stronger review freshness and repair integrity
- Visual-review signature includes Character Bible, director package, shot narration, vector shot map, and compact fingerprints of SVG contents.
- Same-length SVG edits no longer pass freshness checks merely because the byte/character count is unchanged.
- Muse repair is limited to existing SVG asset IDs.
- D1 writes use optimistic compare-and-swap against the exact project snapshot, preventing a long review from overwriting a newer edit made in another tab.
- Repair regression gate verifies vector quality does not regress, narration and character data remain unchanged, shot map remains unchanged, and Character DNA checks pass.

## Existing capabilities retained from v8
- GPT-OSS Director → DeepSeek SVG generation/repair → Muse source review.
- Optional Meta Model API raster Contact Sheet review (`MUSE_API_KEY`, `store:false`).
- Browser Contact Sheet capture and deterministic Pixel QA.
- Production Integrity report and JSON download.
- IndexedDB-backed resumable render jobs, chunk storage, pause/resume/cancel, and export fallback modes.
- Existing audio tracks, TTS provider support, audio mix, and MP4/WebM export.

## Not complete / requires separate implementation or live validation
- True phoneme/viseme lip-sync and mouth-shape animation.
- Automatic closed-loop rerender + Muse re-review without user-triggered browser capture between passes.
- Semantic video understanding across every frame; Muse currently reviews a sampled Contact Sheet.
- Full Character DNA visual recognition from rendered frames (current lock is source-level).
- Multi-job parallel render scheduler and server-side job queue.
- Cloud project version history/rollback and conflict-safe D1 revisioning.
- Multi-user concurrency/load tests and rate-limit stress tests.
- Full mobile/browser matrix, real MP4 playback verification, and live provider API validation.

## Validation performed in this environment
- Targeted TypeScript semantic check for `functions/api/visual-review.ts`, `shared/advanced-audit.ts`, `shared/production-audit.ts`, and `src/audio/quality.ts`: passed.
- TypeScript transpile/syntax check for modified TS/TSX files: passed.
- `test-advanced-audit`: passed.
- `test-production-audit`: passed.
- `test-audio-quality`: passed.
- Full `npm install`: timed out; dependencies were not available, so full `npm run build` and full test suite were not verified.
- No live API credentials were available; Muse/DeepSeek calls were not executed.

## Configuration
- Keep the Cloudflare Workers AI binding `AI` for existing GPT-OSS/DeepSeek workflows.
- Set `MUSE_API_KEY` as a Cloudflare Pages Secret to enable the actual Meta Model API raster review route.
- Do not put provider keys in client-side variables or source control.
