import request from "supertest";
import { afterEach, describe, expect, it } from "vitest";

import {
  loadSharedDatabaseEnv,
  loadSharedEnv,
} from "../../src/shared-platform/config/env.js";
import { isSharedPlatformEnabled } from "../../src/shared-platform/mode.js";
import { createSharedPlatformApp } from "../../src/shared-platform/app.js";
import { validateSharedPlatformStartup } from "../../src/shared-platform/startup.js";
import type { AuthConfig } from "../../src/shared-platform/auth/types.js";
import {
  closeSharedTestContext,
  createInitializedSharedTestContext,
  createSharedTestContext,
  type SharedTestContext,
} from "../helpers/shared-test-context.js";

const DATABASE_ENV = {
  SHARED_PLATFORM: "true",
  SHARED_MONGODB_URI: "mongodb://127.0.0.1:27017",
  SHARED_MONGODB_DB: "foxglove_shared_library",
};

const AUTH_ENV = {
  AUTH_JWT_SECRET: "test-secret-at-least-32-characters-long",
  AUTH_JWT_ISSUER: "foxglove-test",
  AUTH_JWT_AUDIENCE: "foxglove-test-api",
  AUTH_ACCESS_TOKEN_TTL: "900",
  AUTH_REFRESH_IDLE_TTL: "604800",
  AUTH_REFRESH_ABSOLUTE_TTL: "2592000",
  AUTH_COOKIE_SECURE: "false",
  AUTH_COOKIE_SAME_SITE: "lax",
  AUTH_COOKIE_NAME: "foxglove_refresh",
  AUTH_ALLOWED_ORIGINS: "http://localhost:5173",
};

function authConfig(): AuthConfig {
  return {
    jwtSecret: AUTH_ENV.AUTH_JWT_SECRET,
    issuer: AUTH_ENV.AUTH_JWT_ISSUER,
    audience: AUTH_ENV.AUTH_JWT_AUDIENCE,
    accessTokenTtlSeconds: 900,
    refreshIdleTtlSeconds: 604800,
    refreshAbsoluteTtlSeconds: 2592000,
    cookieName: AUTH_ENV.AUTH_COOKIE_NAME,
    cookieSecure: false,
    cookieSameSite: "lax",
    allowedOrigins: ["http://localhost:5173"],
    refreshReuseGraceMs: 0,
  };
}

describe("shared-platform environment", () => {
  it("accepts the approved shared database and manual auth configuration", () => {
    const env = loadSharedEnv({ ...DATABASE_ENV, ...AUTH_ENV });

    expect(env.SHARED_MONGODB_DB).toBe("foxglove_shared_library");
    expect(env.SHARED_PORT).toBe(4001);
    expect(env.AUTH_ALLOWED_ORIGINS).toEqual(["http://localhost:5173"]);
    expect(env.AUTH_ACCESS_TOKEN_TTL).toBe(900);
  });

  it("accepts database-only setup configuration without auth secrets", () => {
    const env = loadSharedDatabaseEnv(DATABASE_ENV);

    expect(env.SHARED_MONGODB_DB).toBe("foxglove_shared_library");
  });

  it("requires shared platform mode to be explicit", () => {
    expect(() =>
      loadSharedDatabaseEnv({
        SHARED_MONGODB_URI: "mongodb://127.0.0.1:27017",
        SHARED_MONGODB_DB: "foxglove_shared_library",
      }),
    ).toThrow(/SHARED_PLATFORM must be true/);
  });

  it("requires manual auth configuration for shared startup", () => {
    expect(() => loadSharedEnv(DATABASE_ENV)).toThrow(
      /AUTH_JWT_SECRET|AUTH_ALLOWED_ORIGINS/,
    );
  });

  it("rejects invalid auth token durations and cookie settings", () => {
    expect(() =>
      loadSharedEnv({
        ...DATABASE_ENV,
        ...AUTH_ENV,
        AUTH_REFRESH_IDLE_TTL: "2592000",
      }),
    ).toThrow(/AUTH_REFRESH_IDLE_TTL/);

    expect(() =>
      loadSharedEnv({
        ...DATABASE_ENV,
        ...AUTH_ENV,
        AUTH_COOKIE_SAME_SITE: "none",
        AUTH_COOKIE_SECURE: "false",
      }),
    ).toThrow(/AUTH_COOKIE_SECURE/);
  });

  it("rejects invalid authorized origins and wildcard CORS", () => {
    expect(() =>
      loadSharedEnv({
        ...DATABASE_ENV,
        ...AUTH_ENV,
        AUTH_ALLOWED_ORIGINS: "not-a-url",
      }),
    ).toThrow(/AUTH_ALLOWED_ORIGINS/);

    expect(() =>
      loadSharedDatabaseEnv({
        ...DATABASE_ENV,
        SHARED_CORS_ORIGIN: "*",
      }),
    ).toThrow(/explicit frontend origins/);
  });

  it("does not fall back to legacy MongoDB variables", () => {
    expect(() =>
      loadSharedDatabaseEnv({
        SHARED_PLATFORM: "true",
        MONGODB_URI: "mongodb://127.0.0.1:27017",
        MONGODB_DB: "foxglove_library",
      }),
    ).toThrow(/SHARED_MONGODB_URI: Required|SHARED_MONGODB_URI: Invalid input/);
  });

  it("refuses the legacy database and unapproved names", () => {
    expect(() =>
      loadSharedDatabaseEnv({
        ...DATABASE_ENV,
        SHARED_MONGODB_DB: "foxglove_library",
      }),
    ).toThrow(/legacy database/);

    expect(() =>
      loadSharedDatabaseEnv({
        ...DATABASE_ENV,
        SHARED_MONGODB_DB: "foxglove_something_else",
      }),
    ).toThrow(/unapproved shared-platform database/);
  });

  it("requires Atlas SRV in production", () => {
    expect(() =>
      loadSharedDatabaseEnv({
        NODE_ENV: "production",
        ...DATABASE_ENV,
      }),
    ).toThrow(/Production shared-platform mode/);
  });

  it("does not include a secret URI in validation errors", () => {
    const secret = "super-secret-password";
    const invalidUri = `https://user:${secret}@example.test`;

    try {
      loadSharedDatabaseEnv({
        ...DATABASE_ENV,
        SHARED_MONGODB_URI: invalidUri,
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
    expect(report.counts.authSessions).toBe(0);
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

  it("serves health publicly and protects the profile route", async () => {
    context = await createInitializedSharedTestContext();
    const app = createSharedPlatformApp({
      database: context.db,
      authConfig: authConfig(),
      corsOrigin: "http://localhost:5173",
    });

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

    await request(app)
      .get("/api/v1/me")
      .expect(401)
      .expect((response) => {
        expect(response.body.error.code).toBe("UNAUTHENTICATED");
      });

    await request(app)
      .options("/api/v1/auth/refresh")
      .set("Origin", "http://localhost:5173")
      .set("Access-Control-Request-Method", "POST")
      .set(
        "Access-Control-Request-Headers",
        "Authorization, X-Foxglove-CSRF",
      )
      .expect(204)
      .expect("access-control-allow-origin", "http://localhost:5173");

    await request(app).get("/api/books").expect(404);
  });
});
