# NOAR v7.0 — Model Integration Test Report

## Configured production models

| Role | Model ID | API surface |
|---|---|---|
| Master Director | `@cf/openai/gpt-oss-20b` | Workers AI Chat Completions (`messages`) |
| Visual Supervisor | `meta/muse-ember-1.1` | Workers AI Responses (`input`, `max_output_tokens`) |
| SVG Artist / Repair | `@cf/deepseek-ai/deepseek-v4.1-flash-1214` | Workers AI Chat Completions (`messages`) |

## Orchestration tests

The test suite now covers:

- AI-created story: GPT-OSS → DeepSeek first pass → Muse review → DeepSeek patch.
- User script: no Director rewrite; DeepSeek first pass → Muse review → DeepSeek patch.
- Muse Responses API output and usage parsing.
- Model-specific reasoning settings and request payloads.
- Request-wide and per-model budget reservations.
- SVG sanitizer, viewBox ratio checks, safe patch application and source-level quality audit.
- Existing story/shot count and narration preservation.

Run:

```bash
npm test
```

## Test status and limits

- The scripts use mocked model responses. A passing mock test proves the application wiring and deterministic validation paths, not live model quality.
- Muse reviews SVG source code and the production brief. It is not currently given a browser-rendered screenshot, so the review must not be described as pixel-level visual inspection.
- Live Workers AI inference, actual SVG aesthetics, cross-pose identity, Thai typography in the player, audio sync and final MP4 quality must still be checked in a deployed environment.
- DeepSeek 1214 is a Workers Paid / prepaid AI Gateway model. Muse Ember 1.1 is a third-party model routed through Cloudflare Workers AI; verify account access and billing before production.
