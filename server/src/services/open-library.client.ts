import axios, { type AxiosRequestConfig } from "axios";

import { env } from "../config/env.js";
import {
  openLibraryAuthorSchema,
  openLibraryEditionSchema,
  openLibraryEditionsResponseSchema,
  openLibrarySearchDocSchema,
  openLibrarySearchResponseSchema,
  openLibraryWorkSchema,
  type OpenLibraryEdition,
  type OpenLibrarySearchDoc,
  type OpenLibraryWork,
} from "../schemas/open-library.schemas.js";
import { ApiError } from "../utils/api-error.js";

export interface OpenLibrarySearchParams {
  query: string;
  page: number;
  pageSize: number;
}

export interface OpenLibrarySearchResult {
  numFound: number;
  start: number;
  docs: OpenLibrarySearchDoc[];
}

export interface OpenLibraryHttpClient {
  get<T = unknown>(
    url: string,
    config?: AxiosRequestConfig,
  ): Promise<{ data: T }>;
}

export interface OpenLibraryClient {
  search(params: OpenLibrarySearchParams): Promise<OpenLibrarySearchResult>;
  getWork(workId: string): Promise<OpenLibraryWork>;
  getEditions(workId: string): Promise<OpenLibraryEdition[]>;
  getAuthor(authorId: string): Promise<string | null>;
}

export interface OpenLibraryClientOptions {
  httpClient?: OpenLibraryHttpClient;
  baseUrl?: string;
  contactEmail?: string;
  timeoutMs?: number;
  searchBudgetMs?: number;
  workBudgetMs?: number;
  editionBudgetMs?: number;
  authorBudgetMs?: number;
  maxRetries?: number;
  retryBaseDelayMs?: number;
  now?: () => number;
  sleep?: (delayMs: number) => Promise<void>;
  random?: () => number;
}

const SEARCH_FIELDS =
  "key,title,author_name,author_key,cover_i,first_publish_year,isbn,edition_key,subject";

const DEFAULT_TIMEOUT_MS = 8_000;
const MAX_ATTEMPT_TIMEOUT_MS = 7_000;
const DEFAULT_SEARCH_BUDGET_MS = 18_000;
const DEFAULT_WORK_BUDGET_MS = 18_000;
const DEFAULT_EDITION_BUDGET_MS = 12_000;
const DEFAULT_AUTHOR_BUDGET_MS = 3_000;
const DEFAULT_MAX_RETRIES = 2;
const DEFAULT_RETRY_BASE_MS = 250;
const MAX_RETRY_DELAY_MS = 2_000;
const MAX_RETRY_AFTER_MS = 5_000;

function invalidResponse(): never {
  throw new ApiError(
    502,
    "CATALOG_INVALID_RESPONSE",
    "Open Library returned an invalid response.",
  );
}

function timeoutError(): ApiError {
  return new ApiError(
    504,
    "CATALOG_TIMEOUT",
    "Open Library took too long to respond. Please try again.",
  );
}

function getErrorStatus(error: unknown): number | undefined {
  if (typeof error !== "object" || error === null) return undefined;

  const response = (error as { response?: { status?: unknown } }).response;
  if (typeof response?.status === "number") return response.status;

  const statusCode = (error as { statusCode?: unknown }).statusCode;
  return typeof statusCode === "number" ? statusCode : undefined;
}

function getErrorCode(error: unknown): string | undefined {
  if (typeof error !== "object" || error === null) return undefined;

  const code = (error as { code?: unknown }).code;
  return typeof code === "string" ? code : undefined;
}

function getResponseHeader(error: unknown, name: string): string | undefined {
  if (typeof error !== "object" || error === null) return undefined;

  const headers = (error as { response?: { headers?: unknown } }).response
    ?.headers;
  if (!headers || typeof headers !== "object") return undefined;

  const get = (headers as { get?: unknown }).get;
  if (typeof get === "function") {
    const value = get.call(headers, name);
    return typeof value === "string" ? value : undefined;
  }

  const value = (headers as Record<string, unknown>)[name];
  return typeof value === "string" ? value : undefined;
}

