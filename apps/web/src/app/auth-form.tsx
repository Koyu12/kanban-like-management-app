'use client';

import { SignInMethodsSchema, SocialSignInSchema } from '@kanban/shared';
import { useQuery } from '@tanstack/react-query';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { api, ApiError } from '@/lib/api';

type Mode = 'sign-in' | 'sign-up';

const COPY = {
  'sign-in': {
    title: 'Sign in',
    submit: 'Sign in',
    switchText: 'New here?',
    switchLink: 'Sign up',
    switchHref: '/sign-up',
  },
  'sign-up': {
    title: 'Sign up',
    submit: 'Sign up',
    switchText: 'Already signed up?',
    switchLink: 'Sign in',
    switchHref: '/sign-in',
  },
} as const;

// Only same-site paths, so `?next=` cannot send the User to another site.
function safeNext(next: string | undefined) {
  return next?.startsWith('/') && !next.startsWith('//') ? next : '/';
}

// Better Auth sends the User back with `?error=<code>` when GitHub sign-in fails.
function oauthErrorMessage(code: string | undefined) {
  if (!code) return null;
  if (code === 'account_not_linked') {
    return 'A User with this email already signed up with a password. Sign in with your email and password instead.';
  }
  return `GitHub sign-in failed (${code}). Try again.`;
}

function errorMessage(e: unknown) {
  return e instanceof ApiError
    ? e.message
    : 'Could not reach the server. Check your connection.';
}

export function AuthForm({
  mode,
  next,
  oauthError,
}: {
  mode: Mode;
  next?: string;
  oauthError?: string;
}) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(() =>
    oauthErrorMessage(oauthError),
  );
  const [pending, setPending] = useState(false);
  const methods = useQuery({
    queryKey: ['sign-in-methods'],
    queryFn: () => api('/sign-in-methods', { schema: SignInMethodsSchema }),
  });
  const copy = COPY[mode];
  const target = safeNext(next);

  async function continueWithGitHub() {
    setError(null);
    setPending(true);
    try {
      const { url } = await api('/auth/sign-in/social', {
        body: {
          provider: 'github',
          callbackURL: target,
          // Back to this page, where Better Auth's `?error=` is shown.
          errorCallbackURL: `/${mode}?next=${encodeURIComponent(target)}`,
        },
        schema: SocialSignInSchema,
      });
      // Leaves the app for GitHub, so pending stays on.
      window.location.assign(url);
    } catch (e) {
      setError(errorMessage(e));
      setPending(false);
    }
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setPending(true);
    const body = Object.fromEntries(new FormData(event.currentTarget));
    try {
      await api(`/auth/${mode}/email`, { body });
      router.replace(target);
      router.refresh();
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setPending(false);
    }
  }

  const switchHref =
    target === '/'
      ? copy.switchHref
      : `${copy.switchHref}?next=${encodeURIComponent(target)}`;

  return (
    <main className="mx-auto max-w-sm p-8">
      <h1 className="text-2xl font-semibold">{copy.title}</h1>
      <form onSubmit={onSubmit} className="mt-6 flex flex-col gap-4">
        {mode === 'sign-up' && (
          <label className="flex flex-col gap-1">
            Name
            <input
              name="name"
              required
              autoComplete="name"
              className="rounded border px-3 py-2"
            />
          </label>
        )}
        <label className="flex flex-col gap-1">
          Email
          <input
            name="email"
            type="email"
            required
            autoComplete="email"
            className="rounded border px-3 py-2"
          />
        </label>
        <label className="flex flex-col gap-1">
          Password
          <input
            name="password"
            type="password"
            required
            minLength={8}
            autoComplete={
              mode === 'sign-up' ? 'new-password' : 'current-password'
            }
            className="rounded border px-3 py-2"
          />
        </label>
        {error && (
          <p role="alert" className="text-sm text-red-700">
            {error}
          </p>
        )}
        <button
          type="submit"
          disabled={pending}
          className="rounded bg-neutral-900 px-3 py-2 text-white disabled:opacity-50"
        >
          {copy.submit}
        </button>
      </form>
      {methods.data?.github && (
        <button
          type="button"
          onClick={continueWithGitHub}
          disabled={pending}
          className="mt-4 w-full rounded border px-3 py-2 disabled:opacity-50"
        >
          Continue with GitHub
        </button>
      )}
      <p className="mt-4 text-sm">
        {copy.switchText}{' '}
        <Link href={switchHref} className="underline">
          {copy.switchLink}
        </Link>
      </p>
    </main>
  );
}
