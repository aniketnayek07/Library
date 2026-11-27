import request from "supertest";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { createSharedPlatformApp } from "../../src/shared-platform/app.js";
import { createAuthTokenService } from "../../src/shared-platform/auth/tokens.js";
import type { AuthConfig } from "../../src/shared-platform/auth/types.js";
import {
  closeSharedTestContext,
  createInitializedSharedTestContext,
  type SharedTestContext,
} from "../helpers/shared-test-context.js";

const PASSWORD = "correct horse battery staple";
const ORIGIN = "http://localhost:5173";

let context: SharedTestContext;

beforeEach(async () => {
  context = await createInitializedSharedTestContext();
});

afterEach(async () => {
  await closeSharedTestContext(context);
});

function makeConfig(overrides: Partial<AuthConfig> = {}): AuthConfig {
  return {
    jwtSecret: "test-secret-at-least-32-characters-long",
    issuer: "foxglove-test",
    audience: "foxglove-test-api",
    accessTokenTtlSeconds: 900,
    refreshIdleTtlSeconds: 604800,
    refreshAbsoluteTtlSeconds: 2592000,
    cookieName: "foxglove_refresh",
    cookieSecure: false,
    cookieSameSite: "lax",
    allowedOrigins: [ORIGIN],
    refreshReuseGraceMs: 0,
    ...overrides,
  };
}

function makeApp(
  config = makeConfig(),
  now?: () => Date,
) {
  return createSharedPlatformApp({
    database: context.db,
    authConfig: config,
    corsOrigin: ORIGIN,
    now,
  });
}

function cookiePair(response: request.Response) {
  const header = response.headers["set-cookie"];
  const values = (Array.isArray(header) ? header : [header]).filter(
    (entry): entry is string => typeof entry === "string",
  );
  const value = values.find((entry) =>
    entry.startsWith("foxglove_refresh="),
  );
  return value?.split(";")[0] ?? null;
}

function csrfRequest(agent: request.SuperTest<request.Test>, path: string) {
  return agent
    .post(path)
    .set("Origin", ORIGIN)
    .set("X-Foxglove-CSRF", "1");
}

function registerBody(email = "reader@example.com") {
  return {
    email,
    displayName: "Test Reader",
    password: PASSWORD,
  };
}

describe("manual member registration", () => {
  it("creates a member, hashes the password, and stores a session", async () => {
    const app = makeApp();
    const response = await request(app)
      .post("/api/v1/auth/register")
      .send(registerBody("New.Reader@Example.com"))
      .expect(201);

    expect(response.body.data.accessToken).toEqual(expect.any(String));
    expect(response.body.data.user).toMatchObject({
      email: "new.reader@example.com",
      displayName: "Test Reader",
      emailVerified: false,
      role: "member",
      status: "active",
    });
    expect(response.body.data.user).not.toHaveProperty("passwordHash");

    const stored = await context.db.users.findOne({
      emailNormalized: "new.reader@example.com",
    });
    expect(stored).toMatchObject({
      email: "new.reader@example.com",
      role: "member",
      status: "active",
      emailVerified: false,
    });
    expect(stored?.passwordHash).toMatch(/^\$argon2id\$/);
    expect(stored?.passwordHash).not.toBe(PASSWORD);
    expect(await context.db.authSessions.countDocuments()).toBe(1);
  });

  it("rejects duplicate normalized emails", async () => {
    const app = makeApp();
    await request(app)
      .post("/api/v1/auth/register")
      .send(registerBody("Reader@Example.com"))
      .expect(201);

    await request(app)
      .post("/api/v1/auth/register")
      .send(registerBody("reader@example.com"))
      .expect(409)
      .expect((response) => {
        expect(response.body.error.code).toBe(
          "EMAIL_ALREADY_REGISTERED",
        );
      });

    expect(await context.db.users.countDocuments()).toBe(1);
  });

  it("rejects invalid emails, weak passwords, and client-supplied roles", async () => {
    const app = makeApp();

    await request(app)
      .post("/api/v1/auth/register")
      .send({ ...registerBody(), email: "not-an-email" })
      .expect(400);

    await request(app)
      .post("/api/v1/auth/register")
      .send({ ...registerBody(), password: "short" })
      .expect(400);

    await request(app)
      .post("/api/v1/auth/register")
      .send({ ...registerBody(), role: "admin" })
      .expect(400);

    expect(await context.db.users.countDocuments()).toBe(0);
  });
});

