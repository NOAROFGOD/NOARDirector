# NOAR v7.1 — Heavyweight Production Specification

## 1. Design principles

NOAR is a production pipeline, not a one-shot prompt. Every model receives a bounded role, a versioned handoff and explicit acceptance criteria. The narration and character bible are immutable once approved by the Director. The Artist may improve drawing quality but cannot alter story facts or identity. The Supervisor can recommend repairs but cannot silently rewrite the source assets.

## 2. Model responsibilities

### GPT-OSS-20B — Master Director

- Interprets the user's intent, audience, tone, duration and constraints.
- Builds a narrative arc: hook, setup, escalation, turn, payoff.
- Writes natural spoken Thai with varied cadence and one core idea per shot.
- Creates a Character Bible with species, silhouette, body proportions, face, hair, wardrobe, accessories, palette and movement style.
- Plans 2–5 story-relevant locations instead of forcing scene changes.
- Creates shot-level action, pose, emotion, composition, camera, lighting, timed text and asset IDs.
- Avoids fabricated facts, statistics, dates, quotes and citations.
- Asks no more than four preflight questions, and only when answers materially change the script or visual plan.

### Muse Ember 1.1 — Visual Supervisor

- Reads G1-G6, the shot map and bounded SVG source excerpts.
- Reviews focal hierarchy, silhouette readability, depth layers, palette discipline, lighting, material cues, negative space, scene distinction and cross-pose identity.
- Returns structured findings with severity and concrete asset-level repair instructions.
- Never changes narration, facts, character count, IDs, shot order or locations.
- The current pass is a source/design audit. It does not claim to inspect a rasterized browser screenshot.

### DeepSeek V4.1 Flash 1214 — SVG Artist / Engineer

- Produces full-scene backgrounds, character poses, props, crowds, effects and shot references.
- Uses the selected style preset and stable character identity.
- Draws with the SVG subset supported by `shared/svg-art.ts`.
- Repairs only assets identified by Muse and only through a bounded JSON patch.
- Does not alter narration, facts, shot order, character IDs or the Character Bible.

### v7.1 Skill Intelligence

A first-party NOAR skill pack is versioned under `skills/noar-visual-production/references/`. The selected grammar is sent to GPT-OSS before script generation; the detailed genre and camera references are read and injected into DeepSeek SVG generation. The generated runtime bundle is `public/brain/skill.json`. `npm test` fails if the skill pack is missing or not wired into the SVG prompt.

### v7.1 Repair regression protection

A DeepSeek patch is accepted only when it passes the SVG sanitizer and viewBox validation and does not reduce the deterministic structural QA score or increase the issue count. Otherwise the original first-pass art is retained.

## 3. Pipeline state machine

`PREFLIGHT → SKILL_GRAMMAR → DIRECTOR_SCRIPT → OUTPUT_G_VALIDATE → SVG_FIRST_PASS → MUSE_SOURCE_AUDIT → SVG_PATCH (optional, regression-gated) → DETERMINISTIC_QUALITY_GATE → BUILD_PRODUCTION → SAVE → RENDER`

A model failure is isolated where possible. Muse failure does not discard valid first-pass SVG. A failed or invalid patch never replaces the original asset. A DeepSeek first-pass failure preserves the script and creates procedural background fallback art with an explicit warning.

## 4. Handoff contract

- `G1`: project intent, style preset, palette, light, camera language, locations and art direction.
- `G2`: immutable character identity and continuity rules.
- `G3`: immutable narration and timing estimates.
- `G4`: scene and shot composition, action, pose, assets and camera direction.
- `G5`: sound design intent; no invented music metadata.
- `G6`: global continuity and factual constraints.

The current `OutputG` schema is preserved to maintain compatibility with the existing renderer and saved projects.

## 5. SVG acceptance checks

- Sanitizer rebuilds markup from an allowlist; no scripts, event handlers, external images, external URLs, text nodes or unsupported filters.
- Background/effect/HUD viewBox ratio: 108:192.
- Character/prop viewBox ratio: 60:100.
- Backgrounds need sufficient geometry, a controlled palette and lighting gradients.
- Character assets need readable silhouette and enough geometry to distinguish face, body, limbs and outfit.
- Every shot reference must resolve to an existing asset.
- Every planned location must resolve to a matching background; procedural background fallback is used only when the Artist misses one.
- Duplicate backgrounds or character poses are flagged for review.
- Patch assets must match an existing ID and pass sanitizer plus viewBox validation before replacement.

## 6. Budget policy

The application uses a USD-normalized internal unit for predictable per-request ceilings. Rates are stored by exact model ID in `shared/budget.ts`; request-wide and per-model reservations happen before inference. Actual provider usage replaces estimates when available. If usage is absent, the full requested output allowance is charged conservatively.

The budget is intentionally split to reserve capacity for the initial SVG pass, Muse review and a DeepSeek repair pass. Any change to model pricing or token rates must update `RATES` and the test expectations together.

## 7. Known limitations / next production gate

- The Muse review currently inspects SVG source and structured production data, not a browser-rendered contact sheet.
- The deterministic audit measures SVG structure and references; it cannot prove artistic quality by itself.
- Live model behavior, output truncation, real account billing, actual browser rendering and MP4 export remain deployment tests.
- A later upgrade can add a browser-rendered contact sheet capture and a visual review endpoint, allowing Muse/DeepSeek vision to inspect actual rendered frames. Do not describe that as active until implemented and tested.
