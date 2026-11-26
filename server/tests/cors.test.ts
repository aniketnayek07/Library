import request from "supertest";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import {
  closeTestContext,
  createTestContext,
  type TestContext,
} from "./helpers/test-context.js";

const ALLOWED_ORIGIN = "http://localhost:5173";

let context: TestContext;

beforeEach(async () => {
  context = await createTestContext();
});

afterEach(async () => {
  await closeTestContext(context);
});

describe("CORS configuration", () => {
  it("allows POST in the preflight response", async () => {
    const response = await request(context.app)
      .options("/api/books")
      .set("Origin", ALLOWED_ORIGIN)
      .set("Access-Control-Request-Method", "POST")
      .set("Access-Control-Request-Headers", "Content-Type");

    expect(response.status).toBe(204);
    expect(response.headers["access-control-allow-origin"]).toBe(
      ALLOWED_ORIGIN,
    );
    expect(response.headers["access-control-allow-methods"]).toContain("POST");
    expect(response.headers["access-control-allow-methods"]).toContain("GET");
    expect(response.headers["access-control-allow-methods"]).toContain("PUT");
    expect(response.headers["access-control-allow-methods"]).toContain(
      "OPTIONS",
    );
    expect(response.headers["access-control-allow-headers"]).toContain(
      "Content-Type",
    );
  });

  it("adds CORS headers to GET requests", async () => {
    const response = await request(context.app)
      .get("/api/health")
      .set("Origin", ALLOWED_ORIGIN);

    expect(response.status).toBe(200);
    expect(response.headers["access-control-allow-origin"]).toBe(
      ALLOWED_ORIGIN,
    );
  });

  it("does not allow an unconfigured origin", async () => {
    const response = await request(context.app)
      .get("/api/health")
      .set("Origin", "https://example.invalid");

    expect(response.status).toBe(200);
    expect(response.headers["access-control-allow-origin"]).toBeUndefined();
  });

  it("adds CORS headers to POST requests", async () => {
    const response = await request(context.app)
      .post("/api/books")
      .set("Origin", ALLOWED_ORIGIN)
      .send({});

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe("VALIDATION_ERROR");
    expect(response.headers["access-control-allow-origin"]).toBe(
      ALLOWED_ORIGIN,
    );
  });

  it("adds CORS headers to PUT requests", async () => {
    const response = await request(context.app)
      .put("/api/books/the-hobbit")
      .set("Origin", ALLOWED_ORIGIN)
      .send({ isRead: false });

    expect(response.status).toBe(200);
    expect(response.headers["access-control-allow-origin"]).toBe(
      ALLOWED_ORIGIN,
    );
  });
});
