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

describe("request body limits", () => {
  it("rejects a payload larger than the configured JSON limit with 413", async () => {
    const response = await request(context.app)
      .post("/api/books")
      .send({
        workKey: "OL1W",
        category: "Fiction",
        totalPages: 100,
        padding: "x".repeat(17_000),
      });

    expect(response.status).toBe(413);
    expect(response.body).toEqual({
      error: {
        code: "PAYLOAD_TOO_LARGE",
        message: "The request body is too large.",
      },
    });
    expect(JSON.stringify(response.body)).not.toContain("stack");
  });
});
