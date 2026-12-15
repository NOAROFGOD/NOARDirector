# NOAR v10.3 — 30+ client-side features

All changes are client-only (no API, database or project-format changes). Pure logic lives in `src/lib/script.ts` and is covered by `scripts/test-features.ts` (added to `npm test`).

**Studio**
1. Undo / Redo for script and shot edits (Ctrl/⌘+Z, Ctrl/⌘+Shift+Z, Ctrl+Y; typing is coalesced; background audit/audio updates are never undone)
2. Duplicate shot  3. Insert shot after current  4. Move shot earlier/later  5. Delete current shot with an "undo" toast
6. Keyboard: ←/→ change shot, Alt+D duplicate, Alt+N insert, Alt+←/→ move
7. Stats strip (shots, total seconds, characters, longest shot, average)  8. Runtime warning (>90 s, >3 min) and empty-narration warning
9. Per-shot character counter + estimated seconds
10. New "เครื่องมือ" tab: find & replace across all narration (case option, live match count)
11. Apply view/camera to all shots  12. Auto-vary cameras (no repeats back-to-back)
13. Copy full script  14. Download script .txt  15. Download subtitles .srt  16. Backup script .json  17. Restore from backup (validated, undoable)

**App-wide**
18. Command palette (Ctrl/⌘+K)  19. Shortcut help (?)  20. Toast notifications  21. Offline banner
22. "Unsaved changes" badge + beforeunload guard  23. Page titles per route (with • when dirty)
24. Skip-to-content link  25. Scroll-to-top button  26. Reduce-motion switch (Settings / palette)

**Dashboard / Settings**
27. Time-of-day greeting  28. "Continue local draft" card  29. Quota ≥80% warning  30. Tip of the day
31. Local storage usage + clear cover cache  32. Clear local draft

**My Movies / Create / Story**
33. Pin ★ projects (pinned first, "pinned only" filter)  34. Grid / list view (remembered)
35. Multi-select + bulk delete  36. Export list as CSV (formula-injection safe)  37. "/" focuses search, Esc clears
38. Relative timestamps ("3 ชั่วโมงที่แล้ว")  39. Random idea button  40. Insert example script
41. Create form remembers unfinished text  42. Copy caption + hashtags

Validation: pure logic tests pass (`tsx scripts/test-features.ts`). A full `tsc`/`vite build` and in-browser click-through were NOT run in this environment (no network to install dependencies); a stub-based type check of all `src` showed no errors in the new code. Run `npm install && npm run build` and click through before deploying.

# NOAR v10.2 — Carousel removal + gallery tools

- Removed the banner carousel from the Dashboard (`BannerCarousel.tsx` and `public/banner/*`) and the unused `Carousel` in `Covers.tsx`.
- Dashboard: new **ทำต่อจากเรื่องล่าสุด** grid (4 latest projects) with totals (movies, shots, last edit).
- My Movies: **search by title**, **sort** (newest / oldest / name / most shots) and **genre filter**, with a result counter. The big "latest" card shows only when no search/filter is active.
- Client-only changes; no API, database or project-format changes.
- Validation: syntax transpile of changed files and sort/filter logic checked. Full `tsc`/`vite build` not run here (no network to install dependencies) — run `npm install && npm run build` before deploying.

# NOAR v10.0 — Heavyweight Cinematic SVG Production & Recovery

NOAR v10.0 builds on the existing web studio, accounts, D1 projects, R2 audio, Thai TTS, render/export pipeline, presets, player and saved-project format. The production director and vector workflow are upgraded to a three-model pipeline.

## Production model roles

| Model | Model ID | Responsibility | Must not do |
|---|---|---|---|
| GPT-OSS-20B | `@cf/openai/gpt-oss-20b` | Master Director: script, story arc, character bible, locations, shot plan, sound direction | Draw SVG assets |
| Muse Ember 1.1 | `meta/muse-ember-1.1` | Visual Supervisor: audit production brief and SVG source, identify visual/continuity defects | Rewrite narration or invent story assets |
| DeepSeek V4.1 Flash 1214 | `@cf/deepseek-ai/deepseek-v4.1-flash-1214` | SVG Artist/Engineer: create vector assets and repair selected assets | Change script, facts, character identity or shot order |

## Generation flow

1. Optional preflight questions: GPT-OSS asks up to four high-value questions; if the brief is clear, it asks none.
2. Master Director: GPT-OSS writes Thai narration and the production plan in the established tagged format.
3. Skill Intelligence: a versioned first-party Visual Production Skill Pack selects genre grammar and camera language. GPT-OSS receives the genre rules before writing; DeepSeek receives the selected detailed reference before drawing.
4. Deterministic handoff: `buildOutputG()` creates G1-G6, preserves narration, maps characters and locations to stable IDs.
5. SVG first pass: DeepSeek creates the background, character poses, props, effects and per-shot vector plan.
6. Visual supervision: Muse inspects the production brief and SVG source code, returns a bounded list of specific asset fixes. This is a source/design audit, not a rendered-pixel screenshot review.
7. SVG repair: DeepSeek receives only the selected repairable assets and instructions. Invalid patches are rejected; the first-pass art is retained.
8. Deterministic quality gate: sanitizer, viewBox checks, shape/detail checks, reference checks, duplicate checks, scene mapping and camera/layout rules.
9. Existing production renderer, audio sync, TTS, preview, project save and MP4 export continue to run.

