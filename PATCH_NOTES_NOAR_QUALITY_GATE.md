# NOAR Quality Gate & Revision Patch

## Scope
AI generation, Brain Critique/Revision, visual direction, renderer payload serialization, Neuron allocation. Payment systems were not modified.

## Changes
- Removed fixed per-stage Neuron budget shares and the separate question-stage budget reservation. Requests still obey real provider/model token and rate limits.
- Made Brain Critique fail closed: malformed/incomplete scoring, low score, failed critique, failed revision, or unsuccessful QA can no longer silently return the original draft as a passed draft.
- Added conservative JSON recovery for fenced JSON, provider preambles, and trailing commas. It does not invent missing fields or fabricate content.
- Added up to four quality-driven visual revision passes. Each pass sends current visual issues to the Director, rebuilds the candidate, and re-runs deterministic checks. Unresolved issues or no improvement stop the job before persistence.
- Assistant Director failure or inability to allocate output now blocks successful completion instead of silently accepting the initial visual plan.
- Added semantic checks for obvious vehicles inside indoor backgrounds, handheld phones not attached to a character, and held props without a character.
- Fixed a renderer payload defect: `pose` and `hold` metadata is now serialized onto the actual character object. A phone held by a character is removed from the standalone prop list to prevent duplicate/floating phone rendering.
- `meta.quality.reviewed` is true only when the visual gate is clean and the Assistant Director completed successfully.
- Updated README budget/quality documentation.

## Validation
- TypeScript diagnostics were checked for the edited backend/shared files; no diagnostics were reported for those files.
- Full project typecheck/build could not be completed because this extracted archive has no `node_modules` (React and other dependencies are unavailable in the environment).
- Existing test scripts contain assertions for the previous fail-open/fallback behavior and old 940/4940 Neuron caps; those expectations need updating before the old suite can be used as a release gate.
- Live Cloudflare Workers AI integration and browser rendering were not available here, so provider-specific behavior and final rendered visuals still require deployment testing.
