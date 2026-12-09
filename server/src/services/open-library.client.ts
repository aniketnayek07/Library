// ============================================================================
// ANNOTATED: server/src/services/open-library.client.ts
// This file makes HTTP requests to Open Library with timeouts and retries.
// ============================================================================

// Import Axios and its request config type.
import axios, { type AxiosRequestConfig } from "axios";

// Import the validated environment settings.
import { env } from "../config/env.js";

// Import the schemas and types for Open Library responses.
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

// Import the API error class.
import { ApiError } from "../utils/api-error.js";

// Describe the search parameters.
export interface OpenLibrarySearchParams {
  query: string;
  page: number;
  pageSize: number;
}

// Describe the normalized search result.
export interface OpenLibrarySearchResult {
  numFound: number;
  start: number;
  docs: OpenLibrarySearchDoc[];
}

// Describe the small HTTP client interface used by this file.
export interface OpenLibraryHttpClient {
  get<T = unknown>(
    url: string,
    config?: AxiosRequestConfig,
  ): Promise<{ data: T }>;
}

// Describe the public Open Library client methods.
export interface OpenLibraryClient {
  search(params: OpenLibrarySearchParams): Promise<OpenLibrarySearchResult>;
  getWork(workId: string): Promise<OpenLibraryWork>;
  getEditions(workId: string): Promise<OpenLibraryEdition[]>;
  getAuthor(authorId: string): Promise<string | null>;
}

// Describe optional settings for the client.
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

// Ask Open Library for only the fields the app needs.
const SEARCH_FIELDS =
  "key,title,author_name,author_key,cover_i,first_publish_year,isbn,edition_key,subject";

// Default timeout for one request.
const DEFAULT_TIMEOUT_MS = 8_000;

// Maximum timeout for one attempt.
const MAX_ATTEMPT_TIMEOUT_MS = 7_000;

// Default total budget for a search.
const DEFAULT_SEARCH_BUDGET_MS = 18_000;

// Default total budget for work details.
const DEFAULT_WORK_BUDGET_MS = 18_000;

// Default total budget for editions.
const DEFAULT_EDITION_BUDGET_MS = 12_000;

// Default total budget for an author lookup.
const DEFAULT_AUTHOR_BUDGET_MS = 3_000;

// Default number of retries.
const DEFAULT_MAX_RETRIES = 2;

// Default starting delay between retries.
const DEFAULT_RETRY_BASE_MS = 250;

// Maximum delay between retries.
const MAX_RETRY_DELAY_MS = 2_000;

// Maximum wait requested by a Retry-After header.
const MAX_RETRY_AFTER_MS = 5_000;

// Throw a standard invalid-response error.
function invalidResponse(): never {
  throw new ApiError(
    502,
    "CATALOG_INVALID_RESPONSE",
    "Open Library returned an invalid response.",
  );
}

// Build a standard timeout error.
function timeoutError(): ApiError {
  return new ApiError(
    504,
    "CATALOG_TIMEOUT",
    "Open Library took too long to respond. Please try again.",
  );
}

// Read an HTTP status from an unknown error.
function getErrorStatus(error: unknown): number | undefined {
  // Ignore non-objects.
  if (typeof error !== "object" || error === null) return undefined;

  // Try the Axios response status.
  const response = (error as { response?: { status?: unknown } }).response;
  if (typeof response?.status === "number") return response.status;

  // Try a generic statusCode.
  const statusCode = (error as { statusCode?: unknown }).statusCode;
  return typeof statusCode === "number" ? statusCode : undefined;
}

// Read a network error code from an unknown error.
function getErrorCode(error: unknown): string | undefined {
  // Ignore non-objects.
  if (typeof error !== "object" || error === null) return undefined;

  // Read the code field.
  const code = (error as { code?: unknown }).code;
  return typeof code === "string" ? code : undefined;
}

// Read a response header from an unknown error.
function getResponseHeader(
  error: unknown,
  name: string,
): string | undefined {
  // Ignore non-objects.
  if (typeof error !== "object" || error === null) return undefined;

  // Read the headers object.
  const headers = (error as { response?: { headers?: unknown } }).response
    ?.headers;

  // Ignore missing headers.
  if (!headers || typeof headers !== "object") return undefined;

  // Check for an AxiosHeaders-style get method.
  const get = (headers as { get?: unknown }).get;
  if (typeof get === "function") {
    const value = get.call(headers, name);
    return typeof value === "string" ? value : undefined;
  }

  // Otherwise read it like a plain object.
  const value = (headers as Record<string, unknown>)[name];
  return typeof value === "string" ? value : undefined;
}

// Read Retry-After as milliseconds.
function retryAfterMs(error: unknown, now: number): number | undefined {
  // Read the header.
  const retryAfter = getResponseHeader(error, "retry-after");
  if (!retryAfter) return undefined;

  // Try to parse it as a number of seconds.
  const seconds = Number(retryAfter);
  if (Number.isFinite(seconds) && seconds >= 0) {
    return Math.min(seconds * 1_000, MAX_RETRY_AFTER_MS);
  }

  // Otherwise try to parse it as an HTTP date.
  const date = Date.parse(retryAfter);
  if (!Number.isNaN(date)) {
    return Math.min(Math.max(date - now, 0), MAX_RETRY_AFTER_MS);
  }

  // The header was not usable.
  return undefined;
}

