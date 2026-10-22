import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['./tests/setup/vitest.setup.js'],
    include: [
      'tests/unit/**/*.test.{js,jsx}',
      'src/**/__tests__/**/*.test.{js,jsx}',
    ],
    exclude: [
      'node_modules/**',
      'dist/**',
      '.worktrees/**',
      'tests/e2e/**',
      'tests/fixtures/**',
      'tests/setup/**',
      'tests/unit-node/**',
    ],
  },
})
