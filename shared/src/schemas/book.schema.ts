import { z } from "zod";

import { apiErrorResponseSchema } from "./api.schema.js";
import { catalogWorkKeySchema } from "./catalog.schema.js";

export const bookCategorySchema = z.enum(["fiction", "nonfiction"]);

export const bookIdSchema = z
  .string()
  .trim()
  .min(1, "Book id is required.")
  .max(120, "Book id is too long.")
  .regex(
    /^[a-z0-9]+(?:-[a-z0-9]+)*$/,
    "Book id must be a lowercase slug.",
  );

export const bookSchema = z
  .object({
    id: bookIdSchema,
    title: z.string().min(1),
    author: z.string().min(1),
    category: bookCategorySchema,
    cover: z.string().min(1),
    coverTint: z.string().min(1),
    blurb: z.string().min(1),
    catalogWorkKey: z
      .string()
      .regex(
        /^\/works\/OL\d+W$/,
        "catalogWorkKey must be an Open Library work key.",
      )
      .nullable(),
    publishedYear: z.number().int().positive().nullable(),
    totalPages: z.number().int().positive(),
    currentPage: z.number().int().nonnegative(),
    isRead: z.boolean(),
    finishedOn: z.iso.date().nullable(),
    createdAt: z.iso.datetime(),
    updatedAt: z.iso.datetime(),
  })
  .refine((book) => book.currentPage <= book.totalPages, {
    path: ["currentPage"],
    message: "currentPage cannot exceed totalPages.",
  })
  .refine(
    (book) =>
      book.isRead
        ? book.currentPage === book.totalPages && book.finishedOn !== null
        : book.currentPage < book.totalPages && book.finishedOn === null,
    {
      path: ["isRead"],
      message:
        "isRead must agree with currentPage and finishedOn.",
    },
  );

export type Book = z.infer<typeof bookSchema>;
export type BookCategory = z.infer<typeof bookCategorySchema>;
export type BookId = z.infer<typeof bookIdSchema>;

export const bookResponseSchema = z.object({
  data: bookSchema,
});

export type BookResponse = z.infer<typeof bookResponseSchema>;

export const booksResponseSchema = z.object({
  data: z.array(bookSchema),
});

export type BooksResponse = z.infer<typeof booksResponseSchema>;

export const bookParamsSchema = z.object({
  id: bookIdSchema,
});

export type BookParams = z.infer<typeof bookParamsSchema>;

export const bookStatusUpdateSchema = z
  .object({
    isRead: z.boolean({ error: "isRead must be a boolean." }),
  })
  .strict();

export type BookStatusUpdate = z.infer<typeof bookStatusUpdateSchema>;

export const bookProgressUpdateSchema = z
  .object({
    page: z
      .number({ error: "page must be a number." })
      .int("page must be an integer.")
      .min(0, "page cannot be negative."),
  })
  .strict();

export type BookProgressUpdate = z.infer<typeof bookProgressUpdateSchema>;

export const addBookCategorySchema = z.enum(["Fiction", "Nonfiction"]);

export type AddBookCategory = z.infer<typeof addBookCategorySchema>;

export const addBookRequestSchema = z
  .object({
    workKey: catalogWorkKeySchema,
    category: addBookCategorySchema.transform((value) =>
      value === "Fiction" ? "fiction" : "nonfiction",
    ),
    totalPages: z
      .number({ error: "totalPages must be a number." })
      .int("totalPages must be an integer.")
      .positive("totalPages must be positive."),
  })
  .strict();

export type AddBookRequest = z.infer<typeof addBookRequestSchema>;

export const addBookResponseSchema = bookResponseSchema;

export type AddBookResponse = z.infer<typeof addBookResponseSchema>;

export const BOOK_ALREADY_EXISTS_CODE = "BOOK_ALREADY_EXISTS" as const;

export const bookAlreadyExistsErrorSchema = apiErrorResponseSchema.refine(
  (payload) => payload.error.code === BOOK_ALREADY_EXISTS_CODE,
  {
    path: ["error", "code"],
    message: `Expected ${BOOK_ALREADY_EXISTS_CODE}.`,
  },
);

export type BookAlreadyExistsError = z.infer<
  typeof bookAlreadyExistsErrorSchema
>;
