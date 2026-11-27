import { z } from "zod";

const RESERVED_DATABASE_NAMES = new Set(["admin", "config", "local"]);

const mongoUriSchema = z
  .string()
  .trim()
  .min(1, "MONGODB_URI is required.")
  .superRefine((value, ctx) => {
    if (!/^mongodb(?:\+srv)?:\/\//i.test(value)) {
      ctx.addIssue({
        code: "custom",
        message:
          "MONGODB_URI must start with mongodb:// or mongodb+srv://.",
      });
      return;
    }

    try {
      const url = new URL(value);
      if (!url.hostname) {
        ctx.addIssue({
          code: "custom",
          message: "MONGODB_URI must include a hostname.",
        });
      }
    } catch {
      ctx.addIssue({
        code: "custom",
        message: "MONGODB_URI is not a valid connection URI.",
      });
    }
  });

const mongoDatabaseSchema = z
  .string()
  .trim()
  .min(1, "MONGODB_DB is required.")
  .max(64, "MONGODB_DB must be 64 characters or fewer.")
  .regex(
    /^[A-Za-z0-9_-]+$/,
    "MONGODB_DB may only contain letters, numbers, underscores, and hyphens.",
  )
  .refine(
    (value) => !RESERVED_DATABASE_NAMES.has(value.toLowerCase()),
    "MONGODB_DB cannot use a reserved MongoDB database name.",
  );

export const envSchema = z
  .object({
    NODE_ENV: z
      .enum(["development", "test", "production"])
      .default("development"),
    PORT: z.coerce.number().int().min(1).max(65_535).default(4000),
    MONGODB_URI: mongoUriSchema.default("mongodb://127.0.0.1:27017"),
    MONGODB_DB: mongoDatabaseSchema.default("foxglove_library"),
    // Legacy SQLite location, used only by the one-time migration script.
    DATABASE_PATH: z.string().trim().min(1).default("./data/foxglove.sqlite"),
    CORS_ORIGIN: z.string().trim().min(1).default("http://localhost:5173"),
    OPEN_LIBRARY_BASE_URL: z.url().default("https://openlibrary.org"),
    OPEN_LIBRARY_CONTACT_EMAIL: z.preprocess(
      (value) =>
        typeof value === "string" && value.trim() === "" ? undefined : value,
      z.string().trim().email("Must be a valid contact email.").optional(),
    ),
    OPEN_LIBRARY_TIMEOUT_MS: z.coerce
      .number()
      .int()
      .min(1_000)
      .max(30_000)
      .default(8_000),
    OPEN_LIBRARY_SEARCH_BUDGET_MS: z.coerce
      .number()
      .int()
      .min(1_000)
      .max(30_000)
      .default(18_000),
    OPEN_LIBRARY_WORK_BUDGET_MS: z.coerce
      .number()
      .int()
      .min(1_000)
      .max(30_000)
      .default(18_000),
    OPEN_LIBRARY_AUTHOR_BUDGET_MS: z.coerce
      .number()
      .int()
      .min(500)
      .max(10_000)
      .default(3_000),
    OPEN_LIBRARY_MAX_RETRIES: z.coerce
      .number()
      .int()
      .min(0)
      .max(3)
      .default(2),
    OPEN_LIBRARY_RETRY_BASE_MS: z.coerce
      .number()
      .int()
      .min(50)
      .max(2_000)
      .default(250),
    CATALOG_CACHE_TTL_MS: z.coerce
      .number()
      .int()
      .min(1_000)
      .max(3_600_000)
      .default(300_000),
    CATALOG_SEARCH_CACHE_TTL_MS: z.coerce
      .number()
      .int()
      .min(1_000)
      .max(3_600_000)
      .default(600_000),
    CATALOG_WORK_CACHE_TTL_MS: z.coerce
      .number()
      .int()
      .min(1_000)
      .max(86_400_000)
      .default(86_400_000),
    CATALOG_AUTHOR_CACHE_TTL_MS: z.coerce
      .number()
      .int()
      .min(1_000)
      .max(604_800_000)
      .default(604_800_000),
    CATALOG_STALE_TTL_MS: z.coerce
      .number()
      .int()
      .min(0)
      .max(604_800_000)
      .default(3_600_000),
  })
  .superRefine((env, ctx) => {
    if (env.NODE_ENV !== "production") return;

    if (!env.MONGODB_URI.toLowerCase().startsWith("mongodb+srv://")) {
      ctx.addIssue({
        code: "custom",
        path: ["MONGODB_URI"],
        message:
          "Production requires an explicit Atlas mongodb+srv:// connection URI.",
      });
    }
  });

export type Env = z.infer<typeof envSchema>;

export function loadEnv(source: NodeJS.ProcessEnv): Env {
  const parsed = envSchema.safeParse(source);

  if (!parsed.success) {
    const issues = parsed.error.issues
      .map((issue) => `${issue.path.join(".")}: ${issue.message}`)
      .join("; ");
    throw new Error(`Invalid environment configuration: ${issues}`);
  }

  return parsed.data;
}
