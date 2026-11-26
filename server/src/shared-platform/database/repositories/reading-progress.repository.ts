import type { Collection } from "mongodb";

import type {
  NewReadingProgressDocument,
  ReadingProgressDocument,
} from "../documents.js";
import { assertBookId, assertPlatformUserId } from "../identifiers.js";

const READING_PROGRESS_PROJECTION = {
  _id: 1,
  userId: 1,
  bookId: 1,
  currentPage: 1,
  isRead: 1,
  finishedOn: 1,
  startedOn: 1,
  totalPagesAtUpdate: 1,
  updatedAt: 1,
} as const;

export interface ReadingProgressRepository {
  findByUserAndBook(
    userId: string,
    bookId: string,
  ): Promise<ReadingProgressDocument | null>;
  listByUser(userId: string): Promise<ReadingProgressDocument[]>;
  upsert(
    progress: NewReadingProgressDocument,
  ): Promise<ReadingProgressDocument>;
  deleteByUserAndBook(userId: string, bookId: string): Promise<boolean>;
  count(): Promise<number>;
}

export function createReadingProgressRepository(
  collection: Collection<ReadingProgressDocument>,
): ReadingProgressRepository {
  async function findByUserAndBook(
    userId: string,
    bookId: string,
  ): Promise<ReadingProgressDocument | null> {
    const user = assertPlatformUserId(userId);
    const book = assertBookId(bookId);

    return collection.findOne(
      { userId: user, bookId: book },
      { projection: READING_PROGRESS_PROJECTION },
    );
  }

  async function listByUser(
    userId: string,
  ): Promise<ReadingProgressDocument[]> {
    const user = assertPlatformUserId(userId);

    return collection
      .find(
        { userId: user },
        { projection: READING_PROGRESS_PROJECTION },
      )
      .sort({ updatedAt: -1 })
      .toArray();
  }

  async function upsert(
    progress: NewReadingProgressDocument,
  ): Promise<ReadingProgressDocument> {
    const userId = assertPlatformUserId(progress.userId);
    const bookId = assertBookId(progress.bookId);

    if (
      !Number.isInteger(progress.currentPage) ||
      progress.currentPage < 0 ||
      progress.currentPage > progress.totalPagesAtUpdate
    ) {
      throw new Error(
        "currentPage must be a non-negative integer within totalPagesAtUpdate.",
      );
    }

    if (
      !Number.isInteger(progress.totalPagesAtUpdate) ||
      progress.totalPagesAtUpdate < 1
    ) {
      throw new Error("totalPagesAtUpdate must be a positive integer.");
    }

    const updated = await collection.findOneAndUpdate(
      { userId, bookId },
      {
        $set: {
          userId,
          bookId,
          currentPage: progress.currentPage,
          isRead: progress.isRead,
          finishedOn: progress.finishedOn,
          startedOn: progress.startedOn,
          totalPagesAtUpdate: progress.totalPagesAtUpdate,
          updatedAt: progress.updatedAt,
        },
      },
      {
        upsert: true,
        returnDocument: "after",
        projection: READING_PROGRESS_PROJECTION,
      },
    );

    if (!updated) {
      throw new Error("Could not save reading progress.");
    }

    return updated;
  }

  async function deleteByUserAndBook(
    userId: string,
    bookId: string,
  ): Promise<boolean> {
    const user = assertPlatformUserId(userId);
    const book = assertBookId(bookId);
    const result = await collection.deleteOne({
      userId: user,
      bookId: book,
    });

    return result.deletedCount === 1;
  }

  async function count(): Promise<number> {
    return collection.countDocuments();
  }

  return {
    findByUserAndBook,
    listByUser,
    upsert,
    deleteByUserAndBook,
    count,
  };
}
