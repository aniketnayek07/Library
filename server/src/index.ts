// ============================================================================
// ANNOTATED: server/src/index.ts
// This is the first file Node runs when the backend starts.
// ============================================================================

// Import a helper that checks whether the experimental shared-platform mode is on.
import { isSharedPlatformEnabled } from "./shared-platform/mode.js";

// Define the async startup function. "async" means it can wait for slow work.
async function main() {
  // Ask: is the SHARED_PLATFORM environment variable exactly "true"?
  if (isSharedPlatformEnabled()) {
    // If yes, load the shared-platform startup file only when it is needed.
    const { startSharedPlatform } = await import(
      "./shared-platform/startup.js"
    );

    // Start that version of the application.
    await startSharedPlatform();

    // Leave main because the server is now running.
    return;
  }

  // Otherwise, load the normal deployed startup file.
  const { startLegacyApplication } = await import("./legacy-startup.js");

  // Start the normal Foxglove Library server.
  await startLegacyApplication();
}

// Run main, and handle any error that happens during startup.
void main().catch((error) => {
  // Print the failure reason to the server logs.
  console.error("Unable to start the Foxglove Library API:", error);

  // Exit with code 1 so Render knows the deploy failed.
  process.exit(1);
});
