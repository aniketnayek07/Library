import {
  sharedBookMetadataSchema,
  sharedBookProvenanceSchema,
} from "@foxglove/shared";
import { ObjectId, type Collection } from "mongodb";

import type {
  ContributionDocument,
  NewContributionDocument,
} from "../documents.js";
import {
  assertBookId,
  assertContributionId,
  assertPlatformUserId,
} from "../identifiers.js";

const CONTRIBUTION_PROJECTION = {
  _id: 1,
  proposedBookId: 1,
  status: 1,
  actorId: 1,
  proposedBook: 1,
  provenance: 1,
  note: 1,
  reviewedBy: 1,
  reviewedAt: 1,
  reviewNote: 1,
  publishedBookId: 1,
  createdAt: 1,
  updatedAt: 1,
} as const;

export interface ContributionsRepository {
  findById(id: string): Promise<ContributionDocument | null>;
  listByActor(
    actorId: string,
    limit?: number,
  ): Promise<ContributionDocument[]>;
  listByStatus(
    status: ContributionDocument["status"],
    limit?: number,
  ): Promise<ContributionDocument[]>;
  insertPending(
    contribution: NewContributionDocument,
  ): Promise<ContributionDocument>;
  countByStatus(status: ContributionDocument["status"]): Promise<number>;
  count(): Promise<number>;
}

function normalizeLimit(limit: number | undefined, fallback = 50): number {
  const value = limit ?? fallback;

  if (!Number.isInteger(value) || value < 1 || value > 100) {
    throw new Error("limit must be an integer between 1 and 100.");
  }

  return value;
}

export function createContributionsRepository(
  collection: Collection<ContributionDocument>,
): ContributionsRepository {
  async function findById(id: string): Promise<ContributionDocument | null> {
    const contributionId = assertContributionId(id);

    return collection.findOne(
      { _id: new ObjectId(contributionId) },
      { projection: CONTRIBUTION_PROJECTION },
    );
  }

  async function listByActor(
    actorId: string,
    limit?: number,
  ): Promise<ContributionDocument[]> {
    const actor = assertPlatformUserId(actorId);

    return collection
      .find(
        { actorId: actor },
        { projection: CONTRIBUTION_PROJECTION },
      )
      .sort({ createdAt: -1 })
      .limit(normalizeLimit(limit))
      .toArray();
  }

  async function listByStatus(
    status: ContributionDocument["status"],
    limit?: number,
  ): Promise<ContributionDocument[]> {
    return collection
      .find(
        { status },
        { projection: CONTRIBUTION_PROJECTION },
      )
      .sort({ createdAt: 1 })
      .limit(normalizeLimit(limit))
      .toArray();
  }

  async function insertPending(
    contribution: NewContributionDocument,
  ): Promise<ContributionDocument> {
    const actorId = assertPlatformUserId(contribution.actorId);
    const proposedBookId = assertBookId(contribution.proposedBookId);
    const proposedBook = sharedBookMetadataSchema.parse(
      contribution.proposedBook,
    );
    const provenance = sharedBookProvenanceSchema.parse(
      contribution.provenance,
    );

    if (contribution.status !== "pending") {
      throw new Error("New contributions must start in pending status.");
    }

    const document: ContributionDocument = {
      ...contribution,
      _id: new ObjectId(),
      actorId,
      proposedBookId,
      proposedBook,
      provenance,
    };

    await collection.insertOne(document);
    return document;
  }

  async function countByStatus(
    status: ContributionDocument["status"],
  ): Promise<number> {
    return collection.countDocuments({ status });
  }

  async function count(): Promise<number> {
    return collection.countDocuments();
  }

  return {
    findById,
    listByActor,
    listByStatus,
    insertPending,
    countByStatus,
    count,
  };
}
