#!/usr/bin/env node
import { displayHostForURL, parseConfig, helpText } from "./config.js";
import { defaultServerName, renderPixdrawerSetupQRCode } from "./appLink.js";
import { createPixdrawerServer } from "./server.js";
import { runSetup } from "./setup.js";
import { renderServerStarted, terminalStyle } from "./terminalUI.js";
import { VERSION } from "./types.js";

const argv = process.argv.slice(2);
const command = argv[0];
const commandArgs = command === "setup" ? argv.slice(1) : argv;
const parsed = parseCliConfig(commandArgs);

if (parsed.shouldPrintHelp) {
  console.log(helpText());
  process.exit(0);
}

if (parsed.shouldPrintVersion) {
  console.log(VERSION);
  process.exit(0);
}

if (command === "setup") {
  await runSetup(commandArgs);
  process.exit(0);
}

const { config } = parsed;
const { server } = await createPixdrawerServer(config);
const serverURLHost = displayHostForURL(config.host);
const apiURL = `http://${serverURLHost}:${config.port}${config.apiPrefix}`;
const appSetup = {
  name: defaultServerName(serverURLHost),
  apiURL,
  token: config.token,
};

server.listen(config.port, config.host, () => {
  const style = terminalStyle(process.stdout);
  const sameWifiReachable =
    config.host !== "127.0.0.1" &&
    config.host !== "localhost" &&
    config.host !== "::1";
  const tokenState = config.generatedToken
    ? `temporary: ${config.token}`
    : "configured";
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
  if (process.stdout.isTTY) {
    console.log("");
    console.log(
      "Scan this QR with your iPhone to open Pixdrawer, fill the server form, and test the connection.",
    );
    console.log(renderPixdrawerSetupQRCode(appSetup));
  }
});

for (const signal of ["SIGINT", "SIGTERM"] as const) {
  process.on(signal, () => {
    server.close(() => {
      console.log("Pixdrawer server stopped.");
      process.exit(0);
    });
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
