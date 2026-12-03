import { defineConfig } from 'prisma/config';
import { validateEnv } from './src/env';

// Prisma 7 no longer reads .env itself; a missing file is fine when the env is already set.
try {
  process.loadEnvFile();
} catch {
  // no .env file: rely on the environment
}

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: { path: 'prisma/migrations' },
  datasource: {
    // Getter: `prisma generate` needs no database, so only commands that connect validate the env.
    get url() {
      return validateEnv(process.env).DATABASE_URL;
    },
  },
});
