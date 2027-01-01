import type { Coords, Lang, LocalDateTime } from './util.js';

export type PlanetType = 'planet' | 'moon';

/** 1 total, 2 fleet, 3 research, 4 buildings, 5 defense, 6 honor, 7 units (game `type`; dropdown lists units before honor). */
export type StatsType = 1 | 2 | 3 | 4 | 5 | 6 | 7;
export const STATS_TYPES: Record<StatsType, string> = {
  1: 'total',
  2: 'fleet',
  3: 'research',
  4: 'buildings',
  5: 'defense',
  6: 'honor',
  7: 'units',
};

/** Normalized status flags (language independent). */
export type PlayerStatus = 'inactive' | 'longinactive' | 'vacation' | 'banned' | 'noob' | 'strong';

export interface StatsRow {
  rank: number;
  /** positive = climbed. Only available from HTML (tooltip). */
  rankChange: number | null;
  ingameId: number | null;
  name: string;
  status: PlayerStatus[];
  allyId: number | null;
  allyName: string | null;
  /** may be negative for honor points */
  points: number;
  /** honor title shown in front of the name in the honor points ranking (e.g. "Groß-Imperator") */
  title?: string | null;
  /** alliance ranking: number of members */
  members?: number | null;
}

export interface StatsRecord {
  kind: 'stats';
  who: 'player' | 'alliance';
  /** null when it could not be determined (plain text) - caller must supply it. */
  type: StatsType | null;
  statTime: LocalDateTime | null;
  rows: StatsRow[];
}

export interface SpyReportRecord {
  kind: 'spy';
  msgId: number | null;
  coords: Coords;
  planetType: PlanetType;
  planetName: string;
  playerName: string;
  reportTime: LocalDateTime | null;
  /** class -> (element id -> amount). Presence of a class means the section was visible. */
  sections: Record<number, Record<number, number>>;
  destroyChance: number | null;
  probesDestroyed: boolean;
}

export interface BattleRecord {
  kind: 'battle';
  msgId: number | null;
  reportId: string | null;
  time: LocalDateTime | null;
  coords: Coords;
  planetType: PlanetType;
  /** from the reader's perspective (css class on the title) */
  outcome: 'win' | 'lose' | 'draw' | null;
  lostAttacker: number;
  lostDefender: number;
  loot: { metal: number; crystal: number; deuterium: number };
  debris: { metal: number; crystal: number };
}

export type ExpoEventType = 'Res' | 'Ships' | 'Pirates' | 'Aliens' | 'Fast' | 'Slow' | 'BlackHole' | 'Nothing';
export type ExpoSize = 'Small' | 'Medium' | 'Big' | 'None';
/** Depletion hint from the probe logbook. 'none' = probe present and no hint (<=10 expos, no depletion). */
export type ExpoDepletion = 'none' | 'few' | 'medium' | 'many' | null;

export interface ExpeditionRecord {
  kind: 'expedition';
  msgId: number | null;
  time: LocalDateTime | null;
  coords: Coords | null;
  event: ExpoEventType;
  size: ExpoSize;
  factor: number | null;
  depletion: ExpoDepletion;
  foundResources: Record<number, number>;
  foundShips: Record<number, number>;
  /**
   * units the own fleet lost in a fight with pirates or aliens (the "attacker" losses of the embedded battle summary:
   * metal and crystal of the destroyed ships), 0 without a fight or losses
   */
  lostUnits: number;
}

export interface HostileSpyRecord {
  kind: 'hostileSpy';
  msgId: number | null;
  time: LocalDateTime | null;
  fromPlanetName: string;
  fromPlayerName: string;
  fromCoords: Coords;
  fromType: PlanetType;
  targetPlanetName: string;
  targetCoords: Coords;
  targetType: PlanetType;
}

/** Recycling report (transport message): collected debris and what the field held in total. */
export interface RecycleRecord {
  kind: 'recycle';
  msgId: number | null;
  time: LocalDateTime | null;
  coords: Coords;
  metal: number;
  crystal: number;
  /**
   * debris field before collecting; null when the report leaves it out (game versions since September 2026) and
   * recyclers are still needed (the server estimates it from `recyclersNeeded`)
   */
  totalMetal: number | null;
  totalCrystal: number | null;
  /** recyclers still needed for the rest of the field (the line after the report), when it was found */
  recyclersNeeded?: number;
}

/**
 * Return of an attack (transport message "Fleet return"): what one fleet carries home from the target (its loot, plus
 * what it carried on the way out), by target and home planet.
 */
