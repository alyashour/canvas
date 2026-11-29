import React from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getOptionalActiveUser } from "@/lib/auth";
import { getEnabledProviders, sanitizeNextPath } from "@/lib/oauth";
import { PasswordLoginForm } from "@/components/PasswordLoginForm";

export const dynamic = "force-dynamic";

interface LoginPageProps {
  searchParams: Promise<{ next?: string; error?: string }>;
}

const ERROR_MESSAGES: Record<string, string> = {
  unauthorized: "Your email is not authorized on this Canvas.",
  oauth_failed: "Sign-in could not be completed. Please try again.",
};

function GoogleMark() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.3 0 6.08-1.09 8.11-2.96l-3.88-3.05c-1.1.74-2.51 1.18-4.23 1.18-3.26 0-6.02-2.2-7-5.16H1.01v3.14C3.05 21.2 7.24 24 12 24Z"
      />
      <path
        fill="#FBBC05"
        d="M5 14.01c-.25-.74-.39-1.54-.39-2.36 0-.82.14-1.62.39-2.36V6.15H1.01A11.97 11.97 0 0 0 0 11.65c0 1.93.46 3.76 1.01 5.5L5 14.01Z"
      />
      <path
        fill="#EA4335"
        d="M12 4.75c1.79 0 3.4.62 4.67 1.82l3.5-3.5C18.07 1.19 15.3 0 12 0 7.24 0 3.05 2.8 1.01 6.85L5 9.99c.98-2.96 3.74-5.24 7-5.24Z"
      />
    </svg>
  );
}

function GitHubMark() {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
    >
      <path d="M12 .5C5.65.5.5 5.65.5 12a11.5 11.5 0 0 0 7.86 10.91c.58.11.79-.25.79-.55v-2.16c-3.2.7-3.87-1.36-3.87-1.36-.52-1.33-1.28-1.68-1.28-1.68-1.05-.72.08-.7.08-.7 1.16.08 1.77 1.19 1.77 1.19 1.03 1.76 2.7 1.25 3.36.96.1-.75.4-1.25.73-1.54-2.55-.29-5.24-1.28-5.24-5.68 0-1.25.45-2.28 1.18-3.08-.12-.29-.51-1.46.11-3.04 0 0 .97-.31 3.16 1.18a10.9 10.9 0 0 1 5.76 0c2.19-1.49 3.16-1.18 3.16-1.18.62 1.58.23 2.75.11 3.04.74.8 1.18 1.83 1.18 3.08 0 4.41-2.69 5.39-5.25 5.67.41.36.78 1.06.78 2.14v3.17c0 .31.21.67.8.55A11.5 11.5 0 0 0 23.5 12C23.5 5.65 18.35.5 12 .5Z" />
    </svg>
  );
}

export default async function LoginPage({ searchParams }: LoginPageProps) {
  const params = await searchParams;
  const nextPath = sanitizeNextPath(params.next);
  const existingUser = await getOptionalActiveUser();

  if (existingUser) {
    redirect(nextPath);
  }

  const providers = getEnabledProviders();
  const errorMessage = params.error ? ERROR_MESSAGES[params.error] : undefined;
  const nextQuery = `?next=${encodeURIComponent(nextPath)}`;

  return (
    <main className="mx-auto flex min-h-screen max-w-[380px] flex-col items-center justify-center px-6 py-16">
      <div className="w-full space-y-8">
        <div className="flex justify-center">
          <Link
            href="/"
            className="font-[family-name:var(--font-serif)] text-[52px] font-normal leading-none tracking-[-0.05em] text-[var(--ink)]"
          >
            Canvas
          </Link>
        </div>

        {errorMessage && (
          <div
            role="alert"
            className="rounded-[6px] border border-[var(--rust)] bg-[var(--rust-bg)] px-3.5 py-2.5 text-[13.5px] text-[var(--rust)]"
          >
            {errorMessage}
          </div>
        )}

        {(providers.google || providers.github) && (
          <div className="space-y-3">
            {providers.google && (
              <a
                href={`/api/auth/login/google${nextQuery}`}
                className="flex w-full items-center justify-center gap-3 rounded-[6px] border-[1.2px] border-[var(--ink)] bg-[var(--surface-white)] px-4 py-2.5 text-[14px] font-medium text-[var(--ink)] transition-colors hover:bg-[var(--linen-elevated)]"
              >
                <GoogleMark />
                <span>Continue with Google</span>
              </a>
            )}

            {providers.github && (
              <a
                href={`/api/auth/login/github${nextQuery}`}
                className="flex w-full items-center justify-center gap-3 rounded-[6px] border-[1.2px] border-[var(--ink)] bg-[var(--surface-white)] px-4 py-2.5 text-[14px] font-medium text-[var(--ink)] transition-colors hover:bg-[var(--linen-elevated)]"
              >
                <GitHubMark />
                <span>Continue with GitHub</span>
              </a>
            )}
          </div>
        )}

        {(providers.google || providers.github) && (
          <div className="flex items-center gap-3 text-[12px] text-[var(--muted)]">
            <span className="h-px flex-1 bg-[var(--hairline)]" />
            <span>or</span>
            <span className="h-px flex-1 bg-[var(--hairline)]" />
          </div>
        )}

        <PasswordLoginForm nextPath={nextPath} />
      </div>
    </main>
  );
}
