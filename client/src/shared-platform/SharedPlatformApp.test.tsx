import type { MeProfile } from "@foxglove/shared";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { AxiosInstance } from "axios";

import { SharedPlatformApp } from "@/shared-platform/SharedPlatformApp";
import {
  SharedApiError,
  type AuthSessionData,
  type SharedAuthClient,
} from "@/shared-platform/api/shared-api-client";

const PROFILE = {
  id: "usr_test",
  email: "reader@example.com",
  displayName: "Test Reader",
  emailVerified: false,
  role: "member",
  status: "active",
  createdAt: "2026-11-26T00:00:00.000Z",
  updatedAt: "2026-11-26T00:00:00.000Z",
  lastSeenAt: "2026-11-26T00:00:00.000Z",
} satisfies MeProfile;

const SESSION: AuthSessionData = {
  accessToken: "access-token",
  expiresAt: "2026-11-26T00:15:00.000Z",
  user: PROFILE,
};

function fakeClient(
  overrides: Partial<SharedAuthClient> = {},
): SharedAuthClient {
  return {
    client: {} as AxiosInstance,
    register: vi.fn(async () => SESSION),
    login: vi.fn(async () => SESSION),
    refreshSession: vi.fn(async () => {
      throw new SharedApiError(
        "Sign in to access this resource.",
        401,
        "UNAUTHENTICATED",
      );
    }),
    logout: vi.fn(async () => undefined),
    getMe: vi.fn(async () => PROFILE),
    ...overrides,
  };
}

function renderApp(client: SharedAuthClient, path = "/") {
  window.history.replaceState({}, "", path);

  return render(
    <SharedPlatformApp
      config={{ enabled: true, apiBaseUrl: "/api/v1" }}
      authClient={client}
    />,
  );
}

beforeEach(() => {
  window.history.replaceState({}, "", "/");
});

