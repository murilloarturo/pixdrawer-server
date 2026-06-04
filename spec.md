# Pixdrawer Server CLI — Branded Terminal Output Spec

## Context

Pixdrawer Server is a local-first Node.js CLI distributed through Homebrew.
It is the companion server for the Pixdrawer iPhone app. Normal users run this CLI to choose a local media folder, save config, start the server, and pair the iPhone app using a QR code.

The CLI currently supports:

```txt
pixdrawer-server setup
pixdrawer-server start
```

And internally supports:

- Choosing a local media storage folder
- Saving config
- Printing server URL
- Printing access token
- Printing a deep link
- Printing a QR code
- Starting the local server
- Showing connection info

The current goal is to redesign the terminal output so it feels polished, branded, calm, and easy to understand — closer in craft to modern CLI tools like Claude Code, Codex, or Hermes — while still working well in logs, CI, and piped output.

---

## 1. Product Goal

Make Pixdrawer Server feel like a trustworthy local-first photo companion, not a raw developer server.

Users should immediately understand:

1. The server is ready.
2. Photos and videos stay on their Mac or chosen device.
3. Their iPhone can connect using the QR code.
4. The server address and storage folder are visible.
5. Sensitive connection details should be kept private.
6. There is a clear next action.

---

## 2. Design Direction

### Personality

Pixdrawer Server should feel:

- Premium
- Calm
- Local-first
- Private
- Friendly
- Clear
- Modern
- Slightly technical, but not developer-only

It should not feel:

- Noisy
- Hackerish
- Generic
- Like a cloud sync product
- Like a backend daemon
- Like a scammy cleaner app

### Core Message

Use this message repeatedly:

```txt
Photos and videos stay on this Mac.
```

When the storage folder is on an external drive or another chosen device, use:

```txt
Photos and videos stay in your chosen folder.
```

### Voice

Use plain, confident language.

Prefer:

```txt
Pixdrawer Server is ready.
Open Pixdrawer on your iPhone and scan the code below.
```

Avoid:

```txt
Server initialized successfully.
Provision the client using the bearer token.
```

---

## 3. Visual Identity

### Signature Layout

Use a recognizable Pixdrawer terminal style:

1. A branded top card.
2. A colored status dot.
3. A compact connection card.
4. A visible QR pairing card.
5. A final calm privacy note.
6. Minimal live activity below.

The main server-ready screen should look like this structurally:

```txt
╭─ Pixdrawer Server ─────────────────────────────────────────╮
│  ● Ready                                                   │
│  Photos and videos stay on this Mac.                       │
│  Your iPhone can connect on the same Wi‑Fi network.        │
╰────────────────────────────────────────────────────────────╯
╭─ Connection ───────────────────────────────────────────────╮
│  URL       http://192.168.1.42:3939                        │
│  Storage   /Users/maya/Pictures/Pixdrawer Library          │
│  Token     pd_srv_••••••••••••n7Qp                         │
╰────────────────────────────────────────────────────────────╯
╭─ Pair iPhone ──────────────────────────────────────────────╮
│  Open Pixdrawer on your iPhone and scan this code.         │
│                                                            │
│          █▀▀▀▀▀█ ▄█▀ █▀▀▀▀▀█                               │
│          █ ███ █ ▀▄▀ █ ███ █                               │
│          █ ▀▀▀ █ █▀▄ █ ▀▀▀ █                               │
│          ▀▀▀▀▀▀▀ █▄█ ▀▀▀▀▀▀▀                               │
│          ██▄█▀▀█ ▄▀▄ ▀▄█▄█▄█                               │
│          ▀ ▀▀▀▀▀ ▀ ▀ ▀▀▀▀▀▀▀                               │
│                                                            │
│  Can’t scan? Run: pixdrawer-server pair --link             │
╰────────────────────────────────────────────────────────────╯
Keep this code private. Anyone with it can connect to this server.
Press Ctrl+C to stop.
```

### Important Layout Decision

The QR code must be visible directly in the ready/running output when stdout is an interactive TTY.
Do not hide pairing behind another command during first run or first successful start. The user asked for the CLI to clearly show “ready” and have the QR visible there.

---

## 4. Color System

Use color by role. Do not rely on color alone.

### Truecolor Palette

Use these colors when stdout supports color and `NO_COLOR` is not set.

```ts
const palette = {
  brand: "#8FB2FF",       // soft blue, Pixdrawer identity
  brandStrong: "#6E96FF", // stronger blue for important links/commands
  local: "#9DD6A7",       // local-first / storage / privacy accent
  success: "#8EE2A5",     // ready, saved, healthy
  warning: "#FFC86B",     // recoverable issue
  danger: "#FF7F87",      // error, blocked, invalid token
  text: "default",
  muted: "#8A8F98",
  dim: "#5E6470",
  border: "#3A4050",
  qr: "default"
};
```

