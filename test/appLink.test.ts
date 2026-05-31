import test from "node:test";
import assert from "node:assert/strict";
import {
  defaultServerName,
  pixdrawerServerDeepLink,
  pixdrawerServerSetupSummary,
} from "../src/appLink.js";

test("builds pixdrawer add server deep link", () => {
  const deepLink = pixdrawerServerDeepLink({
    name: "Arturo Desktop",
    apiURL: "http://Arturo-Desktop.local:8787/api/v1",
    token: "secret token",
  });

  const parsed = new URL(deepLink);
  assert.equal(parsed.protocol, "pixdrawer:");
  assert.equal(parsed.hostname, "server");
  assert.equal(parsed.pathname, "/add");
  assert.equal(
    parsed.searchParams.get("url"),
    "http://Arturo-Desktop.local:8787/api/v1",
  );
  assert.equal(parsed.searchParams.get("token"), "secret token");
  assert.equal(parsed.searchParams.get("name"), "Arturo Desktop");
  assert.equal(parsed.searchParams.get("autotest"), "1");
});

test("prints app setup summary with connection parameters", () => {
  const summary = pixdrawerServerSetupSummary({
    name: "Kitchen Mac",
    apiURL: "http://Kitchen-Mac.local:8787/api/v1",
    token: "pixdrawer-token",
  });

  assert.match(summary, /Server name: Kitchen Mac/);
  assert.match(
    summary,
    /Server API URL: http:\/\/Kitchen-Mac\.local:8787\/api\/v1/,
  );
  assert.match(summary, /Bearer token: pixdrawer-token/);
  assert.match(summary, /Open in Pixdrawer: pixdrawer:\/\/server\/add/);
});

test("derives friendly default server name from local host", () => {
  assert.equal(defaultServerName("Arturo-Desktop.local"), "Arturo Desktop");
});
