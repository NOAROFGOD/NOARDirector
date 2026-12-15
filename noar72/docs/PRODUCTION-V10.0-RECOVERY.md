# NOAR v10.0 — Recovery & Change Safety

## Implemented

1. D1 table `project_versions` is created lazily by the authenticated API guard, with an index by project and creation time.
2. Every successful project edit attempts to snapshot the previously stored JSON before saving the new production.
3. Muse Vision review/repair snapshots the previous production before applying its guarded SVG changes.
4. The Movie Studio exposes a version history panel, supports manual snapshots, displays timestamp/reason/title, and allows explicit rollback confirmation.
5. Rollback creates a safety snapshot of the current state first, validates the target production shape, and uses compare-and-swap against the current database payload.
6. Only the newest 30 snapshots per project are retained. Snapshot data is not sent to the browser during listing.
7. Normal project edits now use compare-and-swap. A stale write returns HTTP 409 instead of overwriting a newer edit.

## API

- `GET /api/projects/:id/versions` — list version metadata.
- `POST /api/projects/:id/versions` with `{ "action": "snapshot" }` — create a manual snapshot.
- `POST /api/projects/:id/versions` with `{ "snapshotId": "..." }` — restore a version.

Both routes use the existing authenticated project ownership guard.

## Limitations / operations

- Existing D1 database is used; no manual migration command is required because the table and index are created lazily by `guard`.
- The first snapshot is created only after this version is deployed and a project is edited or visually reviewed. Historical versions from before v10.0 cannot be recovered.
- Retention is capped at 30 snapshots per project. This is a count-based policy, not a storage-byte quota.
- Snapshot creation and the subsequent compare-and-swap write are separate D1 operations. A rare concurrent edit can leave an extra snapshot even when the attempted save receives HTTP 409; the newer project data is not overwritten.
- Rollback restores the saved production JSON, not browser-local audio buffers or exported video files.
- Full deployment, live D1 concurrency tests, provider API tests, and device/browser matrix tests require the user's Cloudflare environment and credentials and were not executed in this workspace.

## Validation performed in this workspace

- Backend TypeScript semantic check passed for the modified project API, version API, visual-review API, server library, and audit modules.
- TS/TSX transpile syntax checks passed for the modified React and API files.
- Deterministic tests passed: advanced production audit, production audit, audio quality, and project-version snapshot helper.
- ZIP integrity check passed after packaging.
- Full dependency installation timed out in this environment. Therefore full `npm run typecheck`, `npm run build`, and the complete package test script were not verified.
