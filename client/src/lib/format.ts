const COUNT_WORDS = [
  "Zero",
  "One",
  "Two",
  "Three",
  "Four",
  "Five",
  "Six",
  "Seven",
  "Eight",
  "Nine",
  "Ten",
  "Eleven",
  "Twelve",
] as const;

/**
 * Keeps the editorial “Six books” voice for normal shelf sizes while still
 * supporting any number of books from the backend.
 */
export function countWord(value: number) {
  return COUNT_WORDS[value] ?? value.toLocaleString("en-GB");
}
