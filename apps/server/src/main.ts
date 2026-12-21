import { join } from 'node:path';
import { buildApp } from './app.js';
import { config } from './config.js';
import { startCrawler } from './crawler.js';
import { openDb } from './db.js';
import { startHallPoller } from './hallPoller.js';
import { events } from './events.js';
import { startMonitor } from './monitor.js';
import { groupSignals } from './repo/inactivity.js';
import { startSignalRefresh } from './repo/inactivityCache.js';
import { startUniverseStatsPoller } from './universeStats.js';

const db = openDb(join(config.dataDir, 'hub.db'));
const app = buildApp(db);

const stopCrawler = startCrawler(db, app.log);
const stopHallPoller = startHallPoller(db, app.log);
const stopUniverseStats = startUniverseStatsPoller(db, app.log);
const stopReminders = app.push.start();
const stopDiscordReminders = app.discord.start();
const stopMonitor = startMonitor(db, app.log);
// inactivity signals collected again after pastes, so the overview finds them ready
const stopSignalRefresh = startSignalRefresh(db, events, (ctx) => groupSignals(db, ctx, ctx.now), app.log);

const shutdown = async () => {
  stopCrawler();
  stopHallPoller();
  stopUniverseStats();
  stopReminders();
  stopDiscordReminders();
  stopMonitor();
  stopSignalRefresh();
  await app.close();
  db.close();
  process.exit(0);
};
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);

await app.listen({ port: config.port, host: config.host });
