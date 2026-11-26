import { vi } from "vitest";

import type { OpenLibraryClient } from "../../src/services/open-library.client.js";

export function createFakeOpenLibraryClient() {
  const search = vi.fn<OpenLibraryClient["search"]>();
  const getWork = vi.fn<OpenLibraryClient["getWork"]>();
  const getAuthor = vi.fn<OpenLibraryClient["getAuthor"]>();

  const client: OpenLibraryClient = {
    search,
    getWork,
    getAuthor,
  };

  return { client, search, getWork, getAuthor };
}
