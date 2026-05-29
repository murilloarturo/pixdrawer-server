import assert from "node:assert/strict";
import { AddressInfo } from "node:net";
import { mkdtemp, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { createPixdrawerServer } from "../src/server.js";
import { ServerConfig } from "../src/types.js";

test("serves the Pixdrawer REST contract", async () => {
  const dataDir = await mkdtemp(path.join(os.tmpdir(), "pixdrawer-server-"));
  const config: ServerConfig = {
    host: "127.0.0.1",
    port: 0,
    token: "test-token",
    generatedToken: false,
    dataDir,
    apiPrefix: "/api/v1",
    maxBodyBytes: 1024 * 1024,
    configPath: path.join(dataDir, "config.json"),
  };
  const { server } = await createPixdrawerServer(config);
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));

  try {
    const address = server.address() as AddressInfo;
    const baseURL = `http://127.0.0.1:${address.port}/api/v1`;

    const unauthorized = await fetch(`${baseURL}/health`);
    assert.equal(unauthorized.status, 401);

    const health = await fetch(`${baseURL}/health`, {
      headers: authHeaders(config.token),
    });
    assert.equal(health.status, 200);
    assert.equal((await health.json()).version, "0.1.0");

    const form = new FormData();
    form.append(
      "metadata",
      JSON.stringify({
        local_id: "local-1",
        creation_date: "2026-05-29T10:00:00.000Z",
        pixel_width: 10,
        pixel_height: 10,
        is_screenshot: false,
        media_type: "image/png",
        folder_path: "/imports",
      }),
    );
    form.append(
      "file",
      new Blob([Buffer.from([1, 2, 3])], { type: "image/png" }),
      "photo.png",
    );

    const uploaded = await fetch(`${baseURL}/photos`, {
      method: "POST",
      headers: authHeaders(config.token),
      body: form,
    });
    assert.equal(uploaded.status, 201);
    const remote = await uploaded.json();
    assert.equal(remote.folder_path, "/imports");
    assert.match(remote.full_url, /\/api\/v1\/photos\/.+\/file$/);

    const photos = await fetch(`${baseURL}/photos?folder_path=/imports`, {
      headers: authHeaders(config.token),
    });
    assert.equal(photos.status, 200);
    assert.equal((await photos.json()).length, 1);

    const file = await fetch(remote.full_url, {
      headers: authHeaders(config.token),
    });
    assert.equal(file.status, 200);
    assert.equal(file.headers.get("content-type"), "image/png");
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
    await rm(dataDir, { recursive: true, force: true });
  }
});

function authHeaders(token: string): HeadersInit {
  return { Authorization: `Bearer ${token}` };
}
