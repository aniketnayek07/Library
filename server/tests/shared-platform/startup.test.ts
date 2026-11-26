import request from "supertest";
import { afterEach, describe, expect, it } from "vitest";

import { loadSharedEnv } from "../../src/shared-platform/config/env.js";
import { isSharedPlatformEnabled } from "../../src/shared-platform/mode.js";
import {
  createSharedPlatformApp,
  validateSharedPlatformStartup,
} from "../../src/shared-platform/startup.js";
import {
  closeSharedTestContext,
  createInitializedSharedTestContext,
  createSharedTestContext,
  type SharedTestContext,
} from "../helpers/shared-test-context.js";

describe("shared-platform environment", () => {
  it("accepts the approved shared database and configuration", () => {
    const env = loadSharedEnv({
      SHARED_PLATFORM: "true",
      SHARED_MONGODB_URI: "mongodb://127.0.0.1:27017",
      SHARED_MONGODB_DB: "foxglove_shared_library",
    });

    expect(env.SHARED_MONGODB_DB).toBe("foxglove_shared_library");
    expect(env.SHARED_PORT).toBe(4001);
  });

  it("requires shared platform mode to be explicit", () => {
    expect(() =>
      loadSharedEnv({
        SHARED_MONGODB_URI: "mongodb://127.0.0.1:27017",
        SHARED_MONGODB_DB: "foxglove_shared_library",
      }),
    ).toThrow(/SHARED_PLATFORM must be true/);
  });

  it("does not fall back to legacy MongoDB variables", () => {
    expect(() =>
      loadSharedEnv({
        SHARED_PLATFORM: "true",
        MONGODB_URI: "mongodb://127.0.0.1:27017",
        MONGODB_DB: "foxglove_library",
      }),
    ).toThrow(/SHARED_MONGODB_URI: Required|SHARED_MONGODB_URI: Invalid input/);
  });

  it("refuses the legacy database and unapproved names", () => {
    expect(() =>
      loadSharedEnv({
        SHARED_PLATFORM: "true",
        SHARED_MONGODB_URI: "mongodb://127.0.0.1:27017",
        SHARED_MONGODB_DB: "foxglove_library",
      }),
    ).toThrow(/legacy database/);

    expect(() =>
      loadSharedEnv({
        SHARED_PLATFORM: "true",
        SHARED_MONGODB_URI: "mongodb://127.0.0.1:27017",
        SHARED_MONGODB_DB: "foxglove_something_else",
      }),
    ).toThrow(/unapproved shared-platform database/);
  });

  it("requires Atlas SRV in production", () => {
    expect(() =>
      loadSharedEnv({
        NODE_ENV: "production",
        SHARED_PLATFORM: "true",
        SHARED_MONGODB_URI: "mongodb://127.0.0.1:27017",
        SHARED_MONGODB_DB: "foxglove_shared_library",
      }),
    ).toThrow(/Production shared-platform mode/);
  });

  it("does not include a secret URI in validation errors", () => {
    const secret = "super-secret-password";
    const invalidUri = `https://user:${secret}@example.test`;

    try {
      loadSharedEnv({
        SHARED_PLATFORM: "true",
        SHARED_MONGODB_URI: invalidUri,
        SHARED_MONGODB_DB: "foxglove_shared_library",
      });
      throw new Error("Expected validation to fail");
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      expect(message).not.toContain(secret);
      expect(message).not.toContain(invalidUri);
    }
  });

  it("keeps shared mode disabled unless explicitly enabled", () => {
    expect(isSharedPlatformEnabled({})).toBe(false);
    expect(isSharedPlatformEnabled({ SHARED_PLATFORM: "false" })).toBe(false);
    expect(isSharedPlatformEnabled({ SHARED_PLATFORM: "true" })).toBe(true);
  });
});

describe("shared-platform startup validation", () => {
  let context: SharedTestContext | null = null;

  afterEach(async () => {
    if (context) {
      await closeSharedTestContext(context);
      context = null;
    }
  });

  it("accepts an initialized empty catalogue without seeding books", async () => {
    context = await createInitializedSharedTestContext();

    const report = await validateSharedPlatformStartup(context.db);

    expect(report.setupComplete).toBe(true);
    expect(report.indexesVerified).toBe(true);
    expect(report.counts.books).toBe(0);
    expect(await context.db.books.countDocuments()).toBe(0);
  });

  it("fails when setup is missing and does not create collections", async () => {
    context = await createSharedTestContext();

    await expect(
      validateSharedPlatformStartup(context.db),
    ).rejects.toThrow(/setup marker|collections are missing/);

    const collections = await context.db.db
      .listCollections({}, { nameOnly: true })
      .toArray();
    expect(collections).toEqual([]);
  });

  it("serves only the shared-platform health endpoint", async () => {
    context = await createInitializedSharedTestContext();
    const app = createSharedPlatformApp(context.db);

    await request(app)
      .get("/api/health")
      .expect(200)
      .expect((response) => {
        expect(response.body.data).toMatchObject({
          status: "ok",
          database: "connected",
          mode: "shared",
          setup: "complete",
        });
      });

    await request(app).get("/api/books").expect(404);
  });
});
