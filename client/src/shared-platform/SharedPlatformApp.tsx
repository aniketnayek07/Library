import { useEffect, useState, type ReactNode } from "react";
import type { MeProfile } from "@foxglove/shared";
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Loader2,
  LogOut,
  ShieldCheck,
} from "lucide-react";

import { BrandMark } from "@/components/common/BrandMark";
import { Button } from "@/components/ui/button";
import { SignInForm, SignUpForm } from "@/shared-platform/auth/AuthForms";
import { AuthProvider } from "@/shared-platform/auth/AuthProvider";
import { useAuth } from "@/shared-platform/auth/auth-context";
import type { SharedAuthClient } from "@/shared-platform/api/shared-api-client";
import type { SharedPlatformConfig } from "@/shared-platform/config";
import { SharedLink, SharedNavigation } from "@/shared-platform/SharedNavigation";
import { navigateTo, usePathname } from "@/shared-platform/navigation";

function SharedPage({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-screen bg-paper text-ink">
      <header className="relative border-b border-line/80 bg-paper/90">
        <div className="container-editorial flex h-[76px] items-center justify-between gap-4 sm:gap-6">
          <a
            href="/"
            className="rounded-sm"
            onClick={(event) => {
              event.preventDefault();
              navigateTo("/");
            }}
          >
            <BrandMark />
          </a>
          <div className="flex items-center gap-3 sm:gap-4">
            <span className="eyebrow hidden text-ink-soft xl:inline">
              Shared library
            </span>
            <SharedNavigation />
          </div>
        </div>
      </header>
      {children}
    </div>
  );
}

function SharedAuthState({
  eyebrow,
  title,
  message,
  action,
}: {
  eyebrow: string;
  title: string;
  message: string;
  action?: ReactNode;
}) {
  return (
    <SharedPage>
      <main className="container-editorial flex min-h-[calc(100vh-76px)] items-center py-16">
        <div className="mx-auto w-full max-w-xl rounded-[28px] border border-line bg-surface p-8 shadow-card sm:p-10">
          <p className="eyebrow text-gold-ink">{eyebrow}</p>
          <h1 className="mt-4 text-[clamp(2.2rem,5vw,3.4rem)] leading-[1.02] tracking-[-0.035em] text-ink">
            {title}
          </h1>
          <p className="mt-5 max-w-lg text-sm leading-[1.75] text-ink-soft">
            {message}
          </p>
          {action ? <div className="mt-7">{action}</div> : null}
        </div>
      </main>
    </SharedPage>
  );
}

function AuthLoading() {
  return (
    <SharedAuthState
      eyebrow="Membership"
      title="Opening the shared library."
      message="Checking your reading-room membership."
      action={
        <span
          role="status"
          className="inline-flex items-center gap-2 text-sm text-ink-soft"
        >
          <Loader2 className="size-4 animate-spin text-gold-ink" />
          One moment…
        </span>
      }
    />
  );
}

function AuthSessionError({
  message,
  onRetry,
}: {
  message: string | null;
  onRetry: () => void;
}) {
  return (
    <SharedAuthState
      eyebrow="Connection"
      title="We could not check your session."
      message={
        message ??
        "The library could not be reached. Check the shared API and try again."
      }
      action={
        <Button type="button" onClick={onRetry}>
          Try again
        </Button>
      }
    />
  );
}

