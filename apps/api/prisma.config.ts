import { defineConfig } from 'prisma/config';
import { EnvSchema } from './src/env';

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
      // Migrations need only the database, not the auth secrets.
      return EnvSchema.pick({ DATABASE_URL: true }).parse(process.env)
        .DATABASE_URL;
    },
  },
});
