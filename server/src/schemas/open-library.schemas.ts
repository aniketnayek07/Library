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

export const openLibraryAuthorSchema = z
  .object({
    key: z.string().nullish(),
    name: z.string().nullish(),
    personal_name: z.string().nullish(),
  })
  .passthrough();
