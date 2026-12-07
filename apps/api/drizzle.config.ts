import { defineConfig } from 'drizzle-kit';

// drizzle-kit runs on your HOST, so it uses DATABASE_URL from .env (localhost).
// Only `studio` and `migrate` need it; `generate` works offline.
try {
  process.loadEnvFile('../../.env');
} catch {
  // No .env (e.g. in CI): fall back to the real environment.
}

export default defineConfig({
  dialect: 'postgresql',
  schema: './src/db/schema/index.ts',
  out: './drizzle',
  dbCredentials: { url: process.env.DATABASE_URL ?? '' },
  strict: true,
});
