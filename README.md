# pr0game Hub

External analysis tool for [pr0game](https://codeberg.org/pr0game/pr0game) based on **manually copied pages**: open a page in the game,
`Ctrl+A`, `Ctrl+C`, paste it into the hub. Data is collected per universe and group (alliance) and is only visible to members of that group.

## Features

- **Sync**: plain text, HTML from the clipboard, page source (`Ctrl+U`) or a saved page, with a preview before saving.
  - Statistics (players/alliances, all categories incl. honor points)
  - Messages: spy, battle, expedition and recycling reports, fleet and recycler returns, transport reports, missile
    impacts, hostile spying, player messages
  - Galaxy, empire, game overview (build queues, fleet movements), buildings and research pages, fleet movements on their own, battle hall, marketplace
  - universe.json import and export
  - **What to paste next**: a personal list of missing or old pages (empire, statistics update, overview, galaxy
    around the own planets, buildings and research pages, messages, market rate), each with what it improves and
    where to find it in the game; on the sync page, in short on the overview and in the quick sync sheet
- **Tutorials**: a short guided tour the first time a page is opened (skippable, switchable in the account settings,
  restartable with the "?" in the page header).
- **Overview**: points per category with deltas per statistics update, rank changes, status, filters
- **My empire**: live points from the latest empire page plus finished builds and research, fleets in flight,
  **hostile phalanx exposure** (per planet the moons outside the own alliance whose sensor phalanx reaches it, by the
  newest moon spy reports, and since when that is known; planets in reach are marked)
- **Build & research**: per own planet/moon like the game's buildings and research pages (two tabs): level,
  requirements, cost of the next level, missing resources and when they are there (production up to the storage plus
  resources of landing fleets), build and research time (catch-up bonus, robot/nanite factories, labs with the research
  network, TechnoDome), locks like the game; a bell per element notifies (hub bell, push, Discord) once the next level is
  possible; the **upgrade advisor** ranks the next mine, energy and production research levels by payback time (market
  rate, energy that has to come along) and puts a step into the build order in one click; the **auto plan** of the build
  order searches in the browser the fastest order to target levels of a planet (also a new one from 0) with mines,
  power plants and storages slotted in, compares it with the current list and takes it over on request; the **defense advisor**
  lists the attackers the hub knows for a planet (spying, battle reports, fleets on their way, strong fleets nearby)
  (full fleet and heavy ships only) and finds by battle simulation the defense that makes their attacks cost more
  than they bring in, also compared with raising weapons, shielding or armour technology instead, with a raid risk
  per planet and moon (also in the own empire view)
- **Marketplace**: the alliance's market rate (exact from the page source, rounded from a copied page, or set by
  hand) with its history (days without a sync filled with the game's daily rates), the 7 day average, the amounts on
  offer and the universe's trades collected over the syncs; the rate feeds the loot settlement and battle simulator links
- **Statistics**: rankings with rank moves, change since the previous update and sync coverage
- **Player details**: points history (chart), activity pattern over the day (from espionage, battles, messages,
  fleets, galaxy activity (scaled by how many planets show a mark in the same hour), members' online and offline
  reports and, for alliance players, their syncs and hub presence),
  planets, status history, notes
- **Comments**: the alliance discusses a player or a planet/moon in a thread (player details, spy history), with a
  💬 count next to the planet; `@name` mentions a member (notified like a comment in their own threads), coordinates
  link to the galaxy
- **Galaxy browser** with phalanx coverage and a freshness heat map
- **Global search** (`Ctrl+K`/`⌘K`, `/` or the search field in the menu): players (also former names), alliances,
  coordinates (spy history, galaxy, owner) and the hub's pages, with keyboard navigation
- **Spy history** with a diff per coordinate, **hostile spying**, **activity log**
- **In-game messages**: synced player messages as conversations per partner (chat view) or single, sortable and
  filterable by sender and recipient; private unless the member shares them (account setting or per message)
- **Alliance**: planets, fleets, fleet movements and research of all members (each member chooses which fleet
  missions they share)
- **Alliance health** (every member): per member points and growth over 7 days against the alliance median, last
  visit in the hub, the last sync per page type, battles and expeditions of the week, open loot deliveries, and flags
  for members who fall behind, sync no empire page or stay away; the last visit follows the member's online setting
- **Export**: CSV next to the large tables (players, planets, spy and battle reports, expeditions, loot deliveries) and
  the whole group's data as JSON under Account; both work with a read-only API token (spreadsheets, scripts)
- **Farm finder**: spied targets outside the own alliance ranked by loot per flight hour: the resources of the
  newest spy report plus the production since then (capped by the storages), ships, fuel and flight time from the
  nearest own planet, defense and fleet risk and an inactivity score (game flag, latest proven activity, relevant
  points gains against the players around the same rank, spy history, lost fleet or defense, repeated successful
  raids by members; galaxy activity marks don't count, farmed players get them from others' raids too; checkable
  against the game's own flags in the admin panel); a second tab **spy priority** ranks the targets worth a probe now (old
  report, fleet or defense built since, a battle at the planet) with the probes a report with buildings needs
- **Debris finder** (tab of the farm finder): open debris fields with the debris expected now (galaxy view or a member's recycling report plus
  battles since), recyclers needed, the own flight time and the nearest member with enough recyclers; debris fields
  can be claimed for recycling
- **Colonization planner** (tab of the alliance planets): free positions of the known galaxy rated as a fleeter (coverage of the universe, points
  of targets nearby) or a miner (fields, temperature, position bonus), avoiding many members nearby, with the
  astrophysics level each position needs
- **Moon chances** (battle hall): battles with a moon chance, expected against created moons per member, new moons at
  members' planets and the moon destruction calculator with the moon's diameter
- **Incoming attack assistant**: one page per hostile attack (from the bell, push, Discord or the raid planner):
  countdown, a battle simulation of the attacking ships against the planet, resources and loot at risk, fleet saves
  before the impact (also with a recall) and the members who can still hold in time, invited to a hold plan in one
  click
- **Fleet save planner**: enter when you are offline (presets stored with the account); per planet and moon the deploys and transports to own
  bodies that land right when you are back, with departure, speed, deuterium and free cargo, and a hint when a hostile
  phalanx sees the planet
- **Targets**: members claim a planet, moon or debris field for a while (farming, attack, espionage, recycling) so nobody hits it twice;
  the claim shows next to the target everywhere and runs out by itself; the list of claims is a section of the
  raids planning tab
- **Raids**: one page with the tabs planning, settlements and statistics
- **Raid planner**: own attacks, solo or ACS, landing at the second, also as retime on hostile attacks (return
  candidates per speed with departure and recall windows): launch times, lead, delays and ACS limits per
  member fleet, live for the whole alliance; the target is claimed as "attack". Holds on friendly planets too, against a
  hostile attack or planned ahead
- **Loot settlement** of attacks and holds: filled from the synced reports alone (battle reports, fleet returns,
  recycling, missile impacts, flight and recycler deuterium) and following later syncs, with corrections by hand kept
  on top; a data status shows who still has to sync what; "Finalize" freezes it for the deliveries, which transport
  reports tick off
- **Raid statistics** (incl. recycling and interplanetary missile attacks: intercepted missiles, destroyed defense), **expeditions** (statistics, the expedition deck for card counting and the expedition planner as tabs: the best fleet out of the own ships, and ships planned to be built with their payback, for the next expeditions with its yield per hour), **battle hall** archive
- **Admin**: universes (size, distance factors, fleet speed, time zone, deck; scheduled start and optional end; an ended universe is frozen read-only), groups, members (including placeholders by in-game name with claim links), ingest log with reparse, player merge
- **Member names**: three names per member. The login username, the in-game name per alliance (how the hub
  matches the member's synced pages and the game's players) and an optional hub display name. Wherever a member acts
  in the hub (lists, comments, notifications, CSV `member` columns, settlements) the display name is shown, falling
  back to the username; the in-game name is used where the game is matched (placeholders for access requests, match
  keys) and as a hint (health page, online list tooltip)
- **Who threatens me**: on the hostile spying page a personal ranking of the players who spied on or attacked you,
  with their fleet points trend, nearest planet and flight time, and the hours they usually come at
- **Notifications**: bell with hostile fleets heading for members (from the synced fleet movements), raid planner
  invitations, new comments in your threads, your launch times, finalized loot settlements with your deliveries, a
  hostile phalanx newly known to reach your planets and full storages on your planets (by the production
  and landing fleets since the last synced page); also as **push notifications** on desktop and phone
  (switched on per device under Account, each kind can be chosen, with rules: quiet hours per device that deliver
  afterwards, espionage left out, comments only when mentioned, storages per planet) and to **Discord**: a personal webhook per user
  (own settings) and an alliance channel set by the alliance admins (attacks on members, new raid plans, launch
  reminders, members mentioned by their Discord user ID)
- **Live**: what a member syncs shows up in the open hub tabs of the alliance without reloading, with a short hint
  who synced what (can be turned off in the account settings); who of the alliance is online and where (page, galaxy
  system, player), and when the others were last online
- **Sync**: paste a page, choose saved pages (several at once, drag and drop of files or a folder) or collect pasted
  pages one after the other, each with its own preview; a page the hub can't read says why (unsupported page, other
  language, not a game page) and can be sent to the admins as an anonymized parser sample; new members follow a
  checklist of their first syncs, the admin panel shows who finished
