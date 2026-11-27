import axios from "axios";
import {
  addBookResponseSchema,
  apiErrorResponseSchema,
  bookResponseSchema,
  booksResponseSchema,
  catalogSearchResponseSchema,
  catalogWorkResponseSchema,
  videoProgressResponseSchema,
  type AddBookCategory,
  type ApiErrorDetail,
  type Book,
  type CatalogSearchData,
  type CatalogWork,
  type VideoProgress,
} from "@foxglove/shared";

const DEFAULT_API_TIMEOUT_MS = 10_000;

/**
 * The backend waits up to OPEN_LIBRARY_TIMEOUT_MS (currently capped at 30s)
 * before returning a structured catalogue timeout. This client timeout must be
 * longer so the browser receives that response instead of aborting first.
 */
const CATALOGUE_API_TIMEOUT_MS = 35_000;

/**
 * Shared HTTP client for the Foxglove Library API.
 *
 * The reading dashboard uses the single Axios instance below. Every response is
 * parsed with the corresponding shared Zod schema so the client and server can
 * never drift apart silently.
 */
export const apiClient = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL ?? "/api",
  headers: {
    "Content-Type": "application/json",
    Accept: "application/json",
  },
  timeout: DEFAULT_API_TIMEOUT_MS,
});

export class ApiRequestError extends Error {
  readonly code: string;
  readonly details?: ApiErrorDetail[];

  constructor(message: string, code = "REQUEST_FAILED", details?: ApiErrorDetail[]) {
    super(message);
    this.name = "ApiRequestError";
    this.code = code;
    this.details = details;
  }
}

function toApiRequestError(error: unknown): ApiRequestError {
  if (axios.isAxiosError(error)) {
    if (!error.response) {
      const isTimeout =
        error.code === "ECONNABORTED" || error.code === "ETIMEDOUT";

      if (isTimeout) {
        return new ApiRequestError(
          "The library server took too long to respond. Please try again.",
          "API_TIMEOUT",
        );
      }

      return new ApiRequestError(
        "The library server is unreachable. Check that the API server is running and try again.",
        "NETWORK_ERROR",
      );
    }

    const parsed = apiErrorResponseSchema.safeParse(error.response.data);
    if (parsed.success) {
      return new ApiRequestError(
        parsed.data.error.message,
        parsed.data.error.code,
        parsed.data.error.details,
      );
    }

    return new ApiRequestError(
      "The library could not complete that request. Please try again.",
      "REQUEST_FAILED",
    );
  }

  return new ApiRequestError(
    "The library returned an unexpected response. Please try again.",
    "UNEXPECTED_RESPONSE",
  );
}

export function getApiErrorMessage(error: unknown): string {
  if (error instanceof ApiRequestError) return error.message;
  if (error instanceof Error && error.message) return error.message;
  return "The library could not complete that request. Please try again.";
}

export async function getBooks(): Promise<Book[]> {
  try {
    const response = await apiClient.get("/books");
    return booksResponseSchema.parse(response.data).data;
  } catch (error) {
    throw toApiRequestError(error);
  }
}

export interface AddBookToShelfParams {
  workKey: string;
  category: AddBookCategory;
  isbn?: string | null;
  editionKey?: string | null;
}

export async function addBookToShelf({
  workKey,
  category,
  isbn,
  editionKey,
}: AddBookToShelfParams): Promise<Book> {
  try {
    const payload: Record<string, string> = { workKey, category };
    if (isbn) payload.isbn = isbn;
    if (editionKey) payload.editionKey = editionKey;

    const response = await apiClient.post(
      "/books",
      payload,
      { timeout: CATALOGUE_API_TIMEOUT_MS },
    );
    return addBookResponseSchema.parse(response.data).data;
  } catch (error) {
    throw toApiRequestError(error);
  }
}

export async function getBook(id: string): Promise<Book> {
  try {
    const response = await apiClient.get(`/books/${encodeURIComponent(id)}`);
    return bookResponseSchema.parse(response.data).data;
  } catch (error) {
    throw toApiRequestError(error);
  }
}

export async function updateBookStatus(
  id: string,
  isRead: boolean,
): Promise<Book> {
  try {
    const response = await apiClient.put(
      `/books/${encodeURIComponent(id)}`,
      { isRead },
    );
    return bookResponseSchema.parse(response.data).data;
  } catch (error) {
    throw toApiRequestError(error);
  }
}

export async function updateBookProgress(
  id: string,
  page: number,
): Promise<Book> {
  try {
    const response = await apiClient.put(
      `/books/${encodeURIComponent(id)}/progress`,
      { page },
    );
    return bookResponseSchema.parse(response.data).data;
  } catch (error) {
    throw toApiRequestError(error);
  }
}

export interface CatalogSearchParams {
  query: string;
  page?: number;
  limit?: number;
  signal?: AbortSignal;
}

export async function searchCatalog({
  query,
  page = 1,
  limit = 10,
  signal,
}: CatalogSearchParams): Promise<CatalogSearchData> {
  try {
    const response = await apiClient.get("/catalog/search", {
      params: { q: query, page, limit },
      signal,
      timeout: CATALOGUE_API_TIMEOUT_MS,
    });
    return catalogSearchResponseSchema.parse(response.data).data;
  } catch (error) {
    if (axios.isCancel(error)) throw error;
    throw toApiRequestError(error);
  }
}

export async function getCatalogWork(
  workKey: string,
  signal?: AbortSignal,
  isbn?: string | null,
): Promise<CatalogWork> {
  try {
    const response = await apiClient.get(
      `/catalog/book/${encodeURIComponent(workKey)}`,
      {
        params: isbn ? { isbn } : undefined,
        signal,
        timeout: CATALOGUE_API_TIMEOUT_MS,
      },
    );
    return catalogWorkResponseSchema.parse(response.data).data;
  } catch (error) {
    if (axios.isCancel(error)) throw error;
    throw toApiRequestError(error);
  }
}

export async function getVideoProgress(): Promise<VideoProgress> {
  try {
    const response = await apiClient.get("/video/progress");
    return videoProgressResponseSchema.parse(response.data).data;
  } catch (error) {
    throw toApiRequestError(error);
  }
}

export async function updateVideoProgress(
  playbackTime: number,
): Promise<VideoProgress> {
  try {
    const response = await apiClient.put("/video/progress", { playbackTime });
    return videoProgressResponseSchema.parse(response.data).data;
  } catch (error) {
    throw toApiRequestError(error);
  }
}
