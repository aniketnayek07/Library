export function isSharedPlatformEnabled(
  source: NodeJS.ProcessEnv = process.env,
): boolean {
  return source.SHARED_PLATFORM?.trim().toLowerCase() === "true";
}