// Decide whether an error is worth retrying.
function isRetryable(error: unknown): boolean {
  // Read the HTTP status.
  const status = getErrorStatus(error);

  // Retry rate limits and server errors.
  if (status !== undefined) {
    return status === 429 || status >= 500;
  }

  // Retry common temporary network failures.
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

// Convert an HTTP/network error into an API error.
function mapHttpError(error: unknown): ApiError {
  // If it is already an ApiError, keep it.
  if (error instanceof ApiError) return error;

  // Timeouts become 504.
  const code = getErrorCode(error);
  if (code === "ECONNABORTED" || code === "ETIMEDOUT") {
    return timeoutError();
  }

  // Read the HTTP status.
  const status = getErrorStatus(error);

  // A missing work becomes 404.
  if (status === 404) {
    return new ApiError(
      404,
      "CATALOG_WORK_NOT_FOUND",
      "That Open Library work could not be found.",
    );
  }

  // Rate limiting becomes 503.
  if (status === 429) {
    return new ApiError(
      503,
      "CATALOG_RATE_LIMITED",
      "Open Library is rate-limiting requests. Please try again shortly.",
    );
  }

  // Everything else becomes a generic upstream failure.
  return new ApiError(
    502,
    "CATALOG_UNAVAILABLE",
    "The Open Library catalogue is temporarily unavailable.",
  );
}

// Create the default Axios client.
function createDefaultHttpClient({
  baseUrl,
  contactEmail,
  timeoutMs,
}: {
  baseUrl: string;
  contactEmail: string | undefined;
  timeoutMs: number;
}): OpenLibraryHttpClient {
  // Build a polite User-Agent string.
  const userAgent = `FoxgloveLibraryChallenge/1.0${
    contactEmail ? ` (${contactEmail})` : ""
  }`;

  // Return a configured Axios instance.
  return axios.create({
    baseURL: baseUrl,
    timeout: timeoutMs,
    headers: {
      "User-Agent": userAgent,
      Accept: "application/json",
    },
  });
}

// Race a promise against a timer.
function withDeadline<T>(
  promise: Promise<T>,
  timeoutMs: number,
  controller: AbortController,
): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    // Start the timer.
    const timer = setTimeout(() => {
      // Abort the request.
      controller.abort();

      // Reject with a timeout error.
      reject(timeoutError());
    }, timeoutMs);

    // If the request finishes first...
    promise.then(
      (value) => {
        // Clear the timer.
        clearTimeout(timer);

        // Resolve with the value.
        resolve(value);
      },
      (error) => {
        // Clear the timer.
        clearTimeout(timer);

        // Reject with the request error.
        reject(error);
      },
    );
  });
}