### ANSI Fallback

If truecolor is not supported, map to standard ANSI colors:

```ts
const ansiFallback = {
  brand: "cyan",
  brandStrong: "blue",
  local: "green",
  success: "green",
  warning: "yellow",
  danger: "red",
  muted: "gray",
  dim: "gray",
  border: "gray",
  qr: "default"
};
```

### Color Usage

#### Brand / Accent

Use brand blue for:

- `Pixdrawer Server`
- Section titles
- Server URL
- Commands
- Top card title
- Pairing card title

#### Local Accent

Use local green for:

- Storage folder emphasis
- Local-first copy
- Privacy reassurance
- “Photos and videos stay on this Mac.”

#### Success

Use success green for:

- Ready
- Running
- Setup saved
- Health check passed
- Folder ready

#### Warning

Use warning amber for:

- Permission warnings
- Non-blocking network issues
- Token/privacy reminders
- “Same Wi‑Fi required” if connection may fail

#### Danger

Use danger red for:

- Invalid token
- Server could not start
- Health check failed
- Folder not writable
- Port already in use

#### Muted

Use muted for:

- Labels
- Secondary descriptions
- Config paths
- Hints
- Time stamps
- Masked token

#### QR Code

Do not color the QR code unless tested. QR contrast matters more than branding.

Default:

- QR glyphs use terminal foreground.
- QR card title and border use brand color.
- Do not dim the QR code.

---

## 5. Typography / Text Hierarchy

Terminal typography is controlled by the user’s font, so use spacing, color, and structure.

Hierarchy:

1. Product title
2. Status line
3. One-sentence explanation
4. Connection rows
5. QR pairing action
6. Privacy note
7. Stop/help instruction

Avoid all-caps except small overlay labels if needed.

Use:

```txt
Pixdrawer Server
Ready
Connection
Pair iPhone
Storage
Next
Try this
Details
```

Do not use:

```txt
SERVER CONFIGURATION
AUTHENTICATION DETAILS
BEARER TOKEN
CLIENT PROVISIONING
```

---

## 6. Layout Components

### 6.1 Branded Card

Use for top-level state.

```txt
╭─ Pixdrawer Server ─────────────────────────────────────────╮
│  ● Ready                                                   │
│  Photos and videos stay on this Mac.                       │
│  Your iPhone can connect on the same Wi‑Fi network.        │
╰────────────────────────────────────────────────────────────╯
```

Color rules:

- Border: dim
- Title: brand
- Status dot: success / warning / danger
- Status word: success / warning / danger
- Main text: default
- Local-first sentence: local or default with local emphasis

### 6.2 Section Card

Use for connection, storage, setup summary, and QR.

```txt
╭─ Connection ───────────────────────────────────────────────╮
│  URL       http://192.168.1.42:3939                        │
│  Storage   /Users/maya/Pictures/Pixdrawer Library          │
│  Token     pd_srv_••••••••••••n7Qp                         │
╰────────────────────────────────────────────────────────────╯
```

Rules:

- Label width: 8 characters.
- Two spaces between label and value.
- Left padding: 2 spaces.
- Right padding: 2 spaces.
- Do not exceed terminal width.
- Wrap long values under the value column.

### 6.3 Status Row

Use one status row per major state.

```txt
● Ready
✓ Setup saved
! Folder needs permission
✕ Invalid token
```

Unicode symbols:

```ts
const unicodeSymbols = {
  ready: "●",
  success: "✓",
  warning: "!",
  error: "✕",
  bullet: "•",
  prompt: "›"
};
```

ASCII fallback:

```ts
const asciiSymbols = {
  ready: "*",
  success: "OK",
  warning: "WARN",
  error: "ERR",
  bullet: "-",
  prompt: ">"
};
```

### 6.4 Prompt

Use a calm prompt pointer.

```txt
Press Enter to use this folder,
or type another folder path.
›
```

Prompt symbol color:

- Brand blue

### 6.5 QR Card

Use a dedicated card. It should be visually dominant but not noisy.

```txt
╭─ Pair iPhone ──────────────────────────────────────────────╮
│  Open Pixdrawer on your iPhone and scan this code.         │
│                                                            │
│          █▀▀▀▀▀█ ▄█▀ █▀▀▀▀▀█                               │
│          █ ███ █ ▀▄▀ █ ███ █                               │
│          █ ▀▀▀ █ █▀▄ █ ▀▀▀ █                               │
│          ▀▀▀▀▀▀▀ █▄█ ▀▀▀▀▀▀▀                               │
│          ██▄█▀▀█ ▄▀▄ ▀▄█▄█▄█                               │
│          ▀ ▀▀▀▀▀ ▀ ▀ ▀▀▀▀▀▀▀                               │
│                                                            │
│  Can’t scan? Run: pixdrawer-server pair --link             │
╰────────────────────────────────────────────────────────────╯
```