## Important production guarantees

- User-supplied narration remains immutable.
- Character IDs, species, face, hair, outfit, silhouette and palette are continuity constraints.
- Location IDs map to fixed backgrounds; the script may use fewer locations when the story needs fewer.
- SVG is sanitized. Script, external images, external references, event handlers, unsupported tags and unsafe attributes are rejected.
- Visual repair is patch-based. It cannot overwrite an asset unless the replacement passes sanitizer and viewBox validation.
- Every AI call is charged against a request-wide and per-model budget. Provider-call failures release their reservation; interrupted streams remain conservatively reserved when final usage is unavailable.
- Existing saved projects remain readable; new projects record director, supervisor, artist, usage and quality metadata.

## Cloudflare setup

The current project uses the existing Workers AI binding named `AI` in `wrangler.toml`. The three model IDs above are called through that binding. DeepSeek 1214 requires Workers Paid or prepaid AI Gateway credits. GPT-OSS-20B and Muse Ember 1.1 have their own model pricing; see the model docs before production use.

No new API key is required in the code for the three models when using the configured Workers AI binding. Keep D1, R2, TTS and `ADMIN_KEY` settings unchanged.

## Skill pack

The source references live in `skills/noar-visual-production/references/`. They are first-party NOAR guidance (not a restored copy of the missing upstream huashu-art-motion repository). `npm run build:skills` generates `public/brain/skill.json`; this is also run automatically by `npm test` and before `npm run build`. The generated file is version-controlled and required by the Pages Functions bundle.

## Build and tests

```bash
npm install
npm run typecheck
npm run build
npm test
```

The test scripts mock Workers AI and D1. They verify orchestration, payload formats, budget guards, SVG sanitizer, patch safety and project assembly. They do **not** prove that the live providers return the desired quality. Run the live model smoke test and inspect exported MP4s before opening production to users.

## Previous versions

- v6.1: style presets, G1-G6 handoff, vector scenes and deterministic camera/layout rules.
- v5.x: direct vector rules, scene backgrounds and shot continuity.
- v7.0: initial GPT-OSS Director + Muse source audit + DeepSeek 1214 SVG workflow.
- v7.1: mandatory first-party Skill Intelligence, skill-pack build/test integration, Director + Artist skill injection and structural regression protection for SVG repair.


## v7.2 — Pixel-Level Visual Feedback (2026-12-15)

- Added `src/render/visual-feedback.ts`: deterministic pixel inspection for rendered frames (luminance, contrast, color-bucket diversity, occupied-pixel ratio).
- Added a Studio preview action, **ตรวจภาพจริงทุกฉาก**, which renders up to 12 representative timeline frames through the existing engine, builds a contact sheet, displays per-shot warnings, and allows the sheet to be saved.
- The audit is deliberately labelled Pixel QA. It is not represented as AI aesthetic judgement or Muse image understanding. Existing Muse source/design review remains separate.
- Restore the playback position after auditing; the audit does not alter production assets.

### Validation status
- Source changes are included. A full TypeScript/Vite build was not verified in this environment because dependency installation timed out. Run `npm install` and `npm run build` in the project environment before deployment.

# NOAR v8.0 — Production Integrity + Muse Raster Vision (2026-12-15)

v8.0 extends the existing production pipeline rather than replacing the project format or the studio workflow.

## v8.0 feature set