describe("manual member login", () => {
  it("logs in with valid credentials and returns safe identity data", async () => {
    const app = makeApp();
    const agent = request.agent(app);

    await request(app)
      .post("/api/v1/auth/register")
      .send(registerBody())
      .expect(201);

    const response = await agent
      .post("/api/v1/auth/login")
      .send({ email: "reader@example.com", password: PASSWORD })
      .expect(200);

    expect(response.body.data.user).toMatchObject({
      email: "reader@example.com",
      role: "member",
    });
    expect(await context.db.authSessions.countDocuments()).toBe(2);
  });

  it("returns a generic error for wrong passwords and unknown emails", async () => {
    const app = makeApp();
    await request(app)
      .post("/api/v1/auth/register")
      .send(registerBody())
      .expect(201);

    const wrongPassword = await request(app)
      .post("/api/v1/auth/login")
      .send({ email: "reader@example.com", password: "wrong password" })
      .expect(401);
    const unknownEmail = await request(app)
      .post("/api/v1/auth/login")
      .send({ email: "nobody@example.com", password: PASSWORD })
      .expect(401);

    expect(wrongPassword.body.error).toMatchObject({
      code: "INVALID_CREDENTIALS",
      message: "Email or password is incorrect.",
    });
    expect(unknownEmail.body.error).toEqual(wrongPassword.body.error);
  });

  it("rejects suspended and deleted accounts", async () => {
    const app = makeApp();
    await request(app)
      .post("/api/v1/auth/register")
      .send(registerBody())
      .expect(201);

    await context.db.users.updateOne(
      { emailNormalized: "reader@example.com" },
      { $set: { status: "suspended" } },
    );

    await request(app)
      .post("/api/v1/auth/login")
      .send({ email: "reader@example.com", password: PASSWORD })
      .expect(403)
      .expect((response) => {
        expect(response.body.error.code).toBe("ACCOUNT_UNAVAILABLE");
      });

    await request(app)
      .post("/api/v1/auth/login")
      .send({ email: "reader@example.com", password: "wrong password" })
      .expect(401);

    await context.db.users.updateOne(
      { emailNormalized: "reader@example.com" },
      { $set: { status: "deleted", deletedAt: new Date().toISOString() } },
    );

    await request(app)
      .post("/api/v1/auth/login")
      .send({ email: "reader@example.com", password: PASSWORD })
      .expect(403);
  });
});

describe("JWT and profile authorization", () => {
  it("rejects missing, expired, invalid-signature, wrong-issuer, and wrong-audience tokens", async () => {
    const config = makeConfig();
    const app = makeApp(config);
    const registration = await request(app)
      .post("/api/v1/auth/register")
      .send(registerBody())
      .expect(201);
    const userId = registration.body.data.user.id;
    const tokenService = createAuthTokenService(config);

    await request(app).get("/api/v1/me").expect(401);

    const expired = await tokenService.createAccessToken(
      userId,
      new Date(Date.now() - 3_600_000),
    );
    await request(app)
      .get("/api/v1/me")
      .set("Authorization", `Bearer ${expired.token}`)
      .expect(401);

    const wrongIssuer = createAuthTokenService({
      ...config,
      issuer: "someone-else",
    });
    await request(app)
      .get("/api/v1/me")
      .set(
        "Authorization",
        `Bearer ${(await wrongIssuer.createAccessToken(userId)).token}`,
      )
      .expect(401);

    const wrongAudience = createAuthTokenService({
      ...config,
      audience: "someone-else-api",
    });
    await request(app)
      .get("/api/v1/me")
      .set(
        "Authorization",
        `Bearer ${(await wrongAudience.createAccessToken(userId)).token}`,
      )
      .expect(401);

    const wrongSecret = createAuthTokenService({
      ...config,
      jwtSecret: "another-secret-at-least-32-characters",
    });
    await request(app)
      .get("/api/v1/me")
      .set(
        "Authorization",
        `Bearer ${(await wrongSecret.createAccessToken(userId)).token}`,
      )
      .expect(401);
  });

  it("returns only the authenticated member's profile", async () => {
    const app = makeApp();
    const registration = await request(app)
      .post("/api/v1/auth/register")
      .send(registerBody("reader-one@example.com"))
      .expect(201);
    const token = registration.body.data.accessToken;

    const response = await request(app)
      .get("/api/v1/me")
      .set("Authorization", `Bearer ${token}`)
      .query({ userId: "usr_attacker", role: "admin" })
      .set("x-user-id", "usr_attacker")
      .expect(200);

    expect(response.body.data).toMatchObject({
      email: "reader-one@example.com",
      role: "member",
    });
    expect(response.body.data).not.toHaveProperty("_id");
    expect(response.body.data).not.toHaveProperty("passwordHash");
  });

  it("preserves an existing admin role and rejects disabled profiles", async () => {
    const app = makeApp();
    const registration = await request(app)
      .post("/api/v1/auth/register")
      .send(registerBody("admin@example.com"))
      .expect(201);
    const token = registration.body.data.accessToken;

    await context.db.users.updateOne(
      { emailNormalized: "admin@example.com" },
      { $set: { role: "admin" } },
    );

    await request(app)
      .get("/api/v1/me")
      .set("Authorization", `Bearer ${token}`)
      .expect(200)
      .expect((response) => {
        expect(response.body.data.role).toBe("admin");
      });

    await context.db.users.updateOne(
      { emailNormalized: "admin@example.com" },
      { $set: { status: "suspended" } },
    );

    await request(app)
      .get("/api/v1/me")
      .set("Authorization", `Bearer ${token}`)
      .expect(403);
  });
});

