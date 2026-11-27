export interface SharedPlatformEnv {
  VITE_SHARED_PLATFORM?: string;
  VITE_SHARED_API_BASE_URL?: string;
}

export interface SharedPlatformConfig {
  enabled: boolean;
  apiBaseUrl: string;
}

export function getSharedPlatformConfig(
  env: SharedPlatformEnv = import.meta.env,
): SharedPlatformConfig {
  return {
    enabled:
      env.VITE_SHARED_PLATFORM?.trim().toLowerCase() === "true",
    apiBaseUrl:
      env.VITE_SHARED_API_BASE_URL?.trim() || "/api/v1",
  };
}

export function isSharedPlatformEnabled(
  env: SharedPlatformEnv = import.meta.env,
): boolean {
  return getSharedPlatformConfig(env).enabled;
}
