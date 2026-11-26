import * as React from "react";

import { cn } from "@/lib/utils";

function Input({ className, type, ...props }: React.ComponentProps<"input">) {
  return (
    <input
      type={type}
      data-slot="input"
      className={cn(
        "h-12 w-full min-w-0 rounded-xl border border-line bg-surface px-4 py-2 text-base text-ink transition-[border-color,box-shadow] outline-none placeholder:text-ink-soft focus-visible:border-forest focus-visible:ring-2 focus-visible:ring-forest/12 disabled:pointer-events-none disabled:cursor-not-allowed disabled:bg-surface-soft disabled:opacity-60 aria-invalid:border-rust aria-invalid:ring-2 aria-invalid:ring-rust/15 md:text-sm",
        className,
      )}
      {...props}
    />
  );
}

export { Input };
