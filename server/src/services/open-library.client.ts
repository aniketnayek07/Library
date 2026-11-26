import axios, { type AxiosRequestConfig } from "axios";

import { env } from "../config/env.js";
import {
  openLibraryAuthorSchema,
  openLibrarySearchDocSchema,
  openLibrarySearchResponseSchema,
  openLibraryWorkSchema,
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
  getAuthor(authorId: string): Promise<string | null>;
}

const SEARCH_FIELDS =
  "key,title,author_name,author_key,cover_i,first_publish_year,isbn,subject";

function invalidResponse(): never {
  throw new ApiError(
    502,
    "CATALOG_INVALID_RESPONSE",
    "Open Library returned an invalid response.",
  );
}

function getErrorStatus(error: unknown): number | undefined {
  if (typeof error !== "object" || error === null) return undefined;

  const response = (error as { response?: { status?: unknown } }).response;
  return typeof response?.status === "number" ? response.status : undefined;
}

function getErrorCode(error: unknown): string | undefined {
  if (typeof error !== "object" || error === null) return undefined;

  const code = (error as { code?: unknown }).code;
  return typeof code === "string" ? code : undefined;
}

function mapHttpError(error: unknown): ApiError {
  if (error instanceof ApiError) return error;

  const code = getErrorCode(error);
  if (code === "ECONNABORTED" || code === "ETIMEDOUT") {
    return new ApiError(
      504,
      "CATALOG_TIMEOUT",
      "Open Library took too long to respond. Please try again.",
    );
  }

  const status = getErrorStatus(error);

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

function createDefaultHttpClient(): OpenLibraryHttpClient {
  const contact = env.OPEN_LIBRARY_CONTACT_EMAIL;
  const userAgent = `FoxgloveLibraryChallenge/1.0${
    contact ? ` (${contact})` : ""
  }`;

  return axios.create({
    baseURL: env.OPEN_LIBRARY_BASE_URL,
    timeout: env.OPEN_LIBRARY_TIMEOUT_MS,
    headers: {
      "User-Agent": userAgent,
      Accept: "application/json",
    },
  });
}

export function createOpenLibraryClient({
  httpClient = createDefaultHttpClient(),
}: {
  httpClient?: OpenLibraryHttpClient;
} = {}): OpenLibraryClient {
  return {
    async search({ query, page, pageSize }) {
      let response: { data: unknown };

      try {
        response = await httpClient.get("/search.json", {
          params: {
            q: query,
            offset: (page - 1) * pageSize,
            limit: pageSize,
            fields: SEARCH_FIELDS,
          },
        });
      } catch (error) {
        throw mapHttpError(error);
      }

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
      let response: { data: unknown };

      try {
        response = await httpClient.get(
          `/works/${encodeURIComponent(workId)}.json`,
        );
      } catch (error) {
        if (getErrorStatus(error) === 404) {
          throw new ApiError(
            404,
            "CATALOG_WORK_NOT_FOUND",
            "That Open Library work could not be found.",
          );
        }

        throw mapHttpError(error);
      }

      const parsed = openLibraryWorkSchema.safeParse(response.data);
      if (!parsed.success || !parsed.data.title?.trim()) {
        return invalidResponse();
      }

      return parsed.data;
    },

    async getAuthor(authorId) {
      let response: { data: unknown };

      try {
        response = await httpClient.get(
          `/authors/${encodeURIComponent(authorId)}.json`,
        );
      } catch (error) {
        if (getErrorStatus(error) === 404) return null;
        throw mapHttpError(error);
      }

      const parsed = openLibraryAuthorSchema.safeParse(response.data);
      if (!parsed.success) return invalidResponse();

      const name = parsed.data.name ?? parsed.data.personal_name;
      return typeof name === "string" && name.trim() ? name.trim() : null;
    },
  };
}