- German and English UI, per user; mobile layout with a bottom tab bar and quick sync from the clipboard

Player IDs, alliance IDs and rank changes are only available in HTML/page source. With plain text, players are matched by name.

## Standalone tools

Next to the hub, the deployment ships static pr0game tools (`apps/tools`) that work **without the hub**: no login,
no server, everything is calculated in the browser (only the battle report charts read the hub's public API). The tools index at `/` links them and the hub. All tools are in
German and English, keep their input locally in the browser and put it into share links (URL hash).

- **Flight calculator** (`/flight-calculator/`): second-exact with the game's `FleetFunctions` (the same code as the
  hub's raid planner, `@pr0hub/flight`)
  - **Flight time**: departure → arrival and return, distance and fuel consumption
  - **Timing**: arrival → departure, when to send a fleet to land at a given second
  - **Retime**: when a hostile fleet is back home, including ACS delays
  - **Recall**: fleet save and recall times
  - **Counter-attack**: send times for your own fleet to land on the enemy home planet right after their fleet returns
  - Universe settings (galaxies, systems, distance factors, fleet speed) and drive research levels
- **ACS loot calculator** (`/acs-loot/`): shares the loot and debris of an ACS among up to 5 participants over
  several battles, several settlements in tabs. Pasted pages fill it in like the hub's synced data: battle reports
  (participants, ships, losses, loot), the messages page (loot per fleet and flight time from fleet returns,
  missiles, recycling reports and recycler returns), the empire page (drive levels for flight and recycler
  deuterium) and the marketplace (rates). Covers losses and deuterium first, splits the profit equally or by
  investment and suggests deliveries with as few flights as possible.
- **IPM calculator** (`/ipm-calculator/`): interplanetary missiles against a planet's defense: destroyed and
  remaining defense per type (interceptors, primary target, weapons and armour as in the game), missiles needed,
  range, flight time and the cost against the value destroyed; a pasted spy report fills in the target.
- **Battle simulator** (`/battle-simulator/`): runs a battle many times on the game's own battle engine (Battlerust,
  with stun of ion cannons and shield domes): win chance, losses per unit (average, range and loss risk, refined with extra runs for small battles), rebuilt defense, debris
  field and recyclers, loot and moon chance, flight time and fuel per attacker, and the rounds of a typical battle.
  ACS with several attacking and holding fleets; a pasted spy report fills in the planet; debris percentages and moon
  chance are universe settings.
