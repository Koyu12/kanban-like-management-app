import { ConfigService } from '@nestjs/config';
import { createApp } from './app';
import type { Env } from './env';

async function bootstrap() {
  const app = await createApp();
  app.enableShutdownHooks();
  const port = app.get(ConfigService<Env, true>).get('PORT', { infer: true });
  await app.listen(port);
  console.log(`API listening on http://localhost:${port}/api`);
}

void bootstrap();
