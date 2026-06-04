#!/usr/bin/env node
import { displayHostForURL, parseConfig, helpText } from "./config.js";
import { defaultServerName } from "./appLink.js";
import { createPixdrawerServer } from "./server.js";
import { resolveInteractiveStartConfig } from "./profileSelector.js";
import {
  renderPixDrawerServerSplash,
  shouldRenderSplash,
} from "./cli/splashBanner.js";
import {
  renderServerStarted,
  renderServerStopped,
  terminalStyle,
} from "./terminalUI.js";
import { VERSION } from "./types.js";

type RawInput = typeof process.stdin & {
  isTTY?: boolean;
  setRawMode?: (mode: boolean) => typeof process.stdin;
};

const argv = process.argv.slice(2);
const command = argv[0] && !argv[0].startsWith("--") ? argv[0] : undefined;
const commandArgs = command ? argv.slice(1) : argv;

const parsed = parseCliConfig(commandArgs);

if (parsed.shouldPrintHelp) {
  console.log(helpText());
  process.exit(0);
}

if (parsed.shouldPrintVersion) {
  console.log(VERSION);
  process.exit(0);
}

const shouldOpenWizard = command === undefined || command === "setup";
const shouldStartDirectly = command === "start";

if (command && !shouldOpenWizard && !shouldStartDirectly) {
  console.error(`Unknown command: ${command}`);
  console.error(helpText());
  process.exit(1);
}

const selectedConfig = await resolveInteractiveStartConfig(parsed.config, {
  enabled: shouldOpenWizard,
});
if (!selectedConfig) {
  process.exit(0);
}

const { config } = { config: selectedConfig };
const { server } = await createPixdrawerServer(config);
const serverURLHost = displayHostForURL(config.host);
const apiURL = `http://${serverURLHost}:${config.port}${config.apiPrefix}`;
const appSetup = {
  name: config.profileName ?? defaultServerName(serverURLHost),
  apiURL,
  token: config.token,
};
const style = terminalStyle(process.stdout);
let isShuttingDown = false;
let restoreInputMode = (): void => {};

server.listen(config.port, config.host, () => {
  enableSilentCtrlCShutdown();
  const sameWifiReachable =
    config.host !== "127.0.0.1" &&
    config.host !== "localhost" &&
    config.host !== "::1";
  const tokenState = config.generatedToken ? "temporary token" : "configured";
  if (shouldRenderSplash()) {
    const splash = renderPixDrawerServerSplash({
      version: `v${VERSION}`,
      url: apiURL,
      assetsDir: config.dataDir,
    });
    if (splash.length > 0) {
      console.log(splash);
    }
  }
  console.log(
    renderServerStarted(
      {
        setup: appSetup,
        bindHost: config.host,
        dataDir: config.dataDir,
        sameWifiReachable,
        tokenState,
      },
      style,
    ),
  );
});

for (const signal of ["SIGINT", "SIGTERM"] as const) {
  process.on(signal, shutdown);
}

function enableSilentCtrlCShutdown(): void {
  const input = process.stdin as RawInput;
  if (!input.isTTY || !input.setRawMode) return;

  let restored = false;
  const onData = (chunk: Buffer | string): void => {
    if (String(chunk) === "\u0003") {
      shutdown();
    }
  };

  input.setRawMode(true);
  input.resume();
  input.on("data", onData);

  restoreInputMode = (): void => {
    if (restored) return;
    restored = true;
    input.off("data", onData);
    input.setRawMode?.(false);
  };
}

function shutdown(): void {
  if (isShuttingDown) return;
  isShuttingDown = true;
  restoreInputMode();
  server.close(() => {
    console.log(renderServerStopped({ dataDir: config.dataDir }, style));
    process.exit(0);
  });
}

function parseCliConfig(argv: string[]): ReturnType<typeof parseConfig> {
  try {
    return parseConfig(argv);
  } catch (error) {
    console.error(error instanceof Error ? error.message : String(error));
    process.exit(1);
  }
}
