import { z } from "zod";

export const openLibrarySearchDocSchema = z
  .object({
    key: z.string().nullish(),
    title: z.string().nullish(),
    author_name: z.array(z.string().nullable()).optional(),
    author_key: z.array(z.string().nullable()).optional(),
    cover_i: z.number().int().nullish(),
    first_publish_year: z.number().int().nullish(),
    isbn: z.array(z.string().nullable()).optional(),
    edition_key: z.array(z.string().nullable()).optional(),
    subject: z.array(z.string().nullable()).optional(),
  })
  .passthrough();

export type OpenLibrarySearchDoc = z.infer<
  typeof openLibrarySearchDocSchema
>;

export const openLibrarySearchResponseSchema = z
  .object({
    numFound: z.number().int().nonnegative(),
    start: z.number().int().nonnegative().optional(),
    docs: z.array(z.unknown()),
  })
  .passthrough();

export const openLibraryWorkDescriptionSchema = z.union([
  z.string(),
  z
    .object({
      value: z.string(),
    })
    .passthrough(),
]);

export const openLibraryAuthorRefSchema = z
  .object({
    author: z
      .object({
        key: z.string(),
      })
      .passthrough(),
  })
  .passthrough();

export const openLibraryWorkSchema = z
  .object({
    key: z.string().nullish(),
    title: z.string().nullish(),
    description: openLibraryWorkDescriptionSchema.nullish(),
    subjects: z.array(z.string().nullable()).optional(),
    covers: z.array(z.number().int().nullable()).optional(),
    first_publish_date: z.string().nullish(),
    authors: z.array(z.unknown()).optional(),
  })
  .passthrough();

export type OpenLibraryWork = z.infer<typeof openLibraryWorkSchema>;

const openLibraryLanguageSchema = z
  .object({
    key: z.string().trim().min(1),
  })
  .passthrough();

export const openLibraryEditionSchema = z
  .object({
    key: z.string().trim().regex(/^\/books\/OL\d+M$/),
    title: z.string().nullable().optional(),
    number_of_pages: z.number().int().positive().nullable().optional(),
    publishers: z.array(z.string().nullable()).optional(),
    publish_places: z.array(z.string().nullable()).optional(),
    isbn_10: z.array(z.string().nullable()).optional(),
    isbn_13: z.array(z.string().nullable()).optional(),
    languages: z.array(openLibraryLanguageSchema).optional(),
    publish_date: z.string().nullable().optional(),
    physical_format: z.string().nullable().optional(),
    translation_of: z.string().nullable().optional(),
    works: z
      .array(
        z
          .object({
            key: z.string().trim().min(1),
          })
          .passthrough(),
      )
      .optional(),
  })
  .passthrough();

export type OpenLibraryEdition = z.infer<typeof openLibraryEditionSchema>;

export const openLibraryEditionsResponseSchema = z
  .object({
    size: z.number().int().nonnegative(),
    entries: z.array(z.unknown()),
  })
  .passthrough();

export type OpenLibraryEditionsResponse = z.infer<
  typeof openLibraryEditionsResponseSchema
>;

export const openLibraryAuthorSchema = z
  .object({
    key: z.string().nullish(),
    name: z.string().nullish(),
    personal_name: z.string().nullish(),
  })
  .passthrough();
