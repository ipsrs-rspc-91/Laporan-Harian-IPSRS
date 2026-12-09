import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './tests/e2e',
  timeout: 30000,
  use: {
    baseURL: 'http://127.0.0.1:4173',
    headless: true,
    // Service worker aplikasi (frontend/sw.js) meneruskan semua GET langsung ke jaringan, sehingga melewati
    // tiruan jaringan tes dan menyentuh Supabase sungguhan. Diblokir selama tes (09-12-2026), sama seperti uji lokal.
    serviceWorkers: 'block',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    video: 'retain-on-failure'
  },
  webServer: {
    command: 'python3 -m http.server 4173 --directory frontend',
    url: 'http://127.0.0.1:4173',
    reuseExistingServer: false,
    timeout: 15000
  },
  reporter: [['list'], ['json', { outputFile: 'audit-output/playwright-results.json' }]]
});
