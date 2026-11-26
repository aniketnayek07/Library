import { useEffect } from "react";

import type { AppRoute } from "@/hooks/use-hash-route";

interface RouteScrollManagerProps {
  route: AppRoute;
  hash: string;
  homeReady: boolean;
}

const DIALOG_CLOSE_DELAY_MS = 420;

function hasOpenDialog() {
  return Boolean(document.querySelector('[data-slot="dialog-content"]'));
}

export function RouteScrollManager({
  route,
  hash,
  homeReady,
}: RouteScrollManagerProps) {
  useEffect(() => {
    if (route !== "explore") return;

    const timer = window.setTimeout(
      () => window.scrollTo({ top: 0, behavior: "auto" }),
      hasOpenDialog() ? DIALOG_CLOSE_DELAY_MS : 0,
    );

    return () => window.clearTimeout(timer);
  }, [route]);

  useEffect(() => {
    if (route !== "home" || !homeReady) return;

    const reducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    const behavior = reducedMotion ? "auto" : "smooth";
    const delay = hasOpenDialog() ? DIALOG_CLOSE_DELAY_MS : 0;

    const timer = window.setTimeout(() => {
      if (hash === "#top") {
        window.scrollTo({ top: 0, behavior });
        return;
      }

      if (!hash || hash === "#explore") return;

      const targetId = decodeURIComponent(hash.slice(1));
      const target = document.getElementById(targetId);

      if (target) {
        target.scrollIntoView({ behavior, block: "start" });
      } else {
        window.scrollTo({ top: 0, behavior: "auto" });
      }
    }, delay);

    return () => window.clearTimeout(timer);
  }, [route, hash, homeReady]);

  return null;
}
