import path from "node:path";
import { fileURLToPath } from "node:url";

import dotenv from "dotenv";
import { z } from "zod";

import { assertSharedDatabaseTarget } from "../database/target.js";

dotenv.config({
  path: path.resolve(
    path.dirname(fileURLToPath(import.meta.url)),
    "../../../.env",
  ),
});

const mongoUriSchema = z
  .string()
  .trim()
  .min(1, "SHARED_MONGODB_URI is required.")
  .superRefine((value, ctx) => {
    if (!/^mongodb(?:\+srv)?:\/\//i.test(value)) {
      ctx.addIssue({
        code: "custom",
        message:
          "SHARED_MONGODB_URI must start with mongodb:// or mongodb+srv://.",
      });
      return;
    }

    try {
      const url = new URL(value);
      if (!url.hostname) {
        ctx.addIssue({
          code: "custom",
          message: "SHARED_MONGODB_URI must include a hostname.",
        });
      }
    } catch {
      ctx.addIssue({
        code: "custom",
        message: "SHARED_MONGODB_URI is not a valid connection URI.",
      });
    }
  });

const sharedPlatformFlagSchema = z.preprocess((value) => {
  if (typeof value === "string") {
    return value.trim().toLowerCase() === "true";
  }

  return value;
}, z.boolean());

const baseFields = {
  NODE_ENV: z
    .enum(["development", "test", "production"])
    .default("development"),
  SHARED_PLATFORM: sharedPlatformFlagSchema.default(false),
  SHARED_MONGODB_URI: mongoUriSchema,
  SHARED_MONGODB_DB: z
    .string()
    .trim()
    .min(1, "SHARED_MONGODB_DB is required."),
  SHARED_PORT: z.coerce.number().int().min(1).max(65_535).default(4001),
  SHARED_CORS_ORIGIN: z
    .string()
    .trim()
    .min(1)
    .default("http://localhost:5173")
    .refine(
      (value) =>
        !value
          .split(",")
          .map((origin) => origin.trim())
          .includes("*"),
      "SHARED_CORS_ORIGIN must use explicit frontend origins, not a wildcard.",
    ),
} as const;

const cookieSecureSchema = z.preprocess((value) => {
  if (typeof value === "string") {
    return value.trim().toLowerCase() === "true";
  }

  return value;
}, z.boolean());

const authOriginListSchema = z
  .string()
  .trim()
  .min(1, "AUTH_ALLOWED_ORIGINS is required.")
  .transform((value) =>
    value
      .split(",")
      .map((origin) => origin.trim())
      .filter(Boolean),
  )
  .pipe(
    z
      .array(z.url("AUTH_ALLOWED_ORIGINS entries must be valid URLs."))
      .min(1, "At least one frontend origin is required."),
  );

const authFields = {
  AUTH_JWT_SECRET: z
    .string()
    .min(32, "AUTH_JWT_SECRET must be at least 32 characters."),
  AUTH_JWT_ISSUER: z
    .string()
    .trim()
    .min(1)
    .default("foxglove-library"),
  AUTH_JWT_AUDIENCE: z
    .string()
    .trim()
    .min(1)
    .default("foxglove-shared-api"),
  AUTH_ACCESS_TOKEN_TTL: z.coerce
    .number()
    .int()
    .min(60)
    .max(86_400)
    .default(900),
  AUTH_REFRESH_IDLE_TTL: z.coerce
    .number()
    .int()
    .min(60)
    .max(2_592_000)
    .default(604_800),
  AUTH_REFRESH_ABSOLUTE_TTL: z.coerce
    .number()
    .int()
    .min(60)
    .max(7_776_000)
    .default(2_592_000),
  AUTH_COOKIE_SECURE: cookieSecureSchema.default(false),
  AUTH_COOKIE_SAME_SITE: z
    .enum(["lax", "strict", "none"])
    .default("lax"),
  AUTH_COOKIE_NAME: z
    .string()
    .trim()
    .min(1)
    .max(64)
    .regex(
      /^[A-Za-z0-9_-]+$/,
      "AUTH_COOKIE_NAME may only contain letters, numbers, underscores, and hyphens.",
    )
    .default("foxglove_refresh"),
  AUTH_ALLOWED_ORIGINS: authOriginListSchema,
} as const;

