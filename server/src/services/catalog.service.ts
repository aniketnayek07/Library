import type {
  CatalogBook,
  CatalogSearchData,
  CatalogSearchQuery,
  CatalogWork,
} from "@foxglove/shared";

import { env } from "../config/env.js";
import {
  openLibraryAuthorRefSchema,
  type OpenLibraryEdition,
  type OpenLibrarySearchDoc,
  type OpenLibraryWork,
} from "../schemas/open-library.schemas.js";
import { ApiError } from "../utils/api-error.js";
import {
  createCachedLoader,
  TtlCache,
  type CacheMetrics,
} from "../utils/ttl-cache.js";
import {
  createOpenLibraryClient,
  type OpenLibraryClient,
} from "./open-library.client.js";

const COVERS_BASE_URL = "https://covers.openlibrary.org/b/id";
const MAX_SUBJECTS = 12;
const MAX_AUTHOR_LOOKUPS = 5;
const WORK_KEY_PATTERN = /^\/works\/(OL\d+W)$/i;
const AUTHOR_KEY_PATTERN = /^(?:\/authors\/)?(OL\d+A)$/i;

export interface CatalogService {
  search(query: CatalogSearchQuery): Promise<CatalogSearchData>;
  getWork(
    workId: string,
    options?: { isbn?: string | null; editionKey?: string | null },
  ): Promise<CatalogWork>;
  getCacheMetrics(): CatalogCacheMetrics;
}

export interface CatalogCacheMetrics {
  search: Readonly<CacheMetrics>;
  work: Readonly<CacheMetrics>;
  edition: Readonly<CacheMetrics>;
  author: Readonly<CacheMetrics>;
}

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

function normalizeQuery(query: string) {
  return query.trim().replace(/\s+/g, " ");
}

function normalizeWorkKey(value: string | null | undefined) {
  const match = value?.trim().match(WORK_KEY_PATTERN);
  return match ? `/works/${match[1].toUpperCase()}` : null;
}

function normalizeAuthorId(value: string | null | undefined) {
  const match = value?.trim().match(AUTHOR_KEY_PATTERN);
  return match ? match[1].toUpperCase() : null;
}

function normalizeAuthors(values: Array<string | null> | undefined) {
  return [
    ...new Set(
      (values ?? [])
        .map((value) => value?.trim())
        .filter((value): value is string => Boolean(value)),
    ),
  ];
}

function normalizeSubjects(values: Array<string | null> | undefined) {
  return [
    ...new Set(
      (values ?? [])
        .map((value) => value?.trim())
        .filter((value): value is string => Boolean(value)),
    ),
  ].slice(0, MAX_SUBJECTS);
}

function firstIsbnValue(values: Array<string | null> | undefined) {
  return (
    values?.map((value) => value?.trim()).find((value) => Boolean(value)) ??
    null
  );
}

function normalizeEditionKey(value: string | null | undefined) {
  const match = value?.trim().match(/^(?:\/books\/)?(OL\d+M)$/i);
  return match ? `/books/${match[1].toUpperCase()}` : null;
}

function normalizeCoverId(value: number | null | undefined) {
  return typeof value === "number" && Number.isInteger(value) && value > 0
    ? value
    : null;
}

function normalizePublicationYear(value: unknown) {
  return typeof value === "number" &&
    Number.isInteger(value) &&
    value > 0
    ? value
    : null;
}

function coverUrl(coverId: number | null) {
  return coverId ? `${COVERS_BASE_URL}/${coverId}-M.jpg` : null;
}

function openLibraryUrl(baseUrl: string, workKey: string) {
  return `${baseUrl.replace(/\/$/, "")}${workKey}`;
}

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

function editionLanguage(edition: OpenLibraryEdition) {
  const key = edition.languages?.[0]?.key;
  if (!key) return null;

  const code = key.split("/").pop()?.toLowerCase();
  return code ? (LANGUAGE_NAMES[code] ?? code) : null;
}

function normalizeIsbn(value: string | null | undefined) {
  const digits = value?.replace(/[^0-9Xx]/g, "").toUpperCase();
  return digits && (digits.length === 10 || digits.length === 13) ? digits : null;
}

function firstIsbn(values: Array<string | null> | undefined) {
  for (const value of values ?? []) {
    const normalized = normalizeIsbn(value);
    if (normalized) return normalized;
  }

  return null;
}

interface EditionMetadata {
  editionKey: string | null;
  pageCount: number | null;
  publisher: string | null;
  publishedDate: string | null;
  isbn10: string | null;
  isbn13: string | null;
  language: string | null;
}

