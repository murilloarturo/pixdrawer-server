import {
  pixdrawerServerDeepLink,
  PixdrawerAppSetup,
  renderPixdrawerSetupQRCode,
} from "./appLink.js";
import { renderTerminalWordmark } from "./cli/wordmark.js";

interface TerminalStream {
  isTTY?: boolean;
  columns?: number;
}

export interface TerminalStyle {
  decorated: boolean;
  isTTY: boolean;
  interactive: boolean;
  unicode: boolean;
  width: number;
}

interface Field {
  label: string;
  value: string;
  tone?: Tone;
}

interface SetupCompleteOptions {
  configPath: string;
  dataDir: string;
  startCommand: string;
  setup: PixdrawerAppSetup;
  includeQRHint: boolean;
}

interface ServerStartedOptions {
  setup: PixdrawerAppSetup;
  bindHost: string;
  dataDir: string;
  sameWifiReachable: boolean;
  tokenState: string;
}

interface ServerStoppedOptions {
  dataDir: string;
}

export interface ServerProfileDisplay {
  index: number;
  name: string;
  apiURL: string;
  dataDir: string;
  selected: boolean;
}

export interface TerminalAnimation {
  stop(): void;
}

type Tone =
  | "accent"
  | "brand"
  | "brandStrong"
  | "logoFill"
  | "logoHighlight"
  | "logoShadow"
  | "local"
  | "success"
  | "warning"
  | "danger"
  | "muted"
  | "dim"
  | "bold";

const RESET = "\u001B[0m";
const ANSI: Record<Tone, string> = {
  accent: "\u001B[38;2;143;178;255m",
  brand: "\u001B[38;2;143;178;255m",
  brandStrong: "\u001B[38;2;94;140;255m",
  logoFill: "\u001B[38;2;143;178;255m",
  logoHighlight: "\u001B[38;2;175;200;255m",
  logoShadow: "\u001B[38;2;49;90;198m",
  local: "\u001B[38;2;157;214;167m",
  success: "\u001B[38;2;142;226;165m",
  warning: "\u001B[38;2;255;200;107m",
  danger: "\u001B[38;2;255;127;135m",
  muted: "\u001B[38;2;135;130;123m",
  dim: "\u001B[38;2;45;51;69m",
  bold: "\u001B[1m",
};

