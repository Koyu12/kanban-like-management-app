# Better Auth with database sessions

Authentication uses Better Auth, mounted inside NestJS with its Prisma adapter, issuing database-backed session cookies. We chose it over hand-rolled JWT access/refresh tokens because rotation, hashing and revocation are security-sensitive code we would otherwise own, and over a hosted provider (Clerk, Auth0) because that would hide the backend auth work and add an external dependency. Sessions live in Postgres, so revoking one is a row delete; there are no JWTs to verify or rotate.

## Consequences

- Better Auth owns the User, Session and Account tables; our schema references User by id.
- Better Auth's routes are not Nest controllers, so they are documented by its own `openAPI` plugin, not by `@nestjs/swagger`.