describe("refresh sessions", () => {
  it("rotates refresh tokens and rejects old-token replay", async () => {
    const app = makeApp(makeConfig({ refreshReuseGraceMs: 0 }));
    const agent = request.agent(app);

    const registration = await agent
      .post("/api/v1/auth/register")
      .send(registerBody())
      .expect(201);
    const firstCookie = cookiePair(registration);
    expect(firstCookie).not.toBeNull();

    const refreshed = await csrfRequest(agent, "/api/v1/auth/refresh").expect(
      200,
    );
    const secondCookie = cookiePair(refreshed);
    expect(refreshed.body.data.accessToken).not.toBe(
      registration.body.data.accessToken,
    );
    expect(secondCookie).not.toBeNull();
    expect(secondCookie).not.toBe(firstCookie);

    if (!firstCookie) throw new Error("missing first cookie");
    await request(app)
      .post("/api/v1/auth/refresh")
      .set("Origin", ORIGIN)
      .set("X-Foxglove-CSRF", "1")
      .set("Cookie", firstCookie)
      .expect(401)
      .expect((response) => {
        expect(response.body.error.code).toBe(
          "REFRESH_REPLAY_DETECTED",
        );
      });

    if (!secondCookie) throw new Error("missing second cookie");
    await request(app)
      .post("/api/v1/auth/refresh")
      .set("Origin", ORIGIN)
      .set("X-Foxglove-CSRF", "1")
      .set("Cookie", secondCookie)
      .expect(401);
  });

  it("handles concurrent refresh attempts without revoking the family", async () => {
    const app = makeApp(makeConfig({ refreshReuseGraceMs: 5_000 }));
    const registration = await request(app)
      .post("/api/v1/auth/register")
      .send(registerBody())
      .expect(201);
    const cookie = cookiePair(registration);
    if (!cookie) throw new Error("missing cookie");

    const refresh = () =>
      request(app)
        .post("/api/v1/auth/refresh")
        .set("Origin", ORIGIN)
        .set("X-Foxglove-CSRF", "1")
        .set("Cookie", cookie);

    const [first, second] = await Promise.all([refresh(), refresh()]);
    const statuses = [first.status, second.status].sort();
    expect(statuses).toEqual([200, 409]);

    const successful = first.status === 200 ? first : second;
    const rotatedCookie = cookiePair(successful);
    expect(rotatedCookie).not.toBeNull();

    if (!rotatedCookie) throw new Error("missing rotated cookie");
    await request(app)
      .post("/api/v1/auth/refresh")
      .set("Origin", ORIGIN)
      .set("X-Foxglove-CSRF", "1")
      .set("Cookie", rotatedCookie)
      .expect(200);
  });

  it("rejects refresh after logout and rejects expired sessions", async () => {
    const app = makeApp();
    const agent = request.agent(app);
    const registration = await agent
      .post("/api/v1/auth/register")
      .send(registerBody())
      .expect(201);
    const cookie = cookiePair(registration);
    if (!cookie) throw new Error("missing cookie");

    await csrfRequest(agent, "/api/v1/auth/logout").expect(204);

    await request(app)
      .post("/api/v1/auth/refresh")
      .set("Origin", ORIGIN)
      .set("X-Foxglove-CSRF", "1")
      .set("Cookie", cookie)
      .expect(401);
  });

  it("rejects an expired idle session", async () => {
    let clock = new Date("2026-11-26T00:00:00.000Z");
    const app = makeApp(
      makeConfig({
        refreshIdleTtlSeconds: 60,
        refreshAbsoluteTtlSeconds: 120,
      }),
      () => new Date(clock),
    );
    const registration = await request(app)
      .post("/api/v1/auth/register")
      .send(registerBody())
      .expect(201);
    const cookie = cookiePair(registration);
    if (!cookie) throw new Error("missing cookie");

    clock = new Date(clock.getTime() + 61_000);

    await request(app)
      .post("/api/v1/auth/refresh")
      .set("Origin", ORIGIN)
      .set("X-Foxglove-CSRF", "1")
      .set("Cookie", cookie)
      .expect(401)
      .expect((response) => {
        expect(response.body.error.code).toBe("REFRESH_EXPIRED");
      });
  });

  it("requires trusted origin and CSRF header for cookie-auth endpoints", async () => {
    const app = makeApp();
    const registration = await request(app)
      .post("/api/v1/auth/register")
      .send(registerBody())
      .expect(201);
    const cookie = cookiePair(registration);
    if (!cookie) throw new Error("missing cookie");

    await request(app)
      .post("/api/v1/auth/refresh")
      .set("Cookie", cookie)
      .expect(403);

    await request(app)
      .post("/api/v1/auth/refresh")
      .set("Origin", "https://attacker.example")
      .set("X-Foxglove-CSRF", "1")
      .set("Cookie", cookie)
      .expect(403);

    await request(app)
      .post("/api/v1/auth/refresh")
      .set("Origin", ORIGIN)
      .set("Cookie", cookie)
      .expect(403);
  });
});
