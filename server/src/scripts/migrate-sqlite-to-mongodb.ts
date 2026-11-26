import path from "node:path";
import { fileURLToPath } from "node:url";

import { env } from "../config/env.js";
import { migrateSqliteToMongo } from "../migrations/sqlite-to-mongodb.js";

const SERVER_ROOT = fileURLToPath(new URL("../..", import.meta.url));

function resolveSqlitePath() {
  return path.isAbsolute(env.DATABASE_PATH)
    ? env.DATABASE_PATH
    : path.resolve(SERVER_ROOT, env.DATABASE_PATH);
}

migrateSqliteToMongo({
  sqlitePath: resolveSqlitePath(),
  mongoUri: env.MONGODB_URI,
  mongoDbName: env.MONGODB_DB,
})
  .then((summary) => {
    console.log(JSON.stringify(summary, null, 2));
  })
  .catch((error) => {
    console.error("SQLite to MongoDB migration failed:", error);
    process.exit(1);
  });
