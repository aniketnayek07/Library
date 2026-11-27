import {
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import type { MeProfile } from "@foxglove/shared";
import {
  ChevronDown,
  Loader2,
  LogOut,
  Menu,
  UserRound,
  X,
} from "lucide-react";

import { useAuth } from "@/shared-platform/auth/auth-context";
import { navigateTo, usePathname } from "@/shared-platform/navigation";

export function SharedLink({
  href,
  children,
  className,
  role,
  onClick,
}: {
  href: string;
  children: ReactNode;
  className?: string;
  role?: "menuitem";
  onClick?: () => void;
}) {
  return (
    <a
      href={href}
      role={role}
      className={className}
      onClick={(event) => {
        if (
          event.metaKey ||
          event.ctrlKey ||
          event.shiftKey ||
          event.altKey ||
          event.button !== 0
        ) {
          return;
        }

        event.preventDefault();
        navigateTo(href);
        onClick?.();
      }}
    >
      {children}
    </a>
  );
}

function initialsFor(displayName: string) {
  const parts = displayName.trim().split(/\s+/).filter(Boolean);

  if (parts.length === 0) return "R";

  return parts
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}

function Avatar({
  displayName,
  className,
}: {
  displayName: string;
  className?: string;
}) {
  return (
    <span
      aria-hidden="true"
      className={`grid shrink-0 place-items-center rounded-full bg-forest font-semibold text-cream ${className}`}
    >
      {initialsFor(displayName)}
    </span>
  );
}

function useSignOut() {
  const { logout } = useAuth();
  const [signingOut, setSigningOut] = useState(false);

  const signOut = async () => {
    if (signingOut) return;
    setSigningOut(true);

    try {
      await logout();
    } catch {
      // The provider clears local auth even when the network call fails.
    } finally {
      navigateTo("/", true);
      setSigningOut(false);
    }
  };

  return { signingOut, signOut };
}

function SignedOutActions({ onNavigate }: { onNavigate?: () => void }) {
  return (
    <>
      <SharedLink
        href="/sign-in"
        onClick={onNavigate}
        className="inline-flex h-10 items-center rounded-full px-3.5 text-sm font-medium text-ink-soft transition-colors hover:bg-forest/[0.05] hover:text-forest focus-visible:ring-2 focus-visible:ring-gold/60 focus-visible:outline-none"
      >
        Sign In
      </SharedLink>
      <SharedLink
        href="/sign-up"
        onClick={onNavigate}
        className="inline-flex h-10 items-center rounded-full bg-forest px-5 text-sm font-medium text-cream shadow-[0_12px_26px_-16px_rgba(22,56,44,0.75)] transition-colors hover:bg-forest-soft focus-visible:ring-2 focus-visible:ring-gold/60 focus-visible:ring-offset-2 focus-visible:ring-offset-paper focus-visible:outline-none"
      >
        Get Started
      </SharedLink>
    </>
  );
}

function ProfileMenu({
  user,
  signingOut,
  onSignOut,
}: {
  user: MeProfile;
  signingOut: boolean;
  onSignOut: () => Promise<void>;
}) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const path = usePathname();

  useEffect(() => {
    setOpen(false);
  }, [path]);

  useEffect(() => {
    if (!open) return;

    const handlePointerDown = (event: PointerEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
      }
    };

    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);

    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls="shared-account-menu"
        aria-label={`Account menu for ${user.displayName}`}
        onClick={() => setOpen((current) => !current)}
        className="inline-flex h-10 items-center gap-2 rounded-full border border-line-strong bg-surface py-1 pr-3 pl-1 text-sm font-medium text-ink transition-colors hover:border-forest/35 hover:bg-forest/[0.04] focus-visible:ring-2 focus-visible:ring-gold/60 focus-visible:outline-none"
      >
        <Avatar displayName={user.displayName} className="size-8 text-[0.65rem]" />
        <span className="hidden max-w-[9rem] truncate lg:inline">
          {user.displayName}
        </span>
        <ChevronDown
          className={`size-3.5 text-ink-soft transition-transform ${open ? "rotate-180" : ""}`}
          aria-hidden="true"
        />
      </button>

      {open ? (
        <div
          id="shared-account-menu"
          role="menu"
          aria-label="Account menu"
          className="absolute right-0 z-50 mt-2 w-60 overflow-hidden rounded-[18px] border border-line bg-surface p-1.5 shadow-card"
        >
          <div className="border-b border-line px-3 py-2.5">
            <p className="truncate font-display text-[1.05rem] leading-tight text-ink">
              {user.displayName}
            </p>
            <p className="mt-0.5 truncate text-xs text-ink-soft">{user.email}</p>
          </div>
          <SharedLink
            href="/account"
            role="menuitem"
            onClick={() => setOpen(false)}
            className="mt-1 flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium text-ink transition-colors hover:bg-forest/[0.06] hover:text-forest focus-visible:bg-forest/[0.06] focus-visible:outline-none"
          >
            <UserRound className="size-4 text-gold-ink" aria-hidden="true" />
            My Account
          </SharedLink>
          <button
            type="button"
            role="menuitem"
            disabled={signingOut}
            onClick={() => {
              setOpen(false);
              void onSignOut();
            }}
            className="mt-0.5 flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-sm font-medium text-ink transition-colors hover:bg-rust/[0.06] hover:text-rust focus-visible:bg-rust/[0.06] focus-visible:outline-none disabled:opacity-60"
          >
            {signingOut ? (
              <Loader2 className="size-4 animate-spin" aria-hidden="true" />
            ) : (
              <LogOut className="size-4 text-rust" aria-hidden="true" />
            )}
            Sign Out
          </button>
        </div>
      ) : null}
    </div>
  );
}

