import type {
  OpenLibrarySearchDoc,
  OpenLibraryWork,
} from "../../src/schemas/open-library.schemas.js";
import type { OpenLibrarySearchResult } from "../../src/services/open-library.client.js";

export const HARRY_POTTER_DOC: OpenLibrarySearchDoc = {
  key: "/works/OL1W",
  title: "Harry Potter and the Philosopher's Stone",
  author_name: ["J. K. Rowling"],
  author_key: ["OL1A"],
  cover_i: 12345,
  first_publish_year: 1997,
  isbn: ["9780747532699", "0747532699"],
  subject: ["Fantasy", "Magic", "Wizards"],
};

export const SECOND_BOOK_DOC: OpenLibrarySearchDoc = {
  key: "/works/OL2W",
  title: "Harry Potter and the Chamber of Secrets",
  author_name: ["J. K. Rowling"],
  author_key: ["OL1A"],
  first_publish_year: 1998,
  isbn: [],
  subject: ["Fantasy"],
};

export const MINIMAL_BOOK_DOC: OpenLibrarySearchDoc = {
  key: "/works/OL9W",
  title: "A Book Without Extras",
};

export function makeSearchResult(
  docs: OpenLibrarySearchDoc[],
  numFound = docs.length,
): OpenLibrarySearchResult {
  return {
    numFound,
    start: 0,
    docs,
  };
}

export const WORK_DETAILS: OpenLibraryWork = {
  key: "/works/OL1W",
  title: "Harry Potter and the Philosopher's Stone",
  description: {
    value:
      "A young wizard discovers his magical heritage and begins his first year at Hogwarts.",
  },
  subjects: ["Fantasy", "Magic", "Wizards", "Schools"],
  covers: [12345, 67890],
  first_publish_date: "1997-06-26",
  authors: [
    { author: { key: "/authors/OL1A" } },
    { author: { key: "/authors/OL2A" } },
  ],
};

export const SINGLE_AUTHOR_WORK: OpenLibraryWork = {
  key: "/works/OL1W",
  title: "Harry Potter and the Philosopher's Stone",
  authors: [{ author: { key: "/authors/OL1A" } }],
};

export const BARE_WORK: OpenLibraryWork = {
  key: "/works/OL9W",
  title: "A Work With Only A Title",
};

export function makeWorkWithAuthors(count: number): OpenLibraryWork {
  return {
    key: "/works/OL1W",
    title: "A Work With Many Authors",
    authors: Array.from({ length: count }, (_, index) => ({
      author: { key: `/authors/OL${index + 1}A` },
    })),
  };
}
