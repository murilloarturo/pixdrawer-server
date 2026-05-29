# Pixdrawer Server Agent Guide

These instructions are the shared source of truth for AI agents working on `pixdrawer-server`.

## Project Purpose

`pixdrawer-server` is the local-first companion server for the Pixdrawer iOS app. It runs on a user's Mac, NAS, or trusted home machine, exposes a Bearer-token REST API, and stores only the media and metadata that the user explicitly uploads from Pixdrawer.

## Architecture

- Keep runtime code in `src/`.
- Keep API route handling in `src/server.ts`.
- Keep filesystem persistence in `src/storage.ts`.
- Keep argument and environment parsing in `src/config.ts` and `src/cli.ts`.
- Keep tests in `test/`.
- Keep user-facing protocol and install docs in `docs/`.
- Do not add cloud upload behavior. This server is local/LAN first unless the user explicitly asks for a remote deployment mode.

## Commands

```sh
npm install
npm run build
npm test
npm run lint
npm run format:check
npm run dev -- --token pixdrawer-dev --host 127.0.0.1
```

To test with an iPhone on the same Wi-Fi:

```sh
npm run dev -- --host 0.0.0.0 --token pixdrawer-dev
```

Then configure Pixdrawer with `http://<mac-ip>:8787/api/v1`.

## Security Rules

- Require a Bearer token for API routes.
- Default binding should stay local-only (`127.0.0.1`) unless the user opts into LAN access.
- Never log bearer tokens except the generated temporary token at startup.
- Never store secrets in source control.
- Do not add external network calls for media upload, telemetry, analytics, or indexing without explicit user approval.
- Normalize folder paths and avoid filesystem path traversal.

## API Compatibility

The server must stay compatible with Pixdrawer iOS `RESTRemoteStorageProvider`:

- `GET /api/v1/health`
- `GET /api/v1/photos`
- `GET /api/v1/photos?folder_path=/folder`
- `POST /api/v1/photos` multipart with `metadata` and `file`
- `GET /api/v1/photos/:id/file`
- `GET /api/v1/photos/:id/analysis`
- `PUT /api/v1/photos/:id/analysis`
- `DELETE /api/v1/photos/:id`
- `GET /api/v1/folders`
- `POST /api/v1/folders`
- `GET /api/v1/albums`
- `POST /api/v1/albums`

When changing payloads, keep old fields readable unless the iOS app is updated in the same change.

## Git Collaboration

- Check `git status --short` before editing.
- Do not revert unrelated user or agent changes.
- Keep commits scoped and runnable.
- Use `Arturo Murillo <amurillop90@gmail.com>` for commits.
- Before committing, run `npm test` unless the change is docs-only.
