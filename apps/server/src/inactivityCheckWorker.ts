import { parentPort, workerData } from 'node:worker_threads';
import { openWorkerDb } from './db.js';
import { primeEconomy } from './repo/economy.js';
import { computeInactivityCheck, type InactivityCheckJob } from './repo/inactivityCheck.js';

/**
 * The inactivity check of the admin panel in a worker thread (see `inactivityCheck` in repo/inactivityCheck.ts): minutes
 * of synchronous work that would otherwise hold up every other request. Reads the hub's database through its own
 * connection and posts the report or the error.
 */
const { file, ctx, economy } = workerData as InactivityCheckJob;
const db = openWorkerDb(file);
try {
  primeEconomy(ctx, economy);
  parentPort!.postMessage({ report: await computeInactivityCheck(db, ctx) });
} catch (err) {
  parentPort!.postMessage({ error: err instanceof Error ? err.message : String(err) });
} finally {
  db.close();
}
