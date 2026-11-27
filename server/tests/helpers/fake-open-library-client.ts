import { vi } from "vitest";

import type { OpenLibraryClient } from "../../src/services/open-library.client.js";

export function createFakeOpenLibraryClient() {
  const search = vi.fn<OpenLibraryClient["search"]>();
  const getWork = vi.fn<OpenLibraryClient["getWork"]>();
  const getEditions = vi.fn<OpenLibraryClient["getEditions"]>();
  const getAuthor = vi.fn<OpenLibraryClient["getAuthor"]>();

  getEditions.mockResolvedValue([]);

  const client: OpenLibraryClient = {
    search,
    getWork,
    getEditions,
    getAuthor,
  };

  return { client, search, getWork, getEditions, getAuthor };
}
