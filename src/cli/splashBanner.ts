import { renderTerminalWordmark } from "./wordmark.js";

const ANSI = {
  reset: "\x1b[0m",
  bold: "\x1b[1m",
  logo: {
    highlight: "\x1b[38;2;175;200;255m",
    fill: "\x1b[38;2;143;178;255m",
    shadow: "\x1b[38;2;49;90;198m",
  },
  text: {
    primary: "\x1b[38;2;246;243;236m",
    secondary: "\x1b[38;2;199;193;184m",
    muted: "\x1b[38;2;135;130;123m",
  },
  separator: {
    primary: "\x1b[38;2;45;51;69m",
    subtle: "\x1b[38;2;26;29;40m",
  },
  accent: {
    blue: "\x1b[38;2;143;178;255m",
    strong: "\x1b[38;2;94;140;255m",
  },
  status: {
    success: "\x1b[38;2;142;226;165m",
    warning: "\x1b[38;2;255;200;107m",
    danger: "\x1b[38;2;255;127;135m",
  },
};

const LOGO_TEXT = "PIXDRAWER-SERVER";
const LOGO_SPACING = 1;
const ANSI_PATTERN = /\x1b\[[0-?]*[ -/]*[@-~]/g;

export type PixDrawerSplashOptions = {
  version?: string;
  url?: string;
  assetsDir?: string;
  color?: boolean;
  width?: number;
};

export function renderPixDrawerServerSplash(
  options: PixDrawerSplashOptions = {},
): string {
  if (!shouldRenderSplash()) return "";

  const version = options.version ?? "v1.0.0";
  const url = options.url ?? "http://localhost:3000";
  const assetsDir = options.assetsDir ?? "./assets";
  const colorEnabled = options.color ?? shouldUseColor();
  const terminalWidth = options.width ?? process.stdout.columns ?? 100;

  if (terminalWidth < logoWidth(LOGO_TEXT)) {
    return renderCompactSplash({
      version,
      url,
      assetsDir,
      color: colorEnabled,
      width: terminalWidth,
    });
  }

  if (!colorEnabled) {
    return renderPlainSplash({ version, url, assetsDir, width: terminalWidth });
  }

  const logo = renderLogo();
  const dividerWidth = Math.max(
    40,
    Math.min(terminalWidth - 4, 96, logoWidth(LOGO_TEXT)),
  );
  const divider = paint(
    "─".repeat(dividerWidth),
    ANSI.separator.primary,
    colorEnabled,
  );
  const versionDivider = paint(
    centeredDivider(version, dividerWidth, "─"),
    ANSI.separator.primary,
    colorEnabled,
  );

  return [
    logo,
    "",
    "",
    versionDivider,
    "",
    statusLine(
      "▸",
      "PixDrawer Server is starting up...",
      ANSI.accent.blue,
      colorEnabled,
    ),
    statusLine("✓", "Configuration loaded", ANSI.status.success, colorEnabled),
    statusLine(
      "◉",
      "HTTP server listening on ",
      ANSI.accent.blue,
      colorEnabled,
      paint(url, ANSI.accent.blue, colorEnabled),
    ),
    statusLine(
      "▣",
      "Serving directory: ",
      ANSI.accent.blue,
      colorEnabled,
      paint(assetsDir, ANSI.accent.blue, colorEnabled),
    ),
    statusLine("◌", "Cache initialized", ANSI.text.muted, colorEnabled),
    statusLine(
      "✓",
      "Ready to accept connections",
      ANSI.status.success,
      colorEnabled,
    ),
    "",
    divider,
    "",
    [
      paint("pixdrawer-server", ANSI.accent.blue, colorEnabled),
      paint(version, ANSI.text.muted, colorEnabled),
      paint("»", ANSI.accent.strong, colorEnabled),
    ].join("  "),
  ].join("\n");
}

function renderPlainSplash(options: {
  version: string;
  url: string;
  assetsDir: string;
  width: number;
}): string {
  const dividerWidth = Math.max(40, Math.min(options.width - 4, 96));
  const divider = "-".repeat(dividerWidth);
  return [
    "PIXDRAWER-SERVER",
    "",
    divider,
    "",
    "> PixDrawer Server is starting up...",
    "✓ Configuration loaded",
    `* HTTP server listening on ${options.url}`,
    `* Serving directory: ${options.assetsDir}`,
    "* Cache initialized",
    "✓ Ready to accept connections",
    "",
    divider,
    "",
    ["pixdrawer-server", options.version, ">"].join("  "),
  ].join("\n");
}

function renderCompactSplash(options: {
  version: string;
  url: string;
  assetsDir: string;
  color: boolean;
  width: number;
}): string {
  const separator = options.color ? "─" : "-";
  const dividerWidth = Math.max(40, Math.min(options.width - 4, 96));
  const divider = paint(
    separator.repeat(dividerWidth),
    ANSI.separator.primary,
    options.color,
  );
  return [
    `${paint("PixDrawer Server", ANSI.accent.blue, options.color)} ${paint(
      options.version,
      ANSI.text.muted,
      options.color,
    )}`,
    divider,
    `Listening on ${paint(options.url, ANSI.accent.blue, options.color)}`,
    `Serving ${paint(options.assetsDir, ANSI.accent.blue, options.color)}`,
    paint("Ready", ANSI.status.success, options.color),
  ].join("\n");
}

function renderLogo(): string {
  return wordmarkLines()
    .map((line, rowIndex) => paintLogoPixel(line, logoColorForRow(rowIndex)))
    .join("\n");
}

function logoColorForRow(rowIndex: number): string {
  if (rowIndex === 0) return ANSI.logo.highlight;
  if (rowIndex <= 4) return ANSI.logo.fill;
  return ANSI.logo.shadow;
}

function statusLine(
  icon: string,
  text: string,
  iconColor: string,
  colorEnabled: boolean,
  suffix = "",
): string {
  return `${paint(icon, iconColor, colorEnabled)} ${paint(text, ANSI.text.primary, colorEnabled)}${suffix}`;
}

function paint(value: string, color: string, enabled: boolean): string {
  return enabled ? `${color}${value}${ANSI.reset}` : value;
}

function paintLogoPixel(value: string, color: string): string {
  return `${color}${value}${ANSI.reset}`;
}

function centeredDivider(
  label: string,
  width: number,
  character: string,
): string {
  const title = ` ${label} `;
  const sideWidth = Math.max(2, Math.floor((width - title.length) / 2));
  const left = character.repeat(sideWidth);
  const right = character.repeat(Math.max(2, width - sideWidth - title.length));
  return `${left}${title}${right}`;
}

function logoWidth(value: string): number {
  return value === LOGO_TEXT
    ? Math.max(...wordmarkLines().map((line) => [...line].length))
    : value.length;
}

function wordmarkLines(): string[] {
  return renderTerminalWordmark(LOGO_TEXT, {
    spacing: LOGO_SPACING,
    color: false,
  }).split("\n");
}

export function shouldRenderSplash(): boolean {
  return (
    process.env.PIXDRAWER_BANNER !== "0" &&
    process.env.PIXDRAWER_NO_BANNER !== "1"
  );
}

export function shouldUseColor(): boolean {
  return !(
    process.env.NO_COLOR ||
    process.env.TERM === "dumb" ||
    process.env.CI === "true" ||
    process.stdout.isTTY !== true
  );
}

export function stripSplashAnsi(value: string): string {
  return value.replace(ANSI_PATTERN, "");
}