function retryAfterMs(error: unknown, now: number): number | undefined {
  const retryAfter = getResponseHeader(error, "retry-after");
  if (!retryAfter) return undefined;

  const seconds = Number(retryAfter);
  if (Number.isFinite(seconds) && seconds >= 0) {
    return Math.min(seconds * 1_000, MAX_RETRY_AFTER_MS);
  }

  const date = Date.parse(retryAfter);
  if (!Number.isNaN(date)) {
    return Math.min(Math.max(date - now, 0), MAX_RETRY_AFTER_MS);
  }

  return undefined;
}

function isRetryable(error: unknown): boolean {
  const status = getErrorStatus(error);
  if (status !== undefined) {
    return status === 429 || status >= 500;
  }

  const code = getErrorCode(error);
  return (
    code === "ECONNABORTED" ||
    code === "ETIMEDOUT" ||
    code === "ECONNRESET" ||
    code === "ENOTFOUND" ||
    code === "EAI_AGAIN" ||
    code === "ECONNREFUSED"
  );
}

function mapHttpError(error: unknown): ApiError {
  if (error instanceof ApiError) return error;

  const code = getErrorCode(error);
  if (code === "ECONNABORTED" || code === "ETIMEDOUT") {
    return timeoutError();
  }

  const status = getErrorStatus(error);

  if (status === 404) {
    return new ApiError(
      404,
      "CATALOG_WORK_NOT_FOUND",
      "That Open Library work could not be found.",
    );
  }

  if (status === 429) {
    return new ApiError(
      503,
      "CATALOG_RATE_LIMITED",
      "Open Library is rate-limiting requests. Please try again shortly.",
    );
  }

  return new ApiError(
    502,
    "CATALOG_UNAVAILABLE",
    "The Open Library catalogue is temporarily unavailable.",
  );
}

function createDefaultHttpClient({
  baseUrl,
  contactEmail,
  timeoutMs,
}: {
  baseUrl: string;
  contactEmail: string | undefined;
  timeoutMs: number;
}): OpenLibraryHttpClient {
  const userAgent = `FoxgloveLibraryChallenge/1.0${
    contactEmail ? ` (${contactEmail})` : ""
  }`;

  return axios.create({
    baseURL: baseUrl,
    timeout: timeoutMs,
    headers: {
      "User-Agent": userAgent,
      Accept: "application/json",
    },
  });
}

function withDeadline<T>(
  promise: Promise<T>,
  timeoutMs: number,
  controller: AbortController,
): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => {
      controller.abort();
      reject(timeoutError());
    }, timeoutMs);

    promise.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (error) => {
        clearTimeout(timer);
        reject(error);
      },
    );
  });
}

