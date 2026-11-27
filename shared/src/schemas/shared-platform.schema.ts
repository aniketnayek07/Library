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
      .max(100_000, "totalPages is too large.")
      .nullable(),
  })
  .strict();

export type SharedBookMetadata = z.infer<typeof sharedBookMetadataSchema>;

export const openLibraryEditionKeySchema = z
  .string()
  .trim()
  .regex(
    /^\/books\/OL\d+M$/,
    "editionKey must be an Open Library edition key.",
  );

export type OpenLibraryEditionKey = z.infer<
  typeof openLibraryEditionKeySchema
>;

export const sharedBookPageCountSourceSchema = z.enum([
  "openlibrary-edition",
]);

export type SharedBookPageCountSource = z.infer<
  typeof sharedBookPageCountSourceSchema
>;

export const sharedBookProvenanceSchema = z
  .object({
    editionKey: openLibraryEditionKeySchema.nullable(),
    pageCountSource: sharedBookPageCountSourceSchema.nullable(),
    metadataFetchedAt: z.iso.datetime().nullable(),
  })
  .strict();

export type SharedBookProvenance = z.infer<
  typeof sharedBookProvenanceSchema
>;

function refineBookProvenance(
  book: {
    totalPages: number | null;
    editionKey: string | null;
    pageCountSource: string | null;
    metadataFetchedAt: string | null;
  },
  ctx: z.RefinementCtx,
) {
  if (book.totalPages === null && book.pageCountSource !== null) {
    ctx.addIssue({
      code: "custom",
      path: ["pageCountSource"],
      message:
        "pageCountSource must be null when totalPages is unavailable.",
    });
  }

  if (book.pageCountSource !== null && book.editionKey === null) {
    ctx.addIssue({
      code: "custom",
      path: ["editionKey"],
      message:
        "editionKey is required when a page-count source is supplied.",
    });
  }

  if (book.pageCountSource !== null && book.metadataFetchedAt === null) {
    ctx.addIssue({
      code: "custom",
      path: ["metadataFetchedAt"],
      message:
        "metadataFetchedAt is required when a page-count source is supplied.",
    });
  }
}

export const sharedBookMetadataWithProvenanceSchema =
  sharedBookMetadataSchema
    .extend(sharedBookProvenanceSchema.shape)
    .strict()
    .superRefine(refineBookProvenance);

export type SharedBookMetadataWithProvenance = z.infer<
  typeof sharedBookMetadataWithProvenanceSchema
>;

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

export const publicCatalogueQuerySchema = z
  .object({
    q: z.preprocess(
      (value) =>
        typeof value === "string" && value.trim() === ""
          ? undefined
          : value,
      z
        .string()
        .trim()
        .min(1, "q must not be empty.")
        .max(200, "q must be 200 characters or fewer.")
        .optional(),
    ),
    category: z
      .enum(["all", "fiction", "nonfiction"])
      .default("all"),
    page: z.coerce
      .number()
      .int("page must be an integer.")
      .min(1, "page must be at least 1.")
      .max(10_000, "page is too large.")
      .default(1),
    limit: z.coerce
      .number()
      .int("limit must be an integer.")
      .min(1, "limit must be at least 1.")
      .max(48, "limit cannot exceed 48.")
      .default(12),
    sort: z
      .enum(["recent", "title", "author"])
      .default("recent"),
  })
  .strict();

export type PublicCatalogueQuery = z.infer<
  typeof publicCatalogueQuerySchema
>;

export const publicCataloguePaginationSchema = z
  .object({
    page: z.number().int().positive(),
    pageSize: z.number().int().min(1).max(48),
    totalResults: z.number().int().nonnegative(),
    totalPages: z.number().int().nonnegative(),
  })
  .strict()
  .refine(
    (pagination) =>
      pagination.totalPages ===
      Math.ceil(pagination.totalResults / pagination.pageSize),
    {
      path: ["totalPages"],
      message: "totalPages must match totalResults and pageSize.",
    },
  );

export type PublicCataloguePagination = z.infer<
  typeof publicCataloguePaginationSchema
>;

export const publicBooksPageResponseSchema = z
  .object({
    data: z.array(publicBookSchema),
    pagination: publicCataloguePaginationSchema,
  })
  .strict()
  .refine(
    (response) =>
      response.data.length <= response.pagination.pageSize,
    {
      path: ["data"],
      message: "data cannot contain more books than pageSize.",
    },
  );

export type PublicBooksPageResponse = z.infer<
  typeof publicBooksPageResponseSchema
>;

export const publicCatalogueStatsSchema = z
  .object({
    totalBooks: z.number().int().nonnegative(),
    fictionBooks: z.number().int().nonnegative(),
    nonfictionBooks: z.number().int().nonnegative(),
  })
  .strict()
  .refine(
    (stats) =>
      stats.fictionBooks + stats.nonfictionBooks === stats.totalBooks,
    {
      path: ["totalBooks"],
      message:
        "totalBooks must equal fictionBooks plus nonfictionBooks.",
    },
  );

export type PublicCatalogueStats = z.infer<
  typeof publicCatalogueStatsSchema
>;

export const publicCatalogueStatsResponseSchema = z
  .object({
    data: publicCatalogueStatsSchema,
  })
  .strict();

export type PublicCatalogueStatsResponse = z.infer<
  typeof publicCatalogueStatsResponseSchema
>;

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
    readingProgress: z.number().int().nonnegative(),
    videoProgress: z.number().int().nonnegative(),
    contributions: z.number().int().nonnegative(),
    auditLog: z.number().int().nonnegative(),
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
