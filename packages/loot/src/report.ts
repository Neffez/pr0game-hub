import type { CombatReportRecord } from '@pr0hub/core/combat';
import { MAX_PARTICIPANTS } from './settle.js';
import type { LootState } from './input.js';
import type { Battle, Ships } from './types.js';

/** A parsed battle report (`parseCombatReportText` of `@pr0hub/core/combat`), the parts a settlement needs. */
export type ReportInput = Pick<CombatReportRecord, 'time' | 'loot' | 'fleets'> & Partial<Pick<CombatReportRecord, 'debris'>>;

export type ReportResult = { battle: Battle; added: string[]; skipped: string[] };

/** Side of the settling players: attackers (ACS attack) or defenders (ACS defence, a hold). */
export type ReportSide = 'attacker' | 'defender';

/** Ships only (defence structures count only with the repair table, see `defenderUnits`). */
const shipsOnly = (s: Ships): Ships => Object.fromEntries(Object.entries(s).filter(([id]) => Number(id) >= 200 && Number(id) < 300));

/**
 * A defender's units in a hold: the ships, and the attacked planet's defence when the report shows what was repaired
 * (lost are the destroyed structures not repaired; repaired ones cost nothing).
 */
function defenderUnits(f: ReportInput['fleets'][number]): { start: Ships; end: Ships } {
  const start = shipsOnly(f.start);
  const end = shipsOnly(f.end);
  for (const [id, repaired] of Object.entries(f.repaired ?? {})) {
    const before = f.start[Number(id)] ?? 0;
    if (before <= 0) continue;
    start[Number(id)] = before;
    end[Number(id)] = Math.min(before, (f.end[Number(id)] ?? 0) + repaired);
  }
  return { start, end };
}

/** Game time "YYYY-MM-DD HH:MM:SS" as epoch seconds, read in the local time zone (the game shows the player's time). */
export function localEpoch(local: string | null): number | null {
  if (!local) return null;
  const t = Date.parse(local.replace(' ', 'T'));
  return Number.isFinite(t) ? t / 1000 : null;
}

/** Fresh id for a participant or helper that is not used in `state`. */
export function newId(state: LootState, prefix: string): string {
  const used = new Set([...state.participants, ...state.helpers].map((p) => p.id));
  let n = used.size + 1;
  while (used.has(`${prefix}${n}`)) n++;
  return `${prefix}${n}`;
}

const addShips = (a: Ships, b: Ships): Ships => {
  const out: Ships = { ...a };
  for (const [id, n] of Object.entries(b)) out[Number(id)] = (out[Number(id)] ?? 0) + n;
  return out;
};

/** Names in battle reports (lower case) -> participant id, e.g. the in-game names the hub knows of its members. */
export type ReportNames = ReadonlyMap<string, string>;

/**
 * Side of the settling players in a report: the one with fleets of `known` people. `fallback` when that is neither or
 * both. A settlement can mix both, e.g. a hold followed by an attack on the attacker's recyclers.
 */
export function reportSide(report: Pick<ReportInput, 'fleets'>, known: ReportNames, fallback: ReportSide): ReportSide {
  const fought = (side: ReportSide) => report.fleets.some((f) => f.side === side && known.has(f.name.toLowerCase()));
  const attacked = fought('attacker');
  return attacked === fought('defender') ? fallback : attacked ? 'attacker' : 'defender';
}

/**
 * Removes the participants of a battle that was replaced (`was`) who are in no other battle, recycling row or transfer
 * any more, except those in `keep`.
 */
export function dropUnused(state: LootState, was: Battle, keep: ReadonlySet<string>): void {
  const used = new Set([
    ...keep,
    ...state.battles.flatMap((b) => b.fleets.map((f) => f.participant)),
    ...state.recycling.map((r) => r.by),
    ...(state.transfers ?? []).flatMap((x) => [x.from, x.to]),
  ]);
  const gone = new Set(was.fleets.map((f) => f.participant).filter((id) => !used.has(id)));
  if (gone.size) state.participants = state.participants.filter((p) => !gone.has(p.id));
}

/**
 * Takes a battle report into the state: the fleets of `side` (attackers, or the defenders of a hold) are matched to
 * participants by name or `names` (case-insensitive; new ones are added with an id `<prefix><n>` up to the ACS limit, an unnamed
 * participant row is filled first), several fleets of one player are summed up. Defenders count with their ships
 * only and capture no loot (only the debris is shared). Changes only `state.participants`; the caller puts the
 * returned battle in place.
 */
export function battleFromReport(
  state: LootState, report: ReportInput, toEpoch = localEpoch, prefix = 'p', side: ReportSide = 'attacker',
  names: ReportNames = new Map(),
): ReportResult {
  const added: string[] = [];
  const skipped: string[] = [];
  const ids = new Set(state.participants.map((p) => p.id));
  const byName = new Map([
    ...state.participants.filter((p) => p.name).map((p): [string, string] => [p.name.toLowerCase(), p.id]),
    ...[...names].filter(([, id]) => ids.has(id)),
  ]);
  const fleets = new Map<string, { start: Ships; end: Ships }>();
  for (const f of report.fleets) {
    if (f.side !== side) continue;
    const { start, end } = side === 'defender' ? defenderUnits(f) : f;
    if (side === 'defender' && !Object.keys(start).length) continue;
    let id = byName.get(f.name.toLowerCase());
    if (!id) {
      const blank = state.participants.find((p) => !p.name);
      if (blank) {
        blank.name = f.name;
        id = blank.id;
      } else if (state.participants.length < MAX_PARTICIPANTS) {
        id = newId(state, prefix);
        state.participants.push({ id, name: f.name, flightDeut: 0, recDeut: 0, missiles: 0 });
      } else {
        skipped.push(f.name);
        continue;
      }
      byName.set(f.name.toLowerCase(), id);
      added.push(f.name);
    }
    const cur = fleets.get(id) ?? { start: {}, end: {} };
    fleets.set(id, { start: addShips(cur.start, start), end: addShips(cur.end, end) });
  }
  return {
    battle: {
      time: toEpoch(report.time),
      loot: side === 'attacker' ? { m: report.loot.metal, k: report.loot.crystal, d: report.loot.deuterium } : { m: 0, k: 0, d: 0 },
      fleets: [...fleets].map(([participant, f]) => ({ participant, start: f.start, end: f.end })),
      ...(report.debris ? { debris: { m: report.debris.metal, k: report.debris.crystal } } : {}),
    },
    added,
    skipped,
  };
}
