import { isSharedPlatformEnabled } from "./shared-platform/mode.js";

async function main() {
  if (isSharedPlatformEnabled()) {
    const { startSharedPlatform } = await import(
      "./shared-platform/startup.js"
    );
    await startSharedPlatform();
    return;
  }

  const { startLegacyApplication } = await import("./legacy-startup.js");
  await startLegacyApplication();
}

void main().catch((error) => {
  console.error("Unable to start the Foxglove Library API:", error);
  process.exit(1);
});
