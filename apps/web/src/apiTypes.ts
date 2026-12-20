/**
 * Names for the API answers the web app reads, from the types generated out of `apps/server/openapi.yaml`
 * (`@pr0hub/api-types`; the server tests check every answer against that spec). Add a name here instead of writing
 * the shape by hand; `ApiResponse<'/api/{uni}/…'>` gives the answer of any operation.
 */
import type { ApiResponse, Schema } from '@pr0hub/api-types';
import type { UnitOverrides } from '@pr0hub/core/units';
import type { UniverseSettings } from '@pr0hub/core/universe';
import type { Overrides } from '@pr0hub/loot';
import type { BuildOrder } from '@pr0hub/planner';

export type { ApiResponse, Schema } from '@pr0hub/api-types';

export type Raids = Schema<'Raids'>;
export type RaidReport = Schema<'RaidReport'>;
export type PirateRaids = Schema<'PirateRaids'>;
export type RaidsPerUser = Raids['perUser'][number];
export type RecycleReport = Schema<'RecycleReport'>;
export type MissileImpact = Schema<'MissileImpact'>;

export type Expeditions = Schema<'Expeditions'>;
export type Expedition = Schema<'Expedition'>;
export type ExpeditionsPerUser = Expeditions['perUser'][number];

export type Deck = Schema<'Deck'>;

export type PlayerDetails = Schema<'PlayerDetails'>;
export type PlayerScore = PlayerDetails['history'][number];
export type PlayerPlanet = PlayerDetails['planets'][number];

export type AllianceMember = Schema<'AllianceMember'>;

export type Threat = Schema<'Threat'>;
export type Threats = ApiResponse<'/api/{uni}/threats'>;
export type DefenseRisk = ApiResponse<'/api/{uni}/defense-risk'>;

export type Colonize = ApiResponse<'/api/{uni}/colonize'>;
export type ColonySystem = Colonize['systems'][number];
export type RiskBody = DefenseRisk['planets'][number];

/**
 * The stored build order with its revision. `order` takes the planner's type: the spec's step and base maps are looser
 * than what the planner validates and simulates.
 */
export type StoredBuildOrder = Omit<NonNullable<Schema<'StoredBuildOrder'>>, 'order'> & { order: BuildOrder };
/** The answer of the build order's GET and writes (`buildOrder` with the planner's order type). */
export type BuildOrderAnswer = Omit<Schema<'BuildOrderAnswer'>, 'buildOrder'> & { buildOrder: StoredBuildOrder | null };

export type SyncHints = ApiResponse<'/api/{uni}/sync-hints'>;
export type SyncHint = Schema<'SyncHint'>;
export type OwnSyncTimes = SyncHints['times'];
export type IngestSummary = Schema<'IngestSummary'>;
export type Contributors = ApiResponse<'/api/{uni}/contributors'>;
export type Stats = ApiResponse<'/api/{uni}/stats'>;
export type StatsChange = ApiResponse<'/api/{uni}/stats/change'>;
export type Freshness = Schema<'Freshness'>;
export type Activity = ApiResponse<'/api/{uni}/activity'>;
export type HubActivity = ApiResponse<'/api/{uni}/hub-activity'>;
export type AllianceHealth = ApiResponse<'/api/{uni}/alliance-health'>;
export type HealthMember = AllianceHealth['members'][number];
export type Goals = ApiResponse<'/api/{uni}/goals'>;
export type Goal = Goals['goals'][number];
export type GoalSettings = Schema<'GoalSettings'>;
export type Onboarding = ApiResponse<'/api/{uni}/onboarding'>;
export type Achievements = ApiResponse<'/api/{uni}/achievements'>;
export type MemberAchievements = Achievements['members'][number];
export type Badge = MemberAchievements['badges'][number];
export type Ranking = ApiResponse<'/api/{uni}/ranking'>;
export type Recap = Schema<'Recap'>;
export type RecapText = ApiResponse<'/api/{uni}/recap/text'>;

export type FarmTargets = ApiResponse<'/api/{uni}/farm'>;
export type FarmTarget = Schema<'FarmTarget'>;
export type FarmSimulation = Schema<'FarmSimulation'>;

/** Where the hub took the values of a settlement draft from (`GET /plans/{id}/settlement` → `draft.sources`). */
export type SettlementSources = Schema<'SettlementSources'>;

export type AccessRequests = ApiResponse<'/api/admin/access-requests'>;

export type MarketRate = Schema<'MarketRate'>;

/**
 * Universe and group context of the selected group (`GET /context`). The universe's `settings` and `units` take the
 * core's types: the spec describes the settings map more loosely than `@pr0hub/core/universe` validates it.
 */
export type UniContext = Omit<Schema<'Context'>, 'universe'> & {
  universe: Omit<Schema<'Universe'>, 'settings' | 'units'> & { settings: UniverseSettings; units: UnitOverrides };
};

export type Imperium = ApiResponse<'/api/{uni}/imperium'>;

/** Ships, defense and missiles of a universe for the admin (`overrides` takes the core's type, looser in the spec). */
export type UnitsAdmin = Omit<Schema<'UnitsAdmin'>, 'overrides'> & { overrides: UnitOverrides };
/**
 * `GET /plans/{id}/settlement` (also the answer of saving, finalizing and reopening it). The corrections are typed by
 * `@pr0hub/loot`, which computes them on the server (the spec describes them as an open object).
 */
export type Settlement = Omit<Schema<'Settlement'>, 'overrides'> & { overrides: Overrides | null };
/** An attack or hold to settle (`GET /settlements`). */
export type SettlementEntry = ApiResponse<'/api/{uni}/settlements'>[number];
export type SettlementFromReport = ApiResponse<'/api/{uni}/settlements/from-report', 'post'>;
export type SettlementDone = ApiResponse<'/api/{uni}/plans/{id}/settlement/done', 'put'>;
