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

On macOS, the wizard opens Finder so you can choose the storage folder visually. In terminal-only environments, it falls back to a typed path. The wizard writes `~/.pixdrawer-server/config.json`, creates the storage folder, prints the exact API URL and bearer token for the iPhone app, and generates a bearer token if needed. In an interactive terminal, setup and server startup also print a QR code that opens Pixdrawer directly in the Add Server form with those fields prefilled and starts a connection test. The server binds to local interfaces when a private LAN address is available, so devices on the same Wi-Fi can connect with the bearer token.

Local test:

```sh
npm run dev -- --host 127.0.0.1 --token pixdrawer-dev
```

Same-Wi-Fi test:

```text
Server URL: http://<mac-wifi-ip>:8787/api/v1
Bearer token: pixdrawer-dev
```

The setup link has this shape:

```text
pixdrawer://server/add?url=<server-url>&token=<bearer-token>&name=<server-name>&autotest=1
```

## CLI Options

```sh
pixdrawer-server --host 0.0.0.0 --port 8787 --token <token> --data-dir ~/.pixdrawer-server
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