export function createOpenLibraryClient(
  options: OpenLibraryClientOptions = {},
): OpenLibraryClient {
  const timeoutMs =
    options.timeoutMs ?? env.OPEN_LIBRARY_TIMEOUT_MS ?? DEFAULT_TIMEOUT_MS;
  const searchBudgetMs =
    options.searchBudgetMs ??
    env.OPEN_LIBRARY_SEARCH_BUDGET_MS ??
    DEFAULT_SEARCH_BUDGET_MS;
  const workBudgetMs =
    options.workBudgetMs ??
    env.OPEN_LIBRARY_WORK_BUDGET_MS ??
    DEFAULT_WORK_BUDGET_MS;
  const editionBudgetMs =
    options.editionBudgetMs ?? DEFAULT_EDITION_BUDGET_MS;
  const authorBudgetMs =
    options.authorBudgetMs ??
    env.OPEN_LIBRARY_AUTHOR_BUDGET_MS ??
    DEFAULT_AUTHOR_BUDGET_MS;
  const maxRetries =
    options.maxRetries ?? env.OPEN_LIBRARY_MAX_RETRIES ?? DEFAULT_MAX_RETRIES;
  const retryBaseDelayMs =
    options.retryBaseDelayMs ??
    env.OPEN_LIBRARY_RETRY_BASE_MS ??
    DEFAULT_RETRY_BASE_MS;
  const now = options.now ?? (() => Date.now());
  const random = options.random ?? Math.random;
  const sleep =
    options.sleep ??
    ((delayMs: number) =>
      new Promise<void>((resolve) => setTimeout(resolve, delayMs)));

  const httpClient =
    options.httpClient ??
    createDefaultHttpClient({
      baseUrl: options.baseUrl ?? env.OPEN_LIBRARY_BASE_URL,
      contactEmail: options.contactEmail ?? env.OPEN_LIBRARY_CONTACT_EMAIL,
      timeoutMs,
    });

  function retryDelay(attempt: number) {
    const exponential = Math.min(
      retryBaseDelayMs * 2 ** attempt,
      MAX_RETRY_DELAY_MS,
    );
    return Math.round(exponential * (0.5 + random() * 0.5));
  }

  async function request<T>(
    path: string,
    config: AxiosRequestConfig,
    budgetMs: number,
  ): Promise<{ data: T }> {
    const startedAt = now();
    let attempt = 0;

    for (;;) {
      const remaining = budgetMs - (now() - startedAt);
      if (remaining <= 0) throw timeoutError();

      const controller = new AbortController();
      const requestTimeout = Math.max(
        1,
        Math.min(timeoutMs, remaining, MAX_ATTEMPT_TIMEOUT_MS),
      );

      try {
        return await withDeadline(
          httpClient.get<T>(path, {
            ...config,
            timeout: requestTimeout,
            signal: controller.signal,
          }),
          requestTimeout,
          controller,
        );
      } catch (error) {
        const mapped = mapHttpError(error);

        if (!isRetryable(error) || attempt >= maxRetries) {
          throw mapped;
        }

        const retryAfter = retryAfterMs(error, now());
        const delay = retryAfter ?? retryDelay(attempt);

        if (now() - startedAt + delay >= budgetMs) {
          throw mapped;
        }

        attempt += 1;
        await sleep(delay);
      } finally {
        controller.abort();
      }
    }
  }

  return {
    async search({ query, page, pageSize }) {
      const response = await request<unknown>(
        "/search.json",
        {
          params: {
            q: query,
            offset: (page - 1) * pageSize,
            limit: pageSize,
            fields: SEARCH_FIELDS,
          },
        },
        searchBudgetMs,
      );

      const parsed = openLibrarySearchResponseSchema.safeParse(response.data);
      if (!parsed.success) return invalidResponse();

      const docs: OpenLibrarySearchDoc[] = [];

      for (const rawDoc of parsed.data.docs) {
        const doc = openLibrarySearchDocSchema.safeParse(rawDoc);
        if (doc.success) docs.push(doc.data);
      }

      return {
        numFound: parsed.data.numFound,
        start: parsed.data.start ?? 0,
        docs,
      };
    },

    async getWork(workId) {
      const response = await request<unknown>(
        `/works/${encodeURIComponent(workId)}.json`,
        {},
        workBudgetMs,
      );
      const parsed = openLibraryWorkSchema.safeParse(response.data);

      if (!parsed.success || !parsed.data.title?.trim()) {
        return invalidResponse();
      }

      return parsed.data;
    },

    async getEditions(workId) {
      const response = await request<unknown>(
        `/works/${encodeURIComponent(workId)}/editions.json`,
        { params: { limit: 50, offset: 0 } },
        editionBudgetMs,
      );
      const parsed = openLibraryEditionsResponseSchema.safeParse(
        response.data,
      );

      if (!parsed.success) return invalidResponse();

      const editions: OpenLibraryEdition[] = [];

      for (const entry of parsed.data.entries) {
        const edition = openLibraryEditionSchema.safeParse(entry);
        if (edition.success) editions.push(edition.data);
      }

      return editions;
    },

    async getAuthor(authorId) {
      try {
        const response = await request<unknown>(
          `/authors/${encodeURIComponent(authorId)}.json`,
          {},
          authorBudgetMs,
        );
        const parsed = openLibraryAuthorSchema.safeParse(response.data);

        if (!parsed.success) return invalidResponse();

        const name = parsed.data.name ?? parsed.data.personal_name;
        return typeof name === "string" && name.trim() ? name.trim() : null;
      } catch (error) {
        if (getErrorStatus(error) === 404) return null;
        throw mapHttpError(error);
      }
    },
  };
}
