// ============================================================================
// ANNOTATED: shared/src/schemas/catalog.schema.ts
// This file defines the catalogue API contracts.
// ============================================================================

// Import Zod.
import { z } from "zod";

// Describe a catalogue search query.
export const catalogSearchQuerySchema = z.object({
  // The search text.
  q: z
    .string({ error: "q is required." })
    .trim()
    .min(1, "q is required.")
    .max(200, "q must be 200 characters or fewer."),

  // Page number, coerced from the query string.
  page: z.coerce
    .number({ error: "page must be a number." })
    .int("page must be an integer.")
    .min(1, "page must be at least 1.")
    .max(1_000, "page is too large.")
    .default(1),

  // Page size, coerced from the query string.
  limit: z.coerce
    .number({ error: "limit must be a number." })
    .int("limit must be an integer.")
    .min(1, "limit must be at least 1.")
    .max(20, "limit cannot exceed 20.")
    .default(10),
});

// Infer its type.
export type CatalogSearchQuery = z.infer<
  typeof catalogSearchQuerySchema
>;

// Describe one catalogue search result.
export const catalogBookSchema = z
  .object({
    // The Open Library work key.
    workKey: z
      .string()
      .regex(/^\/works\/OL\d+W$/, "workKey must be an Open Library work key."),

    // Title.
    title: z.string().min(1),

    // Authors.
    authors: z.array(z.string()),

    // First publication year.
    publicationYear: z.number().int().positive().nullable(),

    // Cover ID.
    coverId: z.number().int().positive().nullable(),

    // Cover URL.
    coverUrl: z.url().nullable(),

    // ISBN.
    isbn: z.string().nullable(),

    // Optional edition key.
    editionKey: z.string().nullable().optional(),

    // Subjects.
    subjects: z.array(z.string()),

    // Open Library page URL.
    openLibraryUrl: z.url(),
  })
  // Cover ID and cover URL must both exist or both be null.
  .refine(
    (book) => (book.coverId === null) === (book.coverUrl === null),
    {
      path: ["coverUrl"],
      message:
        "coverUrl must be null when coverId is null, and present when a cover exists.",
    },
  );

// Infer its type.
export type CatalogBook = z.infer<typeof catalogBookSchema>;

// Describe pagination metadata.
export const catalogPaginationSchema = z.object({
  page: z.number().int().positive(),
  pageSize: z.number().int().min(1).max(20),
  totalResults: z.number().int().nonnegative(),
  totalPages: z.number().int().nonnegative(),
});

// Infer its type.
export type CatalogPagination = z.infer<
  typeof catalogPaginationSchema
>;

// Describe the full search response data.
export const catalogSearchDataSchema = catalogPaginationSchema
  .extend({
    query: z.string().min(1),
    results: z.array(catalogBookSchema),
  })
  // totalPages must match totalResults and pageSize.
  .refine(
    (data) =>
      data.totalPages ===
      Math.ceil(data.totalResults / data.pageSize),
    {
      path: ["totalPages"],
      message: "totalPages must match totalResults and pageSize.",
    },
  )
  // Results cannot exceed the page size.
  .refine((data) => data.results.length <= data.pageSize, {
    path: ["results"],
    message: "results cannot contain more books than pageSize.",
  });

// Infer its type.
export type CatalogSearchData = z.infer<
  typeof catalogSearchDataSchema
>;

// Describe the search response envelope.
export const catalogSearchResponseSchema = z.object({
  data: catalogSearchDataSchema,
});

// Infer its type.
export type CatalogSearchResponse = z.infer<
  typeof catalogSearchResponseSchema
>;

// Normalize an Open Library work key.
export const catalogWorkKeySchema = z
  .string()
  .trim()
  .min(1, "A work key is required.")
  .transform((value, ctx) => {
    // Accept a raw ID, path, or full Open Library URL.
    const match = value.match(
      /^(?:https?:\/\/openlibrary\.org)?\/?(?:works\/)?(OL\d+W)$/i,
    );

    // Reject anything else.
    if (!match) {
      ctx.addIssue({
        code: "custom",
        message: "Invalid Open Library work key.",
      });
      return z.NEVER;
    }

    // Return the normalized uppercase ID.
    return match[1].toUpperCase();
  });

// Infer its type.
export type CatalogWorkId = z.infer<typeof catalogWorkKeySchema>;

// Describe the URL parameter for a work.
export const catalogWorkParamsSchema = z.object({
  key: catalogWorkKeySchema,
});

// Infer its type.
export type CatalogWorkParams = z.infer<
  typeof catalogWorkParamsSchema
>;

// Describe the optional work query.
export const catalogWorkQuerySchema = z.object({
  isbn: z.string().trim().min(1).max(20).optional(),
});

// Infer its type.
export type CatalogWorkQuery = z.infer<
  typeof catalogWorkQuerySchema
>;

// Describe a detailed work.
export const catalogWorkSchema = z
  .object({
    // Work key.
    workKey: z
      .string()
      .regex(/^\/works\/OL\d+W$/, "workKey must be an Open Library work key."),

    // Title.
    title: z.string().min(1),

    // Description or null.
    description: z.string().nullable(),

    // Authors.
    authors: z.array(z.string()),

    // Publication year.
    publicationYear: z.number().int().positive().nullable(),

    // Cover ID.
    coverId: z.number().int().positive().nullable(),

    // Cover URL.
    coverUrl: z.url().nullable(),

    // Subjects.
    subjects: z.array(z.string()),

    // Open Library page URL.
    openLibraryUrl: z.url(),

    // Edition key.
    editionKey: z
      .string()
      .regex(
        /^\/books\/OL\d+M$/,
        "editionKey must be an Open Library edition key.",
      )
      .nullable(),

    // Page count.
    pageCount: z.number().int().positive().nullable(),

    // Publisher.
    publisher: z.string().nullable(),

    // Publication date.
    publishedDate: z.string().nullable(),

    // ISBN-10.
    isbn10: z.string().nullable(),

    // ISBN-13.
    isbn13: z.string().nullable(),

    // Language.
    language: z.string().nullable(),
  })
  // Cover ID and URL must both exist or both be null.
  .refine(
    (work) => (work.coverId === null) === (work.coverUrl === null),
    {
      path: ["coverUrl"],
      message:
        "coverUrl must be null when coverId is null, and present when a cover exists.",
    },
  );

// Infer its type.
export type CatalogWork = z.infer<typeof catalogWorkSchema>;

// Describe the work response envelope.
export const catalogWorkResponseSchema = z.object({
  data: catalogWorkSchema,
});

// Infer its type.
export type CatalogWorkResponse = z.infer<
  typeof catalogWorkResponseSchema
>;
