import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: '.',
  // The tests tell one story against one database, in order.
  workers: 1,
  fullyParallel: false,
  reporter: 'list',
  outputDir: '../test-results',
  use: { viewport: { width: 390, height: 844 }, screenshot: 'only-on-failure' },
});
