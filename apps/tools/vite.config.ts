import { resolve } from 'node:path';
import { defineConfig } from 'vite';

// Static pages: the tools index and one folder per tool, served at the domain root next to /hub/. The battle report
// charts and the universe statistics read the hub's public API at /hub/api: in development from a hub on port 3000 (`HUB_URL` for another).
export default defineConfig({
  base: './',
  server: { port: 5174, proxy: { '/hub/api': process.env.HUB_URL || 'http://localhost:3000' } },
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    rollupOptions: {
      input: {
        index: resolve(import.meta.dirname, 'index.html'),
        flightCalculator: resolve(import.meta.dirname, 'flight-calculator/index.html'),
        acsLoot: resolve(import.meta.dirname, 'acs-loot/index.html'),
        ipmCalculator: resolve(import.meta.dirname, 'ipm-calculator/index.html'),
        battleSimulator: resolve(import.meta.dirname, 'battle-simulator/index.html'),
        moonDestruction: resolve(import.meta.dirname, 'moon-destruction/index.html'),
        autoPlan: resolve(import.meta.dirname, 'auto-plan/index.html'),
        expeditionCalculator: resolve(import.meta.dirname, 'expedition-calculator/index.html'),
        fleetValue: resolve(import.meta.dirname, 'fleet-value/index.html'),
        battleReportCharts: resolve(import.meta.dirname, 'battle-report-charts/index.html'),
        universeStats: resolve(import.meta.dirname, 'universe-stats/index.html'),
      },
    },
  },
});
