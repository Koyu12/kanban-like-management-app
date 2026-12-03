// The throwaway `db-test` service in docker-compose.yml.
export const TEST_DATABASE_URL =
  process.env.TEST_DATABASE_URL ??
  'postgresql://kanban:kanban@localhost:5433/kanban_test';