function selectEdition(
  workKey: string,
  workTitle: string,
  editions: OpenLibraryEdition[],
  isbnHint: string | null,
  editionKeyHint: string | null,
): EditionMetadata | null {
  const normalizedWorkTitle = workTitle.trim().toLowerCase();
  const normalizedWorkKey = workKey.toLowerCase();

  const candidates = editions
    .filter((edition) => {
      if (!edition.works || edition.works.length === 0) return true;

      return edition.works.some(
        (work) => work.key.toLowerCase() === normalizedWorkKey,
      );
    })
    .map((edition) => {
      const normalizedEditionTitle = edition.title?.trim().toLowerCase() ?? "";
      const language = editionLanguage(edition);
      const isbn10 = firstIsbn(edition.isbn_10);
      const isbn13 = firstIsbn(edition.isbn_13);
      const pageCount =
        typeof edition.number_of_pages === "number" &&
        Number.isInteger(edition.number_of_pages) &&
        edition.number_of_pages > 0
          ? edition.number_of_pages
          : null;

      let score = 0;

      if (editionKeyHint && edition.key === editionKeyHint) {
        score += 1_000;
      }

      if (
        isbnHint &&
        (isbnHint === isbn10 || isbnHint === isbn13)
      ) {
        score += 100;
      }

      if (pageCount !== null) score += 20;

      if (normalizedEditionTitle === normalizedWorkTitle) score += 8;
      else if (
        normalizedEditionTitle &&
        normalizedEditionTitle.includes(normalizedWorkTitle)
      ) {
        score += 3;
      }

      if (language === "English") score += 2;
      if (!edition.translation_of) score += 1;
      if (edition.publishers?.some((publisher) => publisher?.trim())) score += 1;

      return { edition, score, language, pageCount, isbn10, isbn13 };
    })
    .sort(
      (left, right) =>
        right.score - left.score ||
        left.edition.key.localeCompare(right.edition.key),
    );

  const selected = candidates[0];
  if (!selected) return null;

  return {
    editionKey: selected.edition.key,
    pageCount: selected.pageCount,
    publisher:
      selected.edition.publishers
        ?.map((publisher) => publisher?.trim())
        .find((publisher): publisher is string => Boolean(publisher)) ?? null,
    publishedDate: selected.edition.publish_date?.trim() || null,
    isbn10: selected.isbn10,
    isbn13: selected.isbn13,
    language: selected.language,
  };
}

function normalizeDescription(
  description: OpenLibraryWork["description"] | undefined,
) {
  if (typeof description === "string") {
    return description.trim() || null;
  }

  if (
    description &&
    typeof description === "object" &&
    "value" in description &&
    typeof description.value === "string"
  ) {
    return description.value.trim() || null;
  }

  return null;
}

