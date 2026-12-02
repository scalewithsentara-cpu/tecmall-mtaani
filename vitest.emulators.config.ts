import { defineConfig } from 'vitest/config';

// Server integration tests against the Firebase emulators (npm run test:emulators).
export default defineConfig({
  test: { include: ['tests/server/**/*.test.ts'], environment: 'node', fileParallelism: false, testTimeout: 20_000 },
});
