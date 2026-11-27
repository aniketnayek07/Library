import { setTimeout as delay } from "node:timers/promises";

const healthUrl =
  process.env.DEV_API_HEALTH_URL ?? "http://127.0.0.1:4000/api/health";
const deadline = Date.now() + 30_000;
let attempts = 0;

while (Date.now() < deadline) {
  attempts += 1;

  try {
    const response = await fetch(healthUrl, {
      signal: AbortSignal.timeout(1_500),
    });

    if (response.ok) {
      console.log(
        `[dev] API is ready after ${attempts} check${attempts === 1 ? "" : "s"}.`,
      );
      process.exit(0);
    }
  } catch {
    // The API is still starting.
  }

  await delay(300);
}

console.warn(
  "[dev] API did not become ready in time; starting Vite anyway so the error is visible.",
);
process.exit(0);