- **Moon destruction calculator** (`/moon-destruction/`): chance to destroy a moon with Death Stars and to lose them,
  per wave and in total over several waves (formulas of the game), and the fewest Death Stars per wave for a wanted
  total chance; the diameter is typed in or taken from the pasted moon tooltip of the galaxy view.
- **Expedition calculator** (`/expedition-calculator/`): expedition caps by the points of rank 1 (ship cap and the
  twice as high resource cap), expedition points and cargo of a fleet against the cap and the largest metal find,
  every card of the game's expedition deck with its chance, outcome and average value, battles against pirates and
  aliens (small, medium, large) on the game's battle engine, and the net yield in DSU per expedition and per hour
  (flight and hold time, fuel, losses, faster and slower returns, depleted systems). Out of the ships at hand (typed
  in or from a pasted empire page) it suggests the fleet with the highest yield per hour or the cheapest one that
  reaches the cap and a chosen cargo, with a spy probe and an escort ship that raises the findable ships.
- **Fleet value calculator** (`/fleet-value/`): the value of fleets in deuterium standard units (DSU) at a market
  rate (metal and crystal per deuterium, shared with the other tools), per unit with the metal, crystal and
  deuterium, several fleets with totals per side. A pasted battle report gives every fleet with its value before
  and after the battle and the losses (repaired defense not counted as lost), the fleet blocks of a report or the
  game's battle simulation work too, a pasted empire page gives one fleet per planet and moon plus the ships in
  flight, and the marketplace its rate (exact from its source, rounded from copied text); copied text and page
  source both work. Defense and missiles count only when switched on.
