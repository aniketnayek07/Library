// ============================================================================
// ANNOTATED: server/src/database/seed.ts
// This file defines the six starter books and inserts them safely.
// ============================================================================

// Import the shared book category type.
import type { BookCategory } from "@foxglove/shared";

// Import the AppDatabase type.
import type { AppDatabase } from "./index.js";

// Describe the shape of one starter book.
interface SeedBook {
  // Stable public ID.
  id: string;

  // Book title.
  title: string;

  // Book author.
  author: string;

  // Fiction or nonfiction.
  category: BookCategory;

  // Cover image path.
  cover: string;

  // Color used to tint the book spine.
  coverTint: string;

  // Short description.
  blurb: string;

  // Year first published.
  publishedYear: number;

  // Verified page count for this edition.
  totalPages: number;

  // Position on the shelf.
  sortOrder: number;
}

// The six starter books. Reading state is added during insertion.
export const SEED_BOOKS: SeedBook[] = [
  {
    // The public ID for this book.
    id: "the-hobbit",

    // The title shown on the shelf.
    title: "The Hobbit",

    // The author shown under the title.
    author: "J. R. R. Tolkien",

    // This book belongs to the fiction shelf.
    category: "fiction",

    // The local cover image.
    cover: "/covers/the-hobbit.svg",

    // A light green tint for the spine.
    coverTint: "#e3e9dc",

    // The description shown in the reading dialog.
    blurb:
      "Bilbo Baggins would rather stay home with his tea. Then a wizard, thirteen dwarves, and a map arrive at his door — and the quiet life gives way to mountains, riddles, and a dragon.",

    // The year the book was first published.
    publishedYear: 1937,

    // The verified page count used for progress.
    totalPages: 310,

    // This is the first book on the shelf.
    sortOrder: 1,
  },
  {
    // The public ID for this book.
    id: "matilda",

    // The title shown on the shelf.
    title: "Matilda",

    // The author shown under the title.
    author: "Roald Dahl",

    // This book belongs to the fiction shelf.
    category: "fiction",

    // The local cover image.
    cover: "/covers/matilda.svg",

    // A warm yellow tint for the spine.
    coverTint: "#f4e4c0",

    // The description shown in the reading dialog.
    blurb:
      "Matilda Wormwood is small, brilliant, and utterly unappreciated. With a library card, a kind teacher, and a talent for mischief, she decides to set a few things right.",

    // The year the book was first published.
    publishedYear: 1988,

    // The verified page count used for progress.
    totalPages: 240,

    // This is the second book on the shelf.
    sortOrder: 2,
  },
  {
    // The public ID for this book.
    id: "the-secret-garden",

    // The title shown on the shelf.
    title: "The Secret Garden",

    // The author shown under the title.
    author: "Frances Hodgson Burnett",

    // This book belongs to the fiction shelf.
    category: "fiction",

    // The local cover image.
    cover: "/covers/the-secret-garden.svg",

    // A soft green tint for the spine.
    coverTint: "#e4e9da",

    // The description shown in the reading dialog.
    blurb:
      "When Mary Lennox is sent to a brooding Yorkshire manor, she finds a walled garden left to the weeds — and a hidden door that leads to something like home.",

    // The year the book was first published.
    publishedYear: 1911,

    // The verified page count used for progress.
    totalPages: 331,

    // This is the third book on the shelf.
    sortOrder: 3,
  },
  {
    // The public ID for this book.
    id: "the-story-of-my-life",

    // The title shown on the shelf.
    title: "The Story of My Life",

    // The author shown under the title.
    author: "Helen Keller",

    // This book belongs to the nonfiction shelf.
    category: "nonfiction",

    // The local cover image.
    cover: "/covers/the-story-of-my-life.svg",

    // A cool blue-green tint for the spine.
    coverTint: "#dfe7e5",

    // The description shown in the reading dialog.
    blurb:
      "Helen Keller's account of a childhood lived in silence and darkness, and of the teacher who opened the world to her, remains one of literature's great testaments to language and perseverance.",

    // The year the book was first published.
    publishedYear: 1903,

    // The verified page count used for progress.
    totalPages: 408,

    // This is the fourth book on the shelf.
    sortOrder: 4,
  },
  {
    // The public ID for this book.
    id: "a-brief-history-of-time",

    // The title shown on the shelf.
    title: "A Brief History of Time",

    // The author shown under the title.
    author: "Stephen Hawking",

    // This book belongs to the nonfiction shelf.
    category: "nonfiction",

    // The local cover image.
    cover: "/covers/a-brief-history-of-time.svg",

    // A cool gray-green tint for the spine.
    coverTint: "#dce4e1",

    // The description shown in the reading dialog.
    blurb:
      "From the Big Bang to black holes, Stephen Hawking makes the largest questions in the universe feel close enough to touch — and leaves room for wonder on every page.",

    // The year the book was first published.
    publishedYear: 1988,

    // The verified page count used for progress.
    totalPages: 256,

    // This is the fifth book on the shelf.
    sortOrder: 5,
  },
  {
    // The public ID for this book.
    id: "the-diary-of-a-young-girl",

    // The title shown on the shelf.
    title: "The Diary of a Young Girl",

    // The author shown under the title.
    author: "Anne Frank",

    // This book belongs to the nonfiction shelf.
    category: "nonfiction",

    // The local cover image.
    cover: "/covers/the-diary-of-a-young-girl.svg",

    // A warm rose tint for the spine.
    coverTint: "#f0dcd1",

    // The description shown in the reading dialog.
    blurb:
      "For two years in a hidden annex, Anne Frank kept a diary of ordinary days inside an extraordinary cruelty. Her voice is clear, funny, furious, and impossible to forget.",

    // The year the book was first published.
    publishedYear: 1947,

    // The verified page count used for progress.
    totalPages: 283,

    // This is the sixth book on the shelf.
    sortOrder: 6,
  },
];

// Insert the starter books without overwriting existing progress.
export async function seedDatabase(database: AppDatabase) {
  // Use one timestamp for every book inserted in this run.
  const timestamp = new Date().toISOString();

  // Send all six insert-or-ignore operations in one batch.
  await database.books.bulkWrite(
    // Turn each starter book into an "updateOne" operation.
    SEED_BOOKS.map((book) => ({
      updateOne: {
        // Look for a document with this exact ID.
        filter: { _id: book.id },

        // Apply these fields only when inserting a new document.
        update: {
          $setOnInsert: {
            // Copy all the seed fields (title, author, etc.).
            ...book,

            // Seed books are not linked to Open Library.
            catalogWorkKey: null,

            // A new book starts at page 0.
            currentPage: 0,

            // A new book starts unread.
            isRead: false,

            // A new book has no finish date.
            finishedOn: null,

            // Record when the document was created.
            createdAt: timestamp,

            // Record when it was last updated.
            updatedAt: timestamp,
          },
        },

        // Insert the document if no match was found.
        upsert: true,
      },
    })),

    // Continue with other operations even if one fails.
    { ordered: false },
  );
}
