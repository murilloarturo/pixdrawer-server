import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { parseConfig } from "../src/config.js";

test("loads persistent config from file", async () => {
  const tmp = await mkdtemp(path.join(os.tmpdir(), "pixdrawer-config-"));
  const configPath = path.join(tmp, "config.json");
  const dataDir = path.join(tmp, "media");

  await writeFile(
    configPath,
    JSON.stringify({
      host: "127.0.0.1",
      port: 9797,
      token: "saved-token",
      dataDir,
      apiPrefix: "/photos/api",
      maxBodyBytes: 42,
    }),
  );

  const { config } = parseConfig([], { PIXDRAWER_CONFIG: configPath });

  assert.equal(config.host, "127.0.0.1");
  assert.equal(config.port, 9797);
  assert.equal(config.token, "saved-token");
  assert.equal(config.generatedToken, false);
  assert.equal(config.dataDir, dataDir);
  assert.equal(config.apiPrefix, "/photos/api");
  assert.equal(config.maxBodyBytes, 42);
  assert.equal(config.configPath, configPath);
});

test("allows private LAN bind hosts", () => {
  const { config } = parseConfig(["--host", "192.168.68.59"], {});
  assert.equal(config.host, "192.168.68.59");
});

test("allows wildcard bind host for same-Wi-Fi access", () => {
  const { config } = parseConfig(["--host", "0.0.0.0"], {});
  assert.equal(config.host, "0.0.0.0");
});

test("rejects public bind hosts", () => {
  assert.throws(
    () => parseConfig(["--host", "8.8.8.8"], {}),
    /localhost or private LAN IPv4/,
  );
});
