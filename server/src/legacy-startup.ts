// ============================================================================
// ANNOTATED: server/src/legacy-startup.ts
// This is the startup path used by the deployed Render service.
// ============================================================================

// Import the function that builds the Express application.
import { createApp } from "./app.js";

// Import the validated environment settings (PORT, database name, etc.).
import { env } from "./config/env.js";

// Import the database helpers.
import {
  checkDatabase,
  createDatabase,
  initializeDatabase,
  resolveDatabaseName,
} from "./database/index.js";

// Export the startup function so index.ts can call it.
export async function startLegacyApplication(): Promise<void> {
  // Open the MongoDB connection.
  const db = await createDatabase();

  // Create collections/indexes and insert the six starter books if missing.
  await initializeDatabase(db);

  // Ping MongoDB to confirm the connection is healthy.
  await checkDatabase(db);

  // Build the Express app and give it the database.
  const app = createApp({ db });

  // Start listening for HTTP requests on all network interfaces.
  const server = app.listen(env.PORT, "0.0.0.0", () => {
    // Log that the server is ready.
    console.log(
      `Foxglove Library API listening on http://0.0.0.0:${env.PORT}`,
    );

    // Log which MongoDB database is being used.
    console.log(`MongoDB database: ${resolveDatabaseName()}`);
  });

  // Prevent shutdown from running twice.
  let shuttingDown = false;

  // Define a clean shutdown function for SIGINT/SIGTERM.
  async function shutdown(signal: NodeJS.Signals) {
    // If shutdown is already running, do nothing.
    if (shuttingDown) return;

    // Mark shutdown as started.
    shuttingDown = true;

    // Log which signal asked the server to stop.
    console.log(`Received ${signal}. Closing the library server...`);

    // Stop accepting new requests, then close the database.
    server.close(async (error) => {
      // Close the MongoDB client.
      await db.close();

      // If the HTTP server failed to close, log it and exit with failure.
      if (error) {
        console.error("Error while closing the HTTP server:", error);
        process.exit(1);
      }

      // Otherwise exit cleanly.
      process.exit(0);
    });
  }

  // Handle Ctrl+C.
  process.on("SIGINT", () => void shutdown("SIGINT"));

  // Handle the stop signal sent by hosting platforms.
  process.on("SIGTERM", () => void shutdown("SIGTERM"));
}