describe("SharedPlatformApp manual authentication", () => {
  it("shows the authentication loading state", async () => {
    const client = fakeClient({
      refreshSession: vi.fn(
        () => new Promise<AuthSessionData>(() => undefined),
      ),
    });

    renderApp(client);

    expect(
      screen.getByRole("heading", {
        name: "Opening the shared library.",
      }),
    ).toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent(/One moment/);
  });

  it("shows the signed-out landing page", async () => {
    renderApp(fakeClient());

    expect(
      await screen.findByRole("heading", {
        name: /One shelf\. Many readers\./,
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: /Create a free account/ }),
    ).toHaveAttribute("href", "/sign-up");
    expect(screen.getByRole("link", { name: "Sign in" })).toHaveAttribute(
      "href",
      "/sign-in",
    );
  });

  it("renders the sign-in form", async () => {
    renderApp(fakeClient(), "/sign-in");

    expect(
      await screen.findByRole("heading", {
        name: "Welcome back to Foxglove.",
      }),
    ).toBeInTheDocument();
    expect(screen.getByLabelText("Email address")).toBeInTheDocument();
    expect(screen.getByLabelText("Password")).toBeInTheDocument();
  });

  it("renders the sign-up form and validates empty fields", async () => {
    const user = userEvent.setup();
    renderApp(fakeClient(), "/sign-up");

    expect(
      await screen.findByRole("heading", {
        name: "Join the reading room.",
      }),
    ).toBeInTheDocument();

    await user.click(
      screen.getByRole("button", { name: "Create a free account" }),
    );

    expect(
      await screen.findByText("Display name must be at least 2 characters."),
    ).toBeInTheDocument();
    expect(
      screen.getByText("Enter a valid email address."),
    ).toBeInTheDocument();
    expect(
      screen.getByText("Password must be at least 12 characters."),
    ).toBeInTheDocument();
  });

  it("toggles password visibility", async () => {
    const user = userEvent.setup();
    renderApp(fakeClient(), "/sign-up");

    const password = await screen.findByLabelText("Password");
    expect(password).toHaveAttribute("type", "password");

    await user.click(
      screen.getAllByRole("button", { name: "Show password" })[0],
    );

    expect(password).toHaveAttribute("type", "text");
    expect(
      screen.getAllByRole("button", { name: "Hide password" })[0],
    ).toBeInTheDocument();
  });

  it("signs in and renders the authenticated profile", async () => {
    const user = userEvent.setup();
    const login = vi.fn(async () => SESSION);
    const client = fakeClient({ login });

    renderApp(client, "/sign-in");

    await user.type(
      await screen.findByLabelText("Email address"),
      "reader@example.com",
    );
    await user.type(screen.getByLabelText("Password"), "correct horse battery");
    await user.click(screen.getByRole("button", { name: "Sign in" }));

    expect(
      await screen.findByRole("heading", {
        name: /Welcome back, Test Reader\./,
      }),
    ).toBeInTheDocument();
    expect(login).toHaveBeenCalledWith({
      email: "reader@example.com",
      password: "correct horse battery",
    });
    expect(screen.getByText("reader@example.com")).toBeInTheDocument();
    expect(screen.getByText("member")).toBeInTheDocument();

    const navigation = screen.getByRole("navigation", { name: "Account" });
    expect(
      within(navigation).getByRole("button", {
        name: "Account menu for Test Reader",
      }),
    ).toBeInTheDocument();
    expect(
      within(navigation).queryByRole("link", { name: "Sign In" }),
    ).not.toBeInTheDocument();
  });

  it("registers a member and renders the authenticated profile", async () => {
    const user = userEvent.setup();
    const register = vi.fn(async () => SESSION);
    const client = fakeClient({ register });

    renderApp(client, "/sign-up");

    await user.type(
      await screen.findByLabelText("Display name"),
      "Test Reader",
    );
    await user.type(
      screen.getByLabelText("Email address"),
      "reader@example.com",
    );
    await user.type(
      screen.getByLabelText("Password"),
      "correct horse battery",
    );
    await user.type(
      screen.getByLabelText("Confirm password"),
      "correct horse battery",
    );
    await user.click(
      screen.getByRole("button", { name: "Create a free account" }),
    );

    expect(
      await screen.findByRole("heading", {
        name: /Welcome back, Test Reader\./,
      }),
    ).toBeInTheDocument();
    expect(register).toHaveBeenCalledWith({
      email: "reader@example.com",
      displayName: "Test Reader",
      password: "correct horse battery",
    });
  });

  it("restores a session from the refresh cookie", async () => {
    const client = fakeClient({
      refreshSession: vi.fn(async () => SESSION),
    });

    renderApp(client);

    expect(
      await screen.findByRole("heading", {
        name: /Welcome back, Test Reader\./,
      }),
    ).toBeInTheDocument();
    expect(screen.getByText("Verification pending")).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Sign out" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Account" })).toHaveAttribute(
      "href",
      "/account",
    );
  });

  it("renders the account page for an authenticated member", async () => {
    const client = fakeClient({
      refreshSession: vi.fn(async () => SESSION),
    });

    renderApp(client, "/account");

    expect(
      await screen.findByRole("heading", { name: "Your library card." }),
    ).toBeInTheDocument();
    expect(screen.getByText("reader@example.com")).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: /Back to the reading room/ }),
    ).toHaveAttribute("href", "/");
  });

  it("redirects anonymous account visits to sign-in", async () => {
    const client = fakeClient();

    renderApp(client, "/account");

    expect(
      await screen.findByRole("heading", {
        name: "Welcome back to Foxglove.",
      }),
    ).toBeInTheDocument();
    await waitFor(() => {
      expect(window.location.pathname).toBe("/sign-in");
    });
  });

  it("signs out and clears the local session", async () => {
    const user = userEvent.setup();
    const logout = vi.fn(async () => undefined);
    const client = fakeClient({
      refreshSession: vi.fn(async () => SESSION),
      logout,
    });

    renderApp(client);

    await user.click(
      await screen.findByRole("button", { name: "Sign out" }),
    );

    expect(logout).toHaveBeenCalledTimes(1);
    await waitFor(() => {
      expect(
        screen.getByRole("heading", {
          name: /One shelf\. Many readers\./,
        }),
      ).toBeInTheDocument();
    });
  });

  it("shows a retryable session error for a failed refresh", async () => {
    const refreshSession = vi.fn(async () => {
      throw new SharedApiError(
        "The shared library server is unreachable.",
        0,
        "NETWORK_ERROR",
      );
    });
    const client = fakeClient({ refreshSession });

    renderApp(client);

    expect(
      await screen.findByRole("heading", {
        name: "We could not check your session.",
      }),
    ).toBeInTheDocument();
    expect(screen.getByText(/server is unreachable/)).toBeInTheDocument();
  });
});

