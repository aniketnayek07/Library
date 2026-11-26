import type { Collection } from "mongodb";

import {
  SHARED_SETUP_MARKER_ID,
  type NewSystemMetaDocument,
  type SystemMetaDocument,
} from "../documents.js";

export interface SystemMetaRepository {
  getSetupMarker(): Promise<SystemMetaDocument | null>;
  writeSetupMarker(marker: NewSystemMetaDocument): Promise<SystemMetaDocument>;
  count(): Promise<number>;
}

export function createSystemMetaRepository(
  collection: Collection<SystemMetaDocument>,
): SystemMetaRepository {
  async function getSetupMarker(): Promise<SystemMetaDocument | null> {
    return collection.findOne({ _id: SHARED_SETUP_MARKER_ID });
  }

  async function writeSetupMarker(
    marker: NewSystemMetaDocument,
  ): Promise<SystemMetaDocument> {
    if (!Number.isInteger(marker.schemaVersion) || marker.schemaVersion < 1) {
      throw new Error("schemaVersion must be a positive integer.");
    }

    const updated = await collection.findOneAndUpdate(
      { _id: SHARED_SETUP_MARKER_ID },
      { $setOnInsert: marker },
      { upsert: true, returnDocument: "after" },
    );

    if (!updated) {
      throw new Error("Could not write the shared-platform setup marker.");
    }

    return updated;
  }

  async function count(): Promise<number> {
    return collection.countDocuments();
  }

  return {
    getSetupMarker,
    writeSetupMarker,
    count,
  };
}
