import { randomBytes } from "node:crypto";
import { execFile } from "node:child_process";
import { existsSync } from "node:fs";
import { mkdir, writeFile } from "node:fs/promises";
import { homedir } from "node:os";
import { dirname } from "node:path";
import { createInterface } from "node:readline/promises";
import { stdin as defaultInput, stdout as defaultOutput } from "node:process";
import { promisify } from "node:util";
import { displayHostForURL, parseConfig, suggestedBindHost } from "./config.js";
import { defaultServerName } from "./appLink.js";
import {
  renderSetupComplete,
  renderSetupIntro,
  terminalStyle,
} from "./terminalUI.js";
import {
  profileFromConfig,
  requiredConfigFile,
  saveProfile,
} from "./profiles.js";
import { ServerConfigFile } from "./types.js";

const execFileAsync = promisify(execFile);

export async function runSetup(
  argv: string[],
  env: NodeJS.ProcessEnv = process.env,
  input: NodeJS.ReadableStream = defaultInput,
  output: NodeJS.WritableStream = defaultOutput,
): Promise<void> {
  const { config } = parseConfig(argv, env);
  const rl = createInterface({ input, output });
  const style = terminalStyle(output, env);

  try {
    print(output, renderSetupIntro(style));

    const interactive = isInteractive(input, output);
    const suggestedHost = suggestedBindHost();
    const host =
      interactive && suggestedHost !== "127.0.0.1" ? "0.0.0.0" : config.host;
    const serverURLHost = displayHostForURL(host);
    const profileName = interactive
      ? await ask(rl, "Server name", defaultServerName(serverURLHost))
      : defaultServerName(serverURLHost);
    const port = interactive
      ? await askNumber(rl, "Port", config.port)
      : config.port;
    const dataDir = await askFolder(rl, output, input, config.dataDir);
    const tokenDefault = config.generatedToken ? randomToken() : config.token;
    const token = interactive
      ? await ask(rl, "Bearer token", tokenDefault)
      : tokenDefault;

    const setupConfig = {
      ...config,
      profileName,
      host,
      port,
      token,
      generatedToken: false,
      dataDir,
    };
    const configFile: Required<ServerConfigFile> =
      requiredConfigFile(setupConfig);

    await mkdir(dirname(config.configPath), { recursive: true });
    await mkdir(dataDir, { recursive: true });
    await writeFile(
      config.configPath,
      `${JSON.stringify(configFile, null, 2)}\n`,
    );
    await saveProfile(
      config.configPath,
      profileFromConfig(setupConfig, profileName),
    );

    const apiURL = `http://${serverURLHost}:${port}${config.apiPrefix}`;
    const setupSummary = {
      name: profileName,
      apiURL,
      token,
    };

    print(
      output,
      renderSetupComplete(
        {
          configPath: config.configPath,
          dataDir,
          startCommand: "pixdrawer-server",
          setup: setupSummary,
          includeQRHint: interactive,
        },
        style,
      ),
    );
  } finally {
    rl.close();
  }
}

async function askFolder(
  rl: ReturnType<typeof createInterface>,
  output: NodeJS.WritableStream,
  input: NodeJS.ReadableStream,
  defaultValue: string,
): Promise<string> {
  if (!isInteractive(input, output)) {
    print(
      output,
      `No interactive terminal detected. Using storage folder: ${defaultValue}\n`,
    );
    return defaultValue;
  }

  if (process.platform !== "darwin") {
    return ask(rl, "Media storage folder", defaultValue);
  }

  print(
    output,
    "Media storage folder: choose a folder in Finder. Cancel to type a path manually.\n",
  );

  const selectedFolder = await chooseFolderInFinder(defaultValue);
  if (selectedFolder) {
    print(output, `Selected storage folder: ${selectedFolder}\n`);
    return selectedFolder;
  }

  print(output, "Finder selection canceled. Type the folder path instead.\n");
  return ask(rl, "Media storage folder", defaultValue);
}

async function ask(
  rl: ReturnType<typeof createInterface>,
  label: string,
  defaultValue: string,
): Promise<string> {
  const answer = (await rl.question(`${label} [${defaultValue}]: `)).trim();
  return answer.length > 0 ? answer : defaultValue;
}

async function askNumber(
  rl: ReturnType<typeof createInterface>,
  label: string,
  defaultValue: number,
): Promise<number> {
  while (true) {
    const answer = (await rl.question(`${label} [${defaultValue}]: `)).trim();
    if (answer.length === 0) return defaultValue;
    const parsed = Number(answer);
    if (Number.isSafeInteger(parsed) && parsed > 0 && parsed <= 65535) {
      return parsed;
    }
    console.log("Enter a valid port from 1 to 65535.");
  }
}

async function chooseFolderInFinder(
  defaultValue: string,
): Promise<string | null> {
  const defaultLocation = nearestExistingDirectory(defaultValue);
  const prompt =
    "Choose where Pixdrawer Server should store photos and videos.";
  const script = [
    `set defaultFolder to POSIX file ${appleScriptString(defaultLocation)}`,
    `set selectedFolder to choose folder with prompt ${appleScriptString(prompt)} default location defaultFolder`,
    "POSIX path of selectedFolder",
  ];

  try {
    const { stdout } = await execFileAsync(
      "osascript",
      script.flatMap((line) => ["-e", line]),
      { timeout: 5 * 60 * 1000 },
    );
    return normalizeFolderPath(stdout.trim());
  } catch {
    return null;
  }
}

function isInteractive(
  input: NodeJS.ReadableStream,
  output: NodeJS.WritableStream,
): boolean {
  return (
    Boolean((input as { isTTY?: boolean }).isTTY) &&
    Boolean((output as { isTTY?: boolean }).isTTY)
  );
}

function nearestExistingDirectory(path: string): string {
  let current = path;
  while (!existsSync(current)) {
    const parent = dirname(current);
    if (parent === current) return homedir();
    current = parent;
  }
  return current;
}

function appleScriptString(value: string): string {
  return `"${value.replace(/\\/g, "\\\\").replace(/"/g, '\\"')}"`;
}

function normalizeFolderPath(path: string): string {
  let normalized = path;
  while (normalized.length > 1 && normalized.endsWith("/")) {
    normalized = normalized.slice(0, -1);
  }
  return normalized;
}

function randomToken(): string {
  return `pixdrawer-${randomBytes(24).toString("base64url")}`;
}

function print(output: NodeJS.WritableStream, message: string): void {
  output.write(message);
}
