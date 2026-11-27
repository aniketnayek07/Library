import { loadSharedDatabaseEnv } from "../shared-platform/config/env.js";
import { setupSharedDatabase } from "../shared-platform/database/setup/setup-shared-database.js";

async function main() {
  const args = new Set(process.argv.slice(2));

  if (args.has("--help")) {
    console.log(
      "Usage: npm run setup:shared -- --confirm-shared-db\n\n" +
        "Creates the empty shared-platform database structure. " +
        "Remote Atlas writes require --confirm-shared-db.",
    );
    return;
  }

  const env = loadSharedDatabaseEnv();
  const report = await setupSharedDatabase({
    uri: env.SHARED_MONGODB_URI,
    databaseName: env.SHARED_MONGODB_DB,
    confirmRemoteWrite: args.has("--confirm-shared-db"),
  });

  console.log("Shared-platform setup complete.");
  console.log(`Database: ${report.databaseName}`);
  console.log(`Already initialized: ${report.alreadyInitialized}`);
  console.log(`Schema version: ${report.schemaVersion}`);

  if (report.createdCollections.length > 0) {
    console.log(`Created collections: ${report.createdCollections.join(", ")}`);
  }

  console.log("Document counts:");
  console.log(JSON.stringify(report.counts, null, 2));
}

void main().catch((error) => {
  console.error(
    "Shared-platform setup failed:",
    error instanceof Error ? error.message : String(error),
  );
  process.exitCode = 1;
});
