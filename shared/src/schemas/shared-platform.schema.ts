import { z } from "zod";

import { bookCategorySchema, bookIdSchema } from "./book.schema.js";

const normalizedCatalogWorkKeySchema = z
  .string()
  .regex(
    /^\/works\/OL\d+W$/,
    "catalogWorkKey must be an Open Library work key.",
  );

export const sharedBookStatusSchema = z.enum(["published", "removed"]);

export type SharedBookStatus = z.infer<typeof sharedBookStatusSchema>;

export const sharedBookSourceSchema = z.enum(["contribution", "admin"]);

export type SharedBookSource = z.infer<typeof sharedBookSourceSchema>;

export const platformUserIdSchema = z
  .string()
  .trim()
  .min(1, "userId is required.")
  .max(120, "userId is too long.")
  .regex(
    /^[A-Za-z0-9_-]+$/,
    "userId may only contain letters, numbers, underscores, and hyphens.",
  );

export type PlatformUserId = z.infer<typeof platformUserIdSchema>;

export const videoIdSchema = z
  .string()
  .trim()
  .min(1, "videoId is required.")
  .max(80, "videoId is too long.")
  .regex(
    /^[a-z0-9-]+$/,
    "videoId must be a lowercase identifier.",
  );

export type VideoId = z.infer<typeof videoIdSchema>;

export const contributionIdSchema = z
  .string()
  .trim()
  .regex(/^[a-f0-9]{24}$/i, "Contribution id must be a MongoDB ObjectId.");

export type ContributionId = z.infer<typeof contributionIdSchema>;

export const sharedBookMetadataSchema = z
  .object({
    title: z
      .string()
      .trim()
      .min(1, "title is required.")
      .max(500, "title is too long."),
    author: z
      .string()
      .trim()
      .min(1, "author is required.")
      .max(500, "author is too long."),
    category: bookCategorySchema,
    cover: z
      .string()
      .trim()
      .min(1, "cover is required.")
      .max(2_048, "cover is too long."),
    coverTint: z
      .string()
      .trim()
      .regex(/^#[0-9a-fA-F]{6}$/, "coverTint must be a six-digit hex color."),
    blurb: z
      .string()
      .trim()
      .min(1, "blurb is required.")
      .max(8_000, "blurb is too long."),
    catalogWorkKey: normalizedCatalogWorkKeySchema.nullable(),
    publishedYear: z
      .number()
      .int("publishedYear must be an integer.")
      .positive("publishedYear must be positive.")
      .max(3_000, "publishedYear is too large.")
      .nullable(),
    totalPages: z
      .number()
      .int("totalPages must be an integer.")
      .positive("totalPages must be positive.")
      .max(100_000, "totalPages is too large."),
  })
  .strict();

export type SharedBookMetadata = z.infer<typeof sharedBookMetadataSchema>;

export const publicBookSchema = z
  .object({
    id: bookIdSchema,
    ...sharedBookMetadataSchema.shape,
    createdAt: z.iso.datetime(),
    updatedAt: z.iso.datetime(),
  })
  .strict();

export type PublicBook = z.infer<typeof publicBookSchema>;

export const publicBookResponseSchema = z
  .object({
    data: publicBookSchema,
  })
  .strict();

export type PublicBookResponse = z.infer<typeof publicBookResponseSchema>;

export const publicBooksResponseSchema = z
  .object({
    data: z.array(publicBookSchema),
  })
  .strict();

export type PublicBooksResponse = z.infer<typeof publicBooksResponseSchema>;

const progressFields = {
  currentPage: z
    .number()
    .int("currentPage must be an integer.")
    .nonnegative("currentPage cannot be negative."),
  isRead: z.boolean(),
  finishedOn: z.iso.date().nullable(),
  startedOn: z.iso.date().nullable(),
  totalPagesAtUpdate: z
    .number()
    .int("totalPagesAtUpdate must be an integer.")
    .positive("totalPagesAtUpdate must be positive."),
  updatedAt: z.iso.datetime(),
};

function refineProgress(
  progress: {
    currentPage: number;
    isRead: boolean;
    finishedOn: string | null;
    totalPagesAtUpdate: number;
  },
  ctx: z.RefinementCtx,
) {
  if (progress.currentPage > progress.totalPagesAtUpdate) {
    ctx.addIssue({
      code: "custom",
      path: ["currentPage"],
      message: "currentPage cannot exceed totalPagesAtUpdate.",
    });
  }

  if (progress.isRead) {
    if (
      progress.currentPage !== progress.totalPagesAtUpdate ||
      progress.finishedOn === null
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["isRead"],
        message:
          "isRead requires currentPage to equal totalPagesAtUpdate and finishedOn to be set.",
      });
    }
    return;
  }

  if (
    progress.currentPage >= progress.totalPagesAtUpdate ||
    progress.finishedOn !== null
  ) {
    ctx.addIssue({
      code: "custom",
      path: ["isRead"],
      message:
        "An unread progress record must be below totalPagesAtUpdate and have no finishedOn date.",
    });
  }
}