function AuthScreen({ mode }: { mode: "sign-in" | "sign-up" }) {
  const isSignIn = mode === "sign-in";

  return (
    <SharedPage>
      <main className="container-editorial grid min-h-[calc(100vh-76px)] items-center gap-12 py-14 lg:grid-cols-[0.9fr_1.1fr]">
        <div className="max-w-lg">
          <p className="eyebrow text-gold-ink">
            {isSignIn ? "Welcome back" : "A library card for everyone"}
          </p>
          <h1 className="mt-5 text-[clamp(2.8rem,6vw,4.8rem)] leading-[0.94] tracking-[-0.04em] text-ink">
            {isSignIn ? (
              <>
                Take your place
                <br />
                <em className="font-light text-gold-ink italic">by the shelf.</em>
              </>
            ) : (
              <>
                Every reader
                <br />
                <em className="font-light text-gold-ink italic">has a story.</em>
              </>
            )}
          </h1>
          <p className="mt-6 max-w-md text-[0.975rem] leading-[1.75] text-ink-soft">
            {isSignIn
              ? "Sign in to keep your reading progress private and your place in the shared collection."
              : "Create a free membership to read with the community and keep your own place in every book."}
          </p>
          <div className="mt-8 flex flex-wrap gap-4 text-xs text-ink-soft">
            <span className="inline-flex items-center gap-2">
              <BookOpen className="size-4 text-gold-ink" />
              A shelf of your own
            </span>
            <span className="inline-flex items-center gap-2">
              <ShieldCheck className="size-4 text-gold-ink" />
              Your progress stays yours
            </span>
          </div>
        </div>

        <div className="mx-auto w-full max-w-[470px] rounded-[28px] border border-line bg-surface p-6 shadow-card sm:p-8">
          <p className="eyebrow text-gold-ink">
            {isSignIn ? "Sign in" : "Create your account"}
          </p>
          <h2 className="mt-3 font-display text-[2rem] leading-tight text-ink">
            {isSignIn ? "Welcome back to Foxglove." : "Join the reading room."}
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-ink-soft">
            {isSignIn
              ? "Use the email and password you registered with."
              : "Your account is free. Your reading progress remains private."}
          </p>

          <div className="mt-7">
            {isSignIn ? (
              <SignInForm onSuccess={() => navigateTo("/")} />
            ) : (
              <SignUpForm onSuccess={() => navigateTo("/")} />
            )}
          </div>

          <p className="mt-6 text-center text-xs text-ink-soft">
            {isSignIn ? (
              <>
                New to Foxglove?{" "}
                <SharedLink
                  href="/sign-up"
                  className="font-medium text-forest underline underline-offset-4"
                >
                  Create an account
                </SharedLink>
              </>
            ) : (
              <>
                Already a member?{" "}
                <SharedLink
                  href="/sign-in"
                  className="font-medium text-forest underline underline-offset-4"
                >
                  Sign in
                </SharedLink>
              </>
            )}
          </p>
        </div>
      </main>
    </SharedPage>
  );
}

function SignedOutHome() {
  return (
    <SharedPage>
      <main className="hero-surface">
        <div className="container-editorial grid min-h-[calc(100vh-76px)] items-center gap-14 py-16 lg:grid-cols-[1.05fr_0.95fr] lg:py-24">
          <div className="max-w-[650px]">
            <p className="eyebrow text-gold-ink">The shared library</p>
            <h1 className="mt-6 text-[clamp(3rem,6.5vw,5.5rem)] leading-[0.94] tracking-[-0.04em] text-ink">
              One shelf.
              <br />
              Many readers.
              <br />
              <em className="font-light text-gold-ink italic">Your own place.</em>
            </h1>
            <p className="mt-7 max-w-[530px] text-[1.0625rem] leading-[1.75] text-ink-soft">
              Foxglove Library is opening its shared shelves to the community.
              Join the reading room to keep your own progress, follow the books
              you love, and help the collection grow.
            </p>
            <div className="mt-9 flex flex-col gap-3 sm:flex-row sm:items-center">
              <SharedLink
                href="/sign-up"
                className="group inline-flex h-12 items-center justify-center gap-2 rounded-full bg-forest px-6 text-sm font-medium text-cream shadow-[0_14px_32px_-18px_rgba(22,56,44,0.65)] transition-colors hover:bg-forest-soft focus-visible:ring-2 focus-visible:ring-gold/60 focus-visible:ring-offset-2 focus-visible:ring-offset-paper"
              >
                Create a free account
                <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" />
              </SharedLink>
              <SharedLink
                href="/sign-in"
                className="inline-flex h-12 items-center justify-center rounded-full border border-line-strong px-6 text-sm font-medium text-forest transition-colors hover:border-forest/35 hover:bg-forest/[0.04] focus-visible:ring-2 focus-visible:ring-gold/60 focus-visible:ring-offset-2 focus-visible:ring-offset-paper"
              >
                Sign in
              </SharedLink>
            </div>
            <p className="mt-6 text-[0.6875rem] font-semibold tracking-[0.14em] text-ink-soft uppercase">
              Free membership · Private reading progress · Shared shelves
            </p>
          </div>

          <div className="relative mx-auto w-full max-w-[430px]">
            <div className="rounded-[30px] border border-line bg-surface p-7 shadow-card">
              <p className="eyebrow text-gold-ink">A note from the librarian</p>
              <p className="mt-5 font-display text-[2rem] leading-[1.07] tracking-[-0.03em] text-ink">
                “A library is a place to begin again.”
              </p>
              <p className="mt-5 text-sm leading-[1.75] text-ink-soft">
                Bring your curiosity. Keep your place. The reading room is open
                to everyone, and every page counts.
              </p>
              <div className="mt-7 border-t border-line pt-5">
                <p className="font-display text-xl text-gold-ink italic">
                  Mara Ellison
                </p>
                <p className="eyebrow mt-2 text-[0.55rem] text-ink-soft">
                  Head Librarian · Foxglove Library
                </p>
              </div>
            </div>
          </div>
        </div>
      </main>
    </SharedPage>
  );
}

