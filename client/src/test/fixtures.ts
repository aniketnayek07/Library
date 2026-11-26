import type { Book as ApiBook } from "@foxglove/shared";

export function makeApiBook({
  id,
  title,
  ...overrides
}: Partial<ApiBook> & Pick<ApiBook, "id" | "title">): ApiBook {
  return {
    id,
    title,
    author: "A. Writer",
    category: "fiction",
    cover: "/covers/placeholder.svg",
    coverTint: "#e8e2d6",
    blurb: "A book on the Foxglove shelf.",
    catalogWorkKey: null,
    publishedYear: 2020,
    totalPages: 200,
    currentPage: 0,
    isRead: false,
    finishedOn: null,
    createdAt: "2026-11-24T00:00:00.000Z",
    updatedAt: "2026-11-24T00:00:00.000Z",
    ...overrides,
  };
}

export const ORIGINAL_BOOKS: ApiBook[] = [
  makeApiBook({
    id: "the-hobbit",
    title: "The Hobbit",
    author: "J. R. R. Tolkien",
    totalPages: 310,
    currentPage: 223,
    publishedYear: 1937,
  }),
  makeApiBook({
    id: "matilda",
    title: "Matilda",
    author: "Roald Dahl",
    totalPages: 240,
    currentPage: 240,
    isRead: true,
    finishedOn: "2026-10-02",
    publishedYear: 1988,
  }),
  makeApiBook({
    id: "the-secret-garden",
    title: "The Secret Garden",
    author: "Frances Hodgson Burnett",
    totalPages: 331,
    currentPage: 116,
    publishedYear: 1911,
  }),
  makeApiBook({
    id: "the-story-of-my-life",
    title: "The Story of My Life",
    author: "Helen Keller",
    category: "nonfiction",
    totalPages: 408,
    currentPage: 408,
    isRead: true,
    finishedOn: "2026-09-28",
    publishedYear: 1903,
  }),
  makeApiBook({
    id: "a-brief-history-of-time",
    title: "A Brief History of Time",
    author: "Stephen Hawking",
    category: "nonfiction",
    totalPages: 256,
    currentPage: 123,
    publishedYear: 1988,
  }),
  makeApiBook({
    id: "the-diary-of-a-young-girl",
    title: "The Diary of a Young Girl",
    author: "Anne Frank",
    category: "nonfiction",
    totalPages: 283,
    currentPage: 51,
    publishedYear: 1947,
  }),
];
