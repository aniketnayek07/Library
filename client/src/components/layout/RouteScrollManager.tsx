import { useEffect } from "react";

interface RouteScrollManagerProps {
  hash: string;
  homeReady: boolean;
}

const DIALOG_CLOSE_DELAY_MS = 420;

function hasOpenDialog() {
  return Boolean(document.querySelector('[data-slot="dialog-content"]'));
}

export function RouteScrollManager({
  hash,
  homeReady,
}: RouteScrollManagerProps) {
  useEffect(() => {
    if (!homeReady) return;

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

      if (!hash) return;

      const targetId = decodeURIComponent(hash.slice(1));
      const target = document.getElementById(targetId);

      if (target) {
        target.scrollIntoView({ behavior, block: "start" });
      } else {
        window.scrollTo({ top: 0, behavior: "auto" });
      }
    }, delay);

    return () => window.clearTimeout(timer);
  }, [hash, homeReady]);

  return null;
}
