// ============================================================================
// ANNOTATED: server/src/schemas/env.schema.ts
// This file describes every environment variable and validates its value.
// ============================================================================

// Import Zod, the validation library.
import { z } from "zod";

// These MongoDB database names are reserved for MongoDB itself.
const RESERVED_DATABASE_NAMES = new Set(["admin", "config", "local"]);

// Describe a valid MongoDB connection string.
const mongoUriSchema = z
  // The value must be a string.
  .string()
  // Remove spaces from both ends.
  .trim()
  // It must not be empty.
  .min(1, "MONGODB_URI is required.")
  // Run extra custom checks.
  .superRefine((value, ctx) => {
    // It must start with mongodb:// or mongodb+srv://.
    if (!/^mongodb(?:\+srv)?:\/\//i.test(value)) {
      // Record a validation issue.
      ctx.addIssue({
        code: "custom",
        message:
          "MONGODB_URI must start with mongodb:// or mongodb+srv://.",
      });
      // Stop checking this value.
      return;
    }

    // Try to parse the value as a URL.
    try {
      // Convert the text into a URL object.
      const url = new URL(value);

      // A valid connection string must include a hostname.
      if (!url.hostname) {
        // Record the missing hostname.
        ctx.addIssue({
          code: "custom",
          message: "MONGODB_URI must include a hostname.",
        });
      }
    } catch {
      // If URL parsing fails, record that the URI is malformed.
      ctx.addIssue({
        code: "custom",
        message: "MONGODB_URI is not a valid connection URI.",
      });
    }
  });

// Describe a valid MongoDB database name.
const mongoDatabaseSchema = z
  // It must be a string.
  .string()
  // Remove spaces from both ends.
  .trim()
  // It must not be empty.
  .min(1, "MONGODB_DB is required.")
  // It must be 64 characters or fewer.
  .max(64, "MONGODB_DB must be 64 characters or fewer.")
  // It may contain only letters, numbers, underscores, and hyphens.
  .regex(
    /^[A-Za-z0-9_-]+$/,
    "MONGODB_DB may only contain letters, numbers, underscores, and hyphens.",
  )
  // It must not be one of MongoDB's reserved names.
  .refine(
    (value) => !RESERVED_DATABASE_NAMES.has(value.toLowerCase()),
    "MONGODB_DB cannot use a reserved MongoDB database name.",
  );

