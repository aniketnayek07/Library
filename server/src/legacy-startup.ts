import { createApp } from "./app.js";
import { env } from "./config/env.js";
import {
  checkDatabase,
  createDatabase,
  initializeDatabase,
  resolveDatabaseName,
} from "./database/index.js";

export async function startLegacyApplication(): Promise<void> {
  const db = await createDatabase();
  await initializeDatabase(db);
  await checkDatabase(db);

  const app = createApp({ db });
  const server = app.listen(env.PORT, "0.0.0.0", () => {
    console.log(
      `Foxglove Library API listening on http://0.0.0.0:${env.PORT}`,
    );
    console.log(`MongoDB database: ${resolveDatabaseName()}`);
  });

  let shuttingDown = false;

  async function shutdown(signal: NodeJS.Signals) {
    if (shuttingDown) return;
    shuttingDown = true;

    console.log(`Received ${signal}. Closing the library server...`);

    server.close(async (error) => {
      await db.close();

      if (error) {
        console.error("Error while closing the HTTP server:", error);
        process.exit(1);
      }

      process.exit(0);
    });
  }

  process.on("SIGINT", () => void shutdown("SIGINT"));
  process.on("SIGTERM", () => void shutdown("SIGTERM"));
}
