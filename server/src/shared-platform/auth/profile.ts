import type { MeProfile } from "@foxglove/shared";

import type { UserDocument } from "../database/documents.js";
import { ApiError } from "../../utils/api-error.js";

export function toMeProfile(user: UserDocument): MeProfile {
  return {
    id: user._id,
    email: user.email,
    displayName: user.displayName,
    emailVerified: user.emailVerified,
    role: user.role,
    status: user.status,
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
    lastSeenAt: user.lastSeenAt,
  };
}

export function requireActiveAccount(user: UserDocument | null) {
  if (!user) {
    throw new ApiError(
      401,
      "UNAUTHENTICATED",
      "Sign in to access this resource.",
    );
  }

  if (user.status !== "active") {
    throw new ApiError(
      403,
      "ACCOUNT_UNAVAILABLE",
      "This library account is not available.",
    );
  }

  return user;
}
