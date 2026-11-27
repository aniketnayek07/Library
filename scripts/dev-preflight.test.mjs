import assert from "node:assert/strict";
import net from "node:net";
import path from "node:path";
import test from "node:test";

import {
  DEFAULT_PORTS,
  isOwnedDevProcess,
  isPortOccupied,
  redactCommandLine,
} from "./dev-preflight.mjs";

test("development preflight covers the API and Vite ports", () => {
  assert.deepEqual(
    DEFAULT_PORTS.map((entry) => entry.port),
    [4000, 5173],
  );
});

test("detects an occupied ephemeral port and a free port", async () => {
  const server = net.createServer();
  await new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", resolve);
  });

  const address = server.address();
  const port = typeof address === "object" && address ? address.port : null;
  assert.ok(port);

  try {
    assert.equal(await isPortOccupied(port), true);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }

  assert.equal(await isPortOccupied(port), false);
});

test("redacts connection strings and secret assignments from process output", () => {
  const redacted = redactCommandLine(
    "node app.js MONGODB_URI=mongodb+srv://user:pass@example.test/db token=abc123",
  );

  assert.equal(redacted.includes("user:pass"), false);
  assert.equal(redacted.includes("abc123"), false);
  assert.match(redacted, /\[redacted\]/);
});

test("only recognises dev processes owned by this repository", () => {
  const root = path.resolve("virtual-foxglove-repository");
  const otherRoot = path.resolve("virtual-other-repository");
  const vitePath = path.join(root, "node_modules", "vite", "bin", "vite.js");
  const tsxPath = path.join(root, "node_modules", "tsx", "dist", "cli.mjs");
  const concurrentlyPath = path.join(
    root,
    "node_modules",
    "concurrently",
    "dist",
    "bin",
    "index.js",
  );
  const otherVitePath = path.join(
    otherRoot,
    "node_modules",
    "vite",
    "bin",
    "vite.js",
  );

  assert.equal(
    isOwnedDevProcess({ commandLine: `node "${vitePath}"` }, root),
    true,
  );
  assert.equal(
    isOwnedDevProcess(
      { commandLine: `node "${tsxPath}" watch src/index.ts` },
      root,
    ),
    true,
  );
  assert.equal(
    isOwnedDevProcess({ commandLine: `node "${concurrentlyPath}"` }, root),
    true,
  );
  assert.equal(
    isOwnedDevProcess({ commandLine: `node "${otherVitePath}"` }, root),
    false,
  );
  assert.equal(
    isOwnedDevProcess(
      { commandLine: `node "${path.join(root, "scripts", "other.mjs")}"` },
      root,
    ),
    false,
  );
});
