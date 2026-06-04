import { randomBytes } from "node:crypto";
import { execFile } from "node:child_process";
import { existsSync } from "node:fs";
import { mkdir, writeFile } from "node:fs/promises";
import { homedir } from "node:os";
import { dirname, resolve } from "node:path";
import { stdin as defaultInput, stdout as defaultOutput } from "node:process";
import { createInterface } from "node:readline/promises";
import { promisify } from "node:util";
import { displayHostForURL, suggestedBindHost } from "./config.js";
import { defaultServerName } from "./appLink.js";
import {
  configFromProfile,
  legacyProfileFromConfig,
  loadProfileStore,
  profileFromConfig,
  requiredConfigFile,
  saveProfile,
  selectProfile,
  ServerProfile,
} from "./profiles.js";
import { renderServerProfilePicker, terminalStyle } from "./terminalUI.js";
import { ServerConfig, VERSION } from "./types.js";

const execFileAsync = promisify(execFile);

type RawInputStream = NodeJS.ReadableStream & {
  isTTY?: boolean;
  setRawMode?: (mode: boolean) => void;
};

export async function resolveInteractiveStartConfig(
  baseConfig: ServerConfig,
  options: {
    enabled: boolean;
    env?: NodeJS.ProcessEnv;
    input?: NodeJS.ReadableStream;
    output?: NodeJS.WritableStream;
  },
): Promise<ServerConfig | null> {
  const input = options.input ?? defaultInput;
  const output = options.output ?? defaultOutput;
  if (!options.enabled || !isInteractive(input, output)) {
    return baseConfig;
  }

  const style = terminalStyle(output, options.env);
  const profiles = profilesForStart(baseConfig);
  const selectedProfileId = selectedId(baseConfig.configPath, profiles);

  let selected: ServerProfile | "new" | null;
  if (style.interactive && canUseRawInput(input)) {
    selected = await askForProfileInteractively(
      input,
      output,
      style,
      profiles,
      selectedProfileId,
    );
  } else {
    const rl = createInterface({ input, output });
    try {
      printProfilePicker(output, style, profiles, selectedProfileId);
      selected = await askForProfile(rl, profiles, selectedProfileId);
    } finally {
      rl.close();
    }
  }

  if (selected === null) return null;
  if (selected === "new") {
    const rl = createInterface({ input, output });
    try {
      const config = await createProfileWithWizard(
        rl,
        output,
        input,
        baseConfig,
      );
      await persistSelectedConfig(config);
      return config;
    } finally {
      rl.close();
    }
  }

  await selectProfile(baseConfig.configPath, selected.id);
  const config = configFromProfile(selected, baseConfig.configPath);
  await persistSelectedConfig(config);
  return config;
}

function printProfilePicker(
  output: NodeJS.WritableStream,
  style: ReturnType<typeof terminalStyle>,
  profiles: ServerProfile[],
  selectedProfileId: string | undefined,
  activeIndex?: number,
): void {
  print(
    output,
    renderServerProfilePicker(
      {
        version: VERSION,
        profiles: profiles.map((profile, index) => ({
          index: index + 1,
          name: profile.name,
          apiURL: apiURL(profile),
          dataDir: profile.dataDir,
          selected: profile.id === selectedProfileId,
        })),
        activeIndex,
      },
      style,
    ),
  );
}

function profilesForStart(baseConfig: ServerConfig): ServerProfile[] {
  const store = loadProfileStore(baseConfig.configPath);
  if (store.profiles.length > 0) return store.profiles;

  const legacy = legacyProfileFromConfig(
    baseConfig,
    baseConfig.profileName ??
      defaultServerName(displayHostForURL(baseConfig.host)),
  );
  return legacy ? [legacy] : [];
}

function selectedId(
  configPath: string,
  profiles: ServerProfile[],
): string | undefined {
  const store = loadProfileStore(configPath);
  if (
    store.selectedProfileId &&
    profiles.some((profile) => profile.id === store.selectedProfileId)
  ) {
    return store.selectedProfileId;
  }
  return profiles[0]?.id;
}

async function askForProfile(
  rl: ReturnType<typeof createInterface>,
  profiles: ServerProfile[],
  selectedProfileId: string | undefined,
): Promise<ServerProfile | "new" | null> {
  while (true) {
    const defaultProfile = profiles.find(
      (profile) => profile.id === selectedProfileId,
    );
    const defaultIndex = defaultProfile
      ? profiles.indexOf(defaultProfile) + 1
      : undefined;
    const prompt =
      profiles.length > 0
        ? `Select server [${defaultIndex ?? 1}], + to add, q to quit: `
        : "Press + to create a server, or q to quit: ";
    const answer = (await rl.question(prompt)).trim().toLowerCase();

    if (answer === "q" || answer === "quit" || answer === "exit") {
      return null;
    }
    if (
      answer === "+" ||
      answer === "n" ||
      answer === "new" ||
      answer === "add"
    ) {
      return "new";
    }
    if (answer.length === 0 && defaultProfile) {
      return defaultProfile;
    }

    const index = Number(answer);
    if (Number.isSafeInteger(index) && index >= 1 && index <= profiles.length) {
      return profiles[index - 1];
    }

    console.log("Choose a saved server number, + to add one, or q to quit.");
  }
}

