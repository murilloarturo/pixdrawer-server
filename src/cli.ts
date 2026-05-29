#!/usr/bin/env node
import { parseConfig, helpText } from "./config.js";
import { createPixdrawerServer } from "./server.js";
import { runSetup } from "./setup.js";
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

server.listen(config.port, config.host, () => {
  console.log(
    `Pixdrawer server listening on http://${config.host}:${config.port}${config.apiPrefix}`,
  );
  console.log(`Data directory: ${config.dataDir}`);
  if (config.generatedToken) {
    console.log(`Generated temporary bearer token: ${config.token}`);
  } else {
    console.log("Bearer token configured.");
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
