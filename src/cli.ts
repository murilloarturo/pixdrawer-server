#!/usr/bin/env node
import { parseConfig, helpText } from "./config.js";
import { createPixdrawerServer } from "./server.js";
import { VERSION } from "./types.js";

const parsed = parseConfig(process.argv.slice(2));

if (parsed.shouldPrintHelp) {
  console.log(helpText());
  process.exit(0);
}

if (parsed.shouldPrintVersion) {
  console.log(VERSION);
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