export interface FleetReturnRecord {
  kind: 'fleetReturn';
  msgId: number | null;
  time: LocalDateTime | null;
  target: Coords;
  home: Coords;
  metal: number;
  crystal: number;
  deuterium: number;
}

/**
 * Transport message: a fleet delivered resources from one planet to another. `own`: the sender's copy (the target's
 * type is named), `foreign`: the receiver's copy of a peaceful fleet.
 */
export interface TransportRecord {
  kind: 'transport';
  msgId: number | null;
  time: LocalDateTime | null;
  side: 'own' | 'foreign';
  from: Coords;
  to: Coords;
  toType: PlanetType | null;
  metal: number;
  crystal: number;
  deuterium: number;
}

/**
 * Interplanetary missiles hit a planet: how many, from which planet, and what they did: `hit` (some got through, the
 * destroyed units in `losses`), `intercepted` (all of them), `noDefense` (nothing to destroy), null when the text
 * ends before the result.
 */
export interface MissileImpactRecord {
  kind: 'missileImpact';
  msgId: number | null;
  time: LocalDateTime | null;
  count: number;
  from: Coords;
  target: Coords;
  result: 'hit' | 'intercepted' | 'noDefense' | null;
  /** missiles intercepted by anti-ballistic missiles; null when the message doesn't say */
  intercepted: number | null;
  /** destroyed units by id (defense and missiles) */
  losses: Record<number, number>;
}

/** A recycler fleet came home with its cargo. */
export interface RecycleReturnRecord {
  kind: 'recycleReturn';
  msgId: number | null;
  time: LocalDateTime | null;
  home: Coords;
  metal: number;
  crystal: number;
  deuterium: number;
}

/** Sender or recipient of a player message: name, plus the main planet when the game shows it. */
export interface MessageParty {
  name: string;
  coords: Coords | null;
}

/** Message between players ("Spieler Nachrichten"), received or sent; the game keeps a copy for both sides. */
export interface PlayerMessageRecord {
  kind: 'playerMessage';
  msgId: number | null;
  time: LocalDateTime | null;
  from: MessageParty;
  to: MessageParty[];
  subject: string;
  /** plain text, line breaks kept */
  body: string;
  /**
   * Conversation in the mailbox of the one who copied it (`u_<id of its first message>`), from the reply link; the other
   * side's copy has another id. HTML only.
   */
  thread: string | null;
  /** in-game id of the conversation partner of the one who copied it (reply link), also on their own sent messages */
  partnerId: number | null;
}

export interface GalaxyRow {
  position: number;
  planetName: string;
  moon: boolean;
  /** moon name (alt text of the moon image in the galaxy HTML) */
  moonName?: string | null;
  /** moon diameter in km (moon tooltip of the galaxy HTML); missing where the source has none */
  moonDiameter?: number | null;
  destroyed: boolean;
  playerId: number | null;
  playerName: string | null;
  status: PlayerStatus[];
  allyId: number | null;
  allyTag: string | null;
  /** universe.json carries the alliance name instead of the tag */
  allyName?: string | null;
  debris: { metal: string; crystal: string } | null;
  /**
   * activity mark behind the planet name: minutes since the planet was last active, 0 for "(*)" (under 15 minutes);
   * null without a mark, missing where the source has none (universe.json, empty positions)
   */
  activity?: number | null;
}

export interface GalaxyRecord {
  kind: 'galaxy';
  g: number;
  s: number;
  rows: GalaxyRow[];
  /** when the system was seen (epoch seconds, universe.json); default: `pageTime`, else the time of the paste */
  seenAt?: number;
  /** server time of the page (script of the page source, else the "Serverzeit" header of a copy) */
  pageTime?: string | null;
  /**
   * Copied text cut off before the end of the system: positions after this one were not seen, so they say nothing
   * (not empty). Missing when the whole system was seen.
   */
  lastPosition?: number;
}

export interface EmpirePlanet {
  name: string;
  coords: Coords;
  /** moons share the coordinates of their planet */
  type: PlanetType;
  /** element id -> amount / level */
  values: Record<number, number>;
  /** max temperature (°C) */
  temp?: number;
  fields?: { used: number; max: number };
  /** resources 901-903 and net energy 911 at page time */
  resources?: Record<number, number>;
  /** production per hour (only when "Produktion /h" is enabled on the empire page) */
  perHour?: Record<number, number>;
  /** production setting of the mines in percent per resource 901-903 (with "Produktion /h", page source only) */
  production?: Record<number, number>;
  /** production per hour lost to missing energy, 901-903 (positive; only resources that lose some) */
  energyLoss?: Record<number, number>;
  /** energy efficiency in percent (only below 100 %) */
  energyEfficiency?: number;
  /** solar satellites needed to cover the missing energy (only when energy is short) */
  satellitesNeeded?: number;
  /** building in the queue (⬆): element and target level */
  building?: { id: number; level: number } | null;
  /** ships/defense in the shipyard queue (⬆): element -> amount */
  shipyard?: Record<number, number>;
}

