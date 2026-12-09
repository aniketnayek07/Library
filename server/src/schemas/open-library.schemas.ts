// ============================================================================
// ANNOTATED: server/src/schemas/open-library.schemas.ts
// This file validates the data Coming from Open Library.
// ============================================================================

// Import Zod.
import { z } from "zod";

// Describe one search result from Open Library.
export const openLibrarySearchDocSchema = z
  .object({
    // The work key, for example /works/OL123W.
    key: z.string().nullish(),

    // The title.
    title: z.string().nullish(),

    // Author names.
    author_name: z.array(z.string().nullable()).optional(),

    // Author IDs.
    author_key: z.array(z.string().nullable()).optional(),

    // Cover ID.
    cover_i: z.number().int().nullish(),

    // First publication year.
    first_publish_year: z.number().int().nullish(),

    // ISBN values.
    isbn: z.array(z.string().nullable()).optional(),

    // Edition keys.
    edition_key: z.array(z.string().nullable()).optional(),

    // Subject tags.
    subject: z.array(z.string().nullable()).optional(),
  })
  // Keep unknown fields instead of rejecting them.
  .passthrough();

// Create a TypeScript type from the search-result schema.
export type OpenLibrarySearchDoc = z.infer<
  typeof openLibrarySearchDocSchema
>;

// Describe the overall search response.
export const openLibrarySearchResponseSchema = z
  .object({
    // Total number of matches.
    numFound: z.number().int().nonnegative(),

    // Starting offset.
    start: z.number().int().nonnegative().optional(),

    // The raw documents, validated one by one later.
    docs: z.array(z.unknown()),
  })
  // Keep unknown fields.
  .passthrough();

// Open Library descriptions can be a string or an object with a value.
export const openLibraryWorkDescriptionSchema = z.union([
  // A plain string.
  z.string(),

  // An object containing a string value.
  z
    .object({
      value: z.string(),
    })
    .passthrough(),
]);

// Describe an author reference inside a work.
export const openLibraryAuthorRefSchema = z
  .object({
    // The nested author object.
    author: z
      .object({
        // The author key.
        key: z.string(),
      })
      .passthrough(),
  })
  .passthrough();

// Describe a work detail response.
export const openLibraryWorkSchema = z
  .object({
    // The work key.
    key: z.string().nullish(),

    // The title.
    title: z.string().nullish(),

    // The description.
    description: openLibraryWorkDescriptionSchema.nullish(),

    // Subject tags.
    subjects: z.array(z.string().nullable()).optional(),

    // Cover IDs.
    covers: z.array(z.number().int().nullable()).optional(),

    // First publish date.
    first_publish_date: z.string().nullish(),

    // Author references.
    authors: z.array(z.unknown()).optional(),
  })
  // Keep unknown fields.
  .passthrough();

// Create a TypeScript type from the work schema.
export type OpenLibraryWork = z.infer<typeof openLibraryWorkSchema>;

// Describe a language object inside an edition.
const openLibraryLanguageSchema = z
  .object({
    // The language key, for example /languages/eng.
    key: z.string().trim().min(1),
  })
  .passthrough();

// Describe one edition.
export const openLibraryEditionSchema = z
  .object({
    // The edition key must look like /books/OL123M.
    key: z.string().trim().regex(/^\/books\/OL\d+M$/),

    // The edition title.
    title: z.string().nullable().optional(),

    // The page count.
    number_of_pages: z.number().int().positive().nullable().optional(),

    // Publishers.
    publishers: z.array(z.string().nullable()).optional(),

    // Publication places.
    publish_places: z.array(z.string().nullable()).optional(),

    // ISBN-10 values.
    isbn_10: z.array(z.string().nullable()).optional(),

    // ISBN-13 values.
    isbn_13: z.array(z.string().nullable()).optional(),

    // Languages.
    languages: z.array(openLibraryLanguageSchema).optional(),

    // Publication date.
    publish_date: z.string().nullable().optional(),

    // Physical format.
    physical_format: z.string().nullable().optional(),

    // If this is a translation, the original work.
    translation_of: z.string().nullable().optional(),

    // Works this edition belongs to.
    works: z
      .array(
        z
          .object({
            // The work key.
            key: z.string().trim().min(1),
          })
          .passthrough(),
      )
      .optional(),
  })
  // Keep unknown fields.
  .passthrough();

// Create a TypeScript type from the edition schema.
export type OpenLibraryEdition = z.infer<typeof openLibraryEditionSchema>;

// Describe the editions list response.
export const openLibraryEditionsResponseSchema = z
  .object({
    // Number of editions returned.
    size: z.number().int().nonnegative(),

    // The raw edition entries.
    entries: z.array(z.unknown()),
  })
  // Keep unknown fields.
  .passthrough();

// Create a TypeScript type from the editions response.
export type OpenLibraryEditionsResponse = z.infer<
  typeof openLibraryEditionsResponseSchema
>;

// Describe an author detail response.
export const openLibraryAuthorSchema = z
  .object({
    // The author key.
    key: z.string().nullish(),

    // The display name.
    name: z.string().nullish(),

    // The personal name.
    personal_name: z.string().nullish(),
  })
  // Keep unknown fields.
  .passthrough();
