// ============================================================================
// ANNOTATED: server/src/services/catalog.service.ts
// This file turns messy Open Library data into the app's clean catalogue shape.
// ============================================================================

// Import the catalogue types used by the API.
import type {
  CatalogBook,
  CatalogSearchData,
  CatalogSearchQuery,
  CatalogWork,
} from "@foxglove/shared";

// Import the validated environment settings.
import { env } from "../config/env.js";

// Import the schemas and types for Open Library data.
import {
  openLibraryAuthorRefSchema,
  type OpenLibraryEdition,
  type OpenLibrarySearchDoc,
  type OpenLibraryWork,
} from "../schemas/open-library.schemas.js";

// Import the API error class.
import { ApiError } from "../utils/api-error.js";

// Import the cache helpers.
import {
  createCachedLoader,
  TtlCache,
  type CacheMetrics,
} from "../utils/ttl-cache.js";

// Import the HTTP client factory and type.
import {
  createOpenLibraryClient,
  type OpenLibraryClient,
} from "./open-library.client.js";

// The base URL for Open Library cover images.
const COVERS_BASE_URL = "https://covers.openlibrary.org/b/id";

// Keep at most 12 subject tags.
const MAX_SUBJECTS = 12;

// Look up at most 5 missing author names per work.
const MAX_AUTHOR_LOOKUPS = 5;

// Match a work key such as /works/OL123W.
const WORK_KEY_PATTERN = /^\/works\/(OL\d+W)$/i;

// Match an author key such as OL123A or /authors/OL123A.
const AUTHOR_KEY_PATTERN = /^(?:\/authors\/)?(OL\d+A)$/i;

// Describe the catalogue service public methods.
export interface CatalogService {
  // Search Open Library.
  search(query: CatalogSearchQuery): Promise<CatalogSearchData>;

  // Fetch one work and its best edition.
  getWork(
    workId: string,
    options?: { isbn?: string | null; editionKey?: string | null },
  ): Promise<CatalogWork>;

  // Return cache statistics.
  getCacheMetrics(): CatalogCacheMetrics;
}

// Describe cache statistics for each cache.
export interface CatalogCacheMetrics {
  search: Readonly<CacheMetrics>;
  work: Readonly<CacheMetrics>;
  edition: Readonly<CacheMetrics>;
  author: Readonly<CacheMetrics>;
}

// Describe the optional settings for creating the service.
export interface CatalogServiceOptions {
  client?: OpenLibraryClient;
  cacheTtlMs?: number;
  searchCacheTtlMs?: number;
  workCacheTtlMs?: number;
  editionCacheTtlMs?: number;
  authorCacheTtlMs?: number;
  staleTtlMs?: number;
  now?: () => number;
  openLibraryBaseUrl?: string;
}

// Trim and collapse spaces in a search query.
function normalizeQuery(query: string) {
  // Replace one or more whitespace characters with a single space.
  return query.trim().replace(/\s+/g, " ");
}

// Normalize a work key.
function normalizeWorkKey(value: string | null | undefined) {
  // Try to match the key pattern.
  const match = value?.trim().match(WORK_KEY_PATTERN);

  // Return a clean uppercase path, or null.
  return match ? `/works/${match[1].toUpperCase()}` : null;
}

// Normalize an author ID.
function normalizeAuthorId(value: string | null | undefined) {
  // Try to match the author key pattern.
  const match = value?.trim().match(AUTHOR_KEY_PATTERN);

  // Return the uppercase ID, or null.
  return match ? match[1].toUpperCase() : null;
}

// Clean a list of author names.
function normalizeAuthors(values: Array<string | null> | undefined) {
  return [
    // Remove duplicates.
    ...new Set(
      (values ?? [])
        // Trim each name.
        .map((value) => value?.trim())
        // Remove empty values.
        .filter((value): value is string => Boolean(value)),
    ),
  ];
}

// Clean a list of subject tags.
function normalizeSubjects(values: Array<string | null> | undefined) {
  return [
    // Remove duplicates.
    ...new Set(
      (values ?? [])
        // Trim each subject.
        .map((value) => value?.trim())
        // Remove empty values.
        .filter((value): value is string => Boolean(value)),
    ),
    // Keep only the first 12.
  ].slice(0, MAX_SUBJECTS);
}

// Return the first non-empty ISBN from a list.
function firstIsbnValue(values: Array<string | null> | undefined) {
  return (
    values
      ?.map((value) => value?.trim())
      .find((value) => Boolean(value)) ?? null
  );
}

