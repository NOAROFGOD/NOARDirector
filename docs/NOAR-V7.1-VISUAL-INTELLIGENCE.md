# NOAR v7.1 — Visual Intelligence & Quality Gate

## What changed

- Added a first-party NOAR Visual Production Skill Pack with seven genre grammars and one camera-language reference.
- Added a deterministic build step: `npm run build:skills` creates `public/brain/skill.json` from the versioned Markdown source files.
- Made the Skill Reader mandatory in tests. Missing pack files now fail the test instead of silently skipping.
- The selected grammar is supplied to GPT-OSS Master Director before script generation and the detailed selected skill is supplied to DeepSeek before SVG generation.
- Muse Ember reviews the immutable production brief and SVG source metadata/source excerpts. It must not claim to have inspected rendered pixels.
- DeepSeek repairs only the asset IDs Muse identified. Patches pass SVG sanitization and viewBox validation.
- Added a structural regression gate: a repair is rejected if deterministic SVG QA score decreases or issue count increases.

## Agent responsibilities

1. GPT-OSS-20B — Master Director: story premise, Thai dialogue, narrative arc, Character Bible, location bible, storyboard, shot direction, style preset and factual constraints.
2. DeepSeek V4.1 Flash 1214 — SVG Artist/Engineer: first-pass vector artwork, scene assets, poses, props, effects and targeted repair patches.
3. Muse Ember 1.1 — Visual Supervisor: review production brief and SVG source/design metadata, identify high-impact asset-level corrections. The current Workers AI integration is source/design review, not screenshot-based visual perception.
4. NOAR deterministic Quality Gate — SVG sanitization, viewBox checks, asset references, shot counts, duplicates, shape density, palette/lighting heuristics and repair regression checks.
5. Existing Renderer — final composition, motion, audio sync and export.

## Skill pack provenance

The original third-party `skills/huashu-art-motion` folder described in older documentation is absent from both supplied archives. This release therefore does not claim to restore or redistribute that upstream repository. The new Markdown references are first-party NOAR production guidance, written for the current renderer vocabulary and constraints. They can later be replaced or supplemented with a verified upstream checkout and its license.

## Important limitation

A true pixel-level feedback loop requires rendering the complete scenes to raster images and passing those images to a vision-capable review endpoint. The current production request only passes SVG source and production metadata to Muse; it does not create a screenshot or claim pixel-level inspection. The pipeline preserves this distinction in prompts and metadata. Do not label this source audit as a rendered-frame visual review.

## Build and test

- `npm run build:skills`
- `npx tsx scripts/test-skill.ts`
- `npm test`
- `npm run build`

The skill build is local and requires no AI inference or Neurons.
