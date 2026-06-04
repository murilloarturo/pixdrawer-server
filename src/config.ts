import { randomUUID } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { ServerConfig, ServerConfigFile, VERSION } from "./types.js";

const DEFAULT_PORT = 8787;
const DEFAULT_API_PREFIX = "/api/v1";
const DEFAULT_MAX_BODY_BYTES = 1024 * 1024 * 1024;
const DEFAULT_DATA_DIR = "~/.pixdrawer-server";
const DEFAULT_CONFIG_PATH = "~/.pixdrawer-server/config.json";
const LOCAL_HOSTS = new Set(["127.0.0.1", "localhost", "::1"]);

export interface ParsedConfig {
  config: ServerConfig;
  shouldPrintHelp: boolean;
  shouldPrintVersion: boolean;
}

export function parseConfig(
  argv: string[],
  env: NodeJS.ProcessEnv = process.env,
): ParsedConfig {
  const args = parseArgs(argv);
  const shouldPrintHelp = Boolean(args.help);
  const shouldPrintVersion = Boolean(args.version);
  const configPath = resolvePath(
    stringArg(args.config) ?? env.PIXDRAWER_CONFIG ?? DEFAULT_CONFIG_PATH,
  );
  const fileConfig = loadConfigFile(configPath);

  const rawToken =
    stringArg(args.token) ?? env.PIXDRAWER_TOKEN ?? fileConfig.token;
  const generatedToken = !rawToken;
  const token = rawToken ?? randomUUID();

  const host = normalizeHost(
    stringArg(args.host) ??
      env.PIXDRAWER_HOST ??
      env.HOST ??
      fileConfig.host ??
      "127.0.0.1",
  );

  const config: ServerConfig = {
    host,
    port:
      numberArg(args.port) ??
      numberFromEnv(env.PORT) ??
      fileConfig.port ??
      DEFAULT_PORT,
    token,
    generatedToken,
    dataDir: resolvePath(
      stringArg(args["data-dir"]) ??
        env.PIXDRAWER_DATA_DIR ??
        fileConfig.dataDir ??
        DEFAULT_DATA_DIR,
    ),
    apiPrefix: normalizeApiPrefix(
      stringArg(args["api-prefix"]) ??
        env.PIXDRAWER_API_PREFIX ??
        fileConfig.apiPrefix ??
        DEFAULT_API_PREFIX,
    ),
    maxBodyBytes:
      numberArg(args["max-body-bytes"]) ??
      numberFromEnv(env.PIXDRAWER_MAX_BODY_BYTES) ??
      fileConfig.maxBodyBytes ??
      DEFAULT_MAX_BODY_BYTES,
    configPath,
  };

  return { config, shouldPrintHelp, shouldPrintVersion };
}

export function helpText(): string {
  return `pixdrawer-server ${VERSION}

Usage:
  pixdrawer-server
  pixdrawer-server start [options]
  pixdrawer-server setup [options]

Run without options, or run setup, to choose from saved server configurations or add a new one.
Use start when you want to start directly from the selected/default configuration.

Options:
  --host <host>              Bind host. Use 0.0.0.0 for iPhone access on the same Wi-Fi.
  --port <port>              Port. Defaults to 8787.
  --token <token>            Bearer token. If omitted, a temporary token is generated.
  --data-dir <path>          Storage directory. Defaults to ~/.pixdrawer-server.
  --config <path>            Config file. Defaults to ~/.pixdrawer-server/config.json.
  --api-prefix <path>        API prefix. Defaults to /api/v1.
  --max-body-bytes <bytes>   Max upload request body. Defaults to 1 GiB.
  --help                     Show this help.
  --version                  Show version.

Environment:
  PIXDRAWER_CONFIG, PIXDRAWER_HOST, PORT, PIXDRAWER_TOKEN, PIXDRAWER_DATA_DIR, PIXDRAWER_API_PREFIX

Wizard:
  pixdrawer-server
  pixdrawer-server setup
`;
}