describe("shared-platform authentication navigation", () => {
  it("shows Sign In and Get Started when signed out", async () => {
    renderApp(fakeClient());

    await screen.findByRole("heading", {
      name: /One shelf\. Many readers\./,
    });

    const navigation = screen.getByRole("navigation", { name: "Account" });
    expect(
      within(navigation).getByRole("link", { name: "Sign In" }),
    ).toHaveAttribute("href", "/sign-in");
    expect(
      within(navigation).getByRole("link", { name: "Get Started" }),
    ).toHaveAttribute("href", "/sign-up");
  });

  it("navigates to sign-up from Get Started", async () => {
    const user = userEvent.setup();
    renderApp(fakeClient());

    await screen.findByRole("heading", {
      name: /One shelf\. Many readers\./,
    });

    const navigation = screen.getByRole("navigation", { name: "Account" });
    await user.click(
      within(navigation).getByRole("link", { name: "Get Started" }),
    );

    expect(
      await screen.findByRole("heading", {
        name: "Join the reading room.",
      }),
    ).toBeInTheDocument();
    expect(window.location.pathname).toBe("/sign-up");
  });

  it("shows the profile control and navigates to My Account", async () => {
    const user = userEvent.setup();
    renderApp(
      fakeClient({
        refreshSession: vi.fn(async () => SESSION),
      }),
    );

    await screen.findByRole("heading", {
      name: /Welcome back, Test Reader\./,
    });

    const navigation = screen.getByRole("navigation", { name: "Account" });
    expect(
      within(navigation).queryByRole("link", { name: "Sign In" }),
    ).not.toBeInTheDocument();
    expect(
      within(navigation).queryByRole("link", { name: "Get Started" }),
    ).not.toBeInTheDocument();
    expect(within(navigation).getByText("Test Reader")).toBeInTheDocument();

    const profileControl = within(navigation).getByRole("button", {
      name: "Account menu for Test Reader",
    });
    expect(profileControl).toHaveAttribute("aria-expanded", "false");

    await user.click(profileControl);

    const menu = screen.getByRole("menu", { name: "Account menu" });
    expect(menu).toBeInTheDocument();
    expect(within(menu).getByText("reader@example.com")).toBeInTheDocument();

    await user.click(
      within(menu).getByRole("menuitem", { name: /My Account/ }),
    );

    expect(window.location.pathname).toBe("/account");
    expect(
      await screen.findByRole("heading", { name: "Your library card." }),
    ).toBeInTheDocument();
  });

  it("signs out from the profile menu through the real logout flow", async () => {
    const user = userEvent.setup();
    const logout = vi.fn(async () => undefined);
    renderApp(
      fakeClient({
        refreshSession: vi.fn(async () => SESSION),
        logout,
      }),
    );

    await screen.findByRole("heading", {
      name: /Welcome back, Test Reader\./,
    });

    const navigation = screen.getByRole("navigation", { name: "Account" });
    await user.click(
      within(navigation).getByRole("button", {
        name: "Account menu for Test Reader",
      }),
    );
    await user.click(
      within(screen.getByRole("menu", { name: "Account menu" })).getByRole(
        "menuitem",
        { name: "Sign Out" },
      ),
    );

    expect(logout).toHaveBeenCalledTimes(1);
    await waitFor(() => {
      expect(
        screen.getByRole("heading", {
          name: /One shelf\. Many readers\./,
        }),
      ).toBeInTheDocument();
    });
    expect(
      within(screen.getByRole("navigation", { name: "Account" })).getByRole(
        "link",
        { name: "Sign In" },
      ),
    ).toBeInTheDocument();
  });

  it("keeps signed-out authentication actions in the mobile menu", async () => {
    const user = userEvent.setup();
    renderApp(fakeClient());

    await screen.findByRole("heading", {
      name: /One shelf\. Many readers\./,
    });

    await user.click(
      screen.getByRole("button", { name: "Open navigation menu" }),
    );

    const mobileNavigation = screen.getByRole("navigation", {
      name: "Mobile account",
    });
    expect(
      within(mobileNavigation).getByRole("link", { name: "Sign In" }),
    ).toHaveAttribute("href", "/sign-in");
    expect(
      within(mobileNavigation).getByRole("link", { name: "Get Started" }),
    ).toHaveAttribute("href", "/sign-up");

    await user.click(
      within(mobileNavigation).getByRole("link", { name: "Get Started" }),
    );

    expect(
      await screen.findByRole("heading", {
        name: "Join the reading room.",
      }),
    ).toBeInTheDocument();
    expect(window.location.pathname).toBe("/sign-up");
  });

  it("signs out from the mobile menu", async () => {
    const user = userEvent.setup();
    const logout = vi.fn(async () => undefined);
    renderApp(
      fakeClient({
        refreshSession: vi.fn(async () => SESSION),
        logout,
      }),
    );

    await screen.findByRole("heading", {
      name: /Welcome back, Test Reader\./,
    });

    await user.click(
      screen.getByRole("button", { name: "Open navigation menu" }),
    );

    const mobileNavigation = screen.getByRole("navigation", {
      name: "Mobile account",
    });
    expect(within(mobileNavigation).getByText("Test Reader")).toBeInTheDocument();
    expect(
      within(mobileNavigation).getByRole("link", { name: "My Account" }),
    ).toHaveAttribute("href", "/account");

    await user.click(
      within(mobileNavigation).getByRole("button", { name: "Sign Out" }),
    );

    expect(logout).toHaveBeenCalledTimes(1);
    await waitFor(() => {
      expect(
        screen.getByRole("heading", {
          name: /One shelf\. Many readers\./,
        }),
      ).toBeInTheDocument();
    });
  });
});
