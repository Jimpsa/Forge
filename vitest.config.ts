import { defineConfig } from 'vitest/config';
// Unit tests only; the browser suites in tests/e2e run with `npm run test:e2e`.
export default defineConfig({
  define: { __APP_VERSION__: JSON.stringify('test'), __APP_BUILD__: '0' },
  test: { include: ['tests/unit/**/*.test.ts'] },
});
