import swc from 'unplugin-swc';
import { defineConfig } from 'vitest/config';
import { TEST_DATABASE_URL } from './test/test-database-url.js';

export default defineConfig({
  // SWC instead of esbuild: Nest DI needs emitDecoratorMetadata.
  plugins: [swc.vite({ module: { type: 'es6' } })],
  test: {
    include: ['test/**/*.test.ts'],
    globalSetup: ['test/global-setup.ts'],
    env: { DATABASE_URL: TEST_DATABASE_URL },
    // Test files share one database.
    fileParallelism: false,
    // Booting Nest on a cold transform cache can take longer than the 10s default.
    hookTimeout: 60_000,
  },
});
