import type {
  CatalogBook,
  CatalogSearchData,
  CatalogSearchQuery,
  CatalogWork,
} from "@foxglove/shared";

import { env } from "../config/env.js";
import {
  openLibraryAuthorRefSchema,
  type OpenLibrarySearchDoc,
  type OpenLibraryWork,
} from "../schemas/open-library.schemas.js";
import { ApiError } from "../utils/api-error.js";
import { createCachedLoader, TtlCache } from "../utils/ttl-cache.js";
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
  getWork(workId: string): Promise<CatalogWork>;
}

export interface CatalogServiceOptions {
  client?: OpenLibraryClient;
  cacheTtlMs?: number;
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

function normalizeIsbn(values: Array<string | null> | undefined) {
  return (
    values?.map((value) => value?.trim()).find((value) => Boolean(value)) ??
    null
  );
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

  return {
    workKey,
    title,
    authors: normalizeAuthors(authorNames),
    publicationYear: normalizePublicationYear(doc.first_publish_year),
    coverId,
    coverUrl: coverUrl(coverId),
    isbn: normalizeIsbn(doc.isbn),
    subjects: normalizeSubjects(doc.subject),
    openLibraryUrl: openLibraryUrl(baseUrl, workKey),
  };
}

export function createCatalogService({
  client = createOpenLibraryClient(),
  cacheTtlMs = env.CATALOG_CACHE_TTL_MS,
  now = () => Date.now(),
  openLibraryBaseUrl = env.OPEN_LIBRARY_BASE_URL,
}: CatalogServiceOptions = {}): CatalogService {
  const searchCache = new TtlCache<CatalogSearchData>(cacheTtlMs, now);
  const workCache = new TtlCache<CatalogWork>(cacheTtlMs, now);
  const authorNameCache = new TtlCache<string | null>(cacheTtlMs, now);

  const loadSearch = createCachedLoader(searchCache, new Map());
  const loadWork = createCachedLoader(workCache, new Map());
  const loadAuthor = createCachedLoader(authorNameCache, new Map());

  async function resolveAuthors(work: OpenLibraryWork) {
    const authorIds = new Set<string>();

    for (const rawAuthor of work.authors ?? []) {
      const parsed = openLibraryAuthorRefSchema.safeParse(rawAuthor);
      if (!parsed.success) continue;

      const authorId = normalizeAuthorId(parsed.data.author.key);
      if (authorId) authorIds.add(authorId);
    }

    const names = new Set<string>();
    let lookups = 0;

    for (const authorId of authorIds) {
      const cached = authorNameCache.get(authorId);

      if (cached !== undefined) {
        if (cached) names.add(cached);
        continue;
      }

      if (lookups >= MAX_AUTHOR_LOOKUPS) continue;
      lookups += 1;

      try {
        const name = await loadAuthor(authorId, () =>
          client.getAuthor(authorId),
        );

        if (name) names.add(name);
      } catch (error) {
        if (
          error instanceof ApiError &&
          [
            "CATALOG_RATE_LIMITED",
            "CATALOG_TIMEOUT",
            "CATALOG_UNAVAILABLE",
          ].includes(error.code)
        ) {
          break;
        }
      }
    }

    return [...names];
  }

  async function search(query: CatalogSearchQuery): Promise<CatalogSearchData> {
    const normalizedQuery = normalizeQuery(query.q);
    const page = query.page;
    const pageSize = query.limit;
    const cacheKey = `${normalizedQuery.toLowerCase()}|${page}|${pageSize}`;

    return loadSearch(cacheKey, async () => {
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

  async function getWork(workId: string): Promise<CatalogWork> {
    return loadWork(workId, async () => {
      const work = await client.getWork(workId);
      const workKey = `/works/${workId.toUpperCase()}`;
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

      return {
        workKey,
        title,
        description: normalizeDescription(work.description),
        authors: await resolveAuthors(work),
        publicationYear,
        coverId,
        coverUrl: coverUrl(coverId),
        subjects: normalizeSubjects(work.subjects),
        openLibraryUrl: openLibraryUrl(openLibraryBaseUrl, workKey),
      };
    });
  }

  return {
    search,
    getWork,
  };
}
