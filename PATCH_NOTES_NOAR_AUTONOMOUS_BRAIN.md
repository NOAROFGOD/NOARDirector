# NOAR Autonomous Brain Exploration

## What changed
- Added an `explore` retrieval profile that searches across the main brain's craft cards, expansion entries, core principles, V2 skills, V3 scenarios, doctrine, and all five bank families (recipe, shot, prop, environment, dramatic).
- Added a GLM Brain Researcher step before script creation. It is allowed to propose 3–5 task-specific knowledge questions instead of receiving only fixed retrieval categories.
- Enabled model thinking for this research step and constrained its visible output to structured research questions; hidden chain-of-thought is not requested or exposed.
- The questions are combined into a broad retrieval query. Retrieved knowledge is added to the council context and the Creator context.
- Exploration usage is recorded in the same per-story Neurons budget and Brain report. If the optional exploration call fails or produces no valid questions, the regular Brain retrieval path continues.
- Added integration-test mock coverage for AI-generated research questions and broad retrieval profile assertions.

## Limits and safeguards
- “100%” means the application no longer imposes a small fixed retrieval profile for the exploration step; it does not bypass Cloudflare model token limits, rate limits, request timeouts, or available Neurons.
- The researcher proposes retrieval questions, not unrestricted file-system access. It can search only the deployed `public/brain/noar-brain.json` knowledge base.
- The exploration step is bounded to 3–5 questions and a 5,200-character context payload to prevent unbounded loops and prompt overflow.
- Payments and payment flows were not changed.

## Validation
- Targeted TypeScript check passed for `functions/api/generate.ts`, `server/brain-v3.ts`, `shared/brain-v3/retrieve.js` (runtime smoke test), and related backend modules.
- Retrieval smoke test against the actual 13.7 MB brain JSON returned 13+ knowledge items for representative broad queries.
- Full app build and the full integration test were not run because project dependencies (`node_modules`) are not installed in this environment.
