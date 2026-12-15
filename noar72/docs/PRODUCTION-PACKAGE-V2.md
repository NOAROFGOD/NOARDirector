# NOAR Production Package v2

## Purpose

`shared/pipeline.ts` now builds an explicit G1-G6 Director Package while preserving the legacy `version`, `g1`, `g2`, `g3g4`, `g5`, and `g6` fields used by existing NOAR code. New fields are additive and optional when read from older projects.

## Director output contract

`shared/directors.ts` accepts the existing line-oriented script format plus:

- `D|mode|audience|emotion|visual style|preset|palette|lighting|camera language|narrative structure|pacing|ending`
- `C|name|role|species=...;age=...;gender=...;body=...;height=...;face=...;hair=...;outfit=...;accessories=...;colors=...;personality=...;expressions=...;movement=...;silhouette=...`
- `S|scene|immutable narration`
- `V|shot number|action|pose|emotion|camera|composition|lighting|atText|appearAtText|holdAfter`
- `M|mood|BPM|key|major/minor|intro,build,climax,ending|ambient|SFX|ducking intent`

Older responses containing only T/C/S/E remain readable. Missing creative fields are not fabricated as factual data; the producer is instructed to interpret unspecified visual details within G1-G6.

## Producer contract

`buildVectorMessages()` sends the full structured G1-G6 package. DeepSeek must preserve narration, use stable character-to-asset mapping (`C1=a1`, `C2=a2`, etc.), and return a VectorPlan. `parseVectorPlan()` first parses complete JSON, then recovers complete SVG assets and complete shot objects from a truncated response. Every asset must pass the existing SVG sanitizer and the expected viewBox family before it is retained.

## Persistence and compatibility

The validated Director Package is saved as optional `production.directorPackage`. Older projects without this field remain valid. The renderer continues to consume the existing `production.vector` and legacy story/plan structures; the new package is metadata and a reproducible production handoff, not a replacement renderer schema.

## Verification

The shared modules were typechecked independently with the globally available TypeScript compiler. Parser and package behavior were exercised against the repository fixture and synthetic valid/truncated model responses. A full Vite build and real Workers AI / browser / device export test were not run because dependencies could not be installed in this environment.