function ProfileCard({ user }: { user: MeProfile }) {
  return (
    <div className="mt-8 rounded-[22px] border border-line bg-surface p-6 shadow-soft">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="eyebrow text-gold-ink">Your membership</p>
          <p className="mt-2 font-display text-2xl text-ink">
            {user.displayName}
          </p>
          <p className="mt-1 text-sm text-ink-soft">{user.email}</p>
        </div>
        <span className="rounded-full border border-gold/30 bg-gold/[0.08] px-3 py-1.5 text-[0.6rem] font-semibold tracking-[0.13em] text-gold-ink uppercase">
          {user.status}
        </span>
      </div>
      <dl className="mt-6 grid gap-4 border-t border-line pt-5 sm:grid-cols-3">
        <div>
          <dt className="text-[0.58rem] font-semibold tracking-[0.14em] text-ink-soft uppercase">
            Application role
          </dt>
          <dd className="mt-1.5 font-display text-lg capitalize text-forest">
            {user.role}
          </dd>
        </div>
        <div>
          <dt className="text-[0.58rem] font-semibold tracking-[0.14em] text-ink-soft uppercase">
            Member since
          </dt>
          <dd className="mt-1.5 text-sm text-ink">
            {new Intl.DateTimeFormat("en-GB", {
              day: "numeric",
              month: "long",
              year: "numeric",
            }).format(new Date(user.createdAt))}
          </dd>
        </div>
        <div>
          <dt className="text-[0.58rem] font-semibold tracking-[0.14em] text-ink-soft uppercase">
            Email status
          </dt>
          <dd className="mt-1.5 text-sm text-ink">
            {user.emailVerified ? "Verified" : "Verification pending"}
          </dd>
        </div>
      </dl>
    </div>
  );
}

function SignOutButton() {
  const { logout } = useAuth();
  const [signingOut, setSigningOut] = useState(false);

  const handleSignOut = async () => {
    setSigningOut(true);
    try {
      await logout();
    } catch {
      // The provider clears the in-memory session even if the network call
      // fails, so the UI can still leave the authenticated view.
    } finally {
      navigateTo("/", true);
      setSigningOut(false);
    }
  };

  return (
    <Button
      type="button"
      variant="outline"
      size="sm"
      disabled={signingOut}
      onClick={() => void handleSignOut()}
    >
      {signingOut ? (
        <Loader2 className="size-4 animate-spin" />
      ) : (
        <LogOut className="size-4" />
      )}
      Sign out
    </Button>
  );
}