export interface EmpireRecord {
  kind: 'empire';
  planets: EmpirePlanet[];
  /** research levels (account wide) */
  research: Record<number, number>;
  /** research in progress (⬆) */
  researchQueue?: { id: number; level: number; coords: Coords | null } | null;
  /** resources on fleets in flight (✈), 901-903 */
  flying?: Record<number, number>;
  /** ships on fleets in flight (✈): element -> amount (missing in records parsed before it was read) */
  flyingShips?: Record<number, number>;
  /** server time of the page (local game time) */
  pageTime?: string | null;
  /** planet selected in the game header with its storage capacity (resource bar) */
  active?: { coords: Coords; type: PlanetType; storage: Record<number, number> } | null;
}

/** Building on the buildings page of one planet/moon: level, cost and build time of the next level. */
export interface BuildingsEntry {
  id: number;
  level: number;
  /** cost of the next level (after the queue) as the game shows it (catch-up bonus included), 901-903 and 911 */
  cost: Record<number, number>;
  /** build time of the next level in seconds */
  time: number | null;
  /** "Busy": research (TechnoDome, lab) or the shipyard (nanite factory, shipyard) is working */
  busy?: boolean;
  /**
   * the element's own catch-up bonus in percent ("Bonus: 3.39 %") when the page shows one: it differs from the
   * general bonus near a record level, and the game shows it only when the element can be built now
   */
  catchUp?: number;
}

/** Game buildings page (page=buildings) of the selected planet/moon. */
export interface BuildingsRecord {
  kind: 'buildings';
  coords: Coords;
  type: PlanetType;
  pageTime: string | null;
  /** resource bar: amounts, storage capacity and production per hour (basic income included) of 901-903 */
  resources: Record<number, number>;
  storage: Record<number, number>;
  perHour: Record<number, number>;
  /** catch-up bonus in percent as shown (rounded to 2 decimals), null if the universe has none */
  catchUp: number | null;
  /** used and maximum fields of the planet/moon */
  fields?: { used: number; max: number } | null;
  buildings: BuildingsEntry[];
  /** build queue, first entry in progress; `end` epoch seconds when shown */
  queue: { id: number; level: number; destroy: boolean; end: number | null }[];
}

/** Game research page (page=research) on the selected planet: levels are account wide, costs and time this planet's. */
export interface ResearchRecord {
  kind: 'research';
  coords: Coords;
  type: PlanetType;
  pageTime: string | null;
  resources: Record<number, number>;
  storage: Record<number, number>;
  perHour: Record<number, number>;
  catchUp: number | null;
  /** a research lab or TechnoDome is being built: research is blocked */
  labBusy: boolean;
  /** the planet has no research lab */
  noLab: boolean;
  /** research levels with cost and time of the next level (`busy` unused) */
  research: BuildingsEntry[];
  /** account wide research queue, first in progress; `end` epoch seconds */
  queue: { id: number; level: number; end: number | null }[];
  /**
   * own levels the requirement lines show ("Forschungslabor (Stufe 10/5)"): the planet's lab and research the page
   * leaves out (the game's "hide useless")
   */
  known?: Record<number, number>;
}

/**
 * Game shipyard page (page=shipyard) of the selected planet/moon, either of its lists: ships (`mode` fleet) or
 * defense and missiles (`mode` defense).
 */
export interface ShipyardRecord {
  kind: 'shipyard';
  coords: Coords;
  type: PlanetType;
  pageTime: string | null;
  mode: 'fleet' | 'defense';
  resources: Record<number, number>;
  storage: Record<number, number>;
  perHour: Record<number, number>;
  /** units of this list on the planet: every unit the page shows, also with 0 */
  units: Record<number, number>;
  /**
   * the planet's shipyard queue in its order, ships and defense alike (the first entry is being built); null when the
   * copy has no page scripts (the queue is only in them), so nothing is known about it
   */
  queue: { id: number; count: number }[] | null;
}

export interface OverviewQueue {
  kind: 'building' | 'research' | 'shipyard';
  coords: Coords;
  type: PlanetType;
  /** element id; level = target level, for the shipyard the amount of the current batch */
  id: number;
  level: number;
  destroy: boolean;
  /** remaining seconds at page time */
  seconds: number;
}

