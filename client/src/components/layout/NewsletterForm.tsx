import { useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { ArrowRight, Check } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

const newsletterSchema = z.object({
  email: z.email("Enter a valid email address."),
});

type NewsletterValues = z.infer<typeof newsletterSchema>;

export function NewsletterForm() {
  const [subscribed, setSubscribed] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<NewsletterValues>({
    resolver: zodResolver(newsletterSchema),
    defaultValues: { email: "" },
  });

  const onSubmit = () => {
    setSubscribed(true);
    toast.success("You're on the list.", {
      description: "The next Foxglove Letter will find you.",
    });
  };

  return (
    <div>
      <p className="eyebrow text-gold-ink">The Foxglove Letter</p>
      <h3 className="mt-3 font-display text-[1.75rem] leading-tight tracking-[-0.02em] text-ink">
        Reading notes, once a month.
      </h3>
      <p className="mt-3 max-w-md text-sm leading-[1.7] text-ink-soft">
        New arrivals, quiet recommendations, and the occasional note from the
        reading room. Nothing more.
      </p>

      {subscribed ? (
        <div
          role="status"
          aria-live="polite"
          className="mt-5 flex items-start gap-3 rounded-[16px] border border-success/20 bg-success/[0.06] p-4"
        >
          <span className="mt-0.5 grid size-6 shrink-0 place-items-center rounded-full bg-success text-cream">
            <Check className="size-3.5" />
          </span>
          <div>
            <p className="text-sm font-medium text-forest">
              You're on the list.
            </p>
            <p className="mt-1 text-xs leading-relaxed text-ink-soft">
              See you in the margins. The next letter arrives at the start of
              the month.
            </p>
          </div>
        </div>
      ) : (
        <form
          className="mt-5"
          onSubmit={handleSubmit(onSubmit)}
          noValidate
        >
          <label htmlFor="newsletter-email" className="sr-only">
            Email address
          </label>
          <div className="flex flex-col gap-2 sm:flex-row">
            <Input
              id="newsletter-email"
              type="email"
              autoComplete="email"
              placeholder="Your email address"
              aria-invalid={Boolean(errors.email)}
              aria-describedby={
                errors.email ? "newsletter-email-error" : undefined
              }
              className="h-12 rounded-full bg-surface px-5"
              {...register("email")}
            />
            <Button
              type="submit"
              size="lg"
              className="h-12 shrink-0 px-6"
            >
              Subscribe
              <ArrowRight className="size-4" />
            </Button>
          </div>
          {errors.email ? (
            <p
              id="newsletter-email-error"
              role="alert"
              className="mt-2 text-xs font-medium text-rust"
            >
              {errors.email.message}
            </p>
          ) : null}
          <p className="mt-3 text-[11px] text-ink-soft">
            One letter a month. No fine print.
          </p>
        </form>
      )}
    </div>
  );
}