Rules:

- Always show QR in TTY ready output.
- Center QR inside the card.
- Keep QR uncolored or high contrast.
- Keep deep link hidden in normal running output to avoid huge noisy sensitive lines.
- Show full deep link only in `pixdrawer-server pair --link` or non-TTY output.

### 6.6 Error Card

Use one concise error card with recovery action.

```txt
╭─ Pixdrawer Server ─────────────────────────────────────────╮
│  ✕ Server could not start                                  │
│  Port 3939 is already in use.                              │
╰────────────────────────────────────────────────────────────╯
Try this
  Stop the other Pixdrawer Server process,
  or start this server on another port:
  pixdrawer-server start --port 3940
Details
  Address   0.0.0.0:3939
  Reason    EADDRINUSE
```

Rules:

- Do not print stack traces by default.
- Show stack traces only with `--debug`.
- Always include a next action.

---

## 7. Command Behavior

### 7.1 `pixdrawer-server setup`

Purpose:

- Introduce Pixdrawer Server.
- Let user choose storage folder.
- Save config.
- Generate private token if missing.
- Show ready summary.
- Start server if current behavior already does that, or clearly show next command.

Recommended flow:

```txt
Intro
↓
Folder selection
↓
Config saved
↓
Server ready / start instruction
↓
QR pairing card
```

If setup starts the server automatically, show full ready output with QR.

If setup does not start the server automatically, show a saved summary and next command:

```txt
Next
  pixdrawer-server start
```

### 7.2 `pixdrawer-server start`

Purpose:

- Start server.
- Show ready/running state.
- Show server URL.
- Show storage folder.
- Show masked token.
- Show QR pairing card.
- Show stop instruction.

Must show QR by default in TTY.

### 7.3 `pixdrawer-server pair`

Purpose:

- Show QR and optional deep link.
- Use when user wants to pair again.

Default:

```txt
pixdrawer-server pair
```

Shows QR and masked context.

With link:

```txt
pixdrawer-server pair --link
```

Shows QR plus full deep link.

### 7.4 `pixdrawer-server health`

Purpose:

- Tell user if iPhone should be able to connect.
- Avoid raw diagnostics unless failing.

### 7.5 `pixdrawer-server token --show`

Purpose:

- Reveal sensitive access token intentionally.

Should show warning copy.

---

## 8. Exact Sample Outputs

These samples show the exact structure. Implementation should apply colors based on the roles above.

Assume:

```txt
User: Maya
Storage folder: /Users/maya/Pictures/Pixdrawer Library
Config path: /Users/maya/.pixdrawer-server/config.json
Server URL: http://192.168.1.42:3939
Token: pd_srv_Z8m2q9vX3rL6n7Qp
Masked token: pd_srv_••••••••••••n7Qp
```

---

### 8.1 First Run Setup Intro

```txt
╭─ Pixdrawer Server ─────────────────────────────────────────╮
│  Private photo companion for iPhone                        │
│                                                            │
│  Photos and videos stay on this Mac.                       │
│  Your iPhone connects over your local network when needed. │
╰────────────────────────────────────────────────────────────╯
Setup takes about a minute.
What you’ll choose
  Folder    Where photos and videos are stored
  Access    A private token for your iPhone
  Pairing   A QR code to connect the app
Press Enter to begin.
```

---

### 8.2 Folder Selection Step

```txt
╭─ Setup 1 of 3 · Library Folder ────────────────────────────╮
│  Choose where Pixdrawer should keep your photos and videos.│
╰────────────────────────────────────────────────────────────╯
Suggested folder
  /Users/maya/Pictures/Pixdrawer Library
Photos and videos stay in this folder unless you move them.
You can change this later.
Press Enter to use the suggested folder,
or type another folder path.
›
```

After folder is accepted:

```txt
╭─ Setup 1 of 3 · Library Folder ────────────────────────────╮
│  ✓ Folder ready                                            │
╰────────────────────────────────────────────────────────────╯
Selected folder
  /Users/maya/Pictures/Pixdrawer Library
```

Folder permission warning:

