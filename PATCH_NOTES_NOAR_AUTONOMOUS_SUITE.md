# NOAR Autonomous Production Suite

## Scope
Implements the seven requested capabilities across the story-generation pipeline. The Payments subsystem was not changed.

## 1) Autonomous Research
- Keeps the existing GLM Brain Researcher step and connects its selected questions to the main NOAR Brain retrieval.
- Carries retrieved knowledge into creation, visual direction, and quality review.
- Uses the full logical Neurons budget already configured by the project; actual Cloudflare model token/rate limits still apply.

## 2) AI Debate System
- GLM proposes two distinct creative directions, trade-offs, story promise, conflict, visual motifs, and risks.
- Gemma receives the proposal and is explicitly allowed to accept, combine, modify, or reject it.
- GLM then critiques the created script; Gemma revises only where the critic identifies actionable issues.
- Debate stages and decisions are included in the Brain report.

## 3) Creative Director
- Strengthens the script-stage creative brief: promise, conflict, stakes, escalation, turning point, climax, payoff, character-driven humor/emotion, and visualizable events.
- Keeps user intent, supplied facts, and restrictions as hard constraints.
- Retains the existing Executive Creative Director visual-direction system.

## 4) Iterative Quality Loop
- Script review now supports up to three critique/revision/QA rounds.
- Revision may adjust title, hook, tone, ending, caption, hashtags, and selected shot dialogue/scene/timing.
- Character roster and shot count remain locked; unsupported facts/numbers and regressions are rejected.
- Existing visual revision loop continues until it passes, stalls, or exhausts available provider capacity.

## 5) Story Continuity Memory
- Adds user-scoped D1 memory tables, created automatically when first used.
- Builds a compact story bible for cast, scene order, recurring props, and object-state continuity.
- Supplies relevant prior continuity notes to later work without mixing unrelated users' memories.

## 6) Renderer Reality Check
- Adds a backend preflight against the same catalog constants used by the Director for backgrounds, items, camera, pose, held props, FX, HUD, transitions, and timing.
- Records compatibility results in the Brain report and blocks persistence when a catalog mismatch is found.
- Existing client renderer `OP.load` validation remains the final runtime check before rendering.

## 7) Self-Learning Evaluation
- Stores compact, user-scoped QA lessons and continuity summaries in D1; it does not rewrite the source Brain JSON automatically.
- Loads relevant lessons into future research/creation/visual prompts.
- Retains the latest 40 memory and learning records per user.

## Additional fixes
- Removed a duplicate `INSERT OR REPLACE` in Brain report persistence.
- Added `npm run test:quality` for the expanded quality-gate test script.
- Added regression checks for renderer compatibility, continuity context, and safe script patching.

## Verification
- Strict targeted TypeScript check passed for the modified backend/director files.
- Focused quality tests passed: Quality Gate, comprehensive checks, Renderer Reality Check, Story Continuity, and iterative script-revision safety.
- Full Vite application build and live Cloudflare Workers AI/D1/renderer integration were not run in this environment because project dependencies and Cloudflare runtime credentials are not installed here.