// Normalize an edition key.
function normalizeEditionKey(value: string | null | undefined) {
  // Match OL123M with or without the /books/ prefix.
  const match = value?.trim().match(/^(?:\/books\/)?(OL\d+M)$/i);

  // Return the full path, or null.
  return match ? `/books/${match[1].toUpperCase()}` : null;
}

// Normalize a cover ID.
function normalizeCoverId(value: number | null | undefined) {
  // Only a positive integer is valid.
  return typeof value === "number" &&
    Number.isInteger(value) &&
    value > 0
    ? value
    : null;
}

// Normalize a publication year.
function normalizePublicationYear(value: unknown) {
  // Only a positive integer is valid.
  return typeof value === "number" &&
    Number.isInteger(value) &&
    value > 0
    ? value
    : null;
}

// Build a cover URL from a cover ID.
function coverUrl(coverId: number | null) {
  // Use the medium-size cover, or null.
  return coverId ? `${COVERS_BASE_URL}/${coverId}-M.jpg` : null;
}

// Build a link to the Open Library work page.
function openLibraryUrl(baseUrl: string, workKey: string) {
  // Remove a trailing slash from the base URL, then append the key.
  return `${baseUrl.replace(/\/$/, "")}${workKey}`;
}

// Map Open Library language codes to readable names.
const LANGUAGE_NAMES: Record<string, string> = {
  eng: "English",
  en: "English",
  spa: "Spanish",
  fre: "French",
  fra: "French",
  ger: "German",
  deu: "German",
  ita: "Italian",
  por: "Portuguese",
  rus: "Russian",
  jpn: "Japanese",
  chi: "Chinese",
  zho: "Chinese",
  ara: "Arabic",
  dut: "Dutch",
  nld: "Dutch",
  swe: "Swedish",
  pol: "Polish",
  tur: "Turkish",
  kor: "Korean",
  hin: "Hindi",
};

// Read the language from an edition.
function editionLanguage(edition: OpenLibraryEdition) {
  // Get the first language key.
  const key = edition.languages?.[0]?.key;
  if (!key) return null;

  // Take the last part of the key and lowercase it.
  const code = key.split("/").pop()?.toLowerCase();

  // Translate the code, or return the raw code.
  return code ? (LANGUAGE_NAMES[code] ?? code) : null;
}

// Normalize an ISBN by removing punctuation.
function normalizeIsbn(value: string | null | undefined) {
  // Keep only digits and X, and uppercase X.
  const digits = value?.replace(/[^0-9Xx]/g, "").toUpperCase();

  // Accept only length 10 or 13.
  return digits && (digits.length === 10 || digits.length === 13)
    ? digits
    : null;
}

// Return the first valid ISBN.
function firstIsbn(values: Array<string | null> | undefined) {
  // Loop through the values.
  for (const value of values ?? []) {
    // Normalize each one.
    const normalized = normalizeIsbn(value);

    // Return the first valid one.
    if (normalized) return normalized;
  }

  // No valid ISBN was found.
  return null;
}

// Describe the edition metadata we keep.
interface EditionMetadata {
  editionKey: string | null;
  pageCount: number | null;
  publisher: string | null;
  publishedDate: string | null;
  isbn10: string | null;
  isbn13: string | null;
  language: string | null;
}

