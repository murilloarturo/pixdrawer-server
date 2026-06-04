import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import {
  configFromProfile,
  loadProfileStore,
  profileFromConfig,
  saveProfile,
} from "../src/profiles.js";
import { ServerConfig } from "../src/types.js";

test("saves multiple server profiles and selects the latest", async () => {
  const tmp = await mkdtemp(path.join(os.tmpdir(), "pixdrawer-profiles-"));
  const configPath = path.join(tmp, "config.json");
  const baseConfig: ServerConfig = {
    host: "127.0.0.1",
    port: 8787,
    token: "first-token",
    generatedToken: false,
    dataDir: path.join(tmp, "first"),
    apiPrefix: "/api/v1",
    maxBodyBytes: 1000,
    configPath,
  };
  const first = profileFromConfig(baseConfig, "First Library");
  const second = profileFromConfig(
    {
      ...baseConfig,
      port: 9898,
      token: "second-token",
      dataDir: path.join(tmp, "second"),
    },
    "Second Library",
  );

  await saveProfile(configPath, first);
  await saveProfile(configPath, second);

  const store = loadProfileStore(configPath);
  assert.equal(store.profiles.length, 2);
  assert.equal(store.selectedProfileId, second.id);
  assert.equal(store.profiles[1].name, "Second Library");

  const config = configFromProfile(store.profiles[1], configPath);
  assert.equal(config.profileName, "Second Library");
  assert.equal(config.port, 9898);
  assert.equal(config.generatedToken, false);
});