// Build the Open Library client.
export function createOpenLibraryClient(
  options: OpenLibraryClientOptions = {},
): OpenLibraryClient {
  // Choose the request timeout.
  const timeoutMs =
    options.timeoutMs ?? env.OPEN_LIBRARY_TIMEOUT_MS ?? DEFAULT_TIMEOUT_MS;

  // Choose the search budget.
  const searchBudgetMs =
    options.searchBudgetMs ??
    env.OPEN_LIBRARY_SEARCH_BUDGET_MS ??
    DEFAULT_SEARCH_BUDGET_MS;

  // Choose the work budget.
  const workBudgetMs =
    options.workBudgetMs ??
    env.OPEN_LIBRARY_WORK_BUDGET_MS ??
    DEFAULT_WORK_BUDGET_MS;

  // Choose the edition budget.
  const editionBudgetMs =
    options.editionBudgetMs ?? DEFAULT_EDITION_BUDGET_MS;

  // Choose the author budget.
  const authorBudgetMs =
    options.authorBudgetMs ??
    env.OPEN_LIBRARY_AUTHOR_BUDGET_MS ??
    DEFAULT_AUTHOR_BUDGET_MS;

  // Choose the retry count.
  const maxRetries =
    options.maxRetries ??
    env.OPEN_LIBRARY_MAX_RETRIES ??
    DEFAULT_MAX_RETRIES;

  // Choose the base retry delay.
  const retryBaseDelayMs =
    options.retryBaseDelayMs ??
    env.OPEN_LIBRARY_RETRY_BASE_MS ??
    DEFAULT_RETRY_BASE_MS;

  // Choose the clock.
  const now = options.now ?? (() => Date.now());

  // Choose the random source.
  const random = options.random ?? Math.random;

  // Choose the sleep function.
  const sleep =
    options.sleep ??
    ((delayMs: number) =>
      new Promise<void>((resolve) => setTimeout(resolve, delayMs)));

  // Use the provided HTTP client, or create the default one.
  const httpClient =
    options.httpClient ??
    createDefaultHttpClient({
      baseUrl: options.baseUrl ?? env.OPEN_LIBRARY_BASE_URL,
      contactEmail:
        options.contactEmail ?? env.OPEN_LIBRARY_CONTACT_EMAIL,
      timeoutMs,
    });

  // Calculate the delay before a retry.
  function retryDelay(attempt: number) {
    // Double the delay each time, up to the maximum.
    const exponential = Math.min(
      retryBaseDelayMs * 2 ** attempt,
      MAX_RETRY_DELAY_MS,
    );

    // Add jitter so clients do not retry in sync.
    return Math.round(exponential * (0.5 + random() * 0.5));
  }

  // Make a request with a total budget and retries.
  async function request<T>(
    path: string,
    config: AxiosRequestConfig,
    budgetMs: number,
  ): Promise<{ data: T }> {
    // Remember when the whole operation started.
    const startedAt = now();

    // Start at attempt zero.
    let attempt = 0;

    // Keep trying until success or failure.
    for (;;) {
      // Calculate how much budget remains.
      const remaining = budgetMs - (now() - startedAt);

      // If the budget is gone, stop.
      if (remaining <= 0) throw timeoutError();

      // Create a controller for aborting this attempt.
      const controller = new AbortController();

      // Choose the smallest of the timeout, remaining budget, and max attempt.
      const requestTimeout = Math.max(
        1,
        Math.min(timeoutMs, remaining, MAX_ATTEMPT_TIMEOUT_MS),
      );

      try {
        // Make the request and race it against the deadline.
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
        // Convert the error into an API error.
        const mapped = mapHttpError(error);

        // Stop if it is not retryable or retries are exhausted.
        if (!isRetryable(error) || attempt >= maxRetries) {
          throw mapped;
        }

        // Respect Retry-After, or use exponential backoff.
        const retryAfter = retryAfterMs(error, now());
        const delay = retryAfter ?? retryDelay(attempt);

        // Stop if waiting would exceed the total budget.
        if (now() - startedAt + delay >= budgetMs) {
          throw mapped;
        }

        // Count the attempt and wait.
        attempt += 1;
        await sleep(delay);
      } finally {
        // Always release the abort controller.
        controller.abort();
      }
    }
  }

  // Return the public client methods.
  return {
    // Search Open Library.
    async search({ query, page, pageSize }) {
      // Make the search request.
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

      // Validate the overall response.
      const parsed = openLibrarySearchResponseSchema.safeParse(
        response.data,
      );
      if (!parsed.success) return invalidResponse();

      // Collect the valid documents.
      const docs: OpenLibrarySearchDoc[] = [];

      // Validate each document separately.
      for (const rawDoc of parsed.data.docs) {
        const doc = openLibrarySearchDocSchema.safeParse(rawDoc);
        if (doc.success) docs.push(doc.data);
      }

      // Return the normalized search result.
      return {
        numFound: parsed.data.numFound,
        start: parsed.data.start ?? 0,
        docs,
      };
    },

    // Fetch one work.
    async getWork(workId) {
      // Make the work request.
      const response = await request<unknown>(
        `/works/${encodeURIComponent(workId)}.json`,
        {},
        workBudgetMs,
      );

      // Validate the response.
      const parsed = openLibraryWorkSchema.safeParse(response.data);

      // Require a valid response with a title.
      if (!parsed.success || !parsed.data.title?.trim()) {
        return invalidResponse();
      }

      // Return the work.
      return parsed.data;
    },

    // Fetch the editions of a work.
    async getEditions(workId) {
      // Ask for up to 50 editions.
      const response = await request<unknown>(
        `/works/${encodeURIComponent(workId)}/editions.json`,
        { params: { limit: 50, offset: 0 } },
        editionBudgetMs,
      );

      // Validate the response.
      const parsed = openLibraryEditionsResponseSchema.safeParse(
        response.data,
      );
      if (!parsed.success) return invalidResponse();

      // Collect valid editions.
      const editions: OpenLibraryEdition[] = [];

      // Validate each entry separately.
      for (const entry of parsed.data.entries) {
        const edition = openLibraryEditionSchema.safeParse(entry);
        if (edition.success) editions.push(edition.data);
      }

      // Return the valid editions.
      return editions;
    },

    // Fetch an author name.
    async getAuthor(authorId) {
      try {
        // Make the author request.
        const response = await request<unknown>(
          `/authors/${encodeURIComponent(authorId)}.json`,
          {},
          authorBudgetMs,
        );

        // Validate the response.
        const parsed = openLibraryAuthorSchema.safeParse(response.data);
        if (!parsed.success) return invalidResponse();

        // Prefer the display name, then the personal name.
        const name = parsed.data.name ?? parsed.data.personal_name;

        // Return a trimmed name, or null.
        return typeof name === "string" && name.trim()
          ? name.trim()
          : null;
      } catch (error) {
        // A missing author is not an error for the caller.
        if (getErrorStatus(error) === 404) return null;

        // Other errors are mapped and rethrown.
        throw mapHttpError(error);
      }
    },
  };
}