async function askForProfileInteractively(
  input: NodeJS.ReadableStream,
  output: NodeJS.WritableStream,
  style: ReturnType<typeof terminalStyle>,
  profiles: ServerProfile[],
  selectedProfileId: string | undefined,
): Promise<ServerProfile | "new" | null> {
  const rawInput = input as RawInputStream;
  const entryCount = profiles.length + 2;
  const selectedProfileIndex = profiles.findIndex(
    (profile) => profile.id === selectedProfileId,
  );
  let activeIndex = selectedProfileIndex >= 0 ? selectedProfileIndex : 0;
  if (profiles.length === 0) activeIndex = 0;

  const render = (): void => {
    output.write("\u001B[2J\u001B[H");
    printProfilePicker(output, style, profiles, selectedProfileId, activeIndex);
  };

  rawInput.setEncoding?.("utf8");
  rawInput.setRawMode?.(true);
  rawInput.resume();
  output.write("\u001B[?25l");
  render();

  return await new Promise((resolve) => {
    const cleanup = (): void => {
      rawInput.off("data", onData);
      rawInput.setRawMode?.(false);
      output.write("\u001B[?25h\n");
    };

    const finish = (value: ServerProfile | "new" | null): void => {
      cleanup();
      resolve(value);
    };

    const move = (delta: number): void => {
      activeIndex = (activeIndex + delta + entryCount) % entryCount;
      render();
    };

    const onData = (chunk: Buffer | string): void => {
      const key = String(chunk);
      switch (key) {
        case "\u0003":
        case "q":
        case "Q":
          finish(null);
          return;
        case "\u001B[A":
        case "k":
        case "K":
          move(-1);
          return;
        case "\u001B[B":
        case "j":
        case "J":
          move(1);
          return;
        case "+":
        case "a":
        case "A":
        case "n":
        case "N":
          finish("new");
          return;
        case "\r":
        case "\n":
          if (activeIndex < profiles.length) {
            finish(profiles[activeIndex]);
          } else if (activeIndex === profiles.length) {
            finish("new");
          } else {
            finish(null);
          }
          return;
        default:
          return;
      }
    };

    rawInput.on("data", onData);
  });
}

async function createProfileWithWizard(
  rl: ReturnType<typeof createInterface>,
  output: NodeJS.WritableStream,
  input: NodeJS.ReadableStream,
  baseConfig: ServerConfig,
): Promise<ServerConfig> {
  const suggestedHost = suggestedBindHost();
  const host = suggestedHost !== "127.0.0.1" ? "0.0.0.0" : baseConfig.host;
  const serverURLHost = displayHostForURL(host);
  const defaultName = defaultServerName(serverURLHost);
  const profileName = await ask(rl, "Server name", defaultName);
  const port = await askNumber(rl, "Port", baseConfig.port);
  const dataDir = await askFolder(rl, output, input, baseConfig.dataDir);
  const tokenDefault = baseConfig.generatedToken
    ? randomToken()
    : baseConfig.token;
  const token = await ask(rl, "Access token", tokenDefault);
  const config: ServerConfig = {
    ...baseConfig,
    profileName,
    host,
    port,
    token,
    generatedToken: false,
    dataDir,
  };
  const profile = profileFromConfig(config, profileName);

  await saveProfile(baseConfig.configPath, profile);
  return config;
}

async function persistSelectedConfig(config: ServerConfig): Promise<void> {
  await mkdir(dirname(config.configPath), { recursive: true });
  await writeFile(
    config.configPath,
    `${JSON.stringify(requiredConfigFile(config), null, 2)}\n`,
  );
}

async function askFolder(
  rl: ReturnType<typeof createInterface>,
  output: NodeJS.WritableStream,
  input: NodeJS.ReadableStream,
  defaultValue: string,
): Promise<string> {
  if (!isInteractive(input, output)) {
    return defaultValue;
  }

  if (process.platform === "darwin") {
    print(
      output,
      "Library folder: choose a folder in Finder. Cancel to type a path manually.\n",
    );
    const selectedFolder = await chooseFolderInFinder(defaultValue);
    if (selectedFolder) {
      print(output, `Selected folder: ${selectedFolder}\n`);
      return selectedFolder;
    }
  }

  return resolveUserPath(await ask(rl, "Library folder", defaultValue));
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

function apiURL(profile: ServerProfile): string {
  return `http://${displayHostForURL(profile.host)}:${profile.port}${profile.apiPrefix}`;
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

function canUseRawInput(input: NodeJS.ReadableStream): boolean {
  const rawInput = input as RawInputStream;
  return Boolean(rawInput.isTTY && rawInput.setRawMode);
}

function nearestExistingDirectory(path: string): string {
  let current = resolveUserPath(path);
  while (!existsSync(current)) {
    const parent = dirname(current);
    if (parent === current) return homedir();
    current = parent;
  }
  return current;
}

function resolveUserPath(value: string): string {
  if (value === "~") return homedir();
  if (value.startsWith("~/")) return resolve(homedir(), value.slice(2));
  return resolve(value);
}

function appleScriptString(value: string): string {
  return `"${value.replace(/\\/g, "\\\\").replace(/"/g, '\\"')}"`;
}

function normalizeFolderPath(path: string): string {
  let normalized = resolveUserPath(path);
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
