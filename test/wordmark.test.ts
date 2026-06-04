import test from "node:test";
import assert from "node:assert/strict";
import {
  canRenderTerminalWordmark,
  renderTerminalWordmark,
  supportedWordmarkCharacters,
} from "../src/cli/wordmark.js";

test("renders the full alphabet in eight rows", () => {
  const output = renderTerminalWordmark("ABCDEFGHIJKLMNOPQRSTUVWXYZ");
  const lines = output.split("\n");

  assert.equal(lines.length, 8);
  assert.match(lines[0], /█████╗/);
  assert.match(lines[7], /╚════╝/);
});

test("reports supported wordmark characters", () => {
  assert.equal(canRenderTerminalWordmark("PIXDRAWER-SERVER"), true);
  assert.equal(canRenderTerminalWordmark("hello-world"), true);
  assert.equal(canRenderTerminalWordmark("ñ"), false);
  assert.match(supportedWordmarkCharacters(), /A/);
  assert.match(supportedWordmarkCharacters(), /Z/);
});
