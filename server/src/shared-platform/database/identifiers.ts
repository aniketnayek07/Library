import {
  bookIdSchema,
  clerkUserIdSchema,
  contributionIdSchema,
  platformUserIdSchema,
  videoIdSchema,
} from "@foxglove/shared";

function parseWith<T>(
  schema: { safeParse(value: unknown): { success: true; data: T } | { success: false } },
  value: string,
  label: string,
): T {
  const parsed = schema.safeParse(value);

  if (!parsed.success) {
    throw new Error(`Invalid ${label}.`);
  }

  return parsed.data;
}

export function assertBookId(value: string): string {
  return parseWith(bookIdSchema, value, "book id");
}

export function assertPlatformUserId(value: string): string {
  return parseWith(platformUserIdSchema, value, "user id");
}

export function assertClerkUserId(value: string): string {
  return parseWith(clerkUserIdSchema, value, "Clerk user id");
}

export function assertVideoId(value: string): "welcome" {
  const parsed = parseWith(videoIdSchema, value, "video id");

  if (parsed !== "welcome") {
    throw new Error('Unsupported video id. Expected "welcome".');
  }

  return "welcome";
}

export function assertContributionId(value: string): string {
  return parseWith(contributionIdSchema, value, "contribution id");
}
