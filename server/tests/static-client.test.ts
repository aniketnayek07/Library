import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";

import request from "supertest";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { createApp } from "../src/app.js";
import {
  closeTestContext,
  createTestContext,
  type TestContext,
} from "./helpers/test-context.js";

let context: TestContext;
let clientDistPath: string;

beforeEach(async () => {
  context = await createTestContext();
  clientDistPath = await mkdtemp(path.join(tmpdir(), "foxglove-client-"));

  await writeFile(
    path.join(clientDistPath, "index.html"),
    "<!doctype html><html><body><div id=\"root\">Foxglove Library</div></body></html>",
  );
});

afterEach(async () => {
  await rm(clientDistPath, { recursive: true, force: true });
  await closeTestContext(context);
});

describe("production client serving", () => {
  it("serves the built client at the root", async () => {
    const app = createApp({ db: context.db, clientDistPath });
    const response = await request(app).get("/");

    expect(response.status).toBe(200);
    expect(response.type).toMatch(/html/);
    expect(response.text).toContain("Foxglove Library");
  });

  it("serves the client shell for non-API browser routes", async () => {
    const app = createApp({ db: context.db, clientDistPath });
    const response = await request(app)
      .get("/library/fiction")
      .set("Accept", "text/html");

    expect(response.status).toBe(200);
    expect(response.text).toContain("Foxglove Library");
  });

  it("keeps API routes and API 404s JSON", async () => {
    const app = createApp({ db: context.db, clientDistPath });

    const health = await request(app).get("/api/health");
    expect(health.status).toBe(200);
    expect(health.body).toEqual({
      data: { status: "ok", database: "connected" },
    });

    const missing = await request(app).get("/api/does-not-exist");
    expect(missing.status).toBe(404);
    expect(missing.body.error.code).toBe("NOT_FOUND");
  });

  it("does not serve HTML for missing non-HTML assets", async () => {
    const app = createApp({ db: context.db, clientDistPath });
    const response = await request(app)
      .get("/assets/missing.js")
      .set("Accept", "*/*");

    expect(response.status).toBe(404);
    expect(response.body.error.code).toBe("NOT_FOUND");
  });

  it("still returns 404 when no client build is present", async () => {
    const app = createApp({
      db: context.db,
      clientDistPath: path.join(clientDistPath, "missing"),
    });
    const response = await request(app).get("/");

    expect(response.status).toBe(404);
    expect(response.body.error.code).toBe("NOT_FOUND");
  });
});