export function SharedNavigation() {
  const { status, user } = useAuth();
  const path = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);
  const { signingOut, signOut } = useSignOut();
  const signedIn = status === "authenticated" && user !== null;

  useEffect(() => {
    setMobileOpen(false);
  }, [path]);

  useEffect(() => {
    if (!signedIn) {
      setMobileOpen(false);
    }
  }, [signedIn]);

  if (status === "loading") {
    return (
      <span
        aria-hidden="true"
        className="hidden h-10 w-28 animate-pulse rounded-full bg-line/30 md:block"
      />
    );
  }

  return (
    <>
      <nav aria-label="Account" className="hidden items-center gap-2 md:flex">
        {signedIn ? (
          <ProfileMenu
            user={user}
            signingOut={signingOut}
            onSignOut={signOut}
          />
        ) : (
          <SignedOutActions />
        )}
      </nav>

      <button
        type="button"
        aria-label={mobileOpen ? "Close navigation menu" : "Open navigation menu"}
        aria-expanded={mobileOpen}
        aria-controls="shared-mobile-navigation"
        onClick={() => setMobileOpen((current) => !current)}
        className="grid size-10 place-items-center rounded-full border border-line-strong bg-surface text-forest transition-colors hover:border-forest/35 hover:bg-forest/[0.04] focus-visible:ring-2 focus-visible:ring-gold/60 focus-visible:outline-none md:hidden"
      >
        {mobileOpen ? (
          <X className="size-5" aria-hidden="true" />
        ) : (
          <Menu className="size-5" aria-hidden="true" />
        )}
      </button>

      {mobileOpen ? (
        <div
          id="shared-mobile-navigation"
          className="absolute inset-x-0 top-[76px] z-40 border-b border-line bg-paper shadow-card md:hidden"
        >
          <nav
            aria-label="Mobile account"
            className="container-editorial flex flex-col gap-2 py-4"
          >
            {signedIn ? (
              <>
                <div className="mb-1 flex items-center gap-3 rounded-[16px] border border-line bg-surface p-3">
                  <Avatar
                    displayName={user.displayName}
                    className="size-10 text-xs"
                  />
                  <div className="min-w-0">
                    <p className="truncate font-display text-lg leading-tight text-ink">
                      {user.displayName}
                    </p>
                    <p className="truncate text-xs text-ink-soft">
                      {user.email}
                    </p>
                  </div>
                </div>
                <SharedLink
                  href="/account"
                  onClick={() => setMobileOpen(false)}
                  className="flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-medium text-ink transition-colors hover:bg-forest/[0.06] hover:text-forest focus-visible:bg-forest/[0.06] focus-visible:outline-none"
                >
                  <UserRound
                    className="size-4 text-gold-ink"
                    aria-hidden="true"
                  />
                  My Account
                </SharedLink>
                <button
                  type="button"
                  disabled={signingOut}
                  onClick={() => {
                    setMobileOpen(false);
                    void signOut();
                  }}
                  className="flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-sm font-medium text-ink transition-colors hover:bg-rust/[0.06] hover:text-rust focus-visible:bg-rust/[0.06] focus-visible:outline-none disabled:opacity-60"
                >
                  {signingOut ? (
                    <Loader2
                      className="size-4 animate-spin"
                      aria-hidden="true"
                    />
                  ) : (
                    <LogOut className="size-4 text-rust" aria-hidden="true" />
                  )}
                  Sign Out
                </button>
              </>
            ) : (
              <div className="grid gap-2 pt-1 sm:grid-cols-2">
                <SharedLink
                  href="/sign-in"
                  onClick={() => setMobileOpen(false)}
                  className="inline-flex h-11 items-center justify-center rounded-full border border-line-strong px-5 text-sm font-medium text-forest transition-colors hover:border-forest/35 hover:bg-forest/[0.04] focus-visible:ring-2 focus-visible:ring-gold/60 focus-visible:outline-none"
                >
                  Sign In
                </SharedLink>
                <SharedLink
                  href="/sign-up"
                  onClick={() => setMobileOpen(false)}
                  className="inline-flex h-11 items-center justify-center rounded-full bg-forest px-5 text-sm font-medium text-cream shadow-[0_12px_26px_-16px_rgba(22,56,44,0.75)] transition-colors hover:bg-forest-soft focus-visible:ring-2 focus-visible:ring-gold/60 focus-visible:outline-none"
                >
                  Get Started
                </SharedLink>
              </div>
            )}
          </nav>
        </div>
      ) : null}
    </>
  );
}