```txt
╭─ Setup 1 of 3 · Library Folder ────────────────────────────╮
│  ! Pixdrawer Server cannot write to this folder yet.       │
╰────────────────────────────────────────────────────────────╯
Selected folder
  /Volumes/Media/Pixdrawer Library
Try this
  Choose a folder inside your home folder, such as:
  /Users/maya/Pictures/Pixdrawer Library
Enter a different folder path.
›
```

---

### 8.3 Setup Saved Summary

```txt
╭─ Pixdrawer Server ─────────────────────────────────────────╮
│  ✓ Setup saved                                             │
│  Pixdrawer Server is ready.                                │
╰────────────────────────────────────────────────────────────╯
╭─ Storage ──────────────────────────────────────────────────╮
│  Folder    /Users/maya/Pictures/Pixdrawer Library          │
│  Config    /Users/maya/.pixdrawer-server/config.json       │
╰────────────────────────────────────────────────────────────╯
╭─ Connection ───────────────────────────────────────────────╮
│  URL       http://192.168.1.42:3939                        │
│  Token     pd_srv_••••••••••••n7Qp                         │
╰────────────────────────────────────────────────────────────╯
Next
  Start the server:
  pixdrawer-server start
```

If setup starts the server automatically, use this instead:

```txt
╭─ Pixdrawer Server ─────────────────────────────────────────╮
│  ● Ready                                                   │
│  Photos and videos stay on this Mac.                       │
│  Your iPhone can connect on the same Wi‑Fi network.        │
╰────────────────────────────────────────────────────────────╯
╭─ Connection ───────────────────────────────────────────────╮
│  URL       http://192.168.1.42:3939                        │
│  Storage   /Users/maya/Pictures/Pixdrawer Library          │
│  Token     pd_srv_••••••••••••n7Qp                         │
╰────────────────────────────────────────────────────────────╯
╭─ Pair iPhone ──────────────────────────────────────────────╮
│  Open Pixdrawer on your iPhone and scan this code.         │
│                                                            │
│          █▀▀▀▀▀█ ▄█▀ █▀▀▀▀▀█                               │
│          █ ███ █ ▀▄▀ █ ███ █                               │
│          █ ▀▀▀ █ █▀▄ █ ▀▀▀ █                               │
│          ▀▀▀▀▀▀▀ █▄█ ▀▀▀▀▀▀▀                               │
│          ██▄█▀▀█ ▄▀▄ ▀▄█▄█▄█                               │
│          ▀ ▀▀▀▀▀ ▀ ▀ ▀▀▀▀▀▀▀                               │
│                                                            │
│  Can’t scan? Run: pixdrawer-server pair --link             │
╰────────────────────────────────────────────────────────────╯
Keep this code private. Anyone with it can connect to this server.
Press Ctrl+C to stop.
```

---

### 8.4 Server Running State

This is the most important output. It must clearly show ready state and visible QR.

```txt
╭─ Pixdrawer Server ─────────────────────────────────────────╮
│  ● Ready                                                   │
│  Photos and videos stay on this Mac.                       │
│  Your iPhone can connect on the same Wi‑Fi network.        │
╰────────────────────────────────────────────────────────────╯
╭─ Connection ───────────────────────────────────────────────╮
│  URL       http://192.168.1.42:3939                        │
│  Network   Same Wi‑Fi network                              │
│  Storage   /Users/maya/Pictures/Pixdrawer Library          │
│  Token     pd_srv_••••••••••••n7Qp                         │
╰────────────────────────────────────────────────────────────╯
╭─ Pair iPhone ──────────────────────────────────────────────╮
│  Open Pixdrawer on your iPhone and scan this code.         │
│  It fills in the server address and access token for you.  │
│                                                            │
│          █▀▀▀▀▀█ ▄█▀ █▀▀▀▀▀█                               │
│          █ ███ █ ▀▄▀ █ ███ █                               │
│          █ ▀▀▀ █ █▀▄ █ ▀▀▀ █                               │
│          ▀▀▀▀▀▀▀ █▄█ ▀▀▀▀▀▀▀                               │
│          ██▄█▀▀█ ▄▀▄ ▀▄█▄█▄█                               │
│          ▄▄█▀ ▄▀▄███▀█▀█▀ ▄█                               │
│          ▀ ▀▀▀▀▀▀█▀▄▀█▀▀▀█▀█                               │
│          █▀▀▀▀▀█ ▄█▄▀█ ▀ █▀▄                               │
│          █ ███ █ ▀▀▄███▀▀▀ ▀                               │
│          █ ▀▀▀ █ ▀█▄▀█▄█▄▀█▀                               │
│          ▀▀▀▀▀▀▀ ▀  ▀▀ ▀▀▀▀▀                               │
│                                                            │
│  Can’t scan? Run: pixdrawer-server pair --link             │
╰────────────────────────────────────────────────────────────╯
Keep this code private. Anyone with it can connect to this server.
Activity
  Waiting for iPhone…
Press Ctrl+C to stop.
```

