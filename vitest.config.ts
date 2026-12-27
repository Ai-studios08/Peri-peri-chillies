import { defineConfig } from 'vitest/config';
import path from 'path';

export default defineConfig({
  // Next preserves JSX for its own compiler. Vitest renders components directly.
  oxc: { jsx: { runtime: 'automatic' } },
  test: {
    environment: 'node',
    // Never pick up production storage credentials in a normal test run.
    env: { DATABASE_URL: '', AMPLIFY_BACKEND_BRANCH_ARN: '', AMPLIFY_DATABASE_HOST: '', BUCKET_NAME: '' },
    include: ['tests/**/*.test.ts'],
  },
  resolve: {
    alias: {
      '@': path.resolve(__dirname, '.'),
    },
  },
});
