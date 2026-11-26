import { describe, expect, it } from "vitest";

import { loadEnv } from "../src/schemas/env.schema.js";

describe("environment validation", () => {
  it("accepts a development local MongoDB URI", () => {
    const env = loadEnv({
      NODE_ENV: "development",
      MONGODB_URI: "mongodb://127.0.0.1:27017",
      MONGODB_DB: "foxglove_library",
    });

    expect(env.MONGODB_URI).toBe("mongodb://127.0.0.1:27017");
    expect(env.MONGODB_DB).toBe("foxglove_library");
  });

  it("accepts an Atlas SRV URI in production", () => {
    const env = loadEnv({
      NODE_ENV: "production",
      MONGODB_URI:
        "mongodb+srv://app:secret@cluster0.example.mongodb.net/?retryWrites=true",
      MONGODB_DB: "foxglove_library",
    });

    expect(env.NODE_ENV).toBe("production");
  });

  it("rejects an unsupported URI scheme", () => {
    expect(() =>
      loadEnv({
        MONGODB_URI: "https://cluster0.example.mongodb.net",
      }),
    ).toThrow(/mongodb:\/\/ or mongodb\+srv:\/\//);
  });

  it("rejects a MongoDB URI without a hostname", () => {
    expect(() =>
      loadEnv({
        MONGODB_URI: "mongodb+srv://",
      }),
    ).toThrow(/valid connection URI|hostname/);
  });

  it("rejects a local URI in production", () => {
    expect(() =>
      loadEnv({
        NODE_ENV: "production",
        MONGODB_URI: "mongodb://127.0.0.1:27017",
      }),
    ).toThrow(/Production requires an explicit Atlas/);
  });

  it("rejects a missing production Atlas URI", () => {
    expect(() =>
      loadEnv({
        NODE_ENV: "production",
      }),
    ).toThrow(/Production requires an explicit Atlas/);
  });

  it("rejects invalid and reserved database names", () => {
    expect(() => loadEnv({ MONGODB_DB: "bad/name" })).toThrow(
      /may only contain/,
    );
    expect(() => loadEnv({ MONGODB_DB: "admin" })).toThrow(
      /reserved MongoDB database name/,
    );
  });

  it("keeps the upstream timeout below the client catalogue budget", () => {
    expect(
      loadEnv({ OPEN_LIBRARY_TIMEOUT_MS: "30000" }).OPEN_LIBRARY_TIMEOUT_MS,
    ).toBe(30_000);

    expect(() =>
      loadEnv({ OPEN_LIBRARY_TIMEOUT_MS: "31000" }),
    ).toThrow(/OPEN_LIBRARY_TIMEOUT_MS/);
  });

  it("does not include the URI or credentials in validation errors", () => {
    const secret = "super-secret-password";
    const invalidUri = `http://user:${secret}@example.test`;

    try {
      loadEnv({ MONGODB_URI: invalidUri });
      throw new Error("Expected validation to fail");
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      expect(message).not.toContain(secret);
      expect(message).not.toContain(invalidUri);
    }
  });
});
