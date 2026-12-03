# Zod schemas in the shared package are the API contract

Request and response shapes are defined once, as Zod schemas in `packages/shared`. The API derives its DTOs, validation and OpenAPI docs from them via `nestjs-zod`; the web app imports the same schemas for form validation and types. This deviates from the NestJS default of `class-validator` DTOs on purpose: with those, the frontend would need either hand-copied types (which drift) or OpenAPI codegen (extra tooling and a build step). OpenAPI here is generated output for documentation and outside callers, not the source of truth.
