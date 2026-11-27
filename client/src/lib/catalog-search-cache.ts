import type { CatalogSearchData } from "@foxglove/shared";

export type CatalogSearchCategory = "all" | "fiction" | "nonfiction";

export interface CatalogSearchState {
  inputQuery: string;
  activeQuery: string;
  category: CatalogSearchCategory;
}

interface CacheEntry {
  data: CatalogSearchData;
  expiresAt: number;
}

const CACHE_TTL_MS = 15 * 60 * 1_000;
const MAX_ENTRIES = 20;
const CACHE_PREFIX = "foxglove.catalog.search.";
const STATE_KEY = "foxglove.catalog.state";
const cache = new Map<string, CacheEntry>();
let lastState: CatalogSearchState | null = null;

function getStorage() {
  try {
    return typeof window !== "undefined" ? window.sessionStorage : null;
  } catch {
    return null;
  }
}

function storageKey(key: string) {
  return `${CACHE_PREFIX}${key}`;
}

function readStoredEntry(key: string): CacheEntry | null {
  const storage = getStorage();
  if (!storage) return null;

  try {
    const raw = storage.getItem(storageKey(key));
    if (!raw) return null;

    const parsed = JSON.parse(raw) as CacheEntry;
    if (
      typeof parsed?.expiresAt !== "number" ||
      !parsed.data ||
      parsed.expiresAt <= Date.now()
    ) {
      storage.removeItem(storageKey(key));
      return null;
    }

    return parsed;
  } catch {
    return null;
  }
}

export function catalogSearchCacheKey({
  query,
  page,
  limit,
}: {
  query: string;
  page: number;
  limit: number;
}) {
  return `${query.trim().toLowerCase()}|${page}|${limit}`;
}

export function getCachedCatalogSearch(
  key: string,
  now = Date.now(),
): CatalogSearchData | null {
  const entry = cache.get(key) ?? readStoredEntry(key);
  if (!entry) return null;

  if (entry.expiresAt <= now) {
    cache.delete(key);
    getStorage()?.removeItem(storageKey(key));
    return null;
  }

  cache.set(key, entry);
  return entry.data;
}

export function setCachedCatalogSearch(
  key: string,
  data: CatalogSearchData,
  now = Date.now(),
) {
  const entry = {
    data,
    expiresAt: now + CACHE_TTL_MS,
  };

  if (cache.size >= MAX_ENTRIES) {
    const oldestKey = cache.keys().next().value;
    if (oldestKey !== undefined) {
      cache.delete(oldestKey);
      getStorage()?.removeItem(storageKey(oldestKey));
    }
  }

  cache.set(key, entry);

  try {
    getStorage()?.setItem(storageKey(key), JSON.stringify(entry));
  } catch {
    // Storage can be unavailable or full; the in-memory cache still works.
  }
}

export function getLastCatalogSearchState(): CatalogSearchState | null {
  if (lastState) return { ...lastState };

  try {
    const raw = getStorage()?.getItem(STATE_KEY);
    if (!raw) return null;

    const parsed = JSON.parse(raw) as CatalogSearchState;
    if (
      typeof parsed?.inputQuery !== "string" ||
      typeof parsed?.activeQuery !== "string" ||
      !["all", "fiction", "nonfiction"].includes(parsed.category)
    ) {
      return null;
    }

    return { ...parsed };
  } catch {
    return null;
  }
}

export function setLastCatalogSearchState(state: CatalogSearchState) {
  lastState = { ...state };

  try {
    getStorage()?.setItem(STATE_KEY, JSON.stringify(lastState));
  } catch {
    // Storage can be unavailable; the in-memory state still works.
  }
}

export function clearCatalogSearchCache() {
  cache.clear();
  lastState = null;

  const storage = getStorage();
  if (!storage) return;

  try {
    const keys: string[] = [];
    for (let index = 0; index < storage.length; index += 1) {
      const key = storage.key(index);
      if (key?.startsWith(CACHE_PREFIX) || key === STATE_KEY) keys.push(key);
    }

    for (const key of keys) storage.removeItem(key);
  } catch {
    // Ignore storage cleanup failures.
  }
}