After iPhone connects:

```txt
Activity
  10:42:18  iPhone connected
```

Do not print raw HTTP access logs by default.

---

### 8.5 Pair Command With Full Link

For:

```txt
pixdrawer-server pair --link
```

Output:

```txt
╭─ Pair iPhone ──────────────────────────────────────────────╮
│  Open Pixdrawer on your iPhone and scan this code.         │
│                                                            │
│          █▀▀▀▀▀█ ▄█▀ █▀▀▀▀▀█                               │
│          █ ███ █ ▀▄▀ █ ███ █                               │
│          █ ▀▀▀ █ █▀▄ █ ▀▀▀ █                               │
│          ▀▀▀▀▀▀▀ █▄█ ▀▀▀▀▀▀▀                               │
│          ██▄█▀▀█ ▄▀▄ ▀▄█▄█▄█                               │
│          ▀ ▀▀▀▀▀ ▀ ▀ ▀▀▀▀▀▀▀                               │
╰────────────────────────────────────────────────────────────╯
Can’t scan?
  Open this link on your iPhone:
  pixdrawer://server/add?url=http%3A%2F%2F192.168.1.42%3A3939&token=pd_srv_Z8m2q9vX3rL6n7Qp
Keep this link private. Anyone with it can connect to this server.
```

---

### 8.6 Health Check Success

```txt
╭─ Pixdrawer Server ─────────────────────────────────────────╮
│  ✓ Health check passed                                     │
│  Your iPhone should be able to connect.                    │
╰────────────────────────────────────────────────────────────╯
╭─ Connection ───────────────────────────────────────────────╮
│  URL       http://192.168.1.42:3939                        │
│  Server    Running                                         │
│  Storage   Writable                                        │
│  Token     Valid                                           │
╰────────────────────────────────────────────────────────────╯
Make sure your iPhone is on the same Wi‑Fi network.
```

---

### 8.7 Health Check Failure

Server unreachable:

```txt
╭─ Pixdrawer Server ─────────────────────────────────────────╮
│  ✕ Health check failed                                     │
│  Pixdrawer Server is not reachable.                        │
╰────────────────────────────────────────────────────────────╯
Connection
  URL       http://192.168.1.42:3939
  Reason    Connection refused
Try this
  Start the server:
  pixdrawer-server start
Then make sure your iPhone is on the same Wi‑Fi network.
```

Storage not writable:

```txt
╭─ Pixdrawer Server ─────────────────────────────────────────╮
│  ✕ Health check failed                                     │
│  The server is running, but storage is not writable.        │
╰────────────────────────────────────────────────────────────╯
Storage
  Folder    /Users/maya/Pictures/Pixdrawer Library
  Status    Permission denied
Try this
  Choose a folder Pixdrawer Server can write to:
  pixdrawer-server setup --storage
```

---

### 8.8 Invalid Token

Do not print the invalid token.

```txt
╭─ Pixdrawer Server ─────────────────────────────────────────╮
│  ✕ Invalid token                                           │
│  A connection was blocked because the token did not match. │
╰────────────────────────────────────────────────────────────╯
What this means
  Your photos and videos were not shared.
  The request was blocked.
Try this
  Pair your iPhone again:
  pixdrawer-server pair
Details
  Device    iPhone
  Time      10:44:12
```

For logs during `start`, use the shorter version:

```txt
! Blocked connection with invalid token
  Time      10:44:12
  Device    iPhone
```

---

### 8.9 Port Already In Use

```txt
╭─ Pixdrawer Server ─────────────────────────────────────────╮
│  ✕ Server could not start                                  │
│  Port 3939 is already in use.                              │
╰────────────────────────────────────────────────────────────╯
Try this
  Stop the other Pixdrawer Server process,
  or start this server on another port:
  pixdrawer-server start --port 3940
Details
  Address   0.0.0.0:3939
  Reason    EADDRINUSE
```

---

### 8.10 Server Stopped

Normal Ctrl+C stop:

```txt
╭─ Pixdrawer Server ─────────────────────────────────────────╮
│  ✓ Server stopped                                          │
│  Your photos and videos are still stored on this Mac.      │
╰────────────────────────────────────────────────────────────╯
Storage
  Folder    /Users/maya/Pictures/Pixdrawer Library
Start again anytime:
  pixdrawer-server start
```

Unexpected stop:

