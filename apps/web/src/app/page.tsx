'use client';

import { HealthResponseSchema } from '@kanban/shared';
import { useQuery } from '@tanstack/react-query';

async function fetchHealth() {
  // Same-origin: Next.js forwards /api/* to the API.
  const res = await fetch('/api/health');
  if (!res.ok) throw new Error(`API answered ${res.status}`);
  return HealthResponseSchema.parse(await res.json());
}

export default function HomePage() {
  const health = useQuery({ queryKey: ['health'], queryFn: fetchHealth });

  return (
    <main className="mx-auto max-w-xl p-8">
      <h1 className="text-2xl font-semibold">Kanban</h1>
      <p className="mt-4" data-testid="health">
        {health.isPending && 'Checking API…'}
        {health.isError && `API unreachable: ${health.error.message}`}
        {health.isSuccess &&
          `API ${health.data.status}, database ${health.data.database}`}
      </p>
    </main>
  );
}