/** Game overview page: what is being built where and how long it still takes. */
export interface OverviewRecord {
  kind: 'overview';
  pageTime: string | null;
  current: { coords: Coords; type: PlanetType } | null;
  queues: OverviewQueue[];
  /** catch-up bonus in percent (cost and build time reduction), null if the universe has none */
  catchUp: number | null;
}

/** Start or target of a fleet movement; `type` null for a plain position (expedition, colonization). */
export interface FleetBody {
  coords: Coords;
  type: PlanetType | 'debris' | null;
  name: string | null;
}

/** One event of the overview's fleet list. */
export interface FleetMovement {
  /**
   * own fleet, hostile fleet heading for one of the own planets (attack, ACS attack, spying, …), or another fleet
   * (peaceful, or an ACS fleet attacking someone else)
   */
  owner: 'own' | 'hostile' | 'foreign';
  /** owner of a foreign fleet when the text names it */
  player: string | null;
  /** game mission id (1 attack, 3 transport, 4 deploy, 15 expedition …), null if unknown */
  mission: number | null;
  /** mission as shown in the game */
  missionName: string;
  /** flying to the target, flying back, or holding at the target (expedition, ACS defend) */
  phase: 'out' | 'return' | 'hold';
  /** where the fleet comes from and where this flight ends (a returning fleet flies from its target home) */
  from: FleetBody;
  to: FleetBody | null;
  /** element id -> amount (empty when the game doesn't show them) */
  ships: Record<number, number>;
  /** cargo 901-903 when shown */
  resources: Record<number, number> | null;
  /** remaining seconds at page time */
  seconds: number;
  /** arrival clock from copied text ("HH:MM:SS", game time), refines `seconds`; day prefix "nT" is not stored */
  clock: string | null;
  /**
   * ACS: the fleets of one ACS share one event (one timer) in the game; they get the same number here, the first one
   * is the lead (mission attack). null for a fleet on its own.
   */
  acs: number | null;
}

/** Fleet movements of the game overview ("Ereignisse"), also when only that list was copied. */
export interface FleetsRecord {
  kind: 'fleets';
  pageTime: string | null;
  fleets: FleetMovement[];
}

export interface BattleHallEntry {
  reportId: string;
  rank: number;
  attackers: string[];
  defenders: string[];
  winner: 'attacker' | 'defender' | 'draw' | null;
  time: LocalDateTime | null;
  units: number;
}

/** Battle Hall page: up to 100 top battle reports of the selected time frame. */
export interface BattleHallRecord {
  kind: 'battleHall';
  /** 0 all, 1 day, 2 week, 3 month */
  timeframe: number | null;
  /**
   * The page's farewell ("Abschiede", memorial) filter: 0 all (flag unknown per row), 1 hidden (no entry is a farewell),
   * 2 only (every entry is a farewell); null when the page has no filter (text copy, older pages).
   */
  memorial: number | null;
  /**
   * The universe the page shows, from its universe select (the game's id and its configured name, e.g. 8 and
   * "Universe 8"); only on pages with that select (the public page of a game with several universes).
   */
  universe?: { id: number; name: string };
  entries: BattleHallEntry[];
}

export type MarketRes = 'm' | 'k' | 'd';

/** One open offer of the resource market before its rework of January 2027: `give` is offered for `want`. */
export interface MarketOffer {
  /** the game's offer id (page source only) */
  id: number | null;
  give: { res: MarketRes; amount: number };
  want: { res: MarketRes; amount: number };
  /** exchange rate at the reference rate (offered value / asked value in deuterium), null when not shown */
  ratio: number | null;
  /** seconds until the offer ends, from the page time */
  endsIn: number;
  /** offered by the own alliance or one with an accepted pact up to trade alliance (game class `trade-ally`) */
  ally: boolean;
}

/** One resource trade of the market history (the game lists the universe's last 20 trades, before its rework 40). */
export interface MarketTrade {
  /** when it was made: epoch seconds from the page source (before the rework), else the shown date */
  epoch: number | null;
  time: LocalDateTime | null;
  give: { res: MarketRes; amount: number };
  want: { res: MarketRes; amount: number };
  /** `give` went to the game's bank, which pays clearly less than the market rate */
  bank: boolean;
}

/**
 * Metal and crystal per 1 deuterium; exact from the page source, else rounded as a copied page shows it or, before the
 * market's rework, estimated from the offers (null when unknown).
 */
export interface MarketRate {
  m: number | null;
  k: number | null;
  exact: boolean;
}

/**
 * Game records page (page=records): the record level of each building and research in the universe as of the last
 * statistics update; the catch-up bonus shrinks near it.
 */
export interface RecordsRecord {
  kind: 'records';
  pageTime: string | null;
  /** element id (buildings, research) -> record level, 0 when nobody has it yet */
  levels: Record<number, number>;
}