const STRIP_ANSI_PATTERN = /\u001B\[[0-?]*[ -/]*[@-~]/g;
const DEFAULT_WIDTH = 68;
const MIN_BOX_WIDTH = 48;
const MAX_BOX_WIDTH = 96;

export function terminalStyle(
  stream: NodeJS.WritableStream,
  env: NodeJS.ProcessEnv = process.env,
): TerminalStyle {
  const terminal = stream as TerminalStream;
  const isTTY = Boolean(terminal.isTTY);
  const noColor = "NO_COLOR" in env;
  const forceColor = "FORCE_COLOR" in env;
  const dumbTerminal = env.TERM === "dumb";
  const interactive =
    isTTY && env.CI !== "true" && env.PIXDRAWER_NO_ANIMATION !== "1";
  const decorated = isTTY && !dumbTerminal && !noColor && (forceColor || isTTY);
  const columns = terminal.columns ?? DEFAULT_WIDTH;
  const boxWidth = Math.min(
    MAX_BOX_WIDTH,
    Math.max(MIN_BOX_WIDTH, columns - 4),
  );

  return {
    decorated,
    isTTY,
    interactive,
    unicode: isTTY && !dumbTerminal && env.LANG !== "C" && env.LC_ALL !== "C",
    width: boxWidth,
  };
}

export function startPixdrawerStartupAnimation(
  output: NodeJS.WritableStream,
  style: TerminalStyle,
): TerminalAnimation {
  if (!style.interactive) {
    return { stop() {} };
  }

  output.write(`${renderPixdrawerBanner("Starting local server", style)}\n`);

  const frames = style.unicode ? ["◐", "◓", "◑", "◒"] : ["-", "\\", "|", "/"];
  let frameIndex = 0;
  const writeFrame = (): void => {
    const frame = color(frames[frameIndex % frames.length], style, "brand");
    const text = color("Preparing local photo drawer...", style, "muted");
    output.write(`\r\u001B[2K  ${frame} ${text}`);
    frameIndex += 1;
  };

  writeFrame();
  const interval = setInterval(writeFrame, 90);

  return {
    stop() {
      clearInterval(interval);
      output.write("\r\u001B[2K");
    },
  };
}

export function renderServerProfilePicker(
  options: {
    version: string;
    profiles: ServerProfileDisplay[];
    activeIndex?: number;
  },
  style: TerminalStyle,
): string {
  if (!style.isTTY) {
    return [
      `PIXDRAWER_SERVER_VERSION=${options.version}`,
      `PIXDRAWER_PROFILE_COUNT=${options.profiles.length}`,
      "",
    ].join("\n");
  }

  const activeIndex = options.activeIndex ?? -1;
  const profileLines =
    options.profiles.length > 0
      ? options.profiles.flatMap((profile, index) =>
          selectableProfileLines(profile, index, activeIndex, style),
        )
      : [
          color("No saved server configurations yet.", style, "warning"),
          "Create one now to choose a folder, port, and access token.",
          "",
        ];

  const addIndex = options.profiles.length;
  const quitIndex = options.profiles.length + 1;

  return [
    renderPixdrawerBanner(`v${options.version}`, style),
    "",
    card(
      "Saved Servers",
      [
        ...profileLines,
        selectableActionLine(
          "Add another server configuration",
          "plus",
          addIndex,
          activeIndex,
          style,
        ),
        selectableActionLine("Quit", "q", quitIndex, activeIndex, style),
        "",
        color("Use ↑/↓ to choose. Press Enter to select.", style, "muted"),
      ].join("\n"),
      style,
    ),
    "",
  ].join("\n");
}

export function renderSetupIntro(style: TerminalStyle): string {
  if (!style.isTTY) {
    return [
      "Pixdrawer Server",
      "Private photo companion for iPhone.",
      "Photos and videos stay in your chosen folder.",
      "Setup takes about a minute.",
      "",
    ].join("\n");
  }

  return [
    "",
    box(
      "Pixdrawer Server",
      [
        color("Private photo companion for iPhone", style, "bold"),
        "",
        color("Photos and videos stay in your chosen folder.", style, "local"),
        "Your iPhone connects when you add this server in Pixdrawer.",
      ],
      style,
    ),
    "",
    "Setup takes about a minute.",
    "",
    fields(
      [
        { label: "Folder", value: "Where photos and videos are stored" },
        { label: "Access", value: "A private token for your iPhone" },
        { label: "Pairing", value: "A QR code to connect the app" },
      ],
      style,
      { boxed: false },
    ),
    "",
  ].join("\n");
}

export function renderSetupComplete(
  options: SetupCompleteOptions,
  style: TerminalStyle,
): string {
  if (!style.isTTY) {
    const pairLink = pixdrawerServerDeepLink(options.setup);
    return [
      "PIXDRAWER_SERVER_STATUS=setup_saved",
      `PIXDRAWER_CONFIG=${options.configPath}`,
      `PIXDRAWER_STORAGE_FOLDER=${options.dataDir}`,
      `PIXDRAWER_SERVER_URL=${options.setup.apiURL}`,
      `PIXDRAWER_TOKEN_MASKED=${maskToken(options.setup.token, style)}`,
      `PIXDRAWER_PAIR_URL=${pairLink}`,
      `PIXDRAWER_START_COMMAND=${options.startCommand}`,
      "",
    ].join("\n");
  }

  const sections = [
    "",
    titleCard(
      "Pixdrawer Server",
      {
        kind: "success",
        text: "Setup saved",
      },
      ["Pixdrawer Server is ready.", "Photos and videos stay in this folder."],
      style,
    ),
    "",
    card(
      "Storage",
      fields(
        [
          { label: "Folder", value: options.dataDir, tone: "local" },
          { label: "Config", value: options.configPath, tone: "muted" },
        ],
        style,
      ),
      style,
    ),
    "",
    card(
      "Connection",
      fields(
        [
          { label: "URL", value: options.setup.apiURL, tone: "brandStrong" },
          {
            label: "Token",
            value: maskToken(options.setup.token, style),
            tone: "warning",
          },
        ],
        style,
      ),
      style,
    ),
  ];

  if (options.includeQRHint) {
    sections.push(
      "",
      qrCard(options.setup, style),
      "",
      pairingLinkBlock(options.setup, style),
    );
  }

  sections.push(
    "",
    `${color("Next", style, "bold")}\n  Start the server:\n  ${color(
      options.startCommand,
      style,
      "brandStrong",
    )}`,
    "",
  );

  return `${sections.join("\n")}\n`;
}

export function renderServerStarted(
  options: ServerStartedOptions,
  style: TerminalStyle,
): string {
  if (!style.isTTY) {
    return [
      "PIXDRAWER_SERVER_STATUS=ready",
      `PIXDRAWER_SERVER_URL=${options.setup.apiURL}`,
      `PIXDRAWER_BIND_HOST=${options.bindHost}`,
      `PIXDRAWER_STORAGE_FOLDER=${options.dataDir}`,
      `PIXDRAWER_TOKEN_MASKED=${options.tokenState}`,
      `PIXDRAWER_PAIR_URL=${pixdrawerServerDeepLink(options.setup)}`,
      "",
    ].join("\n");
  }

  const reachability = options.sameWifiReachable
    ? "Your iPhone can connect on the same Wi-Fi network."
    : "Listening on this Mac. Use a reachable local address for iPhone pairing.";

  return [
    titleCard(
      "Pixdrawer Server",
      { kind: "success", text: "Ready" },
      [
        color("Photos and videos stay in your chosen folder.", style, "local"),
        reachability,
      ],
      style,
    ),
    "",
    card(
      "Connection",
      fields(
        [
          { label: "URL", value: options.setup.apiURL, tone: "brandStrong" },
          {
            label: "Network",
            value: options.sameWifiReachable
              ? "Same Wi-Fi network"
              : "This Mac only",
          },
          { label: "Storage", value: options.dataDir, tone: "local" },
          { label: "Token", value: options.tokenState, tone: "warning" },
        ],
        style,
      ),
      style,
    ),
    "",
    qrCard(options.setup, style),
    "",
    pairingLinkBlock(options.setup, style),
    "",
    color(
      "Keep this code private. Anyone with it can connect to this server.",
      style,
      "warning",
    ),
    color("Press Ctrl+C to stop.", style, "muted"),
  ].join("\n");
}

export function renderServerStopped(
  options: ServerStoppedOptions,
  style: TerminalStyle,
): string {
  if (!style.isTTY) {
    return [
      "PIXDRAWER_SERVER_STATUS=stopped",
      `PIXDRAWER_STORAGE_FOLDER=${options.dataDir}`,
      "",
    ].join("\n");
  }

  return [
    "",
    card(
      "Pixdrawer Server",
      [
        "Server stopped.",
        color(
          "Photos and videos are still in your chosen folder.",
          style,
          "local",
        ),
      ].join("\n"),
      style,
    ),
    "",
    card(
      "Storage",
      fields(
        [{ label: "Folder", value: options.dataDir, tone: "local" }],
        style,
      ),
      style,
    ),
  ].join("\n");
}

function renderPixdrawerBanner(subtitle: string, style: TerminalStyle): string {
  if (!style.isTTY) {
    return `PIXDRAWER-SERVER ${subtitle}`;
  }

  const art = renderBigWordmark(style);
  const plainArtWidth = Math.max(...art.map((line) => visibleWidth(line)));

  return [
    ...art,
    "",
    color(
      centeredDivider(subtitle, Math.max(style.width, plainArtWidth), style),
      style,
      "brand",
    ),
  ].join("\n");
}

function renderBigWordmark(style: TerminalStyle): string[] {
  return renderTerminalWordmark("PIXDRAWER-SERVER", {
    spacing: 1,
    color: false,
  })
    .split("\n")
    .map((line, rowIndex) => color(line, style, logoToneForRow(rowIndex)));
}

function logoToneForRow(rowIndex: number): Tone {
  if (rowIndex === 0) return "logoHighlight";
  if (rowIndex <= 4) return "logoFill";
  return "logoShadow";
}

function centeredDivider(
  label: string,
  width: number,
  style: TerminalStyle,
): string {
  const symbols = boxSymbols(style);
  const title = ` ${label} `;
  const sideWidth = Math.max(2, Math.floor((width - visibleWidth(title)) / 2));
  const left = symbols.horizontal.repeat(sideWidth);
  const right = symbols.horizontal.repeat(
    Math.max(2, width - sideWidth - visibleWidth(title)),
  );
  return `${left}${title}${right}`;
}

function selectableProfileLines(
  profile: ServerProfileDisplay,
  index: number,
  activeIndex: number,
  style: TerminalStyle,
): string[] {
  const active = index === activeIndex;
  const pointer = active ? (style.unicode ? "›" : ">") : " ";
  const current = profile.selected
    ? color(style.unicode ? " ● current" : " * current", style, "success")
    : "";
  const nameTone: Tone = active ? "brandStrong" : "bold";
  return [
    `${color(pointer, style, active ? "accent" : "dim")} ${color(
      profile.name,
      style,
      nameTone,
      active ? "bold" : "brand",
    )}${current}`,
    `  ${color("URL", style, "muted")}     ${color(profile.apiURL, style, active ? "brandStrong" : "muted")}`,
    `  ${color("Folder", style, "muted")}  ${color(profile.dataDir, style, active ? "local" : "muted")}`,
    "",
  ];
}

function selectableActionLine(
  title: string,
  key: string,
  index: number,
  activeIndex: number,
  style: TerminalStyle,
): string {
  const active = index === activeIndex;
  const pointer = active ? (style.unicode ? "›" : ">") : " ";
  const keyLabel = key === "plus" ? "+" : key;
  return `${color(pointer, style, active ? "accent" : "dim")} ${color(
    keyLabel,
    style,
    active ? "accent" : "muted",
    "bold",
  )} ${color(title, style, active ? "brandStrong" : "muted", active ? "bold" : "muted")}`;
}

function qrCard(setup: PixdrawerAppSetup, style: TerminalStyle): string {
  const qrLines = renderPixdrawerSetupQRCode(setup)
    .split("\n")
    .map((line) => line.trimEnd())
    .filter((line) => line.length > 0);
  const innerWidth = style.width - 4;
  const brandedQR = addCenterWordmark(qrLines, "Pixdrawer");
  const centeredQR = brandedQR.map((line) => center(line, innerWidth));
  const lines = [
    "Open Pixdrawer on your iPhone and scan this code.",
    "It fills in the server address and access token for you.",
    "",
    ...centeredQR,
    "",
    "Can't scan? Copy the pairing link shown below.",
  ];

  return box("Pair iPhone", lines, style);
}

function pairingLinkBlock(
  setup: PixdrawerAppSetup,
  style: TerminalStyle,
): string {
  return [
    color("Pairing link", style, "bold", "brand"),
    pixdrawerServerDeepLink(setup),
  ].join("\n");
}

function addCenterWordmark(qrLines: string[], wordmark: string): string[] {
  if (qrLines.length < 7) return qrLines;

  const width = Math.max(...qrLines.map((line) => line.length));
  const label = ` ${wordmark} `;
  const overlayWidth = label.length + 2;
  const startRow = Math.max(1, Math.floor(qrLines.length / 2) - 1);
  const startColumn = Math.max(1, Math.floor((width - overlayWidth) / 2));
  const clearLine = " ".repeat(overlayWidth);
  const labelLine = ` ${label} `;

  return qrLines.map((line, index) => {
    if (index < startRow || index > startRow + 2) return line;
    const padded = line.padEnd(width, " ");
    const overlay = index === startRow + 1 ? labelLine : clearLine;
    return `${padded.slice(0, startColumn)}${overlay}${padded.slice(
      startColumn + overlayWidth,
    )}`.trimEnd();
  });
}

function titleCard(
  title: string,
  status: { kind: "success" | "warning" | "danger"; text: string },
  body: string[],
  style: TerminalStyle,
): string {
  const symbol = statusSymbol(status.kind, style);
  const statusTone = status.kind;
  return box(
    title,
    [color(`${symbol} ${status.text}`, style, "bold", statusTone), "", ...body],
    style,
  );
}

function card(title: string, content: string, style: TerminalStyle): string {
  return box(title, content.split("\n"), style);
}

function box(title: string, lines: string[], style: TerminalStyle): string {
  const symbols = boxSymbols(style);
  const innerWidth = style.width - 4;
  const safeTitle = ` ${title} `;
  const topRuleWidth = Math.max(0, style.width - visibleWidth(safeTitle) - 3);
  const top = `${color(`${symbols.topLeft}${symbols.horizontal}`, style, "brand")}${color(
    safeTitle,
    style,
    "brand",
    "bold",
  )}${color(`${symbols.horizontal.repeat(topRuleWidth)}${symbols.topRight}`, style, "brand")}`;
  const body = lines.flatMap((line) =>
    wrapStyledLine(line, innerWidth).map((wrappedLine) => {
      const padding = " ".repeat(
        Math.max(0, innerWidth - visibleWidth(wrappedLine)),
      );
      return `${color(symbols.vertical, style, "brand")}  ${wrappedLine}${padding}  ${color(symbols.vertical, style, "brand")}`;
    }),
  );
  const bottom = color(
    `${symbols.bottomLeft}${symbols.horizontal.repeat(
      style.width - 2,
    )}${symbols.bottomRight}`,
    style,
    "brand",
  );

  return [top, ...body, bottom].join("\n");
}

function fields(
  items: Field[],
  style: TerminalStyle,
  options: { boxed?: boolean } = { boxed: true },
): string {
  const labelWidth = Math.max(...items.map((item) => item.label.length)) + 2;
  const availableWidth = options.boxed ? style.width - 4 : style.width;
  const valueWidth = Math.max(12, availableWidth - labelWidth);

  return items
    .flatMap((item) => {
      const label = color(item.label.padEnd(labelWidth), style, "muted");
      const wrapped = wrapPlain(item.value, valueWidth);
      return wrapped.map((line, index) => {
        const prefix =
          index === 0 ? label : color(" ".repeat(labelWidth), style, "muted");
        const value = item.tone ? color(line, style, item.tone) : line;
        return `${options.boxed ? "" : "  "}${prefix}${value}`;
      });
    })
    .join("\n");
}

function statusSymbol(
  kind: "success" | "warning" | "danger",
  style: TerminalStyle,
): string {
  if (!style.unicode) {
    if (kind === "success") return "OK";
    if (kind === "warning") return "WARN";
    return "ERR";
  }
  if (kind === "success") return "●";
  if (kind === "warning") return "!";
  return "✕";
}

function boxSymbols(style: TerminalStyle): {
  topLeft: string;
  topRight: string;
  bottomLeft: string;
  bottomRight: string;
  horizontal: string;
  vertical: string;
} {
  if (!style.unicode) {
    return {
      topLeft: "+",
      topRight: "+",
      bottomLeft: "+",
      bottomRight: "+",
      horizontal: "-",
      vertical: "|",
    };
  }

  return {
    topLeft: "╭",
    topRight: "╮",
    bottomLeft: "╰",
    bottomRight: "╯",
    horizontal: "─",
    vertical: "│",
  };
}

function wrapStyledLine(line: string, width: number): string[] {
  if (visibleWidth(line) <= width) return [line];
  const stripped = stripAnsi(line);
  return wrapPlain(stripped, width);
}

function wrapPlain(text: string, width: number): string[] {
  if (text.length <= width) return [text];
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let current = "";

  for (const word of words) {
    if (!current) {
      current = word;
      continue;
    }

    if (`${current} ${word}`.length > width) {
      lines.push(current);
      current = word;
    } else {
      current = `${current} ${word}`;
    }
  }

  if (current) lines.push(current);
  return lines;
}

function center(line: string, width: number): string {
  const padding = Math.max(0, Math.floor((width - visibleWidth(line)) / 2));
  return `${" ".repeat(padding)}${line}`;
}

function maskToken(token: string, style: TerminalStyle): string {
  const mask = style.unicode ? "••••••••••••" : "************";
  if (token.length <= 10) return style.unicode ? "••••••••" : "********";
  return `${token.slice(0, 7)}${mask}${token.slice(-4)}`;
}

function visibleWidth(value: string): number {
  return stripAnsi(value).length;
}

function stripAnsi(value: string): string {
  return value.replace(STRIP_ANSI_PATTERN, "");
}

function color(value: string, style: TerminalStyle, ...tones: Tone[]): string {
  if (!style.decorated) return value;
  const prefix = tones.map((tone) => ANSI[tone]).join("");
  return `${prefix}${value}${RESET}`;
}
