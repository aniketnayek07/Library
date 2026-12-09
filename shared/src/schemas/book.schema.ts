// ============================================================================
// ANNOTATED: shared/src/schemas/book.schema.ts
// This file is the contract between the backend and the frontend.
// ============================================================================

// Import Zod.
import { z } from "zod";

// Import the common error schema.
import { apiErrorResponseSchema } from "./api.schema.js";

// Import the catalogue work key schema.
import { catalogWorkKeySchema } from "./catalog.schema.js";

// Only these two categories exist.
export const bookCategorySchema = z.enum(["fiction", "nonfiction"]);

// Describe a valid book ID.
export const bookIdSchema = z
  .string()
  .trim()
  .min(1, "Book id is required.")
  .max(120, "Book id is too long.")
  .regex(
    /^[a-z0-9]+(?:-[a-z0-9]+)*$/,
    "Book id must be a lowercase slug.",
  );

// Describe a complete book returned by the API.
export const bookSchema = z
  .object({
    // Public ID.
    id: bookIdSchema,

    // Title.
    title: z.string().min(1),

    // Author.
    author: z.string().min(1),

    // Fiction or nonfiction.
    category: bookCategorySchema,

    // Cover path or URL.
    cover: z.string().min(1),

    // Spine tint.
    coverTint: z.string().min(1),

    // Description.
    blurb: z.string().min(1),

    // Open Library work key or null.
    catalogWorkKey: z
      .string()
      .regex(
        /^\/works\/OL\d+W$/,
        "catalogWorkKey must be an Open Library work key.",
      )
      .nullable(),

    // First publication year.
    publishedYear: z.number().int().positive().nullable(),

    // Exact publication date.
    publishedDate: z.string().trim().nullable().optional(),

    // Publisher.
    publisher: z.string().trim().nullable().optional(),

    // ISBN-10.
    isbn10: z.string().trim().min(1).nullable().optional(),

    // ISBN-13.
    isbn13: z.string().trim().min(1).nullable().optional(),

    // Edition key.
    editionKey: z
      .string()
      .trim()
      .regex(/^\/books\/OL\d+M$/)
      .nullable()
      .optional(),

    // Language.
    language: z.string().trim().nullable().optional(),

    // Subject tags.
    subjects: z.array(z.string()).optional(),

    // Page count or null.
    totalPages: z.number().int().positive().nullable(),

    // Current page.
    currentPage: z.number().int().nonnegative(),

    // Whether the book is finished.
    isRead: z.boolean(),

    // Finish date or null.
    finishedOn: z.iso.date().nullable(),

    // Creation timestamp.
    createdAt: z.iso.datetime(),

    // Last update timestamp.
    updatedAt: z.iso.datetime(),
  })
  // A known page count must bound the current page.
  .refine(
    (book) =>
      book.totalPages === null || book.currentPage <= book.totalPages,
    {
      path: ["currentPage"],
      message: "currentPage cannot exceed totalPages.",
    },
  )
  // Read state must agree with the page and finish date.
  .refine(
    (book) =>
      book.isRead
        ? book.totalPages !== null &&
          book.finishedOn !== null &&
          book.currentPage === book.totalPages
        : book.finishedOn === null &&
          (book.totalPages === null ||
            book.currentPage < book.totalPages),
    {
      path: ["isRead"],
      message: "isRead must agree with currentPage and finishedOn.",
    },
  );

// Infer TypeScript types from the schemas.
export type Book = z.infer<typeof bookSchema>;
export type BookCategory = z.infer<typeof bookCategorySchema>;
export type BookId = z.infer<typeof bookIdSchema>;

// Describe a single-book response.
export const bookResponseSchema = z.object({
  data: bookSchema,
});

// Infer its type.
export type BookResponse = z.infer<typeof bookResponseSchema>;

// Describe a list-of-books response.
export const booksResponseSchema = z.object({
  data: z.array(bookSchema),
});

// Infer its type.
export type BooksResponse = z.infer<typeof booksResponseSchema>;

// Describe the URL parameter for a book.
export const bookParamsSchema = z.object({
  id: bookIdSchema,
});

// Infer its type.
export type BookParams = z.infer<typeof bookParamsSchema>;

// Describe the status-update body.
export const bookStatusUpdateSchema = z
  .object({
    isRead: z.boolean({ error: "isRead must be a boolean." }),
  })
  .strict();

// Infer its type.
export type BookStatusUpdate = z.infer<typeof bookStatusUpdateSchema>;

// Describe the progress-update body.
export const bookProgressUpdateSchema = z
  .object({
    page: z
      .number({ error: "page must be a number." })
      .int("page must be an integer.")
      .min(0, "page cannot be negative."),
  })
  .strict();

// Infer its type.
export type BookProgressUpdate = z.infer<
  typeof bookProgressUpdateSchema
>;

// Describe the category labels the add-book UI sends.
export const addBookCategorySchema = z.enum(["Fiction", "Nonfiction"]);

// Infer its type.
export type AddBookCategory = z.infer<typeof addBookCategorySchema>;

// Describe the add-book request.
export const addBookRequestSchema = z
  .object({
    // The Open Library work key.
    workKey: catalogWorkKeySchema,

    // Convert the label into the database category.
    category: addBookCategorySchema.transform((value) =>
      value === "Fiction" ? "fiction" : "nonfiction",
    ),

    // Deprecated page count input; the server ignores it.
    totalPages: z
      .number({ error: "totalPages must be a number." })
      .int("totalPages must be an integer.")
      .positive("totalPages must be positive.")
      .optional(),

    // Optional ISBN hint.
    isbn: z.string().trim().min(1).max(20).nullable().optional(),

    // Optional edition key hint.
    editionKey: z
      .string()
      .trim()
      .regex(
        /^\/books\/OL\d+M$/,
        "editionKey must be an Open Library edition key.",
      )
      .nullable()
      .optional(),
  })
  .strict();

// Infer its type.
export type AddBookRequest = z.infer<typeof addBookRequestSchema>;

// The add-book response uses the same shape as a single book response.
export const addBookResponseSchema = bookResponseSchema;

// Infer its type.
export type AddBookResponse = z.infer<typeof addBookResponseSchema>;

// The shared duplicate-book error code.
export const BOOK_ALREADY_EXISTS_CODE = "BOOK_ALREADY_EXISTS" as const;

// Describe a duplicate-book error response.
export const bookAlreadyExistsErrorSchema = apiErrorResponseSchema.refine(
  (payload) => payload.error.code === BOOK_ALREADY_EXISTS_CODE,
  {
    path: ["error", "code"],
    message: `Expected ${BOOK_ALREADY_EXISTS_CODE}.`,
  },
);

// Infer its type.
export type BookAlreadyExistsError = z.infer<
  typeof bookAlreadyExistsErrorSchema
>;