/** Marketplace page: the market rate, the trade history and, before the market's rework, the open resource offers. */
export interface MarketplaceRecord {
  kind: 'marketplace';
  rate: MarketRate | null;
  pageTime: LocalDateTime | null;
  offers: MarketOffer[];
  /** trade history (newest first) */
  trades: MarketTrade[];
  /** when the page was seen (epoch seconds) when the page carries no server time; default: time of the paste */
  seenAt?: number;
}

export interface CombatFleet {
  side: 'attacker' | 'defender';
  name: string;
  /** planet or moon the fleet comes from (the defenders: where they stand), null when the page hides the coordinates */
  from: { coords: Coords; type: 'planet' | 'moon' } | null;
  /** weapons, shields, armour (109-111) by the percentages in the report (100 % plus 10 % per level), when shown */
  research?: Record<number, number>;
  /** element id -> amount before the battle / after the last round */
  start: Record<number, number>;
  end: Record<number, number>;
  /**
   * defence of the attacked planet repaired after the battle (element id -> structures, every defence type it had,
   * 0 when none was repaired); the structures lost are start - end - repaired
   */
  repaired?: Record<number, number>;
}

/** Battle report page (compact: participants, fleets before/after, outcome). */
export interface CombatReportRecord {
  kind: 'combatReport';
  /** battle report intro is the moon-destruction variant (Death Stars vs. moon) */
  moonDestruction?: boolean;
  reportId: string | null;
  time: LocalDateTime | null;
  winner: 'attacker' | 'defender' | 'draw';
  rounds: number;
  lost: { attacker: number; defender: number };
  debris: { metal: number; crystal: number };
  /** attacked planet or moon (last defender: fleets holding there come first), null when the page hides the coordinates */
  target: { coords: Coords; type: 'planet' | 'moon' } | null;
  /** resources the attackers captured (all fleets together; 0 when the attacker did not win) */
  loot: { metal: number; crystal: number; deuterium: number };
  fleets: CombatFleet[];
  /** moon chance of the battle in percent (`sys_moonproba`), null when the report shows none (moon destruction) */
  moonChance?: number | null;
  /** extra chance of the cascading moon chance (`additionalChance`, "… % + 5 %") */
  moonExtra?: number;
  /** the battle created a moon (`sys_moonbuilt`) */
  moonCreated?: boolean;
}

/** Player profile popup (`page=playerCard`): home planet (not the whole colony list) and the fight statistics. */
export interface PlayerCardRecord {
  kind: 'playerCard';
  ingameId: number | null;
  name: string;
  planetName: string | null;
  coords: Coords;
  allyId: number | null;
  allyName: string | null;
  /** the fight statistics, when the card shows them (hidden by the player's settings: left out) */
  combat?: PlayerCardCombat;
}

/** Units in metal + crystal value, as the game counts them. */
export interface PlayerCardUnits {
  destroyed: number;
  lost: number;
  debrisMetal: number;
  debrisCrystal: number;
}

/** Fight statistics of a player card. */
export interface PlayerCardCombat {
  wins: number;
  draws: number;
  losses: number;
  /** "… war an folgenden Zerstörungen beteiligt": the whole side of every fight the player took part in */
  involved: PlayerCardUnits;
  /** "… hat real folgendes selbst zerstört": what the player's own fleets destroyed and lost */
  real: PlayerCardUnits;
}

export type HubRecord =
  | StatsRecord
  | SpyReportRecord
  | BattleRecord
  | ExpeditionRecord
  | HostileSpyRecord
  | RecycleRecord
  | FleetReturnRecord
  | TransportRecord
  | MissileImpactRecord
  | RecycleReturnRecord
  | PlayerMessageRecord
  | GalaxyRecord
  | EmpireRecord
  | OverviewRecord
  | BuildingsRecord
  | ResearchRecord
  | ShipyardRecord
  | FleetsRecord
  | BattleHallRecord
  | CombatReportRecord
  | MarketplaceRecord
  | PlayerCardRecord
  | RecordsRecord;

export type PageType = 'stats' | 'messages' | 'galaxy' | 'empire' | 'overview' | 'buildings' | 'research' | 'shipyard' | 'fleets' | 'phalanx' | 'battleHall' | 'combatReport' | 'marketplace' | 'playerCard' | 'records' | 'unknown';

export interface ParseResult {
  pageType: PageType;
  lang: Lang;
  source: 'html' | 'text' | 'json';
  records: HubRecord[];
  /** stable codes, translated by the web app (e.g. `stats_category_unknown`) */
  warnings: string[];
}
