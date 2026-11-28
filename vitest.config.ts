import { defineConfig } from 'vitest/config';

// Unit tests: no network, no emulators.
export default defineConfig({
  test: { include: ['tests/unit/**/*.test.ts'], environment: 'node' },
});
