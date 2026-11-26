import type { Book } from "@/types/reading";

export function groupShelfBooks(books: readonly Book[]) {
  const seen = new Set<string>();
  const fiction: Book[] = [];
  const nonfiction: Book[] = [];

  for (const book of books) {
    if (seen.has(book.id)) continue;
    seen.add(book.id);

    if (book.category === "fiction") {
      fiction.push(book);
    } else if (book.category === "nonfiction") {
      nonfiction.push(book);
    }
  }

  return { fiction, nonfiction };
}