// Choose the best edition for a work.
function selectEdition(
  workKey: string,
  workTitle: string,
  editions: OpenLibraryEdition[],
  isbnHint: string | null,
  editionKeyHint: string | null,
): EditionMetadata | null {
  // Normalize the work title for comparison.
  const normalizedWorkTitle = workTitle.trim().toLowerCase();

  // Normalize the work key for comparison.
  const normalizedWorkKey = workKey.toLowerCase();

  // Filter and score every edition.
  const candidates = editions
    .filter((edition) => {
      // Allow editions that do not list their works.
      if (!edition.works || edition.works.length === 0) return true;

      // Otherwise keep only editions tied to this work.
      return edition.works.some(
        (work) => work.key.toLowerCase() === normalizedWorkKey,
      );
    })
    .map((edition) => {
      // Normalize the edition title.
      const normalizedEditionTitle =
        edition.title?.trim().toLowerCase() ?? "";

      // Read the edition language.
      const language = editionLanguage(edition);

      // Read the first valid ISBN-10.
      const isbn10 = firstIsbn(edition.isbn_10);

      // Read the first valid ISBN-13.
      const isbn13 = firstIsbn(edition.isbn_13);

      // Read the page count only if it is a positive integer.
      const pageCount =
        typeof edition.number_of_pages === "number" &&
        Number.isInteger(edition.number_of_pages) &&
        edition.number_of_pages > 0
          ? edition.number_of_pages
          : null;

      // Start the score at zero.
      let score = 0;

      // Prefer the exact edition the reader selected.
      if (editionKeyHint && edition.key === editionKeyHint) {
        score += 1_000;
      }

      // Prefer an edition matching the ISBN hint.
      if (isbnHint && (isbnHint === isbn10 || isbnHint === isbn13)) {
        score += 100;
      }

      // Prefer an edition with a page count.
      if (pageCount !== null) score += 20;

      // Prefer an exact title match.
      if (normalizedEditionTitle === normalizedWorkTitle) {
        score += 8;
      } else if (
        normalizedEditionTitle &&
        normalizedEditionTitle.includes(normalizedWorkTitle)
      ) {
        // A partial title match is weaker.
        score += 3;
      }

      // Prefer English editions.
      if (language === "English") score += 2;

      // Prefer editions that are not translations.
      if (!edition.translation_of) score += 1;

      // Prefer editions with a publisher.
      if (edition.publishers?.some((publisher) => publisher?.trim())) {
        score += 1;
      }

      // Return the scored edition.
      return { edition, score, language, pageCount, isbn10, isbn13 };
    })
    .sort(
      // Highest score first.
      (left, right) =>
        right.score - left.score ||
        // Break ties alphabetically by edition key.
        left.edition.key.localeCompare(right.edition.key),
    );

  // Pick the best candidate.
  const selected = candidates[0];

  // If no edition matched, return null.
  if (!selected) return null;

  // Return the selected metadata.
  return {
    editionKey: selected.edition.key,
    pageCount: selected.pageCount,
    publisher:
      selected.edition.publishers
        ?.map((publisher) => publisher?.trim())
        .find((publisher): publisher is string => Boolean(publisher)) ??
      null,
    publishedDate: selected.edition.publish_date?.trim() || null,
    isbn10: selected.isbn10,
    isbn13: selected.isbn13,
    language: selected.language,
  };
}

// Normalize an Open Library description.
function normalizeDescription(
  description: OpenLibraryWork["description"] | undefined,
) {
  // If it is a plain string, trim it.
  if (typeof description === "string") {
    return description.trim() || null;
  }

  // If it is an object with a string value, trim that value.
  if (
    description &&
    typeof description === "object" &&
    "value" in description &&
    typeof description.value === "string"
  ) {
    return description.value.trim() || null;
  }

  // Otherwise return null.
  return null;
}

// Turn one search document into a clean catalogue book.
function normalizeSearchDoc(
  doc: OpenLibrarySearchDoc,
  baseUrl: string,
  authorNameCache: TtlCache<string | null>,
): CatalogBook | null {
  // Normalize the work key.
  const workKey = normalizeWorkKey(doc.key);

  // Trim the title.
  const title = doc.title?.trim();

  // A result without a work key or title is unusable.
  if (!workKey || !title) return null;

  // Read the author IDs and names.
  const authorKeys = doc.author_key ?? [];
  const authorNames = doc.author_name ?? [];

  // Cache the names that appear alongside IDs.
  for (
    let index = 0;
    index < Math.min(authorKeys.length, authorNames.length);
    index += 1
  ) {
    // Normalize the author ID.
    const authorId = normalizeAuthorId(authorKeys[index]);

    // Trim the author name.
    const authorName = authorNames[index]?.trim();

    // Store both parts in the cache.
    if (authorId && authorName) {
      authorNameCache.set(authorId, authorName);
    }
  }

  // Normalize the cover ID.
  const coverId = normalizeCoverId(doc.cover_i);

  // Find the first valid edition key.
  const editionKey = (doc.edition_key ?? [])
    .map((value) => normalizeEditionKey(value))
    .find((value): value is string => Boolean(value));

  // Return the clean result.
  return {
    workKey,
    title,
    authors: normalizeAuthors(authorNames),
    publicationYear: normalizePublicationYear(doc.first_publish_year),
    coverId,
    coverUrl: coverUrl(coverId),
    isbn: firstIsbnValue(doc.isbn),
    ...(editionKey ? { editionKey } : {}),
    subjects: normalizeSubjects(doc.subject),
    openLibraryUrl: openLibraryUrl(baseUrl, workKey),
  };
}