export const personalBookProgressSchema = z
  .object(progressFields)
  .strict()
  .superRefine(refineProgress);

export type PersonalBookProgress = z.infer<
  typeof personalBookProgressSchema
>;

export const readingProgressSchema = z
  .object({
    userId: platformUserIdSchema,
    bookId: bookIdSchema,
    ...progressFields,
  })
  .strict()
  .superRefine(refineProgress);

export type ReadingProgress = z.infer<typeof readingProgressSchema>;

export const userVideoProgressSchema = z
  .object({
    userId: platformUserIdSchema,
    videoId: videoIdSchema,
    playbackTime: z
      .number()
      .finite("playbackTime must be finite.")
      .nonnegative("playbackTime cannot be negative."),
    updatedAt: z.iso.datetime().nullable(),
  })
  .strict();

export type UserVideoProgress = z.infer<typeof userVideoProgressSchema>;

export const personalBookSchema = z
  .object({
    ...publicBookSchema.shape,
    progress: personalBookProgressSchema.nullable(),
  })
  .strict();

export type PersonalBook = z.infer<typeof personalBookSchema>;

export const personalBookResponseSchema = z
  .object({
    data: personalBookSchema,
  })
  .strict();

export type PersonalBookResponse = z.infer<
  typeof personalBookResponseSchema
>;

export const userRoleSchema = z.enum(["member", "moderator", "admin"]);

export type UserRole = z.infer<typeof userRoleSchema>;

export const userStatusSchema = z.enum(["active", "suspended", "deleted"]);

export type UserStatus = z.infer<typeof userStatusSchema>;

export const userProfileSchema = z
  .object({
    id: platformUserIdSchema,
    displayName: z
      .string()
      .trim()
      .min(1, "displayName is required.")
      .max(200, "displayName is too long."),
    role: userRoleSchema,
    status: userStatusSchema,
    createdAt: z.iso.datetime(),
    updatedAt: z.iso.datetime(),
    lastSeenAt: z.iso.datetime().nullable(),
  })
  .strict();

export type UserProfile = z.infer<typeof userProfileSchema>;

export const authEmailSchema = z
  .string()
  .trim()
  .max(320, "email is too long.")
  .transform((value) => value.toLowerCase())
  .pipe(z.email("Enter a valid email address."));

export const authPasswordSchema = z
  .string()
  .min(12, "Password must be at least 12 characters.")
  .max(128, "Password must be 128 characters or fewer.");

export const authDisplayNameSchema = z
  .string()
  .trim()
  .min(2, "Display name must be at least 2 characters.")
  .max(200, "Display name is too long.");

export const registerRequestSchema = z
  .object({
    email: authEmailSchema,
    password: authPasswordSchema,
    displayName: authDisplayNameSchema,
  })
  .strict();

export type RegisterRequest = z.infer<typeof registerRequestSchema>;

export const loginRequestSchema = z
  .object({
    email: authEmailSchema,
    password: z.string().min(1, "Password is required.").max(128),
  })
  .strict();

export type LoginRequest = z.infer<typeof loginRequestSchema>;