- **Battle report charts** (`/battle-report-charts/`): the biggest battles of a universe's public battle hall as
  **single charts** (one player won alone, attacking or defending, against one or more) and **album charts** (the
  winning side had several players: a won ACS attack or ACS defense), top 3 on a podium, top 5 and top 10 as a list,
  all time (the hall as it stands) or the last 7 or 30 days (every battle of that time the hall ever listed), farewell
  battles left out, draws only when switched on (then 1 against 1 is a single, else an album). Each place opens its battle report as the game's public report page
  shows it (no coordinates, no research) and links it in the game; the chart is exported as a PNG to save, copy or
  share. Universes are named as the game names them (the universe select of its public battle hall, e.g. `Universe 8`
  or a speed universe's own name), never with the hub's own name or slug; a universe of another game server gets
  the server (`Universum 1 · test system` for test.pr0game.com, key `test-1`). The data comes from the hub's public API
  (`/hub/api/public/battle-charts`, no login, same origin as the tools; the dev server proxies `/hub/api` to
  `HUB_URL`, default `http://localhost:3000`).
- **Universe statistics** (`/universe-stats/`): the weekly statistics file of a universe (`stats_Universe_N.json`)
  as a poster to view and to download or copy as a PNG (Reddit, Discord, forum): overview of the points with key
  figures, top lists of players, alliances, fleet, research, buildings, defense, fight performance, battles won,
  units destroyed and lost, debris and kill ratio, and against an earlier snapshot the point gains, rank changes, fleet
  growth, new players and alliances and the battles of the week. Sections, list length (5 or 10), a wide or narrow
  format and the minimums are adjustable. The snapshots come from the hub's archive (the game only serves the newest
  one, so the hub reads the files hourly and keeps each: `GET /hub/api/public/universe-stats`), saved files can be opened too.
