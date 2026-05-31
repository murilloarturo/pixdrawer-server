import { pixdrawerServerDeepLink, PixdrawerAppSetup } from "./appLink.js";

interface TerminalStream {
  isTTY?: boolean;
  columns?: number;
}

export interface TerminalStyle {
  decorated: boolean;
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

type Tone = "accent" | "success" | "warning" | "muted";

const RESET = "\u001B[0m";
const ANSI: Record<string, string> = {
  bold: "\u001B[1m",
  dim: "\u001B[2m",
  accent: "\u001B[36m",
  success: "\u001B[32m",
  warning: "\u001B[33m",
  muted: "\u001B[90m",
};

export function terminalStyle(
  stream: NodeJS.WritableStream,
  env: NodeJS.ProcessEnv = process.env,
): TerminalStyle {
  const terminal = stream as TerminalStream;
  const decorated =
    Boolean(terminal.isTTY) && !("NO_COLOR" in env) && env.TERM !== "dumb";
  const columns = terminal.columns ?? 80;
  return {
    decorated,
    width: Math.max(56, Math.min(columns - 4, 86)),
  };
}

export function renderSetupIntro(style: TerminalStyle): string {
  return [
    "",
    sectionTitle("Pixdrawer Server setup", style, "accent"),
    paragraph(
      "This wizard prepares a local-first server for photos and videos selected in the Pixdrawer iPhone app.",
      style,
    ),
    paragraph(
      "This Mac keeps the media folder. Your iPhone connects on the same Wi-Fi with a bearer token.",
      style,
    ),
    "",
  ].join("\n");
}

export function renderSetupComplete(
  options: SetupCompleteOptions,
  style: TerminalStyle,
): string {
  const lines = [
    "",
    sectionTitle("Setup saved", style, "success"),
    fields(
      [
        { label: "Config", value: options.configPath, tone: "muted" },
        { label: "Storage", value: options.dataDir, tone: "muted" },
        { label: "Start", value: options.startCommand, tone: "accent" },
      ],
      style,
    ),
    "",
    renderIPhoneSetup(options.setup, style),
  ];

  if (options.includeQRHint) {
    lines.push(
      "",
      paragraph(
        "After starting pixdrawer-server, scan the QR with your iPhone. Pixdrawer will open Add Server, fill the fields, and test the connection.",
        style,
      ),
    );
  }

  return `${lines.join("\n")}\n`;
}

export function renderServerStarted(
  options: ServerStartedOptions,
  style: TerminalStyle,
): string {
  const reachability = options.sameWifiReachable
    ? "Same Wi-Fi devices can connect with the bearer token."
    : "Listening locally.";

  return [
    sectionTitle("Pixdrawer Server is running", style, "success"),
    fields(
      [
        { label: "Server URL", value: options.setup.apiURL, tone: "accent" },
        { label: "Bind host", value: options.bindHost, tone: "muted" },
        { label: "Storage", value: options.dataDir, tone: "muted" },
        { label: "Token", value: options.tokenState, tone: "warning" },
      ],
      style,
    ),
    paragraph(reachability, style),
    "",
    renderIPhoneSetup(options.setup, style),
  ].join("\n");
}

function renderIPhoneSetup(
  setup: PixdrawerAppSetup,
  style: TerminalStyle,
): string {
  return [
    sectionTitle("Pixdrawer iPhone setup", style, "accent"),
    fields(
      [
        { label: "Server name", value: setup.name },
        { label: "Server URL", value: setup.apiURL, tone: "accent" },
        { label: "Bearer token", value: setup.token, tone: "warning" },
      ],
      style,
    ),
    "",
    color("Open in Pixdrawer", style, "bold"),
    indent(pixdrawerServerDeepLink(setup), style),
  ].join("\n");
}

function sectionTitle(title: string, style: TerminalStyle, tone: Tone): string {
  const styledTitle = color(title, style, "bold", tone);
  const rule = color(
    "-".repeat(Math.min(title.length + 10, style.width)),
    style,
    "muted",
  );
  return `${styledTitle}\n${rule}`;
}

function fields(items: Field[], style: TerminalStyle): string {
  const labelWidth = Math.max(...items.map((item) => item.label.length)) + 2;
  return items
    .map((item) => {
      const label = color(item.label.padEnd(labelWidth), style, "muted");
      const value = item.tone
        ? color(item.value, style, item.tone)
        : item.value;
      return `${indent("", style)}${label}${value}`;
    })
    .join("\n");
}

function paragraph(text: string, style: TerminalStyle): string {
  return wrap(text, style.width)
    .map((line) => indent(color(line, style, "muted"), style))
    .join("\n");
}

function indent(text: string, style: TerminalStyle): string {
  return style.decorated ? `  ${text}` : text;
}

function wrap(text: string, width: number): string[] {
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

function color(
  value: string,
  style: TerminalStyle,
  ...tones: Array<Tone | "bold">
): string {
  if (!style.decorated) return value;
  const prefix = tones.map((tone) => ANSI[tone]).join("");
  return `${prefix}${value}${RESET}`;
}