function refineProductionMongoUri(
  env: { NODE_ENV: string; SHARED_MONGODB_URI: string },
  ctx: z.RefinementCtx,
) {
  if (env.NODE_ENV !== "production") return;

  if (!env.SHARED_MONGODB_URI.toLowerCase().startsWith("mongodb+srv://")) {
    ctx.addIssue({
      code: "custom",
      path: ["SHARED_MONGODB_URI"],
      message:
        "Production shared-platform mode requires an explicit Atlas mongodb+srv:// connection URI.",
    });
  }
}

function refineAuthConfig(
  env: {
    NODE_ENV: string;
    AUTH_REFRESH_IDLE_TTL: number;
    AUTH_REFRESH_ABSOLUTE_TTL: number;
    AUTH_COOKIE_SECURE: boolean;
    AUTH_COOKIE_SAME_SITE: string;
  },
  ctx: z.RefinementCtx,
) {
  if (env.AUTH_REFRESH_IDLE_TTL >= env.AUTH_REFRESH_ABSOLUTE_TTL) {
    ctx.addIssue({
      code: "custom",
      path: ["AUTH_REFRESH_IDLE_TTL"],
      message:
        "AUTH_REFRESH_IDLE_TTL must be shorter than AUTH_REFRESH_ABSOLUTE_TTL.",
    });
  }

  if (env.AUTH_COOKIE_SAME_SITE === "none" && !env.AUTH_COOKIE_SECURE) {
    ctx.addIssue({
      code: "custom",
      path: ["AUTH_COOKIE_SECURE"],
      message: "AUTH_COOKIE_SECURE must be true when SameSite=None.",
    });
  }

  if (env.NODE_ENV === "production" && !env.AUTH_COOKIE_SECURE) {
    ctx.addIssue({
      code: "custom",
      path: ["AUTH_COOKIE_SECURE"],
      message: "AUTH_COOKIE_SECURE must be true in production.",
    });
  }
}

export const sharedPlatformEnvSchema = z
  .object(baseFields)
  .superRefine(refineProductionMongoUri);

export const sharedEnvSchema = z
  .object({ ...baseFields, ...authFields })
  .superRefine((env, ctx) => {
    refineProductionMongoUri(env, ctx);
    refineAuthConfig(env, ctx);
  });

export type SharedDatabaseEnv = z.infer<typeof sharedPlatformEnvSchema>;
export type SharedEnv = z.infer<typeof sharedEnvSchema>;

function formatIssues(error: z.ZodError) {
  return error.issues
    .map((issue) => `${issue.path.join(".")}: ${issue.message}`)
    .join("; ");
}

function requireSharedFlag(enabled: boolean) {
  if (!enabled) {
    throw new Error(
      "SHARED_PLATFORM must be true to use the shared-platform configuration.",
    );
  }
}

export function loadSharedDatabaseEnv(
  source: NodeJS.ProcessEnv = process.env,
): SharedDatabaseEnv {
  const parsed = sharedPlatformEnvSchema.safeParse(source);

  if (!parsed.success) {
    throw new Error(
      `Invalid shared-platform configuration: ${formatIssues(parsed.error)}`,
    );
  }

  requireSharedFlag(parsed.data.SHARED_PLATFORM);

  return {
    ...parsed.data,
    SHARED_MONGODB_DB: assertSharedDatabaseTarget(
      parsed.data.SHARED_MONGODB_DB,
    ),
  };
}

export function loadSharedEnv(
  source: NodeJS.ProcessEnv = process.env,
): SharedEnv {
  const parsed = sharedEnvSchema.safeParse(source);

  if (!parsed.success) {
    throw new Error(
      `Invalid shared-platform configuration: ${formatIssues(parsed.error)}`,
    );
  }

  requireSharedFlag(parsed.data.SHARED_PLATFORM);

  return {
    ...parsed.data,
    SHARED_MONGODB_DB: assertSharedDatabaseTarget(
      parsed.data.SHARED_MONGODB_DB,
    ),
  };
}
