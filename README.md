# Pixdrawer Server

Local-first photo server for Pixdrawer. It lets the iPhone app upload selected photos and videos to a Mac or trusted home server, browse server folders, recreate albums, and import media back later.

Status: early CLI/API prototype.

## Why This Exists

Pixdrawer should never require users to give their photo library to a third-party cloud. This server is designed to run on hardware the user controls:

- a Mac on the same Wi-Fi,
- a NAS or home server,
- or a future packaged desktop/helper install.

The iOS app remains private. This server is public so users can inspect what runs on their machine.

## Requirements

- Node.js 20 or newer.
- A trusted local network if connecting from an iPhone.
- A writable data directory for media and metadata.

## Install For Development

```sh
git clone git@github.com:murilloarturo/pixdrawer-server.git
cd pixdrawer-server
npm install
npm test
```

## Run

Local-only:

```sh
npm run dev -- --token pixdrawer-dev
```

LAN test from an iPhone:

```sh
npm run dev -- --host 0.0.0.0 --token pixdrawer-dev
```

Find the Mac Wi-Fi address:

```sh
ipconfig getifaddr en0
```

Configure Pixdrawer with:

```text
Server URL: http://<mac-ip>:8787/api/v1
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
