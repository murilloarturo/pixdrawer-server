import test from "node:test";
import assert from "node:assert/strict";
import {
  renderServerStarted,
  renderServerStopped,
  renderSetupComplete,
  terminalStyle,
} from "../src/terminalUI.js";

test("renders ready output with a QR pairing card", () => {
  const output = renderServerStarted(
    {
      setup: {
        name: "Kitchen Mac",
        apiURL: "http://127.0.0.1:8787/api/v1",
        token: "pixdrawer-secret-token",
      },
      bindHost: "127.0.0.1",
      dataDir: "/Users/arturo/ServerGallery",
      sameWifiReachable: false,
      tokenState: "configured",
    },
    {
      decorated: false,
      isTTY: true,
      interactive: true,
      unicode: true,
      width: 74,
    },
  );

  assert.match(output, /Pixdrawer Server/);
  assert.match(output, /Pair iPhone/);
  assert.match(output, /Open Pixdrawer on your iPhone and scan this code/);
  assert.match(output, /Can't scan\? Copy the pairing link shown below/);
  assert.match(output, /Pairing link/);
  assert.match(output, /pixdrawer:\/\/server\/add/);
  assert.match(output, /Photos and videos stay in your chosen folder/);
  assert.match(output, /pixdrawer-secret-token/);
  assert.ok(
    output.split("\n").filter((line) => line.includes("Pixdrawer")).length >= 3,
  );
});

test("renders setup completion with masked token and QR instructions", () => {
  const output = renderSetupComplete(
    {
      configPath: "/Users/arturo/.pixdrawer-server/config.json",
      dataDir: "/Users/arturo/ServerGallery",
      startCommand: "pixdrawer-server",
      includeQRHint: true,
      setup: {
        name: "Kitchen Mac",
        apiURL: "http://127.0.0.1:8787/api/v1",
        token: "pixdrawer-secret-token",
      },
    },
    {
      decorated: false,
      isTTY: true,
      interactive: true,
      unicode: true,
      width: 74,
    },
  );

  assert.match(output, /Setup saved/);
  assert.match(output, /Pair iPhone/);
  assert.match(output, /pixdraw••••••••••••oken/);
});

test("uses plain key value output outside a terminal", () => {
  const style = terminalStyle({
    isTTY: false,
    columns: 80,
  } as unknown as NodeJS.WritableStream);
  const output = renderServerStarted(
    {
      setup: {
        name: "Kitchen Mac",
        apiURL: "http://127.0.0.1:8787/api/v1",
        token: "pixdrawer-secret-token",
      },
      bindHost: "127.0.0.1",
      dataDir: "/Users/arturo/ServerGallery",
      sameWifiReachable: false,
      tokenState: "configured",
    },
    style,
  );

  assert.match(output, /PIXDRAWER_SERVER_STATUS=ready/);
  assert.match(output, /PIXDRAWER_PAIR_URL=pixdrawer:\/\/server\/add/);
  assert.doesNotMatch(output, /╭/);
});

test("renders a branded stopped message", () => {
  const output = renderServerStopped(
    {
      dataDir: "/Users/arturo/ServerGallery",
    },
    {
      decorated: false,
      isTTY: true,
      interactive: true,
      unicode: true,
      width: 74,
    },
  );

  assert.doesNotMatch(output, /Goodbye!/);
  assert.doesNotMatch(output, /●/);
  assert.match(output, /Server stopped/);
  assert.match(output, /Photos and videos are still in your chosen folder/);
  assert.ok(output.includes("/Users/arturo/ServerGallery"));
});
