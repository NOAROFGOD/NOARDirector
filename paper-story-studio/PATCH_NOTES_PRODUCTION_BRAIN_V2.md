# NOAR Production Brain V2 integration

- Added `public/knowledge/noar-production-brain-v2.txt` (11.02 MB) as a Cloudflare Pages static asset.
- Added `shared/brain.ts`: per-request topic retrieval from the V2 knowledge base, with 10-minute isolate cache and hard failure if the asset is unavailable.
- Updated `/api/generate`: GLM pre-production consultation → Gemma creation and visual planning → GLM executive review. Retrieved knowledge is supplied to each relevant stage.
- Kept `noar.production/1`, renderer vocabularies, user-script locking, and the existing 940-Neuron generation ceiling.
- Deploy the Pages project again after merging this ZIP.
