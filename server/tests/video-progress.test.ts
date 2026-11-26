import request from "supertest";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { videoProgressResponseSchema } from "@foxglove/shared";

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

function wait(ms = 12) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

describe("GET /api/video/progress", () => {
  it("returns zero and no timestamp when no progress exists", async () => {
    const response = await request(context.app).get("/api/video/progress");

    expect(response.status).toBe(200);

    const parsed = videoProgressResponseSchema.parse(response.body);
    expect(parsed.data).toEqual({
      playbackTime: 0,
      updatedAt: null,
    });
  });

  it("returns previously saved progress", async () => {
    const saved = await request(context.app)
      .put("/api/video/progress")
      .send({ playbackTime: 155 });

    const expected = videoProgressResponseSchema.parse(saved.body).data;

    const response = await request(context.app).get("/api/video/progress");
    const parsed = videoProgressResponseSchema.parse(response.body);

    expect(response.status).toBe(200);
    expect(parsed.data).toEqual(expected);
  });
});

describe("PUT /api/video/progress", () => {
  it("saves a valid playback position", async () => {
    const response = await request(context.app)
      .put("/api/video/progress")
      .send({ playbackTime: 155 });

    expect(response.status).toBe(200);

    const parsed = videoProgressResponseSchema.parse(response.body);
    expect(parsed.data.playbackTime).toBe(155);
    expect(parsed.data.updatedAt).toMatch(
      /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/,
    );
  });

  it("updates an existing position and its timestamp", async () => {
    const firstResponse = await request(context.app)
      .put("/api/video/progress")
      .send({ playbackTime: 155 });

    const first = videoProgressResponseSchema.parse(firstResponse.body).data;

    await wait();

    const secondResponse = await request(context.app)
      .put("/api/video/progress")
      .send({ playbackTime: 160 });

    const second = videoProgressResponseSchema.parse(secondResponse.body).data;

    expect(second.playbackTime).toBe(160);
    expect(second.updatedAt).not.toBe(first.updatedAt);
  });

  it("does not change updatedAt for repeated identical positions", async () => {
    const firstResponse = await request(context.app)
      .put("/api/video/progress")
      .send({ playbackTime: 155 });

    const first = videoProgressResponseSchema.parse(firstResponse.body).data;

    await wait();

    const secondResponse = await request(context.app)
      .put("/api/video/progress")
      .send({ playbackTime: 155 });

    const second = videoProgressResponseSchema.parse(secondResponse.body).data;

    expect(second.playbackTime).toBe(155);
    expect(second.updatedAt).toBe(first.updatedAt);
  });

  it("accepts zero as a valid playback position", async () => {
    const response = await request(context.app)
      .put("/api/video/progress")
      .send({ playbackTime: 0 });

    expect(response.status).toBe(200);

    const parsed = videoProgressResponseSchema.parse(response.body);
    expect(parsed.data.playbackTime).toBe(0);
    expect(parsed.data.updatedAt).not.toBeNull();
  });

  it("rejects negative, string, missing, null, extra, and boolean values", async () => {
    const invalidBodies = [
      { playbackTime: -1 },
      { playbackTime: "155" },
      {},
      { playbackTime: null },
      { playbackTime: true },
      { playbackTime: 12, extra: "field" },
    ];

    for (const body of invalidBodies) {
      const response = await request(context.app)
        .put("/api/video/progress")
        .send(body);

      expect(response.status).toBe(400);
      expect(response.body.error.code).toBe("VALIDATION_ERROR");
    }
  });

  it("rejects NaN and Infinity values", async () => {
    const infinityResponse = await request(context.app)
      .put("/api/video/progress")
      .set("Content-Type", "application/json")
      .send('{"playbackTime":1e999}');

    expect(infinityResponse.status).toBe(400);
    expect(infinityResponse.body.error.code).toBe("VALIDATION_ERROR");

    const nanResponse = await request(context.app)
      .put("/api/video/progress")
      .set("Content-Type", "application/json")
      .send('{"playbackTime":NaN}');

    expect(nanResponse.status).toBe(400);
    expect(nanResponse.body.error.code).toBe("INVALID_JSON");
  });

  it("returns a consistent 400 for invalid JSON", async () => {
    const response = await request(context.app)
      .put("/api/video/progress")
      .set("Content-Type", "application/json")
      .send('{"playbackTime":');

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe("INVALID_JSON");
  });

  it("does not persist anything when validation fails", async () => {
    await request(context.app)
      .put("/api/video/progress")
      .send({ playbackTime: -5 });

    const response = await request(context.app).get("/api/video/progress");
    const parsed = videoProgressResponseSchema.parse(response.body);

    expect(parsed.data).toEqual({
      playbackTime: 0,
      updatedAt: null,
    });
  });
});

describe("video progress persistence and availability", () => {
  it("survives a database close and reopen", async () => {
    const databaseName = `foxglove_video_${Date.now()}`;

    let first: TestContext | null = null;
    let second: TestContext | null = null;

    try {
      first = await createTestContext({ databaseName });

      const saveResponse = await request(first.app)
        .put("/api/video/progress")
        .send({ playbackTime: 42.5 });

      const saved = videoProgressResponseSchema.parse(saveResponse.body).data;
      await first.db.close();
      first = null;

      second = await createTestContext({ databaseName });

      const progressResponse = await request(second.app).get(
        "/api/video/progress",
      );
      const progress = videoProgressResponseSchema.parse(
        progressResponse.body,
      ).data;

      expect(progressResponse.status).toBe(200);
      expect(progress).toEqual(saved);

      const healthResponse = await request(second.app).get("/api/health");
      expect(healthResponse.status).toBe(200);
      expect(healthResponse.body.data.status).toBe("ok");
    } finally {
      if (first) await first.db.close();
      if (second) await closeTestContext(second);
    }
  });

  it("keeps the health endpoint working", async () => {
    const response = await request(context.app).get("/api/health");

    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      data: {
        status: "ok",
        database: "connected",
      },
    });
  });

  it("returns a generic 500 when the database is unavailable", async () => {
    const broken = await createTestContext();
    await broken.db.close();

    const response = await request(broken.app).get("/api/video/progress");

    expect(response.status).toBe(500);
    expect(response.body).toEqual({
      error: {
        code: "INTERNAL_ERROR",
        message: "An unexpected server error occurred.",
      },
    });
    expect(JSON.stringify(response.body).toLowerCase()).not.toContain(
      "mongodb",
    );
  });
});
