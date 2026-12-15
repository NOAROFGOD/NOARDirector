# NOAR v8.0 — Production Integrity + Muse Raster Vision

## Pipeline

1. GPT-OSS-20B: story, immutable narration, Character Bible, locations, shot direction.
2. DeepSeek V4.1 Flash 1214: SVG first pass.
3. Muse Ember 1.1 through Workers AI: existing SVG source/design review.
4. DeepSeek: bounded source repair with structural regression gate.
5. Browser renderer: renders representative timeline frames.
6. Pixel QA: luminance, contrast, saturation, color diversity, edge energy, caption safe zones.
7. Optional Muse Ember 1.1 through Meta Model API: sees the actual raster Contact Sheet.
8. Optional DeepSeek repair: applies only approved existing SVG asset patches.
9. Production Integrity: validates timeline, script, character references, vector assets, coverage, and metadata.
10. Accepted patches are saved to D1 and returned to the client store.

## Feature groups

- Visual intelligence: actual raster image input, contact sheets, up to 36 evenly sampled shots, pixel metrics, caption safe-zone checks.
- Automated repair: bounded asset selection, strict SVG sanitization, viewBox validation, regression gate, narration isolation.
- Production safety: project ownership, quota consumption/refund, payload caps, timeout, no screenshot storage, `store:false`.
- Integrity: timeline, duration, narration duplication/empties/length, speaker IDs, vector references, SVG complexity, palette, duplicates, coverage.
- Performance: throttled React progress updates, correct selected-look application, evenly distributed QA sampling.
- Observability: quality metadata, JSON report, token usage event.
- Draft safety: freshness signature blocks stale server snapshots; accepted patches update vector/quality metadata only, and save operations preserve Director Package data.

## Required configuration for raster review

`MUSE_API_KEY` must be set as a Cloudflare Pages Secret. The endpoint is `https://api.meta.ai/v1/responses`, model `muse-ember-1.1`, and the request includes an `input_image` data URL with `store:false`.

Keep the Cloudflare `AI` binding for the normal Director/Artist pipeline and DeepSeek repair. Meta Model API and Workers AI are separate billing surfaces.

## Validation status

- Deterministic production-audit test: passed in this environment.
- Backend TypeScript compilation for the new endpoint and audit modules: passed in this environment.
- Full dependency installation: timed out.
- Full Vite build and browser/device playback: not verified.
- Live Meta Vision and DeepSeek repair: not executed; requires user-owned credentials and provider credits.
