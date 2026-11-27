import { describe, expect, it } from "vitest";

import {
  getSharedPlatformConfig,
  isSharedPlatformEnabled,
} from "@/shared-platform/config";

describe("shared-platform frontend configuration", () => {
  it("keeps legacy mode independent of auth configuration", () => {
    const config = getSharedPlatformConfig({
      VITE_SHARED_PLATFORM: "false",
    });

    expect(config).toEqual({
      enabled: false,
      apiBaseUrl: "/api/v1",
    });
    expect(isSharedPlatformEnabled({})).toBe(false);
    expect(isSharedPlatformEnabled({ VITE_SHARED_PLATFORM: "false" })).toBe(
      false,
    );
  });

  it("accepts an enabled shared build and API base URL", () => {
    const config = getSharedPlatformConfig({
      VITE_SHARED_PLATFORM: "true",
      VITE_SHARED_API_BASE_URL: "https://api.example.com/api/v1",
    });

    expect(config).toEqual({
      enabled: true,
      apiBaseUrl: "https://api.example.com/api/v1",
    });
    expect(
      isSharedPlatformEnabled({ VITE_SHARED_PLATFORM: "true" }),
    ).toBe(true);
  });
});
