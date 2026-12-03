import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import helmet from 'helmet';
import { cleanupOpenApiDoc } from 'nestjs-zod';
import { AppModule } from './app.module';

// Single place the app is configured, shared by main.ts and the integration tests.
export async function createApp() {
  const app = await NestFactory.create(AppModule, {
    logger: ['error', 'warn'],
    // Better Auth reads the raw body; its Nest module re-adds the JSON parser for every other route.
    bodyParser: false,
    // Throw boot errors instead of calling process.exit, so tests can assert on them; main.ts still exits on the rejection.
    abortOnError: false,
  });
  app.use(helmet());
  // Better Auth's reference page boots Scalar from an inline script and jsDelivr.
  app.use(
    '/api/auth/reference',
    helmet.contentSecurityPolicy({
      directives: {
        scriptSrc: ["'self'", "'unsafe-inline'", 'https://cdn.jsdelivr.net'],
      },
    }),
  );
  app.setGlobalPrefix('api');

  const document = SwaggerModule.createDocument(
    app,
    new DocumentBuilder()
      .setTitle('Kanban API')
      .setDescription(
        'REST API for Boards, Columns, Cards and Labels. ' +
          'Sign-up, sign-in and sessions are documented in the [auth API reference](/api/auth/reference).',
      )
      .setVersion('0.1.0')
      // Better Auth's cookie; it gains a `__Secure-` prefix in production.
      .addCookieAuth('better-auth.session_token')
      .build(),
  );
  SwaggerModule.setup('api/docs', app, cleanupOpenApiDoc(document), {
    jsonDocumentUrl: 'api/docs-json',
  });

  return app;
}
