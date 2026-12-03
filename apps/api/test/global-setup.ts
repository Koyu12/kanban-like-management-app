import { execSync } from 'node:child_process';
import { TEST_DATABASE_URL } from './test-database-url';

// Bring the test database schema up to date before any test file runs.
export default function setup() {
  execSync('pnpm exec prisma migrate deploy', {
    stdio: 'inherit',
    env: { ...process.env, DATABASE_URL: TEST_DATABASE_URL },
  });
}
