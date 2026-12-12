# NOAR Creative Intelligence — LEMO capability transfer

This integration adapts selected Lemo-Opuscar directing methods to NOAR's existing 9:16 paper-cut film pipeline. It does **not** replace NOAR's renderer, character library, scene IDs, audio engine, export pipeline, authentication, billing, or data model.

## What is now integrated

- **Automatic creative profile routing** in `shared/creative-intelligence.ts`: the brief/genre selects a directing profile (cinematic story, visual investigation, precision explainer, picture book, ink & shadow, watercolor atmosphere, graphic editorial, or mechanical model).
- **Director prompt integration** in `shared/director.ts`: the Creator receives the selected visual grammar, camera grammar, palette/light direction, signature move, sound direction, and a quality gate.
- **Visual Director integration**: the visual-review prompt now enforces anticipation/action/follow-through, readable silhouettes, motivated camera moves, contrast, transitions with purpose, and one memorable image at the climax.
- **Style reference catalog**: `public/lemo-style-references/catalog.json` contains the 100 style metadata entries found in the supplied LEMO snapshot. Three licensed poster references are included for visual investigation, newsreel, and watercolor.

## How it behaves

NOAR selects a profile automatically from the topic and genre. The profile is translated into choices the current NOAR renderer already understands: shot scale, camera movement, staging, lighting, atmosphere, palette guidance, and prop selection. The system does not request new scene IDs or pretend that NOAR can render LEMO's separate WebGL/3D pipelines. Existing production JSON remains compatible (`noar.production/1`).

## LEMO methods adapted

1. Hook in the opening seconds; one subject, one goal, one turn, and an ending that echoes the opening.
2. Plan a visual arc: hook → context → rising stakes → turn/climax → consequence/ending.
3. Give each shot one clear visual idea and a motivated framing/camera move.
4. Use anticipation, action, and follow-through for meaningful movement.
5. Keep palette, lighting, silhouette, and visual hierarchy readable on a vertical phone screen.
6. Tie sound effects to visible actions; use ambience, foley, and music as distinct layers where NOAR's audio pipeline supports them.
7. Vary pace and use deliberate quiet before an important reveal.
8. Check continuity, text readability, subject scale, and empty/unclear transitions before delivery.

## Not ported (intentionally)

LEMO's standalone deterministic frame renderer, Three.js/WebGL post-processing, Python sample-based score engine, separate TTS/ASR tools, and 100 individual demo implementations are not copied into NOAR. NOAR already has its own rendering, audio, TTS, and export implementations; replacing them would increase risk and break compatibility. The style catalog is a reference library, not a claim that every LEMO style has been recreated pixel-for-pixel in NOAR.

## Visual reference assets and attribution

The three poster images in `public/lemo-style-references/` are from Lemo-Opuscar and are included under the entries in its `REUSE.toml` for those poster files (CC-BY-4.0 combined with public-domain source material). Credit: **Lemo-Opuscar by Lemomo (LemoLab)**, https://github.com/lemomo-ai/lemo-opuscar. The original source material retains its own terms. Changes: copied as visual references; no image retouching.

The LEMO documentation is licensed CC BY-NC 4.0. This migration uses an original adaptation of directing concepts for this project; it does not redistribute LEMO's Markdown guides or individual `STYLE.md` files. The LEMO code library is MIT-licensed, but no LEMO runtime code was required for this integration.

## Validation

Run:

```bash
npm run typecheck
npm run test:director
npm run build
```