function parseArgs(argv: string[]): Record<string, string | boolean> {
  const parsed: Record<string, string | boolean> = {};
  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];
    if (!arg.startsWith("--")) continue;
    const [rawKey, inlineValue] = arg.slice(2).split("=", 2);
    if (rawKey === "help" || rawKey === "version") {
      parsed[rawKey] = true;
      continue;
    }

    if (inlineValue !== undefined) {
      parsed[rawKey] = inlineValue;
      continue;
    }

    const next = argv[index + 1];
    if (!next || next.startsWith("--")) {
      parsed[rawKey] = true;
      continue;
    }

    parsed[rawKey] = next;
    index += 1;
  }
  return parsed;
}

function stringArg(value: string | boolean | undefined): string | undefined {
  return typeof value === "string" && value.length > 0 ? value : undefined;
}

function numberArg(value: string | boolean | undefined): number | undefined {
  return typeof value === "string" ? parsePositiveInteger(value) : undefined;
}

function numberFromEnv(value: string | undefined): number | undefined {
  return value ? parsePositiveInteger(value) : undefined;
}

function parsePositiveInteger(value: string): number | undefined {
  const parsed = Number(value);
  return Number.isSafeInteger(parsed) && parsed > 0 ? parsed : undefined;
}

function resolvePath(value: string): string {
  if (value === "~") return os.homedir();
  if (value.startsWith("~/")) return path.join(os.homedir(), value.slice(2));
  return path.resolve(value);
}

function normalizeHost(value: string): string {
  const host = value.trim() || "127.0.0.1";
  if (!isAllowedBindHost(host)) {
    throw new Error(
      "Pixdrawer Server only binds to localhost or private LAN IPv4 addresses.",
    );
  }
  return host;
}

export function suggestedBindHost(): string {
  return localNetworkIPv4Address() ?? "127.0.0.1";
}

export function displayHostForURL(host: string): string {
  return host === "0.0.0.0" ? suggestedBindHost() : host;
}

function isAllowedBindHost(host: string): boolean {
  return host === "0.0.0.0" || LOCAL_HOSTS.has(host) || isPrivateIPv4(host);
}

function localNetworkIPv4Address(): string | null {
  for (const addresses of Object.values(os.networkInterfaces())) {
    for (const address of addresses ?? []) {
      if (
        address.family === "IPv4" &&
        !address.internal &&
        isPrivateIPv4(address.address)
      ) {
        return address.address;
      }
    }
  }
  return null;
}

function isPrivateIPv4(host: string): boolean {
  const parts = host.split(".").map((part) => Number(part));
  if (
    parts.length !== 4 ||
    parts.some((part) => !Number.isInteger(part) || part < 0 || part > 255)
  ) {
    return false;
  }

  const [first, second] = parts;
  if (first === 10) return true;
  if (first === 192 && second === 168) return true;
  if (first === 172 && second >= 16 && second <= 31) return true;
  return false;
}

function normalizeApiPrefix(value: string): string {
  let prefix = value.trim() || DEFAULT_API_PREFIX;
  if (!prefix.startsWith("/")) prefix = `/${prefix}`;
  while (prefix.length > 1 && prefix.endsWith("/")) {
    prefix = prefix.slice(0, -1);
  }
  return prefix;
}

function loadConfigFile(configPath: string): ServerConfigFile {
  if (!existsSync(configPath)) return {};
  const parsed = JSON.parse(
    readFileSync(configPath, "utf8"),
  ) as ServerConfigFile;
  return {
    host: typeof parsed.host === "string" ? parsed.host : undefined,
    port:
      typeof parsed.port === "number" && Number.isSafeInteger(parsed.port)
        ? parsed.port
        : undefined,
    token: typeof parsed.token === "string" ? parsed.token : undefined,
    dataDir: typeof parsed.dataDir === "string" ? parsed.dataDir : undefined,
    apiPrefix:
      typeof parsed.apiPrefix === "string" ? parsed.apiPrefix : undefined,
    maxBodyBytes:
      typeof parsed.maxBodyBytes === "number" &&
      Number.isSafeInteger(parsed.maxBodyBytes)
        ? parsed.maxBodyBytes
        : undefined,
  };
}
