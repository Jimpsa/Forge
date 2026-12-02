import { defineConfig } from 'vitest/config';
// Unit tests only; the browser suites in tests/e2e run with `npm run test:e2e`.
export default defineConfig({ test: { include: ['tests/unit/**/*.test.ts'] } });