```txt
╭─ Pixdrawer Server ─────────────────────────────────────────╮
│  ✕ Server stopped unexpectedly                             │
│  Your photos and videos are still safe in your folder.     │
╰────────────────────────────────────────────────────────────╯
Storage
  Folder    /Users/maya/Pictures/Pixdrawer Library
Try this
  Start the server again:
  pixdrawer-server start
Details
  Reason    Storage folder disconnected
```

---

## 9. Copy Rules

### Use These Terms

```txt
Pixdrawer Server
iPhone
Pixdrawer on your iPhone
Server address
Access token
Library folder
Pair iPhone
Pairing code
Same Wi‑Fi network
Chosen folder
```

### Avoid These Terms

Avoid unless required in debug output:

```txt
cloud
upload
sync
backend
daemon
endpoint
bearer token
auth header
client
provision
asset root
storage backend
blob
ingest
```

### Technical-to-Human Mapping

| Technical Term | User-Facing Term |
|---|---|
| bearer token | access token |
| endpoint | server address |
| auth failed | token did not match |
| client | iPhone app |
| root directory | library folder |
| provisioning link | pairing link |
| server bind address | network address |
| write permission error | Pixdrawer Server cannot write to this folder |

### Privacy Copy

Use calm safety language.

Good:

```txt
Keep this code private. Anyone with it can connect to this server.
```

Good:

```txt
Your photos and videos were not shared. The request was blocked.
```

Avoid:

```txt
Credential leak risk.
```

Avoid:

```txt
Unauthorized bearer token rejected.
```

---

## 10. Implementation Guidance

### 10.1 Recommended Dependencies

Do not use a heavy TUI framework.

Use:

```txt
chalk                  colors, truecolor support
wrap-ansi              wrapping long text
string-width           terminal-safe width measurement
strip-ansi             tests and snapshot cleanup
qrcode-terminal        QR generation
node:readline/promises setup prompts
```

Do not use by default:

```txt
ink
blessed
react terminal UIs
fullscreen TUIs
```

This CLI should print beautiful static output, not take over the terminal.

---

### 10.2 Suggested File Structure

Adapt to the existing project.

```txt
src/
  cli/
    commands/
      setup.ts
      start.ts
      pair.ts
      health.ts
      token.ts
    ui/
      capabilities.ts
      colors.ts
      symbols.ts
      layout.ts
      render.ts
      qr.ts
      examples.test.ts
```

---

### 10.3 Terminal Capability Detection

Create `src/cli/ui/capabilities.ts`.

Requirements:

```ts
export type TerminalCapabilities = {
  isTTY: boolean;
  isInteractive: boolean;
  columns: number;
  color: boolean;
  truecolor: boolean;
  unicode: boolean;
  ci: boolean;
  noColor: boolean;
  forceColor: boolean;
};
```

Detection rules:

```ts
const isTTY = Boolean(process.stdout.isTTY);
const isInteractive = Boolean(process.stdout.isTTY && process.stdin.isTTY);
const columns = process.stdout.columns || 80;
const noColor = process.env.NO_COLOR != null;
const forceColor = process.env.FORCE_COLOR != null;
const ci = process.env.CI === "true";
const color = !noColor && (forceColor || isTTY);
const truecolor =
  color &&
  (
    process.env.COLORTERM === "truecolor" ||
    process.env.COLORTERM === "24bit" ||
    process.env.TERM_PROGRAM === "iTerm.app" ||
    process.env.TERM_PROGRAM === "Apple_Terminal" ||
    process.env.TERM_PROGRAM === "vscode"
  );
const unicode =
  isTTY &&
  process.env.TERM !== "dumb" &&
  process.env.LC_ALL !== "C" &&
  process.env.LANG !== "C";
```

Respect:

```txt
NO_COLOR
FORCE_COLOR
TERM=dumb
CI=true
--no-color
--color
--ascii
--json
```

---

### 10.4 Color Implementation

Use a theme object rather than calling `chalk` everywhere.

Example shape:

```ts
export type Theme = {
  brand(input: string): string;
  brandStrong(input: string): string;
  local(input: string): string;
  success(input: string): string;
  warning(input: string): string;
  danger(input: string): string;
  muted(input: string): string;
  dim(input: string): string;
  border(input: string): string;
  bold(input: string): string;
  command(input: string): string;
  value(input: string): string;
  reset(input: string): string;
};
```

Color role examples:

```ts
ui.card({
  title: theme.brand("Pixdrawer Server"),
  rows: [
    `${theme.success("● Ready")}`,
    `Photos and videos stay on this Mac.`,
    `Your iPhone can connect on the same Wi‑Fi network.`
  ]
});
```

Commands:

```ts
theme.command("pixdrawer-server pair --link")
```

URLs:

```ts
theme.brandStrong(serverUrl)
```

