import { usePathname, useRouter } from 'next/navigation';
import { useEffect } from 'react';
import type { FieldValues, Path, UseFormReturn } from 'react-hook-form';

export type FieldErrors = Record<string, string>;

/** A non-2xx API answer; `fieldErrors` holds the 400 Zod field messages by field name. */
export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
    readonly fieldErrors: FieldErrors = {},
  ) {
    super(message);
  }
}

/** A 401: the session is gone, so callers redirect to `/sign-in?next=<path>`. */
export class UnauthorizedError extends ApiError {}

type ErrorBody = {
  message?: string;
  errors?: { path?: (string | number)[]; message: string }[];
};

/**
 * Calls the API same-origin (ADR 0001), sends `body` as JSON and parses the
 * answer with `schema`. Without a schema the body is ignored (e.g. 204).
 */
export async function api<T = void>(
  path: string,
  {
    schema,
    body,
    method,
  }: {
    schema?: { parse(data: unknown): T };
    body?: unknown;
    method?: string;
  } = {},
): Promise<T> {
  const res = await fetch(`/api${path}`, {
    method: method ?? (body === undefined ? 'GET' : 'POST'),
    headers:
      body === undefined ? undefined : { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  if (!res.ok) {
    const data = (await res.json().catch(() => null)) as ErrorBody | null;
    const fieldErrors: FieldErrors = {};
    for (const e of data?.errors ?? []) {
      const field = e.path?.join('.');
      if (field && !fieldErrors[field]) fieldErrors[field] = e.message;
    }
    // Better Auth also answers 401 to a wrong password, with a message to show.
    throw new (res.status === 401 ? UnauthorizedError : ApiError)(
      res.status,
      data?.message ?? `API answered ${res.status}`,
      fieldErrors,
    );
  }
  return (schema ? schema.parse(await res.json()) : undefined) as T;
}

/** Sends the User to sign-in when a query failed because the session is gone. */
export function useSignInOnUnauthorized(error: unknown) {
  const router = useRouter();
  const pathname = usePathname();
  const signedOut = error instanceof UnauthorizedError;
  useEffect(() => {
    if (signedOut)
      router.replace(`/sign-in?next=${encodeURIComponent(pathname)}`);
  }, [signedOut, router, pathname]);
}

/** Puts API field errors next to their fields; anything else lands on `fallback`. */
export function showError<T extends FieldValues>(
  form: UseFormReturn<T>,
  e: unknown,
  fallback: Path<T>,
) {
  const fields = e instanceof ApiError ? Object.entries(e.fieldErrors) : [];
  for (const [field, message] of fields)
    form.setError(field as Path<T>, { message });
  if (!fields.length)
    form.setError(fallback, {
      message: e instanceof Error ? e.message : 'Something went wrong',
    });
}
