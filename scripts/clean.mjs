import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const requested = process.argv.slice(2);

const targets = {
  shared: [path.join(root, "shared", "dist")],
  server: [path.join(root, "server", "dist")],
  client: [path.join(root, "client", "dist")],
};

if (requested.length === 0) {
  requested.push("shared", "server", "client");
}

for (const target of requested) {
  const paths = targets[target];

  if (!paths) {
    throw new Error(`Unknown clean target: ${target}`);
  }

  for (const targetPath of paths) {
    if (!targetPath.startsWith(`${root}${path.sep}`)) {
      throw new Error(`Refusing to clean outside the workspace: ${targetPath}`);
    }

    fs.rmSync(targetPath, { recursive: true, force: true });
  }

  if (target === "client") {
    for (const entry of fs.readdirSync(path.join(root, "client"))) {
      if (entry.endsWith(".tsbuildinfo")) {
        fs.rmSync(path.join(root, "client", entry), { force: true });
      }
    }
  }

  console.log(`Cleaned ${target}.`);
}