Storage path:

```ts
theme.local(storagePath)
```

Muted labels:

```ts
theme.muted("Storage")
```

---

### 10.5 Layout Renderer

Build a tiny internal renderer.
Do not scatter `console.log` styling across commands.

Required renderer API:

```ts
ui.titleCard({
  title: "Pixdrawer Server",
  status: {
    kind: "success" | "warning" | "error" | "info",
    text: "Ready"
  },
  body: [
    "Photos and videos stay on this Mac.",
    "Your iPhone can connect on the same Wi‑Fi network."
  ]
});
ui.card({
  title: "Connection",
  rows: [
    ["URL", serverUrl],
    ["Network", "Same Wi‑Fi network"],
    ["Storage", storagePath],
    ["Token", maskedToken]
  ]
});
ui.qrCard({
  title: "Pair iPhone",
  intro: [
    "Open Pixdrawer on your iPhone and scan this code.",
    "It fills in the server address and access token for you."
  ],
  qr: qrLines,
  fallbackCommand: "pixdrawer-server pair --link"
});
ui.note("Keep this code private. Anyone with it can connect to this server.");
ui.command("pixdrawer-server start");
```

### Layout Rules

```ts
const DEFAULT_WIDTH = 68;
const MIN_BOX_WIDTH = 48;
const MAX_BOX_WIDTH = 74;
const width = Math.min(
  MAX_BOX_WIDTH,
  Math.max(MIN_BOX_WIDTH, process.stdout.columns || DEFAULT_WIDTH)
);
```

If terminal width is under `56`:

- Use a narrow unboxed layout.
- Still show QR if TTY.
- Do not hide the QR unless it physically cannot fit.

---

### 10.6 Box Rendering

Implement box rendering with string-width.

Pseudo-code:

```ts
function box(title: string, lines: string[], options?: { width?: number }) {
  const width = options?.width ?? getContentWidth();
  const innerWidth = width - 4;
  const top =
    symbols.box.tl +
    symbols.box.h +
    " " +
    title +
    " " +
    symbols.box.h.repeat(Math.max(0, innerWidth - stringWidth(title) - 2)) +
    symbols.box.tr;
  const body = lines.flatMap((line) => wrapAnsi(line, innerWidth, { hard: false }))
    .map((line) => {
      const pad = " ".repeat(Math.max(0, innerWidth - stringWidth(line)));
      return `${symbols.box.v}  ${line}${pad}  ${symbols.box.v}`;
    });
  const bottom =
    symbols.box.bl +
    symbols.box.h.repeat(width - 2) +
    symbols.box.br;
  return [top, ...body, bottom].join("\n");
}
```

Important:

- `string-width`, not `line.length`.
- Strip ANSI before width calculations where needed.
- Apply border color after layout calculation, or use helpers that preserve width.

---

### 10.7 QR Rendering

Use `qrcode-terminal`.

Suggested behavior:

```ts
import qrcode from "qrcode-terminal";
export function generateQrLines(pairUrl: string): string[] {
  let output = "";
  qrcode.generate(pairUrl, { small: true }, (qr) => {
    output = qr;
  });
  return output
    .split("\n")
    .map((line) => line.trimEnd())
    .filter(Boolean);
}
```

QR card rules:

- Do not wrap QR lines.
- Center each QR line inside the card.
- Do not color QR glyphs unless tested.
- If terminal width is narrow, render QR without a box.
- If stdout is not TTY, do not render QR; print `PIXDRAWER_PAIR_URL`.

---

## 11. Non-TTY / Logs / CI Behavior

The CLI must degrade gracefully.

### Interactive TTY

Use:

- Colors
- Unicode boxes
- QR code
- Prompts
- Human copy

### Non-TTY

When `!process.stdout.isTTY`:

- No colors
- No boxes
- No QR block
- No prompts
- Print stable key/value lines
- Do not print decorative text
- Do not require interactivity

Example for `pixdrawer-server start`:

```txt
PIXDRAWER_SERVER_STATUS=ready
PIXDRAWER_SERVER_URL=http://192.168.1.42:3939
PIXDRAWER_STORAGE_FOLDER=/Users/maya/Pictures/Pixdrawer Library
PIXDRAWER_TOKEN_MASKED=pd_srv_************n7Qp
PIXDRAWER_PAIR_URL=pixdrawer://server/add?url=http%3A%2F%2F192.168.1.42%3A3939&token=pd_srv_Z8m2q9vX3rL6n7Qp
```

Example for failure:

```txt
PIXDRAWER_SERVER_STATUS=error
PIXDRAWER_ERROR_CODE=EADDRINUSE
PIXDRAWER_ERROR_MESSAGE=Port 3939 is already in use
```

