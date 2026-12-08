import { resourceDeviation, SOLAR_SATELLITE, type ProductionState } from '@pr0hub/core/production';
import { CLASS_BUILDINGS, CLASS_DEFENSE, CLASS_FLEET, CLASS_RESEARCH, CLASS_RESOURCES } from '@pr0hub/core/tech';
import type { GroupContext } from '../context.js';
import type { DB } from '../db.js';
import { economyOf } from './economy.js';
import type { FleetSaveGuess, SpyRow } from './fleetSave.js';

/** Reports further apart tell too little. */
const MAX_GAP = 7 * 86400;

/**
 * - deuterium: only deuterium was used (galaxy view, fuel, phalanx)
 * - spent: metal or crystal was used (construction, also from the queue; a fleet took it along; a raid that left no trace)
 * - raid: resources are missing and the hub has a battle with loot in between, or metal or crystal is missing and
 *   defense or solar satellites were lost (a raid by others)
 * - arrival: more than production makes (transport, returned fleet, cancelled construction)
 */
export type ResourceHint = 'deuterium' | 'spent' | 'raid' | 'arrival';

export interface ResourceChange {
  /** time of the report compared with */
  since: number;
  hints: ResourceHint[];
  /** per resource at least that much more (positive) or less (negative) than production explains */
  diff: Record<901 | 902 | 903, number>;
}

type Sections = SpyRow['sections'];
interface Found {
  report_time: number;
  player_id: number | null;
  sections: Sections;
}

/** Defense (without missiles, which are used up) or solar satellites (which cannot fly) were lost between two reports. */
function defenseLost(a: Sections, b: Sections): boolean {
  const fewer = (cls: number, counts: (id: number) => boolean) =>
    !!a[cls] && !!b[cls] && Object.entries(a[cls]).some(([id, n]) => counts(Number(id)) && (b[cls][id] ?? 0) < n);
  return fewer(CLASS_DEFENSE, (id) => id < 500) || fewer(CLASS_FLEET, (id) => id === SOLAR_SATELLITE);
}

function lastOf(list: Found[], fits: (r: Found) => boolean): Found | undefined {
  for (let i = list.length - 1; i >= 0; i--) if (fits(list[i])) return list[i];
  return undefined;
}

/**
 * Adds to each report what happened to the resources since the report before of the same body and player (see
 * `resourceDeviation`). Null when nothing did or it cannot be told: a planet needs the energy in both reports, and
 * buildings and research known both at or before the older and at or after the newer one.
 */
export function withResourceChanges<T extends SpyRow & { fleetSave: FleetSaveGuess | null }>(db: DB, ctx: GroupContext, rows: T[]): (T & { resourceChange: ResourceChange | null })[] {
  const g = ctx.groupId;
  const economy = economyOf(db, ctx);
  const parse = (list: unknown[]) => (list as { report_time: number; player_id: number | null; sections: string }[]).map((r) => ({ ...r, sections: JSON.parse(r.sections) as Sections }));
  const byBody = db.prepare(
    `SELECT report_time, player_id, sections FROM spy_reports WHERE group_id = ? AND g = ? AND s = ? AND p = ? AND planet_type = ? ORDER BY report_time`,
  );
  const byPlayer = db.prepare(
    `SELECT report_time, player_id, sections FROM spy_reports
     WHERE group_id = ? AND player_id = ? AND json_extract(sections, '$."${CLASS_RESEARCH}"') IS NOT NULL ORDER BY report_time`,
  );
  const looted = db.prepare(
    `SELECT 1 FROM battle_reports WHERE group_id = ? AND g = ? AND s = ? AND p = ? AND planet_type = ? AND COALESCE(time, created_at) > ?
       AND COALESCE(time, created_at) <= ? AND loot_metal + loot_crystal + loot_deuterium > 0 LIMIT 1`,
  );
  const lists = new Map<string, Found[]>();
  const listOf = (key: string, load: () => Found[]) => {
    let list = lists.get(key);
    if (!list) lists.set(key, (list = load()));
    return list;
  };
  /** the section in the newest report up to `from` and in the oldest one from `to` on */
  const around = (list: Found[], cls: number | string, from: number, to: number) => {
    const has = (r: Found) => !!r.sections[cls];
    const a = lastOf(list, (r) => r.report_time <= from && has(r));
    const b = list.find((r) => r.report_time >= to && has(r));
    return a && b ? ([a.sections[cls], b.sections[cls]] as const) : null;
  };

  const changeOf = (r: T): ResourceChange | null => {
    const after = r.sections[CLASS_RESOURCES];
    if (!after || r.player_id == null) return null;
    const body = listOf(`${r.g}:${r.s}:${r.p}:${r.planet_type}`, () => parse(byBody.all(g, r.g, r.s, r.p, r.planet_type)));
    const prev = lastOf(body, (x) => x.report_time < r.report_time && !!x.sections[CLASS_RESOURCES]);
    if (!prev || prev.player_id !== r.player_id || r.report_time - prev.report_time > MAX_GAP) return null;
    const before = prev.sections[CLASS_RESOURCES];
    let planet: Parameters<typeof resourceDeviation>[0]['planet'] = null;
    if (r.planet_type === 'planet') {
      // without the universe's speed every production would be a guess
      if (economy.speedSource === 'default' || before[911] == null || after[911] == null) return null;
      const own = body.filter((x) => x.player_id === r.player_id);
      const levels = around(own, CLASS_BUILDINGS, prev.report_time, r.report_time);
      const research = around(listOf(`p${r.player_id}`, () => parse(byPlayer.all(g, r.player_id))), CLASS_RESEARCH, prev.report_time, r.report_time);
      if (!levels || !research) return null;
      const state = (k: 0 | 1, sections: Sections): ProductionState => {
        const fleet = sections[CLASS_FLEET];
        return { levels: levels[k], research: research[k], energy: sections[CLASS_RESOURCES][911], satellites: fleet ? (fleet[SOLAR_SATELLITE] ?? 0) : undefined };
      };
      const bonus = ctx.universe.settings.positionBonus?.[String(r.p)];
      planet = {
        start: state(0, prev.sections),
        end: state(1, r.sections),
        position: r.p,
        resourceSpeed: economy.resourceSpeed,
        storageFactor: economy.storageFactor,
        bonus: bonus ? { 901: bonus[0], 902: bonus[1], 903: bonus[2] } : undefined,
      };
    }
    const diff = resourceDeviation({ before, after, seconds: r.report_time - prev.report_time, planet });
    const hints: ResourceHint[] = [];
    const values = Object.values(diff);
    // a fleet save in between explains what is missing and has its own hint
    if (values.some((v) => v < 0) && !(r.fleetSave && r.fleetSave.to >= prev.report_time)) {
      if (looted.get(g, r.g, r.s, r.p, r.planet_type, prev.report_time, r.report_time)) hints.push('raid');
      else if (diff[901] < 0 || diff[902] < 0) hints.push(defenseLost(prev.sections, r.sections) ? 'raid' : 'spent');
      else hints.push('deuterium');
    }
    if (values.some((v) => v > 0)) hints.push('arrival');
    return hints.length ? { since: prev.report_time, hints, diff } : null;
  };
  return rows.map((r) => ({ ...r, resourceChange: changeOf(r) }));
}