- **Auto plan** (`/auto-plan/`): the build order that reaches target levels of buildings, research, ships and defense
  on one planet fastest, with all requirements and the mines, power plants and storages that make it faster (the
  hub's auto plan, `@pr0hub/planner`, searched in several Web Workers). A new planet starts at 0; the pasted buildings
  and research pages fill in an existing one. Building, research, shipyard and production speed are universe
  settings; optional production settings, forbidden buildings, a mine ratio and quiet hours.

The hub links into the tools with prefilled values (e.g. from spy reports and the raid planner), but every tool can
be used on its own.

## Tech stack

| Area | Technology |
|---|---|
| Language | TypeScript (strict) throughout, ES modules |
| Runtime / tooling | Node.js 24 (LTS), pnpm workspaces (monorepo) |
| Parser | [cheerio](https://cheerio.js.org/) for HTML, own plain-text parsers; game element names and costs generated from the game source |
| Server | [Fastify 5](https://fastify.dev/) with `@fastify/cookie` and `@fastify/static`; [better-sqlite3](https://github.com/WiseLibs/better-sqlite3) (SQLite) with numbered SQL migrations; session cookies, scrypt password hashes |
| Web app | [Vue 3](https://vuejs.org/) (Composition API, `<script setup>`), [Vue Router 4](https://router.vuejs.org/), [vue-i18n](https://vue-i18n.intlify.dev/) (German/English), [Chart.js](https://www.chartjs.org/); plain CSS with custom properties, no UI framework |
| Build | [Vite 5](https://vitejs.dev/) and `vue-tsc` for the web app, `tsc` for parser and server, `tsx` for the server in development |
| Tests | [Vitest](https://vitest.dev/): parser tests against saved game pages (`packages/parser/test/fixtures`), flight math tests, API tests with Fastify's `inject` against an in-memory database, web unit tests for formatting and composables |
| Delivery | Multi-stage Docker image (`node:24-trixie-slim`), the server serves the built SPA; GitHub Actions for typecheck, tests and build, and on `main` publishing the images to `ghcr.io/neffez/pr0game-hub` and `ghcr.io/neffez/pr0game-tools` |

## Structure

```
packages/parser   @pr0hub/core – page parsers, deck calculation, element data (DE/EN)
packages/flight   @pr0hub/flight – flight times, recall and fuel like the game's FleetFunctions
packages/loot     @pr0hub/loot – ACS loot settlement: loot shares, covering losses, profit split, transfers
packages/battle   @pr0hub/battle – battle simulation on the game's Rust engine (Battlerust as WebAssembly)
packages/expedition @pr0hub/expedition – expedition caps, expected finds and losses, yield per hour, fleet optimizer, next-wave deck
packages/planner  @pr0hub/planner – build orders: pr0plan import, timeline from the hub's state, auto plan (also without the hub)
packages/api-types @pr0hub/api-types – types of the HTTP API generated from apps/server/openapi.yaml
apps/server       Fastify + SQLite: auth, ingest, data APIs, battle report crawler; serves the SPA
apps/web          Vue 3 SPA (base path /hub/)
apps/tools        static pr0game tools next to the hub: tools index, flight, ACS loot and IPM calculator, battle simulator,
                  moon destruction, auto plan, expedition calculator
scripts           generators for the element data (gen:tech, gen:costs)
```

## Development

Requires Node.js 24 and pnpm (`corepack enable`).

```bash
pnpm install
pnpm --filter "./packages/*" build   # web and server import the built packages

# server (port 3000) + Vite (port 5173, proxies /hub/api)
ADMIN_BOOTSTRAP_USER=admin ADMIN_BOOTSTRAP_PASSWORD=changeme pnpm --filter @pr0hub/server dev
pnpm --filter @pr0hub/web dev
# -> http://localhost:5173/hub/

# tools (flight calculator), no server needed (the universe statistics read the server's archive via /hub/api)
pnpm --filter @pr0hub/tools dev
# -> http://localhost:5174/flight-calculator/, /acs-loot/, /ipm-calculator/, /battle-simulator/, /moon-destruction/, /auto-plan/, /expedition-calculator/, /fleet-value/ and /universe-stats/
```

```bash
pnpm typecheck   # tsc / vue-tsc in all packages; unused locals fail it (not in the web app: vue-tsc misses template refs)
pnpm test        # vitest in all packages
pnpm build       # all packages and apps
```

- New game pages are supported by adding a parser in `packages/parser/src/parsers/` and a fixture with a test.
- Schema changes go into a new numbered file in `apps/server/migrations/`; migrations run on startup.
- Every game-data query goes through the group context (`apps/server/src/context.ts`), so data never leaves its group.
- UI texts live in `apps/web/src/locales/` (`de.ts`, `en.ts`); the mobile layout starts below 800 px.

Element names and costs are generated from the game source ([codeberg.org/pr0game/pr0game](https://codeberg.org/pr0game/pr0game))
checked out next to this repository: `pnpm gen:tech` and `pnpm gen:costs`. Combat values of units missing in the game's
`install.sql` (later ships, stun, ship shields) live in `packages/battle/src/live.ts`.

The battle simulator uses the game's battle engine [Battlerust](https://github.com/Tsaranoga/Battlerust) (Rust, by
Tsaranoga, used with permission), built to WebAssembly at a pinned commit in the `battle-wasm` stage of the
`Dockerfile`. `pnpm build:battle` exports it to `packages/battle/wasm/` (needs Docker, no Rust toolchain); the tools
build and the battle simulator API need it. `pnpm typecheck` and `pnpm test` pass without it: the module's types are
committed (`packages/battle/wasm-types/`, update them with the pinned engine), and the suites that run the engine
(battle package, the tools' battle simulator page, the server's simulations) are skipped with a warning.

First start: log in with the bootstrap admin and create a universe (e.g. `u8`) and a group under **Admin**, then add members (claim links appear in the members table).

## API (tokens)

The hub exposes the same JSON the web app uses under `{BASE_PATH}/api` (default `/hub/api`). Under **Account** you can create personal API tokens (`hubpat_…`): they read what you see and can write one thing, your own build order (so a script or an AI assistant can plan for you; check the result with `GET /api/{uni}/build-order/timeline`). Send `Authorization: Bearer …` and, for universe routes, the alliance group id as `X-Hub-Group` (or `group` query parameter).

OpenAPI 3.1: `GET /hub/api/openapi.json` (also `.yaml`). Token management requires a browser session cookie; data endpoints accept Bearer tokens for GET requests, the build order routes, the battle simulator and the expedition plan only.

One exception is the battle simulator for scripts and AI agents, `POST /hub/api/{uni}/battle/simulate`: it fights a
battle many times on the game's engine (in a worker thread with a time limit) and returns win chances, losses, debris,
loot, moon chance, flight times and a link to the battle simulator page. Without a planet in the request it takes the
group's newest spy report of the target. It writes nothing, so read-only tokens may call it; see the OpenAPI spec
(`simulateBattle`) for the request and the limits.

```bash
curl -H "Authorization: Bearer hubpat_…" -H 'X-Hub-Group: 1' -H 'Content-Type: application/json' \
  -d '{"attackers":[{"units":{"207":200,"203":50},"research":{"109":12,"110":12,"111":12}}],"target":"1:110:8"}' \
  https://hub.example/hub/api/u8/battle/simulate
```

The expedition planner works the same way, `POST /hub/api/{uni}/expeditions/plan`: the best fleet for your next wave of
expeditions out of your newest empire page (start from the moon, ships of returning expeditions, split over the
expedition slots), with yield per hour, battles against pirates and aliens and a link to the expedition calculator. All
settings are optional (`goal`, `cargo`, `lead`, `use`, `night`, `slots`, …; see `planExpeditions` in the OpenAPI spec).

```bash
curl -H "Authorization: Bearer hubpat_…" -H 'X-Hub-Group: 1' -H 'Content-Type: application/json'   -d '{"night":"07:30","lead":207}' https://hub.example/hub/api/u8/expeditions/plan
```

### Export into Google Sheets

`GET /hub/api/{uni}/export/{dataset}.csv` gives one dataset of the group as CSV (`players`, `planets`, `spy-reports`,
`battle-reports`, `expeditions`, `settlements`; `days` for the reports, default 30), `GET /hub/api/{uni}/export` all of
them as JSON. Spreadsheet formulas like `IMPORTDATA` cannot send the token header, and the hub takes no tokens in the URL
(they would end up in logs and in the sheet). Google Apps Script can send it:

1. In the sheet: **Extensions → Apps Script**, paste the script below and fill in `HUB` (your hub's address with the
   universe) and `GROUP` (the alliance's group id: the JSON link under Account → API tokens ends in `?group=…`).
2. **Project settings → Script properties**: add `HUB_TOKEN` with a read-only token from Account → API tokens.
3. Run `importAll` once (Google asks for permission), then add a time-driven trigger (**Triggers → Add trigger**, e.g.
   hourly) to keep the sheets up to date.

```js
const HUB = 'https://hub.example/hub/api/u8';
const GROUP = 1;

/** Replaces the sheet `sheetName` with one dataset of the hub's export. */
function importHub(dataset, sheetName = dataset) {
  const token = PropertiesService.getScriptProperties().getProperty('HUB_TOKEN');
  const res = UrlFetchApp.fetch(`${HUB}/export/${dataset}.csv?group=${GROUP}`, { headers: { Authorization: `Bearer ${token}` } });
  const rows = Utilities.parseCsv(res.getContentText().replace(/^\uFEFF/, ''));
  const book = SpreadsheetApp.getActive();
  const sheet = book.getSheetByName(sheetName) || book.insertSheet(sheetName);
  sheet.clearContents();
  if (rows.length) sheet.getRange(1, 1, rows.length, rows[0].length).setValues(rows);
}

function importAll() {
  ['players', 'planets', 'spy-reports'].forEach((d) => importHub(d));
}
```

Times are Unix seconds (`=EPOCHTODATE(A2)` shows them as a date). Everyone who can edit the script can read its
properties: use your own token in a sheet only you edit, and revoke it under Account when the sheet is shared or
no longer used.

Changes are recorded in [CHANGELOG.md](CHANGELOG.md). Contributions are welcome, see [CONTRIBUTING.md](CONTRIBUTING.md).

## Configuration (env)

| Variable | Default | |
|---|---|---|
| `PORT` | `3000` | |
| `BASE_PATH` | `/hub` | path prefix behind the proxy |
| `DATA_DIR` | `./data` (Docker: `/data`) | SQLite database `hub.db` |
| `ADMIN_BOOTSTRAP_USER` / `ADMIN_BOOTSTRAP_PASSWORD` | – | creates the first admin while no user exists |
| `TRUST_PROXY` | `1` | proxies trusted for `X-Forwarded-For` (Fastify `trustProxy`): hop count, `true`/`false` or comma-separated IPs/CIDRs; the login limit counts per client IP |
| `SECURE_COOKIES` | `true` in production | |
| `SESSION_DAYS` | `30` | |
| `BODY_LIMIT_MB` | `8` | |
| `RAW_RETENTION_DAYS` | `14` | pasted pages are kept this long for reparsing (universe.json uploads are not kept) |
| `CRAWLER_ENABLED` | `true` | background archiving of public battle reports |
| `CRAWLER_INTERVAL_MS` | `5000` | |
| `CRAWLER_GIVE_UP_HOURS` | `6` | pause the crawler after the game was unreachable this long |
| `CRAWLER_HALL_HOURS` | `1` | read the public battle hall of every universe with a game URL every this many hours, keep it for the public battle charts and add new entries to all its groups (`0` = off) |
| `UNIVERSE_STATS_URL` | `https://pr0game.com/stats_Universe_{uni}.json` | the game's public statistics file of a universe, archived for the universe statistics tool |
| `UNIVERSE_STATS_UNIVERSES` | `1-12` | universe numbers whose statistics files are read (`1-3,6`); missing files are skipped |
| `UNIVERSE_STATS_HOURS` | `1` | read the statistics files this often and keep every new snapshot (`0` = off) |
| `PUBLIC_URL` | – | public origin of the hub (e.g. `https://hub.example.org`); Discord messages link to the hub's pages only when it is set |
| `TOOLS_URL` | `PUBLIC_URL`, else `/` | base URL of the pr0game tools (e.g. `https://tools.example.org/`); the hub's tool links and the title in the menu point there. A universe can override it with its `flightCalculatorUrl` setting |
| `PUSH_CONTACT` | – | contact for the push services (`mailto:…` or `https://…`); push notifications are off without it. The VAPID keys are created on the first start and kept in the database |

## Deployment

Docker image (`Dockerfile`, port 3000, volume `/data`), configured with the environment variables above.

The static tools are a second target of the same Dockerfile: `docker build --target tools .` gives an nginx image
with the tools index at `/`, the flight calculator at `/flight-calculator/` (the hub links there), the ACS loot calculator at
`/acs-loot/`, the interplanetary missile calculator at `/ipm-calculator/` (the hub links there from spy reports), the
battle simulator at `/battle-simulator/`, the moon destruction calculator at `/moon-destruction/` (the hub links
there from moons), the auto plan at `/auto-plan/`, the expedition calculator at `/expedition-calculator/`, the
fleet value calculator at `/fleet-value/`, the battle report charts at `/battle-report-charts/` and the universe statistics at `/universe-stats/` (they read
the hub at `/hub/` of
the same origin).

Push notifications need outbound HTTPS from the hub to the browsers' push services (Google, Mozilla, Apple, Microsoft),
Discord notifications to `discord.com`.

Live updates use Server-Sent Events (`GET /hub/api/:uni/events`): a reverse proxy in front of the hub must not buffer
that response (the hub sends `X-Accel-Buffering: no` for nginx) and should allow idle connections longer than the
25 s heartbeat.

The hub compresses itself (no proxy setup needed): API answers of 1 KB and more with brotli or gzip, the web app's files
are compressed once by its build (`.br`/`.gz` next to them) and sent as they are. The event stream stays uncompressed.

CI (`.github/workflows/ci.yml`): typecheck, tests and build on every push and pull request. After green tests on `main` it can
send a `repository_dispatch` to a deployment repository (secrets `DISPATCH_REPO` = `owner/name` and `DISPATCH_TOKEN` = a token
with write access to its contents); without the secrets this step is skipped.

## License

Copyright (c) 2026 Neffez. Licensed under the [GNU Affero General Public License v3.0](LICENSE) (AGPL-3.0-only).
You may use, modify and fork the hub, but if you run a modified version as a network service or distribute it, you must
offer its complete source code to its users under the same license. Versions up to 2026-10-25 were published under the
MIT license; copies obtained under it stay MIT.
