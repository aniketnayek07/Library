import { execFileSync } from "node:child_process";
import net from "node:net";
import path from "node:path";
import { fileURLToPath } from "node:url";

export const DEFAULT_PORTS = [
  { port: 4000, service: "API (Express)" },
  { port: 5173, service: "Frontend (Vite)" },
];

const PROBE_HOSTS = ["127.0.0.1", "::1"];
const PROBE_TIMEOUT_MS = 700;

function probeHost(host, port) {
  return new Promise((resolve) => {
    const socket = net.createConnection({ host, port });
    let settled = false;

    const finish = (state, errorCode) => {
      if (settled) return;
      settled = true;
      socket.destroy();
      resolve({ state, errorCode });
    };

    socket.setTimeout(PROBE_TIMEOUT_MS, () => finish("unknown", "TIMEOUT"));
    socket.once("connect", () => finish("occupied"));
    socket.once("error", (error) => {
      const code = error && typeof error.code === "string" ? error.code : "UNKNOWN";

      if (
        code === "ECONNREFUSED" ||
        code === "EHOSTUNREACH" ||
        code === "ENETUNREACH" ||
        code === "EADDRNOTAVAIL"
      ) {
        finish("free", code);
        return;
      }

      finish("unknown", code);
    });
  });
}

/**
 * A port is treated as occupied if either IPv4 or IPv6 accepts a connection.
 * Unknown probe failures are treated conservatively as occupied so the runner
 * never starts a second service blindly.
 */
export async function isPortOccupied(port) {
  let unknown = false;

  for (const host of PROBE_HOSTS) {
    const result = await probeHost(host, port);

    if (result.state === "occupied") return true;
    if (result.state === "unknown") unknown = true;
  }

  return unknown;
}

export function redactCommandLine(value) {
  return String(value ?? "")
    .replace(/mongodb(?:\+srv)?:\/\/\S+/gi, "mongodb://[redacted]")
    .replace(
      /(password|passwd|token|secret|api[_-]?key)=([^\s"']+)/gi,
      "$1=[redacted]",
    )
    .slice(0, 500);
}

function lookupWindowsProcess(port) {
  const script = [
    `$connection = Get-NetTCPConnection -State Listen -LocalPort ${port} -ErrorAction SilentlyContinue | Select-Object -First 1`,
    "if ($connection) {",
    "  $process = Get-CimInstance Win32_Process -Filter \"ProcessId=$($connection.OwningProcess)\" -ErrorAction SilentlyContinue",
    "  [pscustomobject]@{ pid = [int]$connection.OwningProcess; name = $process.Name; commandLine = $process.CommandLine } | ConvertTo-Json -Compress",
    "}",
  ].join("; ");

  try {
    const output = execFileSync(
      "powershell.exe",
      ["-NoLogo", "-NoProfile", "-NonInteractive", "-Command", script],
      { encoding: "utf8", timeout: 5_000, stdio: ["ignore", "pipe", "ignore"] },
    ).trim();

    return output ? JSON.parse(output) : null;
  } catch {
    return null;
  }
}

function lookupPosixProcess(port) {
  try {
    const output = execFileSync(
      "sh",
      ["-c", `lsof -nP -iTCP:${port} -sTCP:LISTEN -t | head -n 1`],
      { encoding: "utf8", timeout: 5_000, stdio: ["ignore", "pipe", "ignore"] },
    ).trim();

    if (!output) return null;
    const pid = Number.parseInt(output, 10);
    if (!Number.isInteger(pid) || pid <= 0) return null;

    let commandLine = "";
    try {
      commandLine = execFileSync("ps", ["-p", String(pid), "-o", "command="], {
        encoding: "utf8",
        timeout: 5_000,
        stdio: ["ignore", "pipe", "ignore"],
      }).trim();
    } catch {
      commandLine = "";
    }

    return { pid, name: null, commandLine };
  } catch {
    return null;
  }
}

function lookupListeningProcess(port) {
  return process.platform === "win32"
    ? lookupWindowsProcess(port)
    : lookupPosixProcess(port);
}

function stopCommand(pid) {
  if (!pid) return null;
  return process.platform === "win32"
    ? `Stop-Process -Id ${pid}`
    : `kill -TERM ${pid}`;
}

export async function findPortConflicts(ports = DEFAULT_PORTS) {
  const conflicts = [];

  for (const entry of ports) {
    if (!(await isPortOccupied(entry.port))) continue;

    const processInfo = lookupListeningProcess(entry.port);
    conflicts.push({ ...entry, processInfo });
  }

  return conflicts;
}

async function main() {
  console.log("[dev-preflight] Checking Foxglove Library development ports...");

  const conflicts = await findPortConflicts();

  if (conflicts.length === 0) {
    console.log(
      "[dev-preflight] Ports 4000 (API) and 5173 (Vite) are available.",
    );
    return;
  }

  for (const conflict of conflicts) {
    const info = conflict.processInfo;
    console.log(
      `[dev-preflight] Port ${conflict.port} (${conflict.service}) is already in use.`,
    );

    if (info) {
      console.log(
        `[dev-preflight]   PID: ${info.pid}${info.name ? ` (${info.name})` : ""}`,
      );
      if (info.commandLine) {
        console.log(
          `[dev-preflight]   Command: ${redactCommandLine(info.commandLine)}`,
        );
      }
    } else {
      console.log(
        "[dev-preflight]   The listening process could not be identified.",
      );
      if (process.platform === "win32") {
        console.log(
          `[dev-preflight]   Inspect it with: netstat -ano | findstr :${conflict.port}`,
        );
      }
    }

    const command = stopCommand(info?.pid);
    if (command) {
      console.log(
        "[dev-preflight]   If this is a previous Foxglove Library session, stop only that process with:",
      );
      console.log(`[dev-preflight]     ${command}`);
      console.log(
        "[dev-preflight]   Do not stop an unrelated process. No process was changed by this check.",
      );
    }
  }

  process.exitCode = 1;
}

const invokedDirectly =
  Boolean(process.argv[1]) &&
  path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (invokedDirectly) {
  main().catch((error) => {
    console.error("[dev-preflight] Port check failed:", error);
    process.exitCode = 1;
  });
}
