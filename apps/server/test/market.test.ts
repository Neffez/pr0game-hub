import { readFileSync } from 'node:fs';
import { beforeAll, describe, expect, it } from 'vitest';

process.env.WEB_DIR = '/nonexistent';

const { buildApp } = await import('../src/app.js');
const { openDb, now } = await import('../src/db.js');
const { hashPassword } = await import('../src/auth.js');
const { Store } = await import('../src/store.js');
const { localToEpoch, parsePage } = await import('@pr0hub/core');

const fixture = (name: string) => readFileSync(new URL(`../../../packages/parser/test/fixtures/${name}`, import.meta.url), 'utf8');

const db = openDb(':memory:');
const app = buildApp(db, { logger: false });
let groupA = 0;
let carolId = 0;
let carol: Record<string, string>;

async function login(username: string, password: string) {
  const res = await app.inject({ method: 'POST', url: '/hub/api/auth/login', payload: { username, password } });
  return `hub_session=${res.cookies.find((c) => c.name === 'hub_session')!.value}`;
}
const call = (method: string, url: string, headers: Record<string, string>, payload?: object) =>
  app.inject({ method: method as 'GET', url: `/hub/api/u8${url}`, headers, payload });
const rates = () => db.prepare('SELECT metal, crystal, source FROM market_rates WHERE group_id = ? ORDER BY time, id').all(groupA) as any[];

const at = (local: string) => localToEpoch(local, 'Europe/Berlin');
// server time of the page source
const SEEN = at('2027-01-01 13:28:36');
/** Stores a text copy of the exchange seen at `seenAt`, returns the counts. */
function pasteText(seenAt: number) {
  const rec = parsePage({ text: fixture('marketplace-exchange-de.txt') }).records[0];
  if (rec.kind !== 'marketplace') throw new Error('expected marketplace');
  const summary = { pageType: 'marketplace' as const, source: 'text' as const, lang: 'de' as const, warnings: [], counts: {} as any, preview: [] };
  new Store(db, { groupId: groupA, userId: carolId, timezone: 'Europe/Berlin' }, summary).record({ ...rec, seenAt });
  return summary.counts;
}

beforeAll(async () => {
  await app.ready();
  db.prepare('INSERT INTO users (username, password_hash, is_admin) VALUES (?, ?, 1)').run('admin', hashPassword('adminpass'));
  carolId = Number(db.prepare('INSERT INTO users (username, password_hash) VALUES (?, ?)').run('carol', hashPassword('carolpass')).lastInsertRowid);
  const h = { headers: { cookie: await login('admin', 'adminpass') } };
  await app.inject({ method: 'POST', url: '/hub/api/admin/universes', payload: { slug: 'u8', name: 'Universum 8' }, ...h });
  groupA = (await app.inject({ method: 'POST', url: '/hub/api/admin/groups', payload: { universe: 'u8', name: 'A' }, ...h })).json().id;
  db.prepare("INSERT INTO group_members (group_id, user_id, ingame_name) VALUES (?, ?, 'Carol')").run(groupA, carolId);
  carol = { cookie: await login('carol', 'carolpass'), 'x-hub-group': String(groupA) };
});

