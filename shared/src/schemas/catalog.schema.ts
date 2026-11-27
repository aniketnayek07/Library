import { z } from "zod";

export const catalogSearchQuerySchema = z.object({
  q: z
    .string({ error: "q is required." })
    .trim()
    .min(1, "q is required.")
    .max(200, "q must be 200 characters or fewer."),
  page: z.coerce
    .number({ error: "page must be a number." })
    .int("page must be an integer.")
    .min(1, "page must be at least 1.")
    .max(1_000, "page is too large.")
    .default(1),
  limit: z.coerce
    .number({ error: "limit must be a number." })
    .int("limit must be an integer.")
    .min(1, "limit must be at least 1.")
    .max(20, "limit cannot exceed 20.")
    .default(10),
});

export type CatalogSearchQuery = z.infer<typeof catalogSearchQuerySchema>;

export const catalogBookSchema = z
  .object({
    workKey: z
      .string()
      .regex(/^\/works\/OL\d+W$/, "workKey must be an Open Library work key."),
    title: z.string().min(1),
    authors: z.array(z.string()),
    publicationYear: z.number().int().positive().nullable(),
    coverId: z.number().int().positive().nullable(),
    coverUrl: z.url().nullable(),
    isbn: z.string().nullable(),
    editionKey: z.string().nullable().optional(),
    subjects: z.array(z.string()),
    openLibraryUrl: z.url(),
  })
  .refine(
    (book) =>
      (book.coverId === null) === (book.coverUrl === null),
    {
      path: ["coverUrl"],
      message:
        "coverUrl must be null when coverId is null, and present when a cover exists.",
    },
  );

export type CatalogBook = z.infer<typeof catalogBookSchema>;

export const catalogPaginationSchema = z.object({
  page: z.number().int().positive(),
  pageSize: z.number().int().min(1).max(20),
  totalResults: z.number().int().nonnegative(),
  totalPages: z.number().int().nonnegative(),
});

export type CatalogPagination = z.infer<typeof catalogPaginationSchema>;

export const catalogSearchDataSchema = catalogPaginationSchema
  .extend({
    query: z.string().min(1),
    results: z.array(catalogBookSchema),
  })
  .refine(
    (data) =>
      data.totalPages ===
      Math.ceil(data.totalResults / data.pageSize),
    {
      path: ["totalPages"],
      message: "totalPages must match totalResults and pageSize.",
    },
  )
  .refine((data) => data.results.length <= data.pageSize, {
    path: ["results"],
    message: "results cannot contain more books than pageSize.",
  });

export type CatalogSearchData = z.infer<typeof catalogSearchDataSchema>;

export const catalogSearchResponseSchema = z.object({
  data: catalogSearchDataSchema,
});

export type CatalogSearchResponse = z.infer<
  typeof catalogSearchResponseSchema
>;

export const catalogWorkKeySchema = z
  .string()
  .trim()
  .min(1, "A work key is required.")
  .transform((value, ctx) => {
    const match = value.match(
      /^(?:https?:\/\/openlibrary\.org)?\/?(?:works\/)?(OL\d+W)$/i,
    );

    if (!match) {
      ctx.addIssue({
        code: "custom",
        message: "Invalid Open Library work key.",
      });
      return z.NEVER;
    }

    return match[1].toUpperCase();
  });

export type CatalogWorkId = z.infer<typeof catalogWorkKeySchema>;

export const catalogWorkParamsSchema = z.object({
  key: catalogWorkKeySchema,
});

export type CatalogWorkParams = z.infer<typeof catalogWorkParamsSchema>;

export const catalogWorkQuerySchema = z.object({
  isbn: z.string().trim().min(1).max(20).optional(),
});

export type CatalogWorkQuery = z.infer<typeof catalogWorkQuerySchema>;

export const catalogWorkSchema = z
  .object({
    workKey: z
      .string()
      .regex(/^\/works\/OL\d+W$/, "workKey must be an Open Library work key."),
    title: z.string().min(1),
    description: z.string().nullable(),
    authors: z.array(z.string()),
    publicationYear: z.number().int().positive().nullable(),
    coverId: z.number().int().positive().nullable(),
    coverUrl: z.url().nullable(),
    subjects: z.array(z.string()),
    openLibraryUrl: z.url(),
    editionKey: z
      .string()
      .regex(/^\/books\/OL\d+M$/, "editionKey must be an Open Library edition key.")
      .nullable(),
    pageCount: z.number().int().positive().nullable(),
    publisher: z.string().nullable(),
    publishedDate: z.string().nullable(),
    isbn10: z.string().nullable(),
    isbn13: z.string().nullable(),
    language: z.string().nullable(),
  })
  .refine(
    (work) => (work.coverId === null) === (work.coverUrl === null),
    {
      path: ["coverUrl"],
      message:
        "coverUrl must be null when coverId is null, and present when a cover exists.",
    },
  );

export type CatalogWork = z.infer<typeof catalogWorkSchema>;

export const catalogWorkResponseSchema = z.object({
  data: catalogWorkSchema,
});

export type CatalogWorkResponse = z.infer<
  typeof catalogWorkResponseSchema
>;
