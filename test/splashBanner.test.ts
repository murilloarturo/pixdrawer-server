import test from "node:test";
import assert from "node:assert/strict";
import {
  renderPixDrawerServerSplash,
  shouldRenderSplash,
  stripSplashAnsi,
} from "../src/cli/splashBanner.js";

test("renders the blue PixDrawer startup splash", () => {
  withStdoutColumns(120, () => {
    const output = renderPixDrawerServerSplash({
      version: "v0.1.0",
      url: "http://127.0.0.1:8787/api/v1",
      assetsDir: "/Users/arturo/ServerGallery",
      color: true,
    });

    assert.match(output, /\x1b\[38;2;175;200;255m/);
    assert.match(output, /\x1b\[38;2;143;178;255m/);
    assert.match(output, /\x1b\[38;2;49;90;198m/);
    assert.match(output, /\x1b\[38;2;45;51;69m/);
    assert.match(stripSplashAnsi(output), /PixDrawer Server is starting up/);
    assert.match(
      stripSplashAnsi(output),
      /HTTP server listening on http:\/\/127\.0\.0\.1:8787\/api\/v1/,
    );
    assert.match(
      stripSplashAnsi(output),
      /Serving directory: \/Users\/arturo\/ServerGallery/,
    );
    assert.match(stripSplashAnsi(output), /pixdrawer-server  v0\.1\.0  »/);
  });
});

test("keeps cream out of the logo rows", () => {
  withStdoutColumns(120, () => {
    const output = renderPixDrawerServerSplash({
      color: true,
    });
    const logo = output.split("\n").slice(0, 8).join("\n");

    assert.doesNotMatch(logo, /\x1b\[38;2;246;243;236m/);
  });
});

test("renders readable plain text with no ANSI when color is disabled", () => {
  withStdoutColumns(120, () => {
    const output = renderPixDrawerServerSplash({
      color: false,
    });

    assert.doesNotMatch(output, /\x1b\[/);
    assert.match(output, /PIXDRAWER-SERVER/);
    assert.match(output, /> PixDrawer Server is starting up/);
    assert.match(output, /\* HTTP server listening on http:\/\/localhost:3000/);
    assert.match(output, /pixdrawer-server  v1\.0\.0  >/);
  });
});

test("uses compact output in narrow terminals", () => {
  withStdoutColumns(90, () => {
    const output = renderPixDrawerServerSplash({
      version: "v0.1.0",
      url: "http://localhost:8787",
      assetsDir: "./assets",
      color: true,
    });
    const plain = stripSplashAnsi(output);

    assert.match(plain, /^PixDrawer Server v0\.1\.0/);
    assert.match(plain, /Listening on http:\/\/localhost:8787/);
    assert.match(plain, /Serving \.\/assets/);
    assert.match(plain, /Ready/);
    assert.doesNotMatch(plain, /PIXDRAWER-SERVER/);
  });
});

test("PIXDRAWER_NO_BANNER disables the startup splash", () => {
  const previous = process.env.PIXDRAWER_NO_BANNER;
  process.env.PIXDRAWER_NO_BANNER = "1";
  try {
    assert.equal(renderPixDrawerServerSplash({ color: false }), "");
  } finally {
    if (previous === undefined) {
      delete process.env.PIXDRAWER_NO_BANNER;
    } else {
      process.env.PIXDRAWER_NO_BANNER = previous;
    }
  }
});

test("PIXDRAWER_BANNER=0 disables the startup splash", () => {
  const previous = process.env.PIXDRAWER_BANNER;
  process.env.PIXDRAWER_BANNER = "0";
  try {
    assert.equal(shouldRenderSplash(), false);
    assert.equal(renderPixDrawerServerSplash({ color: false }), "");
  } finally {
    if (previous === undefined) {
      delete process.env.PIXDRAWER_BANNER;
    } else {
      process.env.PIXDRAWER_BANNER = previous;
    }
  }
});

function withStdoutColumns(width: number, body: () => void): void {
  const descriptor = Object.getOwnPropertyDescriptor(process.stdout, "columns");
  Object.defineProperty(process.stdout, "columns", {
    configurable: true,
    value: width,
  });
  try {
    body();
  } finally {
    if (descriptor) {
      Object.defineProperty(process.stdout, "columns", descriptor);
    } else {
      delete (process.stdout as { columns?: number }).columns;
    }
  }
}