// Describe the complete environment object.
export const envSchema = z
  // The environment is an object with these properties.
  .object({
    // The mode the app is running in.
    NODE_ENV: z
      // Only these three values are allowed.
      .enum(["development", "test", "production"])
      // Default to development if missing.
      .default("development"),

    // The HTTP port.
    PORT: z.coerce
      // Convert the string value into a number.
      .number()
      // It must be a whole number.
      .int()
      // It must be at least 1.
      .min(1)
      // It must be at most 65535.
      .max(65_535)
      // Default to 4000 if missing.
      .default(4000),

    // The MongoDB connection string.
    MONGODB_URI: mongoUriSchema
      // Default to a local MongoDB for development.
      .default("mongodb://127.0.0.1:27017"),

    // The MongoDB database name.
    MONGODB_DB: mongoDatabaseSchema
      // Default to foxglove_library.
      .default("foxglove_library"),

    // The old SQLite file path, used only by the one-time migration script.
    DATABASE_PATH: z
      // It must be a string.
      .string()
      // Remove spaces from both ends.
      .trim()
      // It must not be empty.
      .min(1)
      // Default to the old local SQLite path.
      .default("./data/foxglove.sqlite"),

    // Which frontend origins may call the API.
    CORS_ORIGIN: z
      // It must be a string.
      .string()
      // Remove spaces from both ends.
      .trim()
      // It must not be empty.
      .min(1)
      // Default to the local Vite development server.
      .default("http://localhost:5173"),

    // The base URL for Open Library.
    OPEN_LIBRARY_BASE_URL: z
      // It must be a valid URL.
      .url()
      // Default to the real Open Library site.
      .default("https://openlibrary.org"),

    // An optional contact email for the Open Library User-Agent.
    OPEN_LIBRARY_CONTACT_EMAIL: z.preprocess(
      // If the value is an empty string, treat it as missing.
      (value) =>
        typeof value === "string" && value.trim() === ""
          ? undefined
          : value,
      // If present, it must be a valid email address.
      z
        .string()
        .trim()
        .email("Must be a valid contact email.")
        .optional(),
    ),

    // How long one Open Library request may take.
    OPEN_LIBRARY_TIMEOUT_MS: z.coerce
      // Convert the value to a number.
      .number()
      // It must be a whole number.
      .int()
      // At least 1 second.
      .min(1_000)
      // At most 30 seconds.
      .max(30_000)
      // Default to 8 seconds.
      .default(8_000),

    // Total time allowed for a catalogue search.
    OPEN_LIBRARY_SEARCH_BUDGET_MS: z.coerce
      // Convert the value to a number.
      .number()
      // It must be a whole number.
      .int()
      // At least 1 second.
      .min(1_000)
      // At most 30 seconds.
      .max(30_000)
      // Default to 18 seconds.
      .default(18_000),

    // Total time allowed for fetching work details.
    OPEN_LIBRARY_WORK_BUDGET_MS: z.coerce
      // Convert the value to a number.
      .number()
      // It must be a whole number.
      .int()
      // At least 1 second.
      .min(1_000)
      // At most 30 seconds.
      .max(30_000)
      // Default to 18 seconds.
      .default(18_000),

    // Total time allowed for fetching author details.
    OPEN_LIBRARY_AUTHOR_BUDGET_MS: z.coerce
      // Convert the value to a number.
      .number()
      // It must be a whole number.
      .int()
      // At least half a second.
      .min(500)
      // At most 10 seconds.
      .max(10_000)
      // Default to 3 seconds.
      .default(3_000),

    // How many times a failed Open Library request may be retried.
    OPEN_LIBRARY_MAX_RETRIES: z.coerce
      // Convert the value to a number.
      .number()
      // It must be a whole number.
      .int()
      // Zero retries is allowed.
      .min(0)
      // No more than three retries.
      .max(3)
      // Default to two retries.
      .default(2),

    // The starting delay between retries.
    OPEN_LIBRARY_RETRY_BASE_MS: z.coerce
      // Convert the value to a number.
      .number()
      // It must be a whole number.
      .int()
      // At least 50 milliseconds.
      .min(50)
      // At most 2 seconds.
      .max(2_000)
      // Default to 250 milliseconds.
      .default(250),

    // How long general catalogue data stays fresh.
    CATALOG_CACHE_TTL_MS: z.coerce
      // Convert the value to a number.
      .number()
      // It must be a whole number.
      .int()
      // At least 1 second.
      .min(1_000)
      // At most 1 hour.
      .max(3_600_000)
      // Default to 5 minutes.
      .default(300_000),

    // How long search results stay fresh.
    CATALOG_SEARCH_CACHE_TTL_MS: z.coerce
      // Convert the value to a number.
      .number()
      // It must be a whole number.
      .int()
      // At least 1 second.
      .min(1_000)
      // At most 1 hour.
      .max(3_600_000)
      // Default to 10 minutes.
      .default(600_000),

    // How long work details stay fresh.
    CATALOG_WORK_CACHE_TTL_MS: z.coerce
      // Convert the value to a number.
      .number()
      // It must be a whole number.
      .int()
      // At least 1 second.
      .min(1_000)
      // At most 1 day.
      .max(86_400_000)
      // Default to 1 day.
      .default(86_400_000),

    // How long author names stay fresh.
    CATALOG_AUTHOR_CACHE_TTL_MS: z.coerce
      // Convert the value to a number.
      .number()
      // It must be a whole number.
      .int()
      // At least 1 second.
      .min(1_000)
      // At most 7 days.
      .max(604_800_000)
      // Default to 7 days.
      .default(604_800_000),

    // How long expired data may still be used as a fallback.
    CATALOG_STALE_TTL_MS: z.coerce
      // Convert the value to a number.
      .number()
      // It must be a whole number.
      .int()
      // Zero is allowed.
      .min(0)
      // At most 7 days.
      .max(604_800_000)
      // Default to 1 hour.
      .default(3_600_000),
  })
  // Run extra checks on the complete object.
  .superRefine((env, ctx) => {
    // The extra production rule only applies in production.
    if (env.NODE_ENV !== "production") return;

    // Production must use an Atlas mongodb+srv:// connection string.
    if (!env.MONGODB_URI.toLowerCase().startsWith("mongodb+srv://")) {
      // Record the production-specific error.
      ctx.addIssue({
        code: "custom",
        path: ["MONGODB_URI"],
        message:
          "Production requires an explicit Atlas mongodb+srv:// connection URI.",
      });
    }
  });

// Create a TypeScript type from the schema.
export type Env = z.infer<typeof envSchema>;

// Validate an environment object and return the typed result.
export function loadEnv(source: NodeJS.ProcessEnv): Env {
  // safeParse returns success/data or failure/error instead of throwing.
  const parsed = envSchema.safeParse(source);

  // If validation failed...
  if (!parsed.success) {
    // Turn every issue into a readable "path: message" string.
    const issues = parsed.error.issues
      .map((issue) => `${issue.path.join(".")}: ${issue.message}`)
      .join("; ");

    // Throw one clear startup error containing every problem.
    throw new Error(`Invalid environment configuration: ${issues}`);
  }

  // Return the validated environment.
  return parsed.data;
}
