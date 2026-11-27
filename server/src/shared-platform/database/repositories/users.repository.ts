import { MongoServerError, type Collection } from "mongodb";

import type { NewUserDocument, UserDocument } from "../documents.js";
import {
  assertPlatformUserId,
  normalizeEmail,
} from "../identifiers.js";

const USER_PROJECTION = {
  _id: 1,
  email: 1,
  emailNormalized: 1,
  displayName: 1,
  passwordHash: 1,
  emailVerified: 1,
  role: 1,
  status: 1,
  createdAt: 1,
  updatedAt: 1,
  lastSeenAt: 1,
  deletedAt: 1,
} as const;

export interface UsersRepository {
  findById(userId: string): Promise<UserDocument | null>;
  findByEmailNormalized(email: string): Promise<UserDocument | null>;
  insert(user: NewUserDocument): Promise<UserDocument>;
  touchLastSeen(userId: string, at: string): Promise<UserDocument | null>;
  updateRole(
    userId: string,
    role: UserDocument["role"],
    updatedAt: string,
  ): Promise<UserDocument | null>;
  updateStatus(
    userId: string,
    status: UserDocument["status"],
    updatedAt: string,
  ): Promise<UserDocument | null>;
  count(): Promise<number>;
}

export function isDuplicateEmailError(error: unknown) {
  if (!(error instanceof MongoServerError) || error.code !== 11000) {
    return false;
  }

  // The users collection has only the normalized-email unique index. Accept
  // duplicate-key errors even when the driver omits keyPattern on a race.
  return (
    !error.keyPattern || "emailNormalized" in error.keyPattern
  );
}

export function createUsersRepository(
  collection: Collection<UserDocument>,
): UsersRepository {
  async function findById(userId: string): Promise<UserDocument | null> {
    const id = assertPlatformUserId(userId);

    return collection.findOne(
      { _id: id },
      { projection: USER_PROJECTION },
    );
  }

  async function findByEmailNormalized(
    email: string,
  ): Promise<UserDocument | null> {
    const normalized = normalizeEmail(email);

    return collection.findOne(
      { emailNormalized: normalized },
      { projection: USER_PROJECTION },
    );
  }

  async function insert(user: NewUserDocument): Promise<UserDocument> {
    assertPlatformUserId(user._id);

    if (normalizeEmail(user.email) !== user.emailNormalized) {
      throw new Error("emailNormalized does not match the normalized email.");
    }

    if (user.role !== "member") {
      throw new Error("Public registration must assign the member role.");
    }

    const document: UserDocument = { ...user };
    await collection.insertOne(document);
    return document;
  }

  async function touchLastSeen(
    userId: string,
    at: string,
  ): Promise<UserDocument | null> {
    const id = assertPlatformUserId(userId);

    return collection.findOneAndUpdate(
      { _id: id },
      { $set: { lastSeenAt: at } },
      { returnDocument: "after", projection: USER_PROJECTION },
    );
  }

  async function updateRole(
    userId: string,
    role: UserDocument["role"],
    updatedAt: string,
  ): Promise<UserDocument | null> {
    const id = assertPlatformUserId(userId);

    if (role !== "member" && role !== "moderator" && role !== "admin") {
      throw new Error("Invalid user role.");
    }

    return collection.findOneAndUpdate(
      { _id: id },
      { $set: { role, updatedAt } },
      { returnDocument: "after", projection: USER_PROJECTION },
    );
  }

  async function updateStatus(
    userId: string,
    status: UserDocument["status"],
    updatedAt: string,
  ): Promise<UserDocument | null> {
    const id = assertPlatformUserId(userId);

    if (
      status !== "active" &&
      status !== "suspended" &&
      status !== "deleted"
    ) {
      throw new Error("Invalid user status.");
    }

    return collection.findOneAndUpdate(
      { _id: id },
      {
        $set: {
          status,
          updatedAt,
          deletedAt: status === "deleted" ? updatedAt : null,
        },
      },
      { returnDocument: "after", projection: USER_PROJECTION },
    );
  }

  async function count(): Promise<number> {
    return collection.countDocuments();
  }

  return {
    findById,
    findByEmailNormalized,
    insert,
    touchLastSeen,
    updateRole,
    updateStatus,
    count,
  };
}
