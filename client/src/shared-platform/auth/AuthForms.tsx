import { useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { AlertCircle, Eye, EyeOff, Loader2 } from "lucide-react";

import {
  authDisplayNameSchema,
  authEmailSchema,
  authPasswordSchema,
  loginRequestSchema,
  registerRequestSchema,
} from "@foxglove/shared";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { SharedApiError } from "@/shared-platform/api/shared-api-client";
import { useAuth } from "@/shared-platform/auth/auth-context";

const signUpFormSchema = z
  .object({
    email: authEmailSchema,
    displayName: authDisplayNameSchema,
    password: authPasswordSchema,
    confirmPassword: z.string().min(1, "Confirm your password."),
  })
  .strict()
  .refine((values) => values.password === values.confirmPassword, {
    path: ["confirmPassword"],
    message: "Passwords do not match.",
  });

type SignUpValues = z.infer<typeof signUpFormSchema>;
type SignInValues = z.infer<typeof loginRequestSchema>;

function submitMessage(cause: unknown) {
  if (cause instanceof SharedApiError) return cause.message;
  if (cause instanceof Error) return cause.message;
  return "The library could not complete that request.";
}

function PasswordInput({
  id,
  autoComplete,
  placeholder,
  error,
  disabled,
  value,
  onChange,
  onBlur,
  name,
}: {
  id: string;
  autoComplete: string;
  placeholder?: string;
  error?: string;
  disabled?: boolean;
  value: string;
  onChange: (value: string) => void;
  onBlur: () => void;
  name: string;
}) {
  const [visible, setVisible] = useState(false);

  return (
    <div className="relative">
      <Input
        id={id}
        name={name}
        type={visible ? "text" : "password"}
        autoComplete={autoComplete}
        placeholder={placeholder}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        onBlur={onBlur}
        disabled={disabled}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? `${id}-error` : undefined}
        className="h-12 rounded-[14px] bg-surface pr-12"
      />
      <button
        type="button"
        onClick={() => setVisible((current) => !current)}
        disabled={disabled}
        className="absolute inset-y-0 right-0 grid w-12 place-items-center rounded-r-[14px] text-ink-soft transition-colors hover:text-forest focus-visible:ring-2 focus-visible:ring-gold/60 focus-visible:outline-none disabled:opacity-50"
        aria-label={visible ? "Hide password" : "Show password"}
      >
        {visible ? (
          <EyeOff className="size-4" aria-hidden="true" />
        ) : (
          <Eye className="size-4" aria-hidden="true" />
        )}
      </button>
    </div>
  );
}

function FieldError({ id, message }: { id: string; message?: string }) {
  if (!message) return null;

  return (
    <p id={id} role="alert" className="mt-2 text-xs font-medium text-rust">
      {message}
    </p>
  );
}