function normalizeSearchDoc(
  doc: OpenLibrarySearchDoc,
  baseUrl: string,
  authorNameCache: TtlCache<string | null>,
): CatalogBook | null {
  const workKey = normalizeWorkKey(doc.key);
  const title = doc.title?.trim();

  if (!workKey || !title) return null;

  const authorKeys = doc.author_key ?? [];
  const authorNames = doc.author_name ?? [];

  for (let index = 0; index < Math.min(authorKeys.length, authorNames.length); index += 1) {
    const authorId = normalizeAuthorId(authorKeys[index]);
    const authorName = authorNames[index]?.trim();

    if (authorId && authorName) {
      authorNameCache.set(authorId, authorName);
    }
  }

  const coverId = normalizeCoverId(doc.cover_i);
  const editionKey = (doc.edition_key ?? [])
    .map((value) => normalizeEditionKey(value))
    .find((value): value is string => Boolean(value));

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
  const searchTtlMs =
    searchCacheTtlMs ?? cacheTtlMs ?? env.CATALOG_SEARCH_CACHE_TTL_MS;
  const workTtlMs = workCacheTtlMs ?? env.CATALOG_WORK_CACHE_TTL_MS;
  const editionTtlMs = editionCacheTtlMs ?? workTtlMs;
  const authorTtlMs =
    authorCacheTtlMs ?? env.CATALOG_AUTHOR_CACHE_TTL_MS;

  const searchCache = new TtlCache<CatalogSearchData>(
    searchTtlMs,
    now,
    250,
    staleTtlMs,
  );
  const workCache = new TtlCache<CatalogWork>(
    workTtlMs,
    now,
    250,
    staleTtlMs,
  );
  const editionCache = new TtlCache<OpenLibraryEdition[]>(
    editionTtlMs,
    now,
    250,
    staleTtlMs,
  );
  const authorNameCache = new TtlCache<string | null>(
    authorTtlMs,
    now,
    500,
    staleTtlMs,
  );

  const loadSearch = createCachedLoader(searchCache, new Map());
  const loadWork = createCachedLoader(workCache, new Map());
  const loadEditions = createCachedLoader(editionCache, new Map());
  const loadAuthor = createCachedLoader(authorNameCache, new Map());

  async function loadWithStale<T>(
    cache: TtlCache<T>,
    loader: (key: string, load: () => Promise<T>) => Promise<T>,
    key: string,
    load: () => Promise<T>,
  ): Promise<T> {
    try {
      return await loader(key, load);
    } catch (error) {
      const stale = cache.getStale(key);
      if (stale !== undefined) return stale;
      throw error;
    }
  }

  async function resolveAuthors(work: OpenLibraryWork) {
    const authorIds = new Set<string>();

    for (const rawAuthor of work.authors ?? []) {
      const parsed = openLibraryAuthorRefSchema.safeParse(rawAuthor);
      if (!parsed.success) continue;

      const authorId = normalizeAuthorId(parsed.data.author.key);
      if (authorId) authorIds.add(authorId);
    }

    const orderedIds = [...authorIds];
    const namesById = new Map<string, string | null>();
    const missingIds: string[] = [];

    for (const authorId of orderedIds) {
      const cached = authorNameCache.get(authorId);
      if (cached !== undefined) {
        namesById.set(authorId, cached);
      } else if (missingIds.length < MAX_AUTHOR_LOOKUPS) {
        missingIds.push(authorId);
      }
    }

    await Promise.all(
      missingIds.map(async (authorId) => {
        try {
          const name = await loadWithStale(
            authorNameCache,
            loadAuthor,
            authorId,
            () => client.getAuthor(authorId),
          );
          namesById.set(authorId, name);
        } catch {
          // A single author failure must not hide the rest of the work.
          namesById.set(authorId, null);
        }
      }),
    );

    return orderedIds
      .map((authorId) => namesById.get(authorId))
      .filter((name): name is string => Boolean(name));
  }

  async function search(query: CatalogSearchQuery): Promise<CatalogSearchData> {
    const normalizedQuery = normalizeQuery(query.q);
    const page = query.page;
    const pageSize = query.limit;
    const cacheKey = `${normalizedQuery.toLowerCase()}|${page}|${pageSize}`;

    return loadWithStale(searchCache, loadSearch, cacheKey, async () => {
      const result = await client.search({
        query: normalizedQuery,
        page,
        pageSize,
      });

      const books = result.docs
        .map((doc) =>
          normalizeSearchDoc(doc, openLibraryBaseUrl, authorNameCache),
        )
        .filter((book): book is CatalogBook => book !== null)
        .slice(0, pageSize);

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

  async function getWork(
    workId: string,
    options: { isbn?: string | null; editionKey?: string | null } = {},
  ): Promise<CatalogWork> {
    const normalizedWorkId = workId.toUpperCase();
    const isbnHint = normalizeIsbn(options.isbn);
    const editionKeyHint = normalizeEditionKey(options.editionKey);
    const cacheKey = `${normalizedWorkId}|${isbnHint ?? ""}|${
      editionKeyHint ?? ""
    }`;

    return loadWithStale(workCache, loadWork, cacheKey, async () => {
      const work = await client.getWork(normalizedWorkId);
      const workKey = `/works/${normalizedWorkId}`;
      const title = work.title?.trim();
      const coverId = normalizeCoverId(
        work.covers?.find((value) => typeof value === "number"),
      );
      const publicationYear = normalizePublicationYear(
        Number(work.first_publish_date?.match(/\d{4}/)?.[0]),
      );

      if (!title) {
        throw new ApiError(
          502,
          "CATALOG_INVALID_RESPONSE",
          "Open Library returned an invalid response.",
        );
      }

      let editionMetadata: EditionMetadata | null = null;

      try {
        const editions = await loadWithStale(
          editionCache,
          loadEditions,
          normalizedWorkId,
          () => client.getEditions(normalizedWorkId),
        );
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

      const editionYear = normalizePublicationYear(
        Number(editionMetadata?.publishedDate?.match(/\d{4}/)?.[0]),
      );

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

  function getCacheMetrics(): CatalogCacheMetrics {
    return {
      search: searchCache.getMetrics(),
      work: workCache.getMetrics(),
      edition: editionCache.getMetrics(),
      author: authorNameCache.getMetrics(),
    };
  }

  return {
    search,
    getWork,
    getCacheMetrics,
  };
}
