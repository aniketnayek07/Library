import type { Collection } from "mongodb";

import type { NewUserDocument, UserDocument } from "../documents.js";
import { assertClerkUserId, assertPlatformUserId } from "../identifiers.js";

const USER_PROJECTION = {
  _id: 1,
  clerkUserId: 1,
  email: 1,
  emailNormalized: 1,
  displayName: 1,
  avatarUrl: 1,
  role: 1,
  status: 1,
  createdAt: 1,
  updatedAt: 1,
  lastSeenAt: 1,
  deletedAt: 1,
} as const;

export interface UsersRepository {
  findById(userId: string): Promise<UserDocument | null>;
  findByClerkUserId(clerkUserId: string): Promise<UserDocument | null>;
  insert(user: NewUserDocument): Promise<UserDocument>;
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

  async function findByClerkUserId(
    clerkUserId: string,
  ): Promise<UserDocument | null> {
    const id = assertClerkUserId(clerkUserId);

    return collection.findOne(
      { clerkUserId: id },
      { projection: USER_PROJECTION },
    );
  }

  async function insert(user: NewUserDocument): Promise<UserDocument> {
    assertPlatformUserId(user._id);
    assertClerkUserId(user.clerkUserId);

    const document: UserDocument = { ...user };
    await collection.insertOne(document);
    return document;
  }

  async function updateRole(
    userId: string,
    role: UserDocument["role"],
    updatedAt: string,
  ): Promise<UserDocument | null> {
    const id = assertPlatformUserId(userId);

    if (role !== "member" && role !== "admin") {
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
    findByClerkUserId,
    insert,
    updateRole,
    updateStatus,
    count,
  };
}