export const meProfileSchema = z
  .object({
    id: platformUserIdSchema,
    email: authEmailSchema,
    displayName: authDisplayNameSchema,
    emailVerified: z.boolean(),
    role: userRoleSchema,
    status: userStatusSchema,
    createdAt: z.iso.datetime(),
    updatedAt: z.iso.datetime(),
    lastSeenAt: z.iso.datetime().nullable(),
  })
  .strict();

export type MeProfile = z.infer<typeof meProfileSchema>;

export const meProfileResponseSchema = z
  .object({
    data: meProfileSchema,
  })
  .strict();

export type MeProfileResponse = z.infer<typeof meProfileResponseSchema>;

export const authSessionResponseSchema = z
  .object({
    data: z
      .object({
        accessToken: z.string().min(1),
        expiresAt: z.iso.datetime(),
        user: meProfileSchema,
      })
      .strict(),
  })
  .strict();

export type AuthSessionResponse = z.infer<typeof authSessionResponseSchema>;

export const contributionStatusSchema = z.enum([
  "pending",
  "approved",
  "rejected",
  "withdrawn",
]);

export type ContributionStatus = z.infer<typeof contributionStatusSchema>;

export const contributionSchema = z
  .object({
    id: contributionIdSchema,
    proposedBookId: bookIdSchema,
    status: contributionStatusSchema,
    actorId: platformUserIdSchema,
    proposedBook: sharedBookMetadataSchema,
    note: z.string().trim().max(2_000).nullable(),
    reviewedBy: platformUserIdSchema.nullable(),
    reviewedAt: z.iso.datetime().nullable(),
    reviewNote: z.string().trim().max(2_000).nullable(),
    publishedBookId: bookIdSchema.nullable(),
    createdAt: z.iso.datetime(),
    updatedAt: z.iso.datetime(),
  })
  .strict();

export type Contribution = z.infer<typeof contributionSchema>;

export const auditActorTypeSchema = z.enum(["user", "admin", "system"]);

export type AuditActorType = z.infer<typeof auditActorTypeSchema>;

export const auditTargetTypeSchema = z.enum([
  "book",
  "user",
  "contribution",
  "progress",
  "auth",
]);

export type AuditTargetType = z.infer<typeof auditTargetTypeSchema>;

export const auditEventSchema = z
  .object({
    id: z.string().trim().regex(/^[a-f0-9]{24}$/i),
    actorId: platformUserIdSchema.nullable(),
    actorType: auditActorTypeSchema,
    action: z
      .string()
      .trim()
      .min(1, "action is required.")
      .max(120, "action is too long."),
    targetType: auditTargetTypeSchema,
    targetId: z
      .string()
      .trim()
      .min(1, "targetId is required.")
      .max(160, "targetId is too long."),
    requestId: z
      .string()
      .trim()
      .min(1, "requestId is required.")
      .max(160, "requestId is too long."),
    ipHash: z.string().trim().max(256).nullable(),
    userAgentHash: z.string().trim().max(256).nullable(),
    before: z.record(z.string(), z.unknown()).nullable(),
    after: z.record(z.string(), z.unknown()).nullable(),
    metadata: z.record(z.string(), z.unknown()),
    createdAt: z.iso.datetime(),
  })
  .strict();

export type AuditEvent = z.infer<typeof auditEventSchema>;

export const sharedDatabaseCountsSchema = z
  .object({
    books: z.number().int().nonnegative(),
    users: z.number().int().nonnegative(),
    readingProgress: z.number().int().nonnegative(),
    videoProgress: z.number().int().nonnegative(),
    contributions: z.number().int().nonnegative(),
    auditLog: z.number().int().nonnegative(),
    authSessions: z.number().int().nonnegative(),
    systemMeta: z.number().int().nonnegative(),
  })
  .strict();

export type SharedDatabaseCounts = z.infer<
  typeof sharedDatabaseCountsSchema
>;

export const sharedDatabaseSetupStatusSchema = z
  .object({
    databaseName: z.string().trim().min(1),
    setupComplete: z.boolean(),
    schemaVersion: z.number().int().positive(),
    indexesVerified: z.boolean(),
    collections: z.array(z.string().min(1)),
    counts: sharedDatabaseCountsSchema,
  })
  .strict();

export type SharedDatabaseSetupStatus = z.infer<
  typeof sharedDatabaseSetupStatusSchema
>;
