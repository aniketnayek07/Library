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

export const sharedPlatformEnvSchema = z
  .object({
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
  })
  .superRefine((env, ctx) => {
    if (env.NODE_ENV !== "production") return;

    if (!env.SHARED_MONGODB_URI.toLowerCase().startsWith("mongodb+srv://")) {
      ctx.addIssue({
        code: "custom",
        path: ["SHARED_MONGODB_URI"],
        message:
          "Production shared-platform mode requires an explicit Atlas mongodb+srv:// connection URI.",
      });
    }
  });

export const sharedEnvSchema = sharedPlatformEnvSchema;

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

function parseSharedEnv(source: NodeJS.ProcessEnv): SharedEnv {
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

export function loadSharedDatabaseEnv(
  source: NodeJS.ProcessEnv = process.env,
): SharedDatabaseEnv {
  return parseSharedEnv(source);
}

export function loadSharedEnv(
  source: NodeJS.ProcessEnv = process.env,
): SharedEnv {
  return parseSharedEnv(source);
}
