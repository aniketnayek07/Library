import { afterAll } from "vitest";

import { stopMongoServer } from "./helpers/mongo-test-server.js";

afterAll(async () => {
  await stopMongoServer();
});
