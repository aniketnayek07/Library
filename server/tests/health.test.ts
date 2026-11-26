import request from "supertest";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import {
  closeTestContext,
  createTestContext,
  type TestContext,
} from "./helpers/test-context.js";

let context: TestContext;

beforeEach(async () => {
  context = await createTestContext();
});

afterEach(async () => {
  await closeTestContext(context);
});

describe("server foundation", () => {
  it("reports a healthy API and database", async () => {
    const response = await request(context.app)
      .get("/api/health")
      .set("Origin", "http://localhost:5173");

    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      data: {
        status: "ok",
        database: "connected",
      },
    });
    expect(response.headers["access-control-allow-origin"]).toBe(
      "http://localhost:5173",
    );
  });

  it("returns a consistent 404 for unknown routes", async () => {
    const response = await request(context.app).get("/api/does-not-exist");

    expect(response.status).toBe(404);
    expect(response.body.error.code).toBe("NOT_FOUND");
  });

  it("returns a consistent 400 for invalid JSON", async () => {
    const response = await request(context.app)
      .post("/api/health")
      .set("Content-Type", "application/json")
      .send('{"isRead":');

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe("INVALID_JSON");
  });
});
