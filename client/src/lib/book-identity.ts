import type { CatalogBook } from "@foxglove/shared";

import type { Book } from "@/types/reading";

function normalizeText(value: string) {
  return value
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim()
    .replace(/\s+/g, " ");
}

function normalizeIsbn(value: string | null | undefined) {
  const digits = value?.replace(/[^0-9Xx]/g, "").toUpperCase();
  return digits && (digits.length === 10 || digits.length === 13)
    ? digits
    : null;
}

function isbn10To13(isbn10: string | null) {
  if (!isbn10 || isbn10.length !== 10) return null;

  const body = `978${isbn10.slice(0, 9)}`;
  let sum = 0;

  for (let index = 0; index < body.length; index += 1) {
    sum += Number(body[index]) * (index % 2 === 0 ? 1 : 3);
  }

  return `${body}${(10 - (sum % 10)) % 10}`;
}

function catalogIsbns(book: CatalogBook) {
  const isbn = normalizeIsbn(book.isbn);
  return {
    isbn10: isbn?.length === 10 ? isbn : null,
    isbn13: isbn?.length === 13 ? isbn : null,
  };
}

function authorsMatch(book: CatalogBook, shelfBook: Book) {
  const shelfAuthor = normalizeText(shelfBook.author);
  if (!shelfAuthor) return false;

  return book.authors.some((author) => {
    const normalized = normalizeText(author);
    return (
      normalized.length > 0 &&
      (normalized === shelfAuthor || shelfAuthor.includes(normalized))
    );
  });
}

/**
 * Identity matching follows the catalogue priority: ISBN-13, ISBN-10, work
 * key, edition key, then normalized title and author.
 */
export function isCatalogBookOnShelf(
  catalogBook: CatalogBook,
  shelfBooks: readonly Book[],
) {
  const { isbn10, isbn13 } = catalogIsbns(catalogBook);
  const workKey = catalogBook.workKey.toLowerCase();
  const title = normalizeText(catalogBook.title);

  return shelfBooks.some((shelfBook) => {
    const shelfIsbn10 = normalizeIsbn(shelfBook.isbn10);
    const shelfIsbn13 =
      normalizeIsbn(shelfBook.isbn13) ?? isbn10To13(shelfIsbn10);

    if (isbn13 && shelfIsbn13 === isbn13) return true;
    if (isbn10 && shelfIsbn10 === isbn10) return true;

    if (shelfBook.catalogWorkKey?.toLowerCase() === workKey) return true;

    if (
      shelfBook.editionKey &&
      catalogBook.editionKey &&
      shelfBook.editionKey.toLowerCase() ===
        catalogBook.editionKey.toLowerCase()
    ) {
      return true;
    }

    return (
      normalizeText(shelfBook.title) === title && authorsMatch(catalogBook, shelfBook)
    );
  });
}

export function filterCatalogBooksAgainstShelf(
  catalogBooks: readonly CatalogBook[],
  shelfBooks: readonly Book[],
) {
  if (shelfBooks.length === 0) return [...catalogBooks];

  return catalogBooks.filter(
    (book) => !isCatalogBookOnShelf(book, shelfBooks),
  );
}