### JSON Mode

Add or preserve:

```txt
--json
```

Example:

```json
{
  "ok": true,
  "status": "ready",
  "serverUrl": "http://192.168.1.42:3939",
  "storageFolder": "/Users/maya/Pictures/Pixdrawer Library",
  "tokenMasked": "pd_srv_************n7Qp",
  "pairUrl": "pixdrawer://server/add?url=http%3A%2F%2F192.168.1.42%3A3939&token=pd_srv_Z8m2q9vX3rL6n7Qp"
}
```

JSON mode must output only JSON to stdout.

---

## 12. Token Redaction Rules

Treat tokens as sensitive.

| Context | Token Display |
|---|---|
| Normal `start` output | Masked |
| Setup summary | Masked by default |
| Pair QR | Full token encoded in QR |
| Pair link with `--link` | Full token |
| `token --show` | Full token |
| Logs | Never full token |
| Errors | Never full token |
| JSON | Masked unless explicit `--show-token` |

Masking:

```ts
function maskToken(token: string): string {
  if (token.length <= 10) return "••••••••";
  return `${token.slice(0, 7)}••••••••••••${token.slice(-4)}`;
}
```

ASCII fallback:

```txt
pd_srv_************n7Qp
```

Unicode:

```txt
pd_srv_••••••••••••n7Qp
```

---

## 13. Accessibility / Readability

Requirements:

- Do not rely on color alone.
- Pair color with symbols and labels.
- Avoid emoji by default.
- Keep QR code high contrast.
- Keep commands on their own line.
- Avoid long paragraphs.
- Wrap long paths and URLs.
- Do not dim critical instructions.
- Use “Try this” for recovery actions.
- Do not use blinking text.
- Do not use terminal background colors.
- Preserve readable output in light and dark terminals.

---

## 14. Implementation Order

1. Add terminal capability detection.
2. Add theme/color helpers.
3. Add symbols/unicode fallback.
4. Add box/card renderer.
5. Add key/value row renderer.
6. Add QR renderer.
7. Update `setup` output.
8. Update `start` output so QR is visible in ready state.
9. Update `pair` output.
10. Update `health` output.
11. Update token/error/stopped messages.
12. Add non-TTY key/value output.
13. Add `--json` output if missing.
14. Add snapshot tests.

---

## 15. Snapshot Tests

Add snapshot tests for:

```txt
setup intro
folder selection
setup saved
server ready with QR
pair command
pair --link command
health success
health failure
invalid token
port in use
server stopped
NO_COLOR
ASCII fallback
non-TTY start
non-TTY pair
JSON health
narrow terminal
```

For color snapshots:

- Store one colored snapshot if useful.
- Also store stripped snapshots using `strip-ansi`.
- Verify `NO_COLOR` output contains no ANSI escape codes.

---

## 16. Acceptance Criteria

Implementation is complete when:

1. `pixdrawer-server start` shows a branded ready card.
2. The ready output clearly says photos/videos stay on this Mac or chosen folder.
3. The server URL is visible.
4. The storage folder is visible.
5. The token is masked in normal output.
6. The QR code is visible directly in the ready/running TTY output.
7. The QR card has a clear instruction: “Open Pixdrawer on your iPhone and scan this code.”
8. The output uses Pixdrawer colors when color is supported.
9. `NO_COLOR` disables all ANSI color.
10. Non-TTY output is plain key/value or JSON.
11. Errors include a clear recovery action.
12. Invalid token logs never print the token.
13. The CLI remains usable in logs, CI, and piped output.
14. No heavy TUI framework was added.
15. The overall feeling is calm, premium, local-first, privacy-first, and trustworthy.

---

## 17. Suggested Commit Message

```txt
Polish Pixdrawer Server terminal output
```

## 18. Suggested PR Summary

```markdown
## Summary
- Added a branded terminal UI renderer for Pixdrawer Server.
- Introduced color tokens, unicode/ascii symbols, boxed cards, and key/value rows.
- Updated setup/start/pair/health/error output with calm local-first copy.
- Made the server ready state clearly show connection info and a visible QR code.
- Added graceful NO_COLOR, non-TTY, JSON, and narrow-terminal behavior.

## Why
Pixdrawer Server is used by normal users, not only developers. The CLI should feel trustworthy, easy to follow, and clearly local-first while still working well in logs and automation.

## Testing
- Verified ready output in a color TTY.
- Verified QR code appears in the running state.
- Verified NO_COLOR removes ANSI escapes.
- Verified non-TTY output uses stable key/value lines.
- Verified token is masked in normal output.
- Verified invalid token output does not print the token.
```
