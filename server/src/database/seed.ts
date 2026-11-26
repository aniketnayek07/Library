import type { BookCategory } from "@foxglove/shared";

import type { AppDatabase } from "./index.js";

interface SeedBook {
  id: string;
  title: string;
  author: string;
  category: BookCategory;
  cover: string;
  coverTint: string;
  blurb: string;
  publishedYear: number;
  totalPages: number;
  sortOrder: number;
}

/**
 * The canonical challenge shelf. Reading state is intentionally fresh.
 */
export const SEED_BOOKS: SeedBook[] = [
  {
    id: "the-hobbit",
    title: "The Hobbit",
    author: "J. R. R. Tolkien",
    category: "fiction",
    cover: "/covers/the-hobbit.svg",
    coverTint: "#e3e9dc",
    blurb:
      "Bilbo Baggins would rather stay home with his tea. Then a wizard, thirteen dwarves, and a map arrive at his door — and the quiet life gives way to mountains, riddles, and a dragon.",
    publishedYear: 1937,
    totalPages: 310,
    sortOrder: 1,
  },
  {
    id: "matilda",
    title: "Matilda",
    author: "Roald Dahl",
    category: "fiction",
    cover: "/covers/matilda.svg",
    coverTint: "#f4e4c0",
    blurb:
      "Matilda Wormwood is small, brilliant, and utterly unappreciated. With a library card, a kind teacher, and a talent for mischief, she decides to set a few things right.",
    publishedYear: 1988,
    totalPages: 240,
    sortOrder: 2,
  },
  {
    id: "the-secret-garden",
    title: "The Secret Garden",
    author: "Frances Hodgson Burnett",
    category: "fiction",
    cover: "/covers/the-secret-garden.svg",
    coverTint: "#e4e9da",
    blurb:
      "When Mary Lennox is sent to a brooding Yorkshire manor, she finds a walled garden left to the weeds — and a hidden door that leads to something like home.",
    publishedYear: 1911,
    totalPages: 331,
    sortOrder: 3,
  },
  {
    id: "the-story-of-my-life",
    title: "The Story of My Life",
    author: "Helen Keller",
    category: "nonfiction",
    cover: "/covers/the-story-of-my-life.svg",
    coverTint: "#dfe7e5",
    blurb:
      "Helen Keller's account of a childhood lived in silence and darkness, and of the teacher who opened the world to her, remains one of literature's great testaments to language and perseverance.",
    publishedYear: 1903,
    totalPages: 408,
    sortOrder: 4,
  },
  {
    id: "a-brief-history-of-time",
    title: "A Brief History of Time",
    author: "Stephen Hawking",
    category: "nonfiction",
    cover: "/covers/a-brief-history-of-time.svg",
    coverTint: "#dce4e1",
    blurb:
      "From the Big Bang to black holes, Stephen Hawking makes the largest questions in the universe feel close enough to touch — and leaves room for wonder on every page.",
    publishedYear: 1988,
    totalPages: 256,
    sortOrder: 5,
  },
  {
    id: "the-diary-of-a-young-girl",
    title: "The Diary of a Young Girl",
    author: "Anne Frank",
    category: "nonfiction",
    cover: "/covers/the-diary-of-a-young-girl.svg",
    coverTint: "#f0dcd1",
    blurb:
      "For two years in a hidden annex, Anne Frank kept a diary of ordinary days inside an extraordinary cruelty. Her voice is clear, funny, furious, and impossible to forget.",
    publishedYear: 1947,
    totalPages: 283,
    sortOrder: 6,
  },
];

export async function seedDatabase(database: AppDatabase) {
  const timestamp = new Date().toISOString();

  await database.books.bulkWrite(
    SEED_BOOKS.map((book) => ({
      updateOne: {
        filter: { _id: book.id },
        update: {
          $setOnInsert: {
            ...book,
            catalogWorkKey: null,
            currentPage: 0,
            isRead: false,
            finishedOn: null,
            createdAt: timestamp,
            updatedAt: timestamp,
          },
        },
        upsert: true,
      },
    })),
    { ordered: false },
  );
}