function SignedInHome({ user }: { user: MeProfile }) {
  return (
    <SharedPage>
      <main className="container-editorial py-12 sm:py-16">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="eyebrow text-gold-ink">The shared reading room</p>
            <h1 className="mt-3 text-[clamp(2.6rem,5vw,4.2rem)] leading-[0.96] tracking-[-0.04em] text-ink">
              Welcome back,
              <br />
              <em className="font-light text-gold-ink italic">
                {user.displayName}.
              </em>
            </h1>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <SharedLink
              href="/account"
              className="inline-flex h-9 items-center rounded-full border border-line-strong px-4 text-sm font-medium text-forest transition-colors hover:border-forest/35 hover:bg-forest/[0.04] focus-visible:ring-2 focus-visible:ring-gold/60 focus-visible:outline-none"
            >
              Account
            </SharedLink>
            <SignOutButton />
          </div>
        </div>

        <p className="mt-6 max-w-2xl text-[1.0625rem] leading-[1.75] text-ink-soft">
          Your reading room is ready. Public shelves, contributions, and
          community reading tools are arriving in the next chapters.
        </p>

        <ProfileCard user={user} />

        <div className="mt-10 grid gap-5 sm:grid-cols-2">
          <div className="rounded-[22px] border border-line bg-surface-soft/55 p-6">
            <BookOpen className="size-5 text-gold-ink" />
            <p className="mt-4 font-display text-xl text-ink">
              Your shelf is private.
            </p>
            <p className="mt-2 text-sm leading-relaxed text-ink-soft">
              Every reader keeps an independent reading progress record. Your
              place is yours alone.
            </p>
          </div>
          <div className="rounded-[22px] border border-line bg-surface-soft/55 p-6">
            <ShieldCheck className="size-5 text-gold-ink" />
            <p className="mt-4 font-display text-xl text-ink">
              The shared shelves come next.
            </p>
            <p className="mt-2 text-sm leading-relaxed text-ink-soft">
              Catalogue browsing and member contributions remain part of the
              next phase. This foundation only keeps your membership secure.
            </p>
          </div>
        </div>
      </main>
    </SharedPage>
  );
}

function AccountPage({ user }: { user: MeProfile }) {
  return (
    <SharedPage>
      <main className="container-editorial py-12 sm:py-16">
        <SharedLink
          href="/"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-ink-soft transition-colors hover:text-forest focus-visible:ring-2 focus-visible:ring-gold/60 focus-visible:outline-none"
        >
          <ArrowLeft className="size-3.5" />
          Back to the reading room
        </SharedLink>
        <div className="mt-6 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="eyebrow text-gold-ink">Account</p>
            <h1 className="mt-3 text-[clamp(2.5rem,5vw,4rem)] leading-[0.96] tracking-[-0.04em] text-ink">
              Your library card.
            </h1>
          </div>
          <SignOutButton />
        </div>
        <p className="mt-5 max-w-2xl text-[1.0625rem] leading-[1.75] text-ink-soft">
          This is the identity the shared library uses for your private reading
          progress. Email verification and password reset are not available
          yet.
        </p>
        <ProfileCard user={user} />
      </main>
    </SharedPage>
  );
}

function SharedPlatformGate() {
  const { status, user, error, retry } = useAuth();
  const path = usePathname();
  const isAuthPath =
    path === "/sign-in" ||
    path.startsWith("/sign-in/") ||
    path === "/sign-up" ||
    path.startsWith("/sign-up/");
  const isAccountPath =
    path === "/account" || path.startsWith("/account/");

  useEffect(() => {
    if (status === "authenticated" && isAuthPath) {
      navigateTo("/", true);
    }

    if (status === "anonymous" && isAccountPath) {
      navigateTo("/sign-in", true);
    }
  }, [isAccountPath, isAuthPath, status]);

  if (
    status === "loading" ||
    (status === "authenticated" && isAuthPath) ||
    (status === "anonymous" && isAccountPath)
  ) {
    return <AuthLoading />;
  }

  if (status === "error") {
    return <AuthSessionError message={error} onRetry={retry} />;
  }

  if (path === "/sign-in" || path.startsWith("/sign-in/")) {
    return <AuthScreen mode="sign-in" />;
  }

  if (path === "/sign-up" || path.startsWith("/sign-up/")) {
    return <AuthScreen mode="sign-up" />;
  }

  if (status === "anonymous") {
    return <SignedOutHome />;
  }

  if (isAccountPath) {
    return user ? <AccountPage user={user} /> : <AuthLoading />;
  }

  return user ? <SignedInHome user={user} /> : <AuthLoading />;
}

export function SharedPlatformApp({
  config,
  authClient,
}: {
  config: SharedPlatformConfig;
  authClient?: SharedAuthClient;
}) {
  if (!config.enabled) {
    return (
      <SharedAuthState
        eyebrow="Configuration"
        title="The shared library is disabled."
        message="Enable VITE_SHARED_PLATFORM to use the shared reading room."
      />
    );
  }

  return (
    <AuthProvider baseURL={config.apiBaseUrl} client={authClient}>
      <SharedPlatformGate />
    </AuthProvider>
  );
}
