export const SHARED_DATABASE_NAME = "foxglove_shared_library";
export const LEGACY_DATABASE_NAME = "foxglove_library";

const TEST_DATABASE_PATTERN =
  /^foxglove_(?:shared_)?test_[A-Za-z0-9_]+$/;

export interface SharedDatabaseTargetOptions {
  allowTestDatabase?: boolean;
}

export function isTestSharedDatabaseName(databaseName: string): boolean {
  return TEST_DATABASE_PATTERN.test(databaseName);
}

export function assertSharedDatabaseTarget(
  databaseName: string,
  { allowTestDatabase = false }: SharedDatabaseTargetOptions = {},
): string {
  const normalized = databaseName.trim();

  if (!normalized) {
    throw new Error("A shared-platform database name is required.");
  }

  if (normalized === LEGACY_DATABASE_NAME) {
    throw new Error(
      `Refusing to use the legacy database "${LEGACY_DATABASE_NAME}" for the shared platform.`,
    );
  }

  if (normalized === SHARED_DATABASE_NAME) {
    return normalized;
  }

  if (allowTestDatabase && isTestSharedDatabaseName(normalized)) {
    return normalized;
  }

  throw new Error(
    `Refusing unapproved shared-platform database "${normalized}". Expected "${SHARED_DATABASE_NAME}".`,
  );
}

export function isLocalMongoUri(uri: string): boolean {
  try {
    const parsed = new URL(uri);
    const hostname = parsed.hostname
      .replace(/^\[/u, "")
      .replace(/\]$/u, "")
      .toLowerCase();

    return (
      hostname === "localhost" ||
      hostname === "127.0.0.1" ||
      hostname === "::1"
    );
  } catch {
    return false;
  }
}