export function SignUpForm({ onSuccess }: { onSuccess: () => void }) {
  const { register: registerAccount } = useAuth();
  const [rootError, setRootError] = useState<string | null>(null);

  const form = useForm<SignUpValues>({
    resolver: zodResolver(signUpFormSchema),
    mode: "onSubmit",
    defaultValues: {
      email: "",
      displayName: "",
      password: "",
      confirmPassword: "",
    },
  });

  const submitting = form.formState.isSubmitting;

  const onSubmit = async (values: SignUpValues) => {
    setRootError(null);

    try {
      const request = registerRequestSchema.parse({
        email: values.email,
        displayName: values.displayName,
        password: values.password,
      });
      await registerAccount(request);
      onSuccess();
    } catch (cause) {
      if (cause instanceof SharedApiError) {
        if (cause.code === "EMAIL_ALREADY_REGISTERED") {
          form.setError("email", { message: cause.message });
          return;
        }

        if (cause.code === "VALIDATION_ERROR") {
          setRootError(cause.message);
          return;
        }
      }

      setRootError(submitMessage(cause));
    }
  };

  return (
    <form
      onSubmit={form.handleSubmit(onSubmit)}
      noValidate
      aria-busy={submitting}
      className="space-y-5"
    >
      {rootError ? (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-[14px] border border-rust/20 bg-rust/[0.06] px-4 py-3 text-xs leading-relaxed text-rust"
        >
          <AlertCircle className="mt-0.5 size-4 shrink-0" />
          {rootError}
        </div>
      ) : null}

      <div>
        <Label htmlFor="sign-up-name" className="text-xs text-ink">
          Display name
        </Label>
        <Input
          id="sign-up-name"
          autoComplete="name"
          placeholder="How should the library know you?"
          disabled={submitting}
          aria-invalid={Boolean(form.formState.errors.displayName)}
          aria-describedby={
            form.formState.errors.displayName
              ? "sign-up-name-error"
              : undefined
          }
          className="mt-2 h-12 rounded-[14px] bg-surface"
          {...form.register("displayName")}
        />
        <FieldError
          id="sign-up-name-error"
          message={form.formState.errors.displayName?.message}
        />
      </div>

      <div>
        <Label htmlFor="sign-up-email" className="text-xs text-ink">
          Email address
        </Label>
        <Input
          id="sign-up-email"
          type="email"
          autoComplete="email"
          placeholder="reader@example.com"
          disabled={submitting}
          aria-invalid={Boolean(form.formState.errors.email)}
          aria-describedby={
            form.formState.errors.email ? "sign-up-email-error" : undefined
          }
          className="mt-2 h-12 rounded-[14px] bg-surface"
          {...form.register("email")}
        />
        <FieldError
          id="sign-up-email-error"
          message={form.formState.errors.email?.message}
        />
      </div>

      <div>
        <Label htmlFor="sign-up-password" className="text-xs text-ink">
          Password
        </Label>
        <div className="mt-2">
          <PasswordInput
            id="sign-up-password"
            name="password"
            autoComplete="new-password"
            placeholder="At least 12 characters"
            error={form.formState.errors.password?.message}
            disabled={submitting}
            value={form.watch("password")}
            onChange={(value) =>
              form.setValue("password", value, {
                shouldDirty: true,
                shouldValidate: true,
              })
            }
            onBlur={() => void form.trigger("password")}
          />
        </div>
        <FieldError
          id="sign-up-password-error"
          message={form.formState.errors.password?.message}
        />
      </div>

      <div>
        <Label htmlFor="sign-up-confirm" className="text-xs text-ink">
          Confirm password
        </Label>
        <div className="mt-2">
          <PasswordInput
            id="sign-up-confirm"
            name="confirmPassword"
            autoComplete="new-password"
            placeholder="Repeat your password"
            error={form.formState.errors.confirmPassword?.message}
            disabled={submitting}
            value={form.watch("confirmPassword")}
            onChange={(value) =>
              form.setValue("confirmPassword", value, {
                shouldDirty: true,
                shouldValidate: true,
              })
            }
            onBlur={() => void form.trigger("confirmPassword")}
          />
        </div>
        <FieldError
          id="sign-up-confirm-error"
          message={form.formState.errors.confirmPassword?.message}
        />
      </div>

      <Button
        type="submit"
        size="lg"
        className="h-12 w-full"
        disabled={submitting}
      >
        {submitting ? (
          <>
            <Loader2 className="size-4 animate-spin" />
            Creating your library card…
          </>
        ) : (
          "Create a free account"
        )}
      </Button>

      <p className="text-center text-[11px] leading-relaxed text-ink-soft">
        Email verification and password reset delivery are not available yet.
      </p>
    </form>
  );
}

export function SignInForm({ onSuccess }: { onSuccess: () => void }) {
  const { login } = useAuth();
  const [rootError, setRootError] = useState<string | null>(null);

  const form = useForm<SignInValues>({
    resolver: zodResolver(loginRequestSchema),
    mode: "onSubmit",
    defaultValues: { email: "", password: "" },
  });

  const submitting = form.formState.isSubmitting;

  const onSubmit = async (values: SignInValues) => {
    setRootError(null);

    try {
      await login(values);
      onSuccess();
    } catch (cause) {
      setRootError(submitMessage(cause));
    }
  };

  return (
    <form
      onSubmit={form.handleSubmit(onSubmit)}
      noValidate
      aria-busy={submitting}
      className="space-y-5"
    >
      {rootError ? (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-[14px] border border-rust/20 bg-rust/[0.06] px-4 py-3 text-xs leading-relaxed text-rust"
        >
          <AlertCircle className="mt-0.5 size-4 shrink-0" />
          {rootError}
        </div>
      ) : null}

      <div>
        <Label htmlFor="sign-in-email" className="text-xs text-ink">
          Email address
        </Label>
        <Input
          id="sign-in-email"
          type="email"
          autoComplete="email"
          placeholder="reader@example.com"
          disabled={submitting}
          aria-invalid={Boolean(form.formState.errors.email)}
          aria-describedby={
            form.formState.errors.email ? "sign-in-email-error" : undefined
          }
          className="mt-2 h-12 rounded-[14px] bg-surface"
          {...form.register("email")}
        />
        <FieldError
          id="sign-in-email-error"
          message={form.formState.errors.email?.message}
        />
      </div>

      <div>
        <Label htmlFor="sign-in-password" className="text-xs text-ink">
          Password
        </Label>
        <div className="mt-2">
          <PasswordInput
            id="sign-in-password"
            name="password"
            autoComplete="current-password"
            placeholder="Your password"
            error={form.formState.errors.password?.message}
            disabled={submitting}
            value={form.watch("password")}
            onChange={(value) =>
              form.setValue("password", value, {
                shouldDirty: true,
                shouldValidate: true,
              })
            }
            onBlur={() => void form.trigger("password")}
          />
        </div>
        <FieldError
          id="sign-in-password-error"
          message={form.formState.errors.password?.message}
        />
      </div>

      <Button
        type="submit"
        size="lg"
        className="h-12 w-full"
        disabled={submitting}
      >
        {submitting ? (
          <>
            <Loader2 className="size-4 animate-spin" />
            Opening your reading room…
          </>
        ) : (
          "Sign in"
        )}
      </Button>
    </form>
  );
}
