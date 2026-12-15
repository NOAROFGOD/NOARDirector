# NOAR Visual Production Skill Pack

## Current implementation

The original upstream `skills/huashu-art-motion` folder referenced in earlier documentation is not present in either supplied archive (v6.1 or v7.0). The v7.1 release does not fabricate a restoration or claim upstream provenance. It includes a first-party NOAR skill pack written against the current SVG renderer and camera vocabulary.

| Source | Purpose |
|---|---|
| `skills/noar-visual-production/references/animation-grammar/` | Seven genre-specific visual grammars |
| `skills/noar-visual-production/references/camera-language.md` | Shot scale, camera movement, eyeline and camera decision rules |
| `scripts/build-skill-pack.mjs` | Validates required files and generates the runtime JSON |
| `public/brain/skill.json` | Runtime bundle consumed by the Worker |
| `server/skill-reader.ts` | Extracts only the relevant sections for a selected grammar |
| `shared/skill/direction.ts` | Deterministic camera/storyboard lint and repair |
| `scripts/test-skill.ts` | Tests grammar selection, deterministic repair, source references and prompt injection |

## Runtime flow

1. Select a topic grammar from the topic and brief.
2. Inject the concise grammar into GPT-OSS before script and storyboard generation.
3. Re-select/refine grammar after narration exists.
4. Read the matching genre reference and camera-language reference from the generated skill pack.
5. Inject those references into DeepSeek's SVG generation prompt.
6. Apply deterministic camera/layout repair without changing narration.

## Build and test

```bash
npm run build:skills
npx tsx scripts/test-skill.ts
npm test
```

The skill build and tests do not call AI and do not spend Neurons. Missing reference files or missing runtime JSON fail the test instead of silently skipping the reader.

## Visual quality boundary

Muse currently reviews the production brief, SVG source excerpts and structural metadata. It is explicitly not a pixel-level screenshot reviewer. The deterministic quality gate checks SVG validity, asset references, viewBox, geometry density, palette/lighting heuristics, duplicates and patch regression. A rendered contact-sheet vision loop remains a separate future implementation and must not be reported as active until browser capture and image-input inference are integrated and tested.
