import type { BookCategory } from "@foxglove/shared";

export interface BookDocument {
  _id: string;
  title: string;
  author: string;
  category: BookCategory;
  cover: string;
  coverTint: string;
  blurb: string;
  catalogWorkKey: string | null;
  publishedYear: number | null;
  publishedDate?: string | null;
  publisher?: string | null;
  isbn10?: string | null;
  isbn13?: string | null;
  editionKey?: string | null;
  language?: string | null;
  subjects?: string[];
  totalPages: number | null;
  currentPage: number;
  isRead: boolean;
  finishedOn: string | null;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
}

export const VIDEO_PROGRESS_ID = "welcome" as const;

export interface VideoProgressDocument {
  _id: typeof VIDEO_PROGRESS_ID;
  playbackTime: number;
  updatedAt: string | null;
}
