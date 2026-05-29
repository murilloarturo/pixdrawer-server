import { randomUUID } from "node:crypto";
import os from "node:os";
import path from "node:path";
import { ServerConfig, VERSION } from "./types.js";

const DEFAULT_PORT = 8787;
const DEFAULT_API_PREFIX = "/api/v1";
const DEFAULT_MAX_BODY_BYTES = 1024 * 1024 * 1024;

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

  const rawToken = stringArg(args.token) ?? env.PIXDRAWER_TOKEN;
  const generatedToken = !rawToken;
  const token = rawToken ?? randomUUID();

  const config: ServerConfig = {
    host: stringArg(args.host) ?? env.PIXDRAWER_HOST ?? env.HOST ?? "127.0.0.1",
    port: numberArg(args.port) ?? numberFromEnv(env.PORT) ?? DEFAULT_PORT,
    token,
    generatedToken,
    dataDir: resolvePath(
      stringArg(args["data-dir"]) ??
        env.PIXDRAWER_DATA_DIR ??
        "~/.pixdrawer-server",
    ),
    apiPrefix: normalizeApiPrefix(
      stringArg(args["api-prefix"]) ??
        env.PIXDRAWER_API_PREFIX ??
        DEFAULT_API_PREFIX,
    ),
    maxBodyBytes:
      numberArg(args["max-body-bytes"]) ??
      numberFromEnv(env.PIXDRAWER_MAX_BODY_BYTES) ??
      DEFAULT_MAX_BODY_BYTES,
  };

  return { config, shouldPrintHelp, shouldPrintVersion };
}

export function helpText(): string {
  return `pixdrawer-server ${VERSION}

Usage:
  pixdrawer-server [options]

Options:
  --host <host>              Bind host. Defaults to 127.0.0.1.
  --port <port>              Port. Defaults to 8787.
  --token <token>            Bearer token. If omitted, a temporary token is generated.
  --data-dir <path>          Storage directory. Defaults to ~/.pixdrawer-server.
  --api-prefix <path>        API prefix. Defaults to /api/v1.
  --max-body-bytes <bytes>   Max upload request body. Defaults to 1 GiB.
  --help                     Show this help.
  --version                  Show version.

Environment:
  PIXDRAWER_HOST, PORT, PIXDRAWER_TOKEN, PIXDRAWER_DATA_DIR, PIXDRAWER_API_PREFIX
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

function normalizeApiPrefix(value: string): string {
  let prefix = value.trim() || DEFAULT_API_PREFIX;
  if (!prefix.startsWith("/")) prefix = `/${prefix}`;
  while (prefix.length > 1 && prefix.endsWith("/")) {
    prefix = prefix.slice(0, -1);
  }
  return prefix;
}