describe('marketplace', () => {
  it('stores rate, average, amounts on offer and trades of the exchange, bank trades marked', async () => {
    const source = await call('POST', '/ingest', carol, { html: fixture('marketplace-exchange-source.html') });
    expect(source.statusCode).toBe(200);
    expect(source.json().counts).toEqual({ market_rates: { new: 1, duplicate: 0 }, market_trades: { new: 2, duplicate: 0 } });
    expect(source.json().preview[0]).toMatchObject({ kind: 'marketplace', trades: 2, exact: true });
    const market = (await call('GET', '/market', carol)).json();
    expect(market).toMatchObject({
      rate: { m: 2.0642693562886, k: 0.73723905581734, source: 'source', time: SEEN, by: 'carol' },
      syncedAt: SEEN,
      syncedBy: 'carol',
      reference: { m: 2.1642693562886, k: 0.83723905581734 },
      available: { m: null, k: 1_200_000, d: null },
    });
    expect(market.trades).toEqual([
      { time: at('2027-01-01 13:05:02'), give: { res: 'm', amount: 1_000_000 }, want: { res: 'd', amount: 480_000 }, bank: false },
      { time: at('2027-01-01 12:40:07'), give: { res: 'd', amount: 100_000 }, want: { res: 'k', amount: 51_606 }, bank: true },
    ]);
    expect((await call('GET', '/context', carol)).json().marketRate).toMatchObject({ m: 2.0642693562886, source: 'source' });
  });

  it('fills the days without a rate with the closing rates of the game', async () => {
    const history = async () => (await call('GET', '/market', carol)).json().history;
    const current = { time: SEEN, m: 2.0642693562886, k: 0.73723905581734 };
    const [d29, d31] = [{ time: at('2026-12-29 23:59:59'), m: 2.31, k: 0.91 }, { time: at('2026-12-31 23:59:59'), m: 2.12, k: 0.8 }];
    // the days of last year; the day of the sync has its own rate
    expect(await history()).toEqual([d29, d31, current]);
    const add = db.prepare("INSERT INTO market_rates (group_id, time, metal, crystal, source) VALUES (?, ?, 3, 2, ?)");
    // a day with a rate of the group keeps it alone
    const own = at('2026-12-31 08:00:00');
    add.run(groupA, own, 'source');
    expect(await history()).toEqual([d29, { time: own, m: 3, k: 2 }, current]);
    // a rate set by hand holds until the next sync
    db.prepare('UPDATE market_rates SET source = ?, time = ? WHERE time = ?').run('manual', at('2026-12-30 08:00:00'), own);
    expect(await history()).toEqual([d29, { time: at('2026-12-30 08:00:00'), m: 3, k: 2 }, current]);
    db.prepare("DELETE FROM market_rates WHERE source = 'manual'").run();
  });

  it('keeps an exact rate within an hour against a rounded one', () => {
    expect(pasteText(SEEN + 300)).toEqual({ market_rates: { new: 0, duplicate: 1 }, market_trades: { new: 0, duplicate: 2 } });
    expect(rates()).toEqual([{ metal: 2.0642693562886, crystal: 0.73723905581734, source: 'source' }]);
    expect(pasteText(SEEN + 7200).market_rates).toEqual({ new: 1, duplicate: 0 });
    // the same rounded rate again moves the row on instead of adding one
    expect(pasteText(SEEN + 9000).market_rates).toEqual({ new: 0, duplicate: 1 });
    expect(rates().map((r) => r.source)).toEqual(['source', 'text']);
  });

  it('still takes rate and trades of a stored page from before the rework, without touching the latest sync', async () => {
    const res = await call('POST', '/ingest', carol, { html: fixture('marketplace-real-source.html') });
    expect(res.json().counts).toEqual({ market_rates: { new: 1, duplicate: 0 }, market_trades: { new: 2, duplicate: 0 } });
    const market = (await call('GET', '/market', carol)).json();
    expect(market.history[0]).toEqual({ time: at('2026-10-27 21:04:11'), m: 4.055148796006, k: 1.43283508019 });
    expect(market).toMatchObject({ rate: { source: 'text' }, syncedAt: SEEN + 9000, available: { k: 1_200_000 } });
  });

  it('sets the rate by hand', async () => {
    // the copies above were "seen" hours after the page: on the day of the fixture that is later than now
    db.prepare("DELETE FROM market_rates WHERE source = 'text'").run();
    expect((await call('PUT', '/market/rate', carol, { m: 0, k: 1.5 })).statusCode).toBe(400);
    expect((await call('PUT', '/market/rate', carol, { m: 'x', k: 1.5 })).statusCode).toBe(400);
    const res = await call('PUT', '/market/rate', carol, { m: 3.5, k: 1.5 });
    expect(res.statusCode).toBe(200);
    expect(res.json()).toMatchObject({ m: 3.5, k: 1.5, source: 'manual', by: 'carol' });
    const market = (await call('GET', '/market', carol)).json();
    expect(market.rate).toMatchObject({ m: 3.5, k: 1.5, source: 'manual' });
    // the chart's history: every rate, oldest first, the one set by hand last
    expect(market.history.length).toBe(market.rates.length + 2); // the two days of the game's chart
    expect(market.history.at(-1)).toMatchObject({ m: 3.5, k: 1.5 });
    expect(market.history.map((p: any) => p.time)).toEqual([...market.history.map((p: any) => p.time)].sort((a: number, b: number) => a - b));
  });
});
