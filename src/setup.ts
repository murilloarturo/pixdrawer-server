import { randomBytes } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import { dirname } from "node:path";
import { createInterface } from "node:readline/promises";
import { stdin as defaultInput, stdout as defaultOutput } from "node:process";
import { parseConfig } from "./config.js";
import { ServerConfigFile } from "./types.js";

export async function runSetup(
  argv: string[],
  env: NodeJS.ProcessEnv = process.env,
  input: NodeJS.ReadableStream = defaultInput,
  output: NodeJS.WritableStream = defaultOutput,
): Promise<void> {
  const { config } = parseConfig(argv, env);
  const rl = createInterface({ input, output });

  try {
    print(output, "\nPixdrawer Server setup\n");
    print(
      output,
      "This wizard prepares a local-first server for photos and videos selected in the Pixdrawer iPhone app.\n",
    );
    print(
      output,
      "It binds to localhost only, so it does not open access on your Wi-Fi network.\n\n",
    );

    const host = "127.0.0.1";
    const port = await askNumber(rl, "Port", config.port);
    const dataDir = await ask(rl, "Media storage folder", config.dataDir);
    const tokenDefault = config.generatedToken ? randomToken() : config.token;
    const token = await ask(rl, "Bearer token", tokenDefault);

    const configFile: Required<ServerConfigFile> = {
      host,
      port,
      token,
      dataDir,
      apiPrefix: config.apiPrefix,
      maxBodyBytes: config.maxBodyBytes,
    };

    await mkdir(dirname(config.configPath), { recursive: true });
    await mkdir(dataDir, { recursive: true });
    await writeFile(
      config.configPath,
      `${JSON.stringify(configFile, null, 2)}\n`,
    );

    print(output, "\nSetup saved.\n");
    print(output, `Config: ${config.configPath}\n`);
    print(output, `Storage: ${dataDir}\n`);
    print(output, `Start server: pixdrawer-server\n`);
    print(output, `Local API URL: http://${host}:${port}${config.apiPrefix}\n`);
    print(output, `Bearer token: ${token}\n\n`);
  } finally {
    rl.close();
  }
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

function randomToken(): string {
  return `pixdrawer-${randomBytes(24).toString("base64url")}`;
}

function print(output: NodeJS.WritableStream, message: string): void {
  output.write(message);
}