// Build the catalogue service.
export function createCatalogService({
  client = createOpenLibraryClient(),
  cacheTtlMs,
  searchCacheTtlMs,
  workCacheTtlMs,
  editionCacheTtlMs,
  authorCacheTtlMs,
  staleTtlMs = env.CATALOG_STALE_TTL_MS,
  now = () => Date.now(),
  openLibraryBaseUrl = env.OPEN_LIBRARY_BASE_URL,
}: CatalogServiceOptions = {}): CatalogService {
  // Choose the search cache duration.
  const searchTtlMs =
    searchCacheTtlMs ?? cacheTtlMs ?? env.CATALOG_SEARCH_CACHE_TTL_MS;

  // Choose the work cache duration.
  const workTtlMs = workCacheTtlMs ?? env.CATALOG_WORK_CACHE_TTL_MS;

  // Editions use the work duration unless overridden.
  const editionTtlMs = editionCacheTtlMs ?? workTtlMs;

  // Choose the author cache duration.
  const authorTtlMs =
    authorCacheTtlMs ?? env.CATALOG_AUTHOR_CACHE_TTL_MS;

  // Create the search cache.
  const searchCache = new TtlCache<CatalogSearchData>(
    searchTtlMs,
    now,
    250,
    staleTtlMs,
  );

  // Create the work cache.
  const workCache = new TtlCache<CatalogWork>(
    workTtlMs,
    now,
    250,
    staleTtlMs,
  );

  // Create the edition cache.
  const editionCache = new TtlCache<OpenLibraryEdition[]>(
    editionTtlMs,
    now,
    250,
    staleTtlMs,
  );

  // Create the author name cache.
  const authorNameCache = new TtlCache<string | null>(
    authorTtlMs,
    now,
    500,
    staleTtlMs,
  );

  // Wrap the search cache with request coalescing.
  const loadSearch = createCachedLoader(searchCache, new Map());

  // Wrap the work cache with request coalescing.
  const loadWork = createCachedLoader(workCache, new Map());

  // Wrap the edition cache with request coalescing.
  const loadEditions = createCachedLoader(editionCache, new Map());

  // Wrap the author cache with request coalescing.
  const loadAuthor = createCachedLoader(authorNameCache, new Map());

  // Load data, falling back to stale cache if the network fails.
  async function loadWithStale<T>(
    cache: TtlCache<T>,
    loader: (key: string, load: () => Promise<T>) => Promise<T>,
    key: string,
    load: () => Promise<T>,
  ): Promise<T> {
    try {
      // Try the normal cache/network path.
      return await loader(key, load);
    } catch (error) {
      // If the network failed, try a stale value.
      const stale = cache.getStale(key);

      // Return stale data if it exists.
      if (stale !== undefined) return stale;

      // Otherwise rethrow the original error.
      throw error;
    }
  }

  // Resolve author names for a work.
  async function resolveAuthors(work: OpenLibraryWork) {
    // Collect unique author IDs.
    const authorIds = new Set<string>();

    // Read each author reference.
    for (const rawAuthor of work.authors ?? []) {
      // Validate the reference shape.
      const parsed = openLibraryAuthorRefSchema.safeParse(rawAuthor);

      // Skip malformed entries.
      if (!parsed.success) continue;

      // Normalize the author ID.
      const authorId = normalizeAuthorId(parsed.data.author.key);

      // Add it to the set if valid.
      if (authorId) authorIds.add(authorId);
    }

    // Preserve the original order.
    const orderedIds = [...authorIds];

    // Map each ID to a name or null.
    const namesById = new Map<string, string | null>();

    // IDs that still need a network lookup.
    const missingIds: string[] = [];

    // Check the cache first.
    for (const authorId of orderedIds) {
      // Read the cached value.
      const cached = authorNameCache.get(authorId);

      // If cached (including null), use it.
      if (cached !== undefined) {
        namesById.set(authorId, cached);
      } else if (missingIds.length < MAX_AUTHOR_LOOKUPS) {
        // Otherwise queue a lookup, up to the limit.
        missingIds.push(authorId);
      }
    }

    // Fetch all missing authors in parallel.
    await Promise.all(
      missingIds.map(async (authorId) => {
        try {
          // Load the name with stale fallback.
          const name = await loadWithStale(
            authorNameCache,
            loadAuthor,
            authorId,
            () => client.getAuthor(authorId),
          );

          // Store the name.
          namesById.set(authorId, name);
        } catch {
          // One author failure must not hide the rest.
          namesById.set(authorId, null);
        }
      }),
    );

    // Return names in the original order, dropping nulls.
    return orderedIds
      .map((authorId) => namesById.get(authorId))
      .filter((name): name is string => Boolean(name));
  }

  // Search Open Library.
  async function search(
    query: CatalogSearchQuery,
  ): Promise<CatalogSearchData> {
    // Normalize the query.
    const normalizedQuery = normalizeQuery(query.q);

    // Read the requested page.
    const page = query.page;

    // Read the requested page size.
    const pageSize = query.limit;

    // Build a cache key from query, page, and page size.
    const cacheKey = `${normalizedQuery.toLowerCase()}|${page}|${pageSize}`;

    // Use the cache or fetch from Open Library.
    return loadWithStale(searchCache, loadSearch, cacheKey, async () => {
      // Ask the HTTP client for results.
      const result = await client.search({
        query: normalizedQuery,
        page,
        pageSize,
      });

      // Normalize each result and drop unusable ones.
      const books = result.docs
        .map((doc) =>
          normalizeSearchDoc(doc, openLibraryBaseUrl, authorNameCache),
        )
        .filter((book): book is CatalogBook => book !== null)
        .slice(0, pageSize);

      // Return the clean search data.
      return {
        query: normalizedQuery,
        page,
        pageSize,
        totalResults: result.numFound,
        totalPages: Math.ceil(result.numFound / pageSize),
        results: books,
      };
    });
  }

  // Fetch one work and its best edition.
  async function getWork(
    workId: string,
    options: { isbn?: string | null; editionKey?: string | null } = {},
  ): Promise<CatalogWork> {
    // Uppercase the work ID.
    const normalizedWorkId = workId.toUpperCase();

    // Normalize the optional ISBN hint.
    const isbnHint = normalizeIsbn(options.isbn);

    // Normalize the optional edition key hint.
    const editionKeyHint = normalizeEditionKey(options.editionKey);

    // Include the hints in the cache key because they change the result.
    const cacheKey = `${normalizedWorkId}|${isbnHint ?? ""}|${
      editionKeyHint ?? ""
    }`;

    // Use the cache or fetch from Open Library.
    return loadWithStale(workCache, loadWork, cacheKey, async () => {
      // Fetch the work.
      const work = await client.getWork(normalizedWorkId);

      // Build the full work key.
      const workKey = `/works/${normalizedWorkId}`;

      // Trim the title.
      const title = work.title?.trim();

      // Find the first numeric cover ID.
      const coverId = normalizeCoverId(
        work.covers?.find((value) => typeof value === "number"),
      );

      // Extract the first four-digit year from the publish date.
      const publicationYear = normalizePublicationYear(
        Number(work.first_publish_date?.match(/\d{4}/)?.[0]),
      );

      // A work without a title is invalid.
      if (!title) {
        throw new ApiError(
          502,
          "CATALOG_INVALID_RESPONSE",
          "Open Library returned an invalid response.",
        );
      }

      // Start with no edition metadata.
      let editionMetadata: EditionMetadata | null = null;

      // Try to fetch and select an edition.
      try {
        // Load the editions with cache/stale fallback.
        const editions = await loadWithStale(
          editionCache,
          loadEditions,
          normalizedWorkId,
          () => client.getEditions(normalizedWorkId),
        );

        // Choose the best edition.
        editionMetadata = selectEdition(
          workKey,
          title,
          editions,
          isbnHint,
          editionKeyHint,
        );
      } catch {
        // Work details remain useful without edition metadata.
      }

      // Try to read a year from the edition date.
      const editionYear = normalizePublicationYear(
        Number(editionMetadata?.publishedDate?.match(/\d{4}/)?.[0]),
      );

      // Return the clean work data.
      return {
        workKey,
        title,
        description: normalizeDescription(work.description),
        authors: await resolveAuthors(work),
        publicationYear: publicationYear ?? editionYear,
        coverId,
        coverUrl: coverUrl(coverId),
        subjects: normalizeSubjects(work.subjects),
        openLibraryUrl: openLibraryUrl(openLibraryBaseUrl, workKey),
        editionKey: editionMetadata?.editionKey ?? null,
        pageCount: editionMetadata?.pageCount ?? null,
        publisher: editionMetadata?.publisher ?? null,
        publishedDate: editionMetadata?.publishedDate ?? null,
        isbn10: editionMetadata?.isbn10 ?? null,
        isbn13: editionMetadata?.isbn13 ?? null,
        language: editionMetadata?.language ?? null,
      };
    });
  }

  // Return cache statistics.
  function getCacheMetrics(): CatalogCacheMetrics {
    return {
      search: searchCache.getMetrics(),
      work: workCache.getMetrics(),
      edition: editionCache.getMetrics(),
      author: authorNameCache.getMetrics(),
    };
  }

  // Expose the public methods.
  return {
    search,
    getWork,
    getCacheMetrics,
  };
}