1. **Real raster review path:** the browser renders the actual movie frames into a contact sheet and sends that image to Meta Muse Ember 1.1 through the Meta Model API.
2. **Muse-to-DeepSeek repair loop:** Muse identifies existing SVG asset IDs; DeepSeek receives only the selected repairable assets and bounded instructions.
3. **Patch regression gate:** invalid SVG, unknown IDs, viewBox mismatches, or a lower structural quality result are rejected; the original vector remains intact.
4. **No narration rewrite:** raster review and vector repair operate on `production.vector`; narration and shot order remain outside the patch surface.
5. **Project ownership check:** the new review endpoint verifies the signed-in user owns the project (admin remains supported).
6. **Quota enforcement:** the review action consumes the existing AI quota and refunds it on request failure.
7. **Usage accounting:** Meta token usage is recorded as a separate `visual_review` event when the provider returns usage.
8. **No screenshot persistence:** the Meta request uses `store:false`; the NOAR endpoint does not save the submitted contact sheet.
9. **Payload limits:** image MIME is restricted to JPEG/PNG/WebP, base64 format is checked, and the request is capped at about 3 MB.
10. **Bounded network call:** Muse request has a 45-second timeout and sanitized provider errors.
11. **Full Production Integrity audit:** deterministic report covers timeline, narration, speakers, assets, vector references, duration, and scene coverage.
12. **Timeline ordering check:** identifies unsorted shots, overlaps, and unexplained gaps.
13. **Duration integrity check:** compares project duration with the final timeline boundary.
14. **Narration integrity checks:** flags empty lines, unusually long lines, and exact repeated narration.
15. **Character reference checks:** detects speaker IDs not present in the Character Bible.
16. **Vector map integrity:** verifies shot count, missing backgrounds, dangling actor/effect/HUD references, and vector coverage.
17. **SVG sanitizer hardening:** limits SVG node/depth counts, rejects non-finite or extreme geometry, caps path/point payloads, and restricts transform/paint values.
18. **SVG complexity audit:** checks background and character shape counts.
19. **Palette audit:** detects unusually narrow background palettes.
20. **Duplicate asset audit:** detects identical backgrounds or character assets.
21. **Camera variety audit:** flags repeated camera runs for review without forcing changes.
22. **Pixel luminance audit:** reports mean brightness and exposure extremes.
23. **Contrast audit:** flags flat or low-contrast frames.
24. **Color diversity audit:** measures quantized color buckets and saturation.
25. **Detail/edge audit:** estimates edge energy to flag unusually soft or detail-poor frames.
26. **Caption-safe-zone audit:** checks crowding in the top and bottom text zones.
27. **Wider shot sampling:** reviews up to 36 evenly distributed shots, not only the first 12.
28. **Contact Sheet report:** labels each sampled frame with its original shot number.
29. **JSON integrity export:** exports the deterministic audit and Pixel QA summary without embedding the image a second time.
30. **Preview performance:** React time/progress state updates are throttled to 5 Hz while frame drawing remains on the animation loop.
31. **Preview look correction:** the selected look is applied immediately to preview and audit frames.
32. **Project refresh handoff:** accepted server-side vector patches are returned to the studio store without rewriting the rest of the draft.
33. **Backward-compatible metadata:** new `meta.audit` and `meta.quality.rasterAudit` fields are optional; old projects remain readable.
34. **Freshness signature:** Muse refuses to review a stale server snapshot when the local script, shot settings, vector shot map, or asset inventory differs; save first.
35. **Metadata preservation on save:** project saves retain the Director Package, vector data, usage, direction and quality metadata; changing narration invalidates the old raster-review score.
36. **Non-destructive client handoff:** an accepted vector patch updates only vector/quality metadata in the current draft, preserving edits made while the review request was running.

## Enable Muse raster review

The standard generation pipeline still uses the existing Cloudflare Workers AI binding. True screenshot review uses Meta's separate multimodal Responses API because the Cloudflare model listing for this deployment exposes Muse Ember as text generation, while Meta's Model API explicitly supports image input.

In Cloudflare Pages → Settings → Variables and Secrets, add:

- `MUSE_API_KEY` as a **Secret** (never put the real key in `.dev.vars.example`, GitHub, or frontend code).
- Keep the existing `AI` Workers AI binding for DeepSeek SVG repair.

The key must come from Meta Model API and have access to `muse-ember-1.1`. If it is not configured, ordinary generation and Pixel QA continue to work; the Muse Vision button returns a clear configuration error. Muse requests use `store:false`. Provider usage and pricing are separate from the Workers AI binding and should be checked in the Meta dashboard.

## Quality and validation boundaries

- Production Integrity and Pixel QA are deterministic heuristics. They catch structural defects and suspicious visual properties; they cannot certify whether an image is beautiful or narratively correct.
- Muse raster review is a real image-input path only after `MUSE_API_KEY` is configured and a live request succeeds.
- DeepSeek repair still requires the existing Workers AI binding and a successful provider call.
- No live Meta or Cloudflare model request was made as part of this source-code build.
- Full `npm run build` could not be verified here because `npm install` timed out. Backend TypeScript modules were checked separately, and the new deterministic audit test was executed successfully. Run the full install, typecheck, build, and test suite in the deployment environment before publishing.

## NOAR v9.0 — Advanced Production Integrity

v9.0 adds deterministic Character DNA source fingerprints, shot pacing and static-motion checks, scene/background continuity hints, narration density checks, and browser-side audio buffer quality inspection. The Muse repair gate now compares immutable narration/character/shot-map data and rejects character asset palette or viewBox identity drift. Visual-review freshness signatures now detect same-length SVG edits and Character Bible changes.

See `docs/PRODUCTION-V9.0-ADVANCED.md` for advanced audit capabilities and `docs/PRODUCTION-V10.0-RECOVERY.md` for version history, rollback, and validation boundaries.

## v10.0 — Recovery & Change Safety

- Added automatic D1 project snapshots before project edits and Muse SVG repair.
- Added project version listing, manual snapshots, and one-click rollback from the Movie Studio.
- Retains the latest 30 snapshots per project; rollback first snapshots the current state.
- Project saves and rollbacks use compare-and-swap to reject stale concurrent writes (HTTP 409) instead of silently overwriting newer edits.
- Snapshot payloads remain server-side; the browser receives version metadata only.

Version history is created lazily by the API and requires the existing D1 database. The first edit after this upgrade creates the first snapshot; older historical states cannot be reconstructed retroactively.
