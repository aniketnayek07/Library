import { useCallback, useEffect, useRef, useState } from "react";
import type { CatalogBook } from "@foxglove/shared";

import type { CatalogCategory } from "@/components/explore/CatalogFilters";
import { getApiErrorMessage, searchCatalog } from "@/lib/api";
import {
  catalogSearchCacheKey,
  getCachedCatalogSearch,
  getLastCatalogSearchState,
  setCachedCatalogSearch,
  setLastCatalogSearchState,
} from "@/lib/catalog-search-cache";

const PAGE_SIZE = 10;
const DEBOUNCE_MS = 350;
const DEFAULT_CATALOG_QUERY = "classic literature";

type CatalogStatus = "loading" | "success" | "error";

function buildCatalogQuery(query: string, category: CatalogCategory) {
  const trimmedQuery = query.trim();

  if (category === "fiction") {
    return trimmedQuery ? `subject:fiction ${trimmedQuery}` : "subject:fiction";
  }

  if (category === "nonfiction") {
    return trimmedQuery
      ? `subject:nonfiction ${trimmedQuery}`
      : "subject:nonfiction";
  }

  return trimmedQuery || DEFAULT_CATALOG_QUERY;
}

function mergeUniqueBooks(previous: CatalogBook[], next: CatalogBook[]) {
  const merged = [...previous];
  const seen = new Set(previous.map((book) => book.workKey));

  for (const book of next) {
    if (seen.has(book.workKey)) continue;

    seen.add(book.workKey);
    merged.push(book);
  }

  return merged;
}

export function useCatalogSearch() {
  const [initialState] = useState(() => getLastCatalogSearchState());
  const [inputQuery, setInputQuery] = useState(
    initialState?.inputQuery ?? "",
  );
  const [activeQuery, setActiveQuery] = useState(
    initialState?.activeQuery ?? "",
  );
  const [category, setCategory] = useState<CatalogCategory>(
    initialState?.category ?? "all",
  );
  const [page, setPage] = useState(1);
  const [retryToken, setRetryToken] = useState(0);
  const forceRefreshRef = useRef(false);

  const [books, setBooks] = useState<CatalogBook[]>([]);
  const [totalResults, setTotalResults] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const [status, setStatus] = useState<CatalogStatus>("loading");
  const [error, setError] = useState<string | null>(null);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [loadMoreError, setLoadMoreError] = useState<string | null>(null);

  const requestSequenceRef = useRef(0);
  const abortControllerRef = useRef<AbortController | null>(null);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setActiveQuery(inputQuery.trim());
      setPage(1);
    }, DEBOUNCE_MS);

    return () => window.clearTimeout(timer);
  }, [inputQuery]);

  useEffect(() => {
    abortControllerRef.current?.abort();

    const sequence = requestSequenceRef.current + 1;
    requestSequenceRef.current = sequence;
    const append = page > 1;
    const query = buildCatalogQuery(activeQuery, category);
    const cacheKey = catalogSearchCacheKey({
      query,
      page,
      limit: PAGE_SIZE,
    });
    const bypassCache = forceRefreshRef.current;
    forceRefreshRef.current = false;

    if (!append && !bypassCache) {
      const cached = getCachedCatalogSearch(cacheKey);

      if (cached) {
        setBooks(cached.results);
        setTotalResults(cached.totalResults);
        setTotalPages(cached.totalPages);
        setStatus("success");
        setError(null);
        setLoadMoreError(null);
        setIsLoadingMore(false);
        return;
      }
    }

    const controller = new AbortController();
    abortControllerRef.current = controller;

    if (append) {
      setIsLoadingMore(true);
      setLoadMoreError(null);
    } else {
      setStatus("loading");
      setError(null);
      setLoadMoreError(null);
      setIsLoadingMore(false);
    }

    void (async () => {
      try {
        const data = await searchCatalog({
          query,
          page,
          limit: PAGE_SIZE,
          signal: controller.signal,
        });

        if (sequence !== requestSequenceRef.current) return;

        setCachedCatalogSearch(cacheKey, data);
        setBooks((previous) =>
          append
            ? mergeUniqueBooks(previous, data.results)
            : data.results,
        );
        setTotalResults(data.totalResults);
        setTotalPages(data.totalPages);
        setStatus("success");
        setError(null);
        setLoadMoreError(null);
      } catch (cause) {
        if (
          controller.signal.aborted ||
          sequence !== requestSequenceRef.current
        ) {
          return;
        }

        const message = getApiErrorMessage(cause);

        if (append) {
          setLoadMoreError(message);
        } else {
          setStatus("error");
          setError(message);
        }
      } finally {
        if (sequence === requestSequenceRef.current) {
          setIsLoadingMore(false);
        }
      }
    })();

    return () => controller.abort();
  }, [activeQuery, category, page, retryToken]);

  useEffect(() => {
    setLastCatalogSearchState({ inputQuery, activeQuery, category });
  }, [activeQuery, category, inputQuery]);

  const submit = useCallback(() => {
    forceRefreshRef.current = true;
    setActiveQuery(inputQuery.trim());
    setPage(1);
    setRetryToken((current) => current + 1);
  }, [inputQuery]);

  const clear = useCallback(() => {
    forceRefreshRef.current = true;
    setInputQuery("");
    setActiveQuery("");
    setCategory("all");
    setPage(1);
    setRetryToken((current) => current + 1);
  }, []);

  const changeCategory = useCallback(
    (nextCategory: CatalogCategory) => {
      if (nextCategory === category) return;

      setCategory(nextCategory);
      setPage(1);
    },
    [category],
  );

  const retry = useCallback(() => {
    forceRefreshRef.current = true;
    setRetryToken((current) => current + 1);
  }, []);

  const loadMore = useCallback(() => {
    if (
      status !== "success" ||
      isLoadingMore ||
      totalPages === 0 ||
      page >= totalPages
    ) {
      return;
    }

    setPage((current) => current + 1);
  }, [isLoadingMore, page, status, totalPages]);

  return {
    inputQuery,
    setInputQuery,
    activeQuery,
    category,
    page,
    books,
    totalResults,
    totalPages,
    status,
    error,
    isLoadingMore,
    loadMoreError,
    hasMore: totalPages > 0 && page < totalPages,
    submit,
    clear,
    changeCategory,
    retry,
    loadMore,
  };
}
