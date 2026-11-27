import { execFileSync } from "node:child_process";
import net from "node:net";
import path from "node:path";
import { fileURLToPath } from "node:url";

export const DEFAULT_PORTS = [
  { port: 4000, service: "API (Express)" },
  { port: 5173, service: "Frontend (Vite)" },
];

const PROJECT_ROOT = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "..",
);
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

const OWNED_DEV_COMMAND =
  /(?:[\\/]vite[\\/]bin[\\/]vite\.js|[\\/]concurrently[\\/]|[\\/]tsx[\\/]dist[\\/](?:cli|preflight)|[\\/]typescript[\\/]bin[\\/]tsc\b[^\n]*--watch)/i;

/**
 * Only a process that belongs to this repository's own dev tooling is safe to
 * stop automatically. Another project's Vite server on the same port is not.
 */
export function isOwnedDevProcess(processInfo, projectRoot = PROJECT_ROOT) {
  const commandLine = String(processInfo?.commandLine ?? "");
  if (!commandLine) return false;

  const root = path.resolve(projectRoot).toLowerCase();
  if (!commandLine.toLowerCase().includes(root)) return false;

  return OWNED_DEV_COMMAND.test(commandLine);
}

function lookupWindowsPid(port) {
  try {
    const output = execFileSync("netstat", ["-ano"], {
      encoding: "utf8",
      timeout: 5_000,
      windowsHide: true,
      stdio: ["ignore", "pipe", "ignore"],
    });

    for (const line of output.split(/\r?\n/)) {
      if (!line.includes(`:${port}`) || !/LISTENING/i.test(line)) continue;

      const parts = line.trim().split(/\s+/);
      const pid = Number.parseInt(parts[parts.length - 1] ?? "", 10);
      if (Number.isInteger(pid) && pid > 0) return pid;
    }
  } catch {
    // Fall through to the PowerShell connection lookup.
  }

  return null;
}

function lookupWindowsProcess(port) {
  const pid = lookupWindowsPid(port);
  if (!pid) return null;

  const script = [
    `$process = Get-CimInstance Win32_Process -Filter "ProcessId=${pid}" -ErrorAction SilentlyContinue`,
    "if ($process) {",
    "  $parent = Get-CimInstance Win32_Process -Filter \"ProcessId=$($process.ParentProcessId)\" -ErrorAction SilentlyContinue",
    "  [pscustomobject]@{ pid = [int]$process.ProcessId; name = $process.Name; commandLine = $process.CommandLine; parentPid = [int]$process.ParentProcessId; parentName = $parent.Name; parentCommandLine = $parent.CommandLine } | ConvertTo-Json -Compress",
    "}",
  ].join("; ");

  try {
    const output = execFileSync(
      "powershell.exe",
      ["-NoLogo", "-NoProfile", "-NonInteractive", "-Command", script],
      {
        encoding: "utf8",
        timeout: 8_000,
        windowsHide: true,
        stdio: ["ignore", "pipe", "ignore"],
      },
    ).trim();

    return output ? JSON.parse(output) : { pid, name: null, commandLine: null };
  } catch {
    return { pid, name: null, commandLine: null };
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

function forceStopProcess(pid) {
  if (!pid) return;

  if (process.platform === "win32") {
    execFileSync("taskkill", ["/PID", String(pid), "/T", "/F"], {
      stdio: "ignore",
      timeout: 5_000,
    });
    return;
  }

  process.kill(pid, "SIGTERM");
}

function stopTargetFor(info) {
  if (!info) return null;

  if (
    info.parentPid &&
    isOwnedDevProcess({ commandLine: info.parentCommandLine })
  ) {
    return info.parentPid;
  }

  return info.pid;
}

async function waitForPortFree(port, timeoutMs = 4_000) {
  const startedAt = Date.now();

  while (Date.now() - startedAt < timeoutMs) {
    if (!(await isPortOccupied(port))) return true;
    await new Promise((resolve) => setTimeout(resolve, 150));
  }

  return !(await isPortOccupied(port));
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

  const unresolved = [];

  for (const conflict of conflicts) {
    const info = conflict.processInfo;

    if (info && isOwnedDevProcess(info)) {
      const targetPid = stopTargetFor(info);
      console.log(
        `[dev-preflight] Port ${conflict.port} is held by a previous Foxglove Library session (PID ${targetPid}).`,
      );

      try {
        forceStopProcess(targetPid);
      } catch {
        // Fall through to the manual instructions below.
      }

      if (await waitForPortFree(conflict.port)) {
        console.log(
          `[dev-preflight] Stopped the previous Foxglove Library process and freed port ${conflict.port}.`,
        );
        continue;
      }
    }

    unresolved.push(conflict);
  }

  if (unresolved.length === 0) {
    console.log(
      "[dev-preflight] Ports 4000 (API) and 5173 (Vite) are available.",
    );
    return;
  }

  for (const conflict of unresolved) {
    const info = conflict.processInfo;
    console.log(
      `[dev-preflight] Port ${conflict.port} (${conflict.service}) is already in use by another process.`,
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
