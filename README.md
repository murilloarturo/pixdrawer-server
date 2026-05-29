# Pixdrawer Server

Local-first photo server for Pixdrawer. It stores selected photos and videos on a machine the user controls, browses server folders, recreates albums, and imports media back later.

Status: early CLI/API prototype.

## Why This Exists

Pixdrawer should never require users to give their photo library to a third-party cloud. This server is designed to run on hardware the user controls:

- a Mac helper app that talks to this localhost server,
- a NAS or home server with its own secure local service,
- or a future packaged desktop/helper install.

The iOS app remains private. This server is public so users can inspect what runs on their machine.

## Requirements

- Node.js 20 or newer.
- A writable data directory for media and metadata.

## Install For Development

```sh
git clone git@github.com:murilloarturo/pixdrawer-server.git
cd pixdrawer-server
npm install
npm test
```

## Run

Guided setup:

```sh
npm run dev -- setup
```

When installed globally or through Homebrew:

```sh
pixdrawer-server setup
pixdrawer-server
```

The wizard writes `~/.pixdrawer-server/config.json`, creates the storage folder, prints the local API URL, and generates a bearer token if needed. The server binds to `127.0.0.1`; it does not open a Wi-Fi/LAN port.

Local-only:

```sh
npm run dev -- --token pixdrawer-dev
```

Local test:

```text
Server URL: http://127.0.0.1:8787/api/v1
Bearer token: pixdrawer-dev
```

## CLI Options

```sh
pixdrawer-server --host 127.0.0.1 --port 8787 --token <token> --data-dir ~/.pixdrawer-server
```

Environment variables are also supported:

```text
PIXDRAWER_HOST
PORT
PIXDRAWER_TOKEN
PIXDRAWER_DATA_DIR
PIXDRAWER_API_PREFIX
PIXDRAWER_CONFIG
```

If no token is provided, the server generates a temporary token at startup. Use an explicit token for real use so the iPhone can reconnect later.

## Storage Layout

```text
<data-dir>/
  db.json
  media/
    <remote-photo-id>/
      original.jpg
  analyses/
    <remote-photo-id>.json
```

The server stores media bytes and metadata. Pixdrawer iOS still owns review logic, duplicate decisions, album suggestions, and any paid subscription behavior.

## API

See [docs/API.md](docs/API.md).

## Homebrew

The first Homebrew path will use GitHub Releases plus a separate tap repository:

```text
github.com/murilloarturo/pixdrawer-server
github.com/murilloarturo/homebrew-pixdrawer
```

See [docs/HOMEBREW.md](docs/HOMEBREW.md).

## License

MIT.
