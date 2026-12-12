# NOAR Full Quality System Update

Scope: AI generation and quality assurance only. Payment-related files were not modified.

## Updated
- `shared/director.ts`
  - Expanded deterministic `reviewPlan()` checks beyond props: story hook/ending, duplicate dialogue, repeated phrases, dialogue density, shot duration/pacing, camera language, visual intent, action variety, lighting/atmosphere coverage, scene/background consistency warnings, character/speaker continuity, world/prop logic, HUD/FX density, transitions, cards, and narration completeness.
  - Expanded Executive Creative Director instructions to require review of story structure, hook/payoff, dialogue, pacing, scenes, characters, action/props, camera/composition, lighting, HUD/FX, audio/timeline, and renderer compatibility.
- `scripts/test-quality-gate.ts`
  - Added regression checks for multiple quality dimensions, not only prop/location logic.

## Validation
- Targeted TypeScript check passed for `shared/director.ts`, `shared/brain-v3/direct.ts`, `shared/brain-v3/quality.ts`, `server/brain-v3.ts`, and `shared/budget.ts` using global `tsc`.
- Full application build and runtime integration tests were not run because dependencies (`node_modules`) are not installed in this environment and no live Cloudflare AI credentials/runtime are available.
- The deterministic checks are heuristics. Semantic story quality, actual audio sync, and rendered visual quality still require live model + renderer tests.

## Not changed
- Payment gateway, wallet, top-up, payment verification, and billing flows.
