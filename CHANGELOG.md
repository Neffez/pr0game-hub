# Changelog

Every commit adds its changes here, newest first, grouped by date.

## 2027-01-02

- Raids on mobile: the page no longer scrolls sideways since the pirate base tab. The tab bars of pages (`.tab-seg`) take the
  whole width below 800 px and wrap when the tabs do not fit.

- Loot settlement: a battle report pasted into a hold is no longer always settled as a hold (e.g. a hold, then an attack on
  the attacker's recyclers), nor one pasted into an attack always as an attack.
  - The side is the one the settlement's participants fought on (`reportSide` of `@pr0hub/loot`); the plan's mission only
    decides when that is neither or both. It can also be chosen next to the paste field.
  - Members are found by their in-game name too, instead of joining a second time as a guest: `draft.sources.names` is new in
    `GET /api/{uni}/plans/{id}/settlement`.
  - Replacing a battle removes guests who were only in the replaced one.

## 2027-01-01

- Marketplace: more of the game's new exchange is read, the code for offers of other players is gone.
  - New card "Exchange in the game": the average of the last 7 days, the current rate against it, and the amounts on offer
    (the game shows 0 with fewer than three players offering a resource; that is read as "not told").
  - Rate history: days without a rate of the group get the game's closing rate of the day from the page's chart (two
    decimals, last 14 days, table `market_daily_rates`, migration 125), except while a rate set by hand holds.
  - `GET /api/{uni}/market`: `reference` and `available` are new, `offers` is removed.
  - Migration 125 drops the table `market_offers`. Offers already noted in the activity log stay there; the feed of what
    members did in the hub counts new market trades instead of offers.
  - Parser: no offers and no rate estimated from them any more (`MarketOffer`, `estimateMarketRate`). Stored pages from
    before the rework still give their trades and, as page source, their rate.

- Marketplace: the page is read again after the game's rework into an anonymous exchange (no offers of other players, other
  layout).
  - Rate: exact from the page source (`marketRates` in its script). A copied page only has it rounded, in units of the
    resource last chosen in the form, and is converted back to deuterium; such a rate has the source `text` and is now
    called "approximate" instead of "estimated".
  - Trade history: read from the new table, trades of ships are left out. Sales to the game's bank are marked
    (`market_trades.bank`, migration 124; `bank` in the trades of `GET /api/{uni}/market`).
  - The market page shows the card of open offers only while offers of earlier syncs are still running.
  - Fleet value and ACS loot calculator take the rate from the new page as well. Pages from before the rework are still
    read, so stored ones can be parsed again.

## 2026-12-31

- Galaxy copied in the solar system view: a pirate base on the map no longer makes the copy count as incomplete (it has a
  picture but no player), so the system is read instead of asking for the list.

## 2026-12-28

- The public battle hall is read every hour instead of every 6 hours (default of `CRAWLER_HALL_HOURS`), so new battles
  reach the battle report charts and the battle halls of the groups sooner after the game makes them public.

## 2026-12-26

- Expedition planner: "all ships + escort" always takes one escort ship along (escort setting "always one", `lead: 'best'`
  of the optimizer), and found cargo ships and spy probes can count as worthless (`transportFinds` of `prepareWave`,
  `worthless` of `evaluate`).
- Expedition planner: "Fleet from: all ships" finds the best fleet for the cap and the deck whatever ships are at hand,
  and lists what is still to be built for it with cost and payback. `prepareWave` takes the setting `pool` (`own` /
  `any`); with `any` 16 instead of 6 fleets are refined with battles.
- Expedition planner: on phones the page and with it the bottom navigation no longer grow wider than the screen; the
  select of the start position was as wide as its longest option.
- Expedition planner: ships still to be built can be planned in ("Planned"), on top of the ones at the start position.
  The result lists what the suggested fleet still needs, its build cost, the extra yield per hour against the best wave
  of the ships at hand, and after how many expeditions the cost is earned back (compared with the cards left in the
  deck). `prepareWave` takes the setting `planned` and returns the ships at hand as `stock`.
- Galaxy browser: planets show the activity mark of the game, `(*)` or `(20 min)`, as it was when the system was synced;
  the tooltip adds the sync's time and how long ago the activity is by now without new activity. The mark is stored
  with the planet (`planets.activity`, migration 123) and returned as `activity` by `GET /api/{uni}/browse/{g}/{s}`.
  Systems synced before show it after their next sync; a `universe.json` has no marks, so a newer one clears them.

## 2026-12-24

- Parser, galaxy view:
  - The solar system view of the game can be synced: copied as HTML it is read like the list (planets, moons with
    diameter, debris, players, destroyed planets). When it does not show everything (phones hide the players, a part was
    selected) or only its text arrives, nothing is stored and the new warning `galaxy_needs_list` asks to switch to
    the list.
  - Copied text: debris fields with German units ("99,9 Mio", "1,3 Mrd", "Bio") are read as debris, before they became
    the name of a moon or were lost; `debrisAmount` knows these units and the English "T". "Zerstörter Planet" is a
    destroyed planet, its debris no longer a player name, and the pirate base no longer a planet at position 18.
  - `debrisAmount` takes three digits after a separator as thousands also before a unit: "1.000 k" is a million, not 1,000.
  - Copied text: debris fields on lines of their own (narrow layouts) are joined, also when an amount looks like the
    number of the next position; the English column header "Player (State) [Alliance]" and headers in capitals are
    recognised.
  - Copied text: galaxy and system are taken from the page header when the browser copied them ("System 1:50" or the
    values of the two fields), the typed system is only needed when they are missing.
- Parser: fleets holding at a planet are read as holding from the page source of the overview, not as returning. The
  game gives both the same colour class (`colorMissionReturn…`), so the event sentence now decides first. Copied text
  was right already.

## 2026-12-23

- Tools index: new card "Game Demo" next to the hub, linking to a demo of the game with the Eclipse theme, flight
  animations and the solar system view in a fast universe.

## 2026-12-22

- Activity log: debris fields (new, grown, reduced, cleared) show their time to the second, the other entries
  stay at minutes; the time column is wider for it.
- Fleet value calculator: reads spy reports, a single one or the whole messages page, as copied text or page source.
  Each target becomes a fleet named "player [g:s:p]" ("(M)" for a moon) with its ships and defense; the newest report
  of a target wins, reports that do not show the fleet are skipped with a hint, and defense is counted when a report
  shows no ships.

## 2026-12-21

- Server: the inactivity check of the admin panel no longer slows the hub down for everyone. It replays the score at a
  few hundred past times, each collecting the signals of every player: minutes of synchronous work in a big
  universe, which held up every other request, ended in a gateway timeout for the admin and kept running after it
  (a second click started a second run). It now runs as a job per group in a worker thread with its own database
  connection (`openWorkerDb`); `GET /api/{uni}/inactivity-check` starts it and answers its state at once
  (`running`, `startedAt`, `error`, `report`, the report itself is the schema `InactivityCheckReport`), asking
  again joins the running job, and the admin panel asks every 5 seconds until it ends. In-memory databases (tests)
  run it in-process.
- Tools index: in the space style the page no longer scrolls sideways on phones. The glowing planet below the
  heading is much wider than the screen; `overflow-x: hidden` on the body did not stop mobile browsers from widening
  the page to it. The header now spans the window and clips the planet at its edges (`overflow-x: clip`).
- Hub: the marketplace shows the rate history as a price chart like a stock chart: metal and crystal per deuterium as
  steps over time (a rate holds until the next), the current rate with its change, low and high over a chosen range
  (7 days to all, remembered per viewer), a crosshair with the rates at the hovered time, and a tour step.
  `GET /api/{uni}/market` returns the whole rate history for it (`history`, oldest first, at most 5000).
- Hub: the overview renders with less work in the browser. Its players and planets are `shallowRef` (thousands of
  rows replaced as a whole, no deep proxies), and `useSort` works out each row's sort value once instead of twice per
  comparison (all sortable lists). Measured in Chrome with production-sized data: about 115 ms of script per opening
  of the overview instead of 170 ms.
- The overview's planet list is kept in memory until what it is built from changes: a second counter per group
  (`planet_list_versions`, migration 122) is raised by triggers on planets, spy and battle reports, empire pages,
  membership, players and their former names, and login names. The members' flights to a planet depend on the viewer
  and the clock and are still added on every load. Memo helper generalised to `repo/versions.ts` (`byVersion`). With
  production-sized data the overview took about 40 ms instead of 100 ms locally.
- Overview and statistics no longer work out the score history on every load. A counter per group
  (`score_versions`, migration 121) is raised by triggers on every write to its scores and updates; what depends on
  nothing else is kept in memory until it changes (`byScores` in `repo/stats.ts`): the points stalls of the group
  (`pointsStallsCached`, used by the overview and `GET /api/{uni}/stats`) and the overview's Δ columns. With
  production-sized data the overview took about 100 ms instead of 250 ms locally, the statistics 10 ms instead of 160 ms.
- Hub: feedback while a page loads and calmer reloads when a tab comes back.
  - A thin bar at the top (`NavProgress`, after 120 ms) and the clicked menu item (`nav-pending`, sidebar and mobile
    tab bar) show a navigation under way until the new page is there (`navProgress.ts`); before, nothing changed
    until the page's code had loaded, and members clicked again.
  - A tab shown again reloads its page first; the layout's data (context, plans, notifications, claims, comment
    counts, farm marks) follows two seconds later, spread out (`useBackgroundReload` in `live.ts`).
- Inactivity signals of groups with the hub open are collected again in the background before they expire
  (`RENEW_BEFORE`, checked every minute, `EventBus.connectedGroups`). Before, a quiet group's signals ran out after
  ten minutes and the next overview, farm finder or player page collected them in its request, holding up every
  other request meanwhile.
- Raw syncs keep their pasted pages in a table of their own, `raw_ingest_pages` (migration 120 rebuilds
  `raw_ingests` without `html_gz`/`text_gz`). The pages sat in front of `summary`, `created_at` and `synced_by`, so
  reading those walked every row's page blobs, and the sync list took about 90 % of the database: the hub activity of
  a week read some 100 MB, member activity and the sync hints scanned the whole table, and pushed the data of the
  other pages out of the cache. The sync list is now a few megabytes; deleting a sync deletes its page (foreign key).
  The space freed by the move can be given back with "Compact database" on the admin system page.
- Admin panel: section "Style introduction" (hub admins) to show a user the one-time introduction of the new style
  again, e.g. to try it out: user list with each one's choice, `GET /api/admin/users` and
  `POST /api/admin/users/{userId}/theme-intro` (clears `themeAsked`); for the admin's own account the dialog comes
  right away, for others on their next load. Admin tour step added.
- Hub style choice at sign-up and a one-time introduction of the new style for existing members.
  - Server: `users.theme_asked` (migration 119; already set for members who picked the new style), `themeAsked` in
    the user of `GET /api/auth/me`; `POST /api/invites/{token}/accept` takes `theme` for new accounts (sets it and
    `themeAsked`), `POST /api/auth/theme` sets `themeAsked` too. OpenAPI and api-types updated.
  - Web: the invite sign-up form shows both styles as small mock-ups to pick from (`ThemePreview`, applied right
    away as a preview); members without a choice get a dialog on entering the hub (`ThemeIntro`, in `App.vue`):
    take the new style or stay with classic, closing counts as classic; the answer is stored on the account, so it
    comes once. Page tours wait until it is answered.
- Recap image (Health → Recap) follows the viewer's style: in the new style it uses the space colours, a red dawn
  with stars, glow on the accents and the fonts Exo 2, Chakra Petch and Orbitron, embedded in the SVG as data URLs
  (an SVG drawn as an image loads nothing from outside; fetched once from the app's own assets). Classic unchanged.
- Hub: optional "New" style (the space look of the pr0game tools) next to "Classic", chosen under Account → General
  and stored on the account like language and date format; classic stays the default and unchanged.
  - Server: column `users.theme` (`classic`/`space`, migration 118), `POST /api/auth/theme`, `theme` in the user of
    `GET /api/auth/me` (OpenAPI and api-types updated).
  - Web: an inline script in `index.html` sets the class `space` on `<html>` and the `theme-color` before the first
    paint from this device's last choice (`hub.theme` in localStorage); after loading the account the hub follows its
    choice, so other devices pick it up. `src/theme.ts` applies it; `:root.space` in `style.css` sets the variables
    (near black, #ff3b1f/#ff5a2e accent with glow, wins #7ce3a6, losses #ff6a55) and a few overrides (starry
    background, glass cards, glowing buttons and active tabs, dialogs, mobile tab bar).
  - Fonts Exo 2, Chakra Petch and Orbitron are served with the app (`@fontsource`, latin woff2); browsers fetch them
    only in the new style. Chart axes and legends (player chart, activity pattern) read their colours from the CSS
    variables; galaxy freshness colours and the overview's deltas use `--pos`/`--neg`/`--warn` (classic values
    unchanged).
  - Account tour: a step for the style setting.
- Fleet value calculator: the fleets of a pasted empire page follow the language. "In flight" and the moon tag were
  fixed in the language of the paste (and kept in saved state and share links), so English showed "Im Flug"; they
  are now translated on a language switch and when a saved state or link is loaded.
- Hub app icons with the pr0game emblem instead of the "M": `icon-192.png` and `icon-512.png` (manifest, home screen,
  `apple-touch-icon`, push notifications) show the planet with the prompt on the dark full-bleed square, inside the
  maskable safe zone. `icon.svg` is gone from the manifest (it would have kept the "M"). Push notifications get a
  badge of their own (`badge-96.png`, the emblem's silhouette on transparent): Android draws only the badge's alpha,
  so the opaque app icon showed as a white square in the status bar.
- Hub: the favicon is the pr0game emblem (`public/favicon.png`, the same as the tools index) instead of the "M".
- Flight calculator, ACS loot calculator and IPM calculator have favicons of their own (rocket, box, crosshair like
  their cards on the tools index); all three had the generic pen icon of the old index, so they looked as if they
  had none.
- Tools index: the favicon is the pr0game emblem (planet with `>_` on a dark circle, `shared/pr0game-favicon.png`)
  instead of the tool shape, in both styles.
- Tools index in the space style: the page ends below the footer again (the planet's body below the header made it
  scroll on into about 1,100 px of empty space on wide screens; `.wrap` now clips it vertically), and the game's
  emblem (`shared/pr0game-logo.webp`, cut out of the pr0game artwork with a transparent background and a red glow)
  replaces the wrench above the heading. The classic style keeps the wrench.
- Tools index: the footer ("pr0game tools · Source code") shows again in the space style; the planet's dark body
  below the header covered it, now it lies above the planet like the tool cards.
- Universe statistics: the poster can be drawn in the new "space" look, with a "Style: New / Classic" switch next to
  the other poster settings (default: the page's current style; the choice goes into the share link as `st`).
  - Space look: near black with red and violet nebulae and stars, red-orange neon frames, table heads with a red
    gradient, the title in Orbitron with a red glow, text in Exo 2, numbers in Chakra Petch, win and loss colours of
    the space style, and a glowing planet horizon behind the footer.
  - The violet-blue neon look stays as "classic"; colours and fonts of both looks are palettes in `poster.js`
    (`STYLES`), the fonts of the chosen look are loaded before drawing (`POSTER_FONTS`). Switching the page's style
    takes the poster along.
- pr0game tools: new default look "space" after the pr0game banner, with a switch next to EN/DE back to the classic
  look (stored for all tools in `pr0tools.theme`).
  - Near black with a touch of blue, stars and nebula haze, red-orange accents with glow; text in Exo 2, numbers and
    the calculators' values in Chakra Petch, the heading of the tools index in Orbitron over a glowing planet horizon.
  - The style lives in `shared/tools.css` under the class `space` on `<html>`, set by an inline script in every page
    before the first paint; the classic look (with its light mode) is unchanged. `shell.js` adds the switch after the
    language switch (`theme`, `setTheme`, event `pr0tools:theme`).
  - Battle report charts: page and shared image follow the style; the image in the space style has a centered header,
    glass cards on dark pedestals that end at the glowing rim of a planet, and glowing ranks instead of medals.
  - The places of the podium fill their column again (Chrome aligned the button's content to the start).
- Tools index: the card of the battle report charts has its "Open →" link again and is a closed link of its own;
  it lost both when the universe statistics card was added, so the browser had to repair the nested links.
- Overview: coordinates entered in "Distance from" now sort the planet list by distance, nearest first (before, the
  list stayed sorted by points until the distance column was clicked); clearing them sorts by points again.
- New tool: universe statistics (`/universe-stats/`). The weekly statistics file of a universe
  (`stats_Universe_N.json`) as a poster in the browser, to download, copy or share as a PNG for Reddit, Discord or
  the forum, like the battle report charts with a switch "With source" (the tool's address and the data source).
  - Overview of the points (sum, average per player, maximum, share) with key figures (players, alliances, units
    destroyed and lost, debris) and top lists: players, alliances, fleet, research, buildings, defense, fight
    performance, battles won, units destroyed and lost, debris and kill ratio.
  - Against an earlier snapshot (about a week before by default): changes of the sums and averages, point gains
    (absolute and relative), point losses, rank changes, fleet growth, new players and alliances, alliance gains and
    the units destroyed, lost and the debris of the week.
  - Sections, 5 or 10 entries, a wide or narrow format and the minimums (battles, units destroyed, points before) are
    adjustable and part of the share link; saved statistics files can be opened or dropped on the page.
- Archive of the game's statistics files: the game only serves its newest snapshot, so the server reads the file of
  every universe hourly (`UNIVERSE_STATS_URL`, `UNIVERSE_STATS_UNIVERSES`, `UNIVERSE_STATS_HOURS`, ETag so an unchanged
  file costs a 304) and keeps each snapshot (table `universe_stats`, migration 117, gzip). Public endpoints without login:
  `GET /api/public/universe-stats` (archived snapshots) and `GET /api/public/universe-stats/{uni}/{takenAt}` (one snapshot,
  cacheable).
  - The parser of the file is `@pr0hub/core/universeStats` (server and tool); an alliance that no longer exists keeps
    its id without a name.
## 2026-12-20

- Battle report charts: a universe of another game server than pr0game.com is told apart from the game's own: the
  test system's "Universum 1" (test.pr0game.com) is `Universum 1 · test system` (translated), any other server shows
  its subdomain or host. The public API answers the `server` (`test`, null on pr0game.com) and keys such a universe
  with it (`/api/public/battle-charts/test-1`); the keys are now worked out from the game URLs, the hub's slug still
  only when two universes would share one.
- Battle report charts: the image dialog has a switch "With source" next to copy and save; switched off, the image
  ends without the footer below the divider (the tool's address and the source). The choice is remembered.
- Battle report charts: universes are named as the game names them (the universe select of the public battle hall,
  e.g. `Universe 8` or a speed universe's own name; else `Universe N` in the page language from the game's id), no
  longer with the hub's own (internal) name and slug.
  - The hall poller keeps the game's universe id and name (`universes.game_uni`, `game_uni_name`, migration 116; the
    id else from the game URL `/uniN/`); the battle hall parser reads them from the page's universe select.
  - Public API: a universe's key in `/api/public/battle-charts/{uni}` is the game's universe id (the hub's slug only
    without a unique one, e.g. two game servers with the same id); the answers carry the key, the game's id and the
    game's name instead of the hub's slug and name.
- Dependencies: `@fastify/static` 10 → 11 in the server. Its new default no longer serves dotfiles; the web app's
  build has none, so nothing changes.
- Dependencies: minor and patch updates (Vite 8.4.4, Vitest 5.1.2, Vue 3.5.47, vue-router 5.7, vue-i18n 11.5,
  vue-tsc 3.4, @vitejs/plugin-vue 6.1, Chart.js 4.6.3, Fastify 5.12.10, @fastify/compress 9.4, @fastify/cookie
  11.1.6, tsx 4.23.16, fflate 0.8.4, @types/node 24.19.5) with the matching lockfile.
- Battle report charts (`/battle-report-charts/` in the tools): the biggest battles of a universe's public battle
  hall as single charts (one player won alone, attacking or defending, against one or more) and album charts (the
  winning side had several players: a won ACS attack or ACS defense), top 3 on a podium, top 5 and top 10 as a list,
  all time or the last 7 or 30 days, farewell battles left out. Draws have no winner and count only when switched on
  (then 1 against 1 is a single, else an album). Every place opens
  its battle report as the public report page shows it (fleets before and after, losses, debris, loot, moon chance;
  no coordinates, no research) and links the report in the game. The chart can be exported as a PNG image to save,
  copy or share. Share links keep universe, places and period.
  - The hub keeps the public battle hall per universe (`public_battle_hall`, migration 115), independent of groups:
    the hall poller fills it for every universe with a game URL, also ones without any group, and the report crawler
    archives its reports once for the public hall and the groups' halls. `All time` is the hall as the latest poll
    listed it; the periods take every battle of the hall ever seen in that time, also ones pushed out since.
  - Public API without login: `GET /api/public/battle-charts` (universes with a public hall) and
    `GET /api/public/battle-charts/{uni}?kind=single|album&top=&period=&draws=` (cached for 5 minutes). The public report leaves out the
    number of rounds, which the public page does not show.
  - The crawler no longer overwrites an archived report status of a group's hall when the same report is fetched
    again for another hall.
- Statistics: a new tab "Change" next to players and alliances compares one category (also units and honor points)
  of the newest stand with an earlier update: 24 hours, 7 or 30 days back or an update picked by date, for players or
  alliances, with points then and now, the change in points and percent and the move in rank, sortable. A player
  whose ranks page was not synced at that update is compared with their next later one (marked). New endpoint
  `GET /api/{uni}/stats/change` (`since` or `back`); an index on the alliance scores keeps the lookups fast.

## 2026-12-19

- Loot settlement:
  - Later waves belong to the plan: a battle at the target counts as long as it follows the previous one within an
    hour (at most 12 hours after the plan's window), up to the window of the next plan at the target.
  - The helpers' recycler deuterium (when refunded) is paid in metal and crystal at the market rates
    (`deficitMetalShare` in metal): the helper hands over less instead of getting a delivery of deuterium.

- Loot settlement: the debris field is the sum of the debris of all battles. A battle report only shows the debris
  of its own fight, so the field of the main attack was missing when a later wave followed. A single espionage probe
  shot down before the attack (it only leaves debris for the recyclers) is no longer counted as a battle of the
  settlement, as in the raid statistics.

- Build order: transport steps have the mission "recycle": recyclers fly to the debris field at the target's
  position (also the departure planet's own), without cargo. The timeline counts the fuel and lands nothing on the
  target; an own recycling flight (mission 8) to that debris field checks the step off, also one synced without
  cargo information.

## 2026-12-18

- Pirate bases (PvE: once a month every player gets a base of their own at position 18, the game's
  `max_planets + 3`, only they see and raid it) are kept out of the PvP statistics:
  - The raid statistics (`/raids`) leave out recycling behind the planet positions like they already did with
    battles there; the member health's battles and loot count fights at planets only. The rank badge already
    ignored them.
  - Spy reports of a base (its name in place of the player) no longer map a planet or link a player of that
    name. Migration 113 drops planets stored behind the planet positions and those player links.
  - New tab "Pirate base" on the raid page with `GET /api/:uni/pirate-raids`: raids, wins, loot, own losses,
    destroyed base defense and debris per member, the battle reports and the recycling of the bases' debris.
    `pirateBasePosition` in `@pr0hub/core/universe` gives the position.

## 2026-12-17

- In-game messages: a message the member sent that the game showed without recipient line was stored with the
  member as its recipient. It appeared twice (next to the copy with recipients) and its game thread pulled
  conversations with different partners into one. Such a copy now takes the partner of its thread (or of the reply
  link) as recipient and merges with the copy that has recipients; a message naming only one person joins its
  conversation by its thread alone. Migration 112 removes the stored doubles and repairs the rest.
- English texts say DSU (deuterium standard units) instead of DSE everywhere: the fleet value calculator, the
  tools index, the expedition calculator's net and fleet value (the unit was written into the code) and the hub's
  expedition planner.
- Fleet value calculator reads page sources too: the empire page (with the ships in flight), the marketplace
  (its exact reference rate instead of the estimate from the offers) and battle reports pasted as source no longer end
  in "nothing found". The page parser is a small entry point of the parser package (`@pr0hub/core/fleetPages` on
  `cheerio/slim`), loaded only when a page source is pasted.
- Fleet value calculator (`/fleet-value/` in the tools): the value of fleets in DSU at a market rate (metal and
  crystal per deuterium, the rate the other tools use too), per unit with metal, crystal and deuterium, several
  fleets with totals per side. Pasting fills it in: a battle report gives every fleet with its value before and after
  the battle and its losses (repaired defense is not lost), the fleet blocks of a report or of the game's battle
  simulation without the rest of the page work too, an empire page gives one fleet per planet and moon plus the
  ships in flight, the marketplace an estimated rate, and plain lines like "Schlachtkreuzer 130" a fleet. Defense
  and missiles count only when switched on. Share links carry the fleets and the rate.

## 2026-12-16

- Fights of a fleet holding at someone else's planet count as defence: the rank badge (units destroyed and lost, win
  streak, loot, players attacked) and the raid statistics took the side of a battle only from whether it was at one of
  the member's own planets, so a hold at an ally's planet counted the attacker's losses as the member's own. The
  member's side in the stored combat report decides now (`memberSide`, `defended` in `repo/rank.ts`); without a
  report it is still the own planet.
- Recycler deuterium in the loot settlement from the fleet lists: synced fleet lists keep each own recycling flight
  home (debris field, home planet, arrival, exact ships, cargo) in `recycle_flights`, beyond the 12 hours of the lists.
  A recycling report takes the matching flight (same cargo first, else the next arrival) for its deuterium with the
  exact ships; the estimate from the recyclers' return message and the cargo remains the fallback.

## 2026-12-15

- Battle reports with fleets holding at the attacked planet: the attacked planet is the last defender (the game lists
  the holding fleets first), not the first. The target of pasted and synced reports, the attacked member and the fleets
  of a plan made from a report, and the target taken over from a report into a raid plan's simulation follow it, so a
  hold's settlement finds its battle, the recycling at the target and the hold fleets' flight deuterium. A migration
  moves the target of archived reports that took a holding fleet's start planet.
- Defence lost in a hold counts in the settlement: the report parser reads the repair table below the battle
  ("Die Verteidigungsanlangen konnten teilweise repariert werden"), archived reports keep the repaired structures as a
  4th value of the attacked planet's defence, and the settlement (hub draft, pasted report, loot calculator) counts the
  destroyed structures that were not repaired as the attacked member's losses. Reports archived before keep leaving
  defence out until they are synced or pasted again.
- Settlement corrections are no longer overwritten by someone saving an older state: `PUT /plans/{id}/settlement` and
  `POST …/settlement/finalize` take `base` (the `corrected.updated_at` edited) and answer 409 `settlement_conflict`
  when someone saved since; the settlement page then puts its own corrections on top of the newer ones
  (`mergeOverrides` in `@pr0hub/loot`: what each changed wins, rows added by hand are joined) and saves again.

## 2026-12-13

- Player status history: weak (`n`) and strong (`s`) are no longer recorded. They depend on the points of the member
  who synced, so the history switched back and forth with every sync by a member of different strength. A data
  migration removes them from the stored history and drops the entries that then repeat the one before.

## 2026-12-12

- Farm finder: planets deleted since the spy report are left out. A deleted planet leaves no row in the galaxy data,
  so the finder fell back to the report's owner; a position empty in a galaxy view newer than the report now counts
  as gone.
- Loot settlement: with several attack fleets from one planet, each fleet's flight deuterium is timed by its own return
  flight (ship types, flight time closest to the planned one) instead of the first return from that planet. A probe
  coming home first gave the battleships its flight time and millions of deuterium.
- Date and time fields with second precision (raid planner arrival time, retime windows) get a seconds field of their
  own on mobile; the native iOS and Android pickers only offer minutes.

## 2026-12-11

- Inactivity: points gains count per statistics category. A raided player who lost fleet or defense but built or
  researched meanwhile ended with fewer total points and looked inactive; now the categories that grew count as the
  gain (the total only when not all categories are synced), for the inactivity score and the "no points since" note.
  The note is also left out on the player page and in the overview when proven activity (message, attack, fleet, …)
  came after it. The precomputed signals are collected again (`VERSION` 2).

## 2026-12-10

- Spy history: a detected fleet save can work out its return. "Work out the return" opens a table per speed with
  the arrival at an assumed target and the landing back home, for both ends of the departure window. Targets are the
  player's planets and moons (their own moon first), the debris fields and free positions (colonization, which turns
  back at once without a free planet slot) of the system and its neighbours, or own coordinates; the slowest
  ship is preset from the player's known fleet and can be changed, the drives come from the newest research known.
  Each row links to the flight calculator with start, target, departure, speed and ship filled in. The math is
  `fleetSaveReturns` in `@pr0hub/flight`.
- Fix a flaky server test of the freshness: both answers it compares are taken at one frozen clock, so the age of a
  page no longer differs by the second between the two requests.
- Expedition calculator: the depletion counts the fleet's own repeated flights. The fleet is assumed to fly again
  whenever it is back (a night expedition once a day), "Expos at once" per wave; a fast fleet that reaches more than
  10 expeditions a day to one system on its own now gets the chance of "nothing" in its yield per hour and in the
  optimizer.
  - The depletion note shows how the expeditions per day come about: waves a day from the expected (not the nominal)
    hours away, times "Expos at once", plus other players' (`Evaluation.wavesPerDay`).
  - New field "Target systems in turn" (link key `sy`) spreads the waves over several systems; a note tells how many
    systems keep them below the limit. "Others' expos" now means other players' expeditions only.
  - `@pr0hub/expedition`: `ExpoSettings.repeat` and `steadyDepletion` (steady depletion of repeated waves, the waves per
    day from the expected hours away), `Evaluation.traffic`; `waveDepletion` moved to `evaluate.ts`.

## 2026-12-08

- Raid planner: holds can be planned ahead, without a hostile attack: "New plan" offers attack or hold
  (`mission: hold` of `POST /api/{uni}/plans`).
  - The defended member is the owner of the target, for the simulators (the attackers are left to the user) and the loot
    settlement.
  - Holds never claim their target; editing a hold plan claimed the member's planet as "attack" before.
- Galaxy browser and colonization planner: economy and fleet points instead of total points, which research, defense
  and players with planets in many systems distorted. Economy: building points spread evenly over the known planets of
  a player; fleet: fleet points, each player once.
  - The system bar switches between planets, economy and fleet; the points in the system show their categories in the
    tooltip. `economy` and `fleet` of `GET /api/{uni}/browse/{g}`, `scores` of `GET /api/{uni}/browse/{g}/{s}`.
  - The planner shows and rates both (fleeters 60 % economy, 40 % fleet; miners economy only) and falls back to total
    points when a category was never synced. `targetEconomy`, `systemEconomy`, `targetFleet` and `systemFleet` of
    `GET /api/{uni}/colonize`.
- Parsers adapted to the game update of 2026-12-08: the Battle Hall tells the winner of battles with golden "living
  legend" names, and expedition stories that mention a logbook no longer count as the logbook of a probe.
- Element names of the game's bunker, titan laser and decoy, and pirate names of new ships.
- Empire page: support for the game's new energy rows.
  - The parser reads the production lost to missing energy, the energy efficiency and the solar satellites needed per
    planet (`energyLoss`, `energyEfficiency`, `satellitesNeeded` of the `EmpirePage` schema). The loss is no longer
    mistaken for the production when "Production /h" is hidden.
  - The empire view shows them at the energy of each planet and in the total.
- Tests: the background refresh of the inactivity signals no longer fails when the clock moves on a second during the
  test run.
- Raid statistics: the sums per player (`perUser` of `GET /api/{uni}/raids`) leave out the probe attacks that only leave
  a debris field, too.
- Raid statistics: the report list (`reports` of `GET /api/{uni}/raids`) leaves out lost attacks with a single espionage
  probe, flown only to leave a debris field for recyclers.
- Spy reports: the hint "Raided" also covers raids by others, without a battle report in the hub: metal or crystal is
  missing and defense (missiles aside) or solar satellites were lost since the previous report.
- Spy reports: hints about missing resources carry a question mark and say, in the tooltip and above the history, that
  they assume mines at 100 % and are no proof (mines turned down look like resources used).
- Spy reports: hints about the resources since the previous report of the same planet or moon, in the history and the
  latest reports: "Deuterium used", "Resources used", "Raided" and "Resources arrived". `resourceChange` in
  `GET /api/{uni}/spy/{g}/{s}/{p}` and `GET /api/{uni}/spy-reports`; they do not count as activity.
  - `resourceDeviation` in `@pr0hub/core/production`: how far the amounts lie outside the range production explains
    (levels, research and energy of both reports, possible temperatures, storages, fusion reactor on or off). Planets
    need buildings and research known from before and after the interval, else there is no hint.

## 2026-12-05

- Build order: a deployment step can be saved without cargo (0 resources), to station just the ships on another
  planet; only a plain transport still needs something to carry.

## 2026-12-04

- Inactivity precomputed per group: the signals of every player (statistics, spy history, battles, proofs of
  activity) are stored in `inactivity_signals` (migration 109) and collected again shortly after pastes (at most once
  a minute per group, `startSignalRefresh`), so the overview, farm finder and player page no longer collect them on
  every load (synthetic universe of 1500 players: overview 1.3 s → 0.45 s, farm finder 1 s → 0.1 s, player page
  0.9 s → 25 ms). Stored signals count only while no table they are read from changed (SQLite triggers mark them
  dirty on every write, whatever code path writes) and for at most 10 minutes; otherwise the request collects them as
  before. The viewer's own messages and production settings are added per request, so every member sees exactly what
  collecting at the time of the request gives.

- Overview, farm finder and player page load faster: the fleet save work-back behind the inactivity (since
  2026-11-25) looked up the nearest spy report with buildings and with research once per report, each time reading and
  sorting every report of the position or player. It now loads them once per position and player and picks the
  nearest in memory; for often spied targets this cut those lookups from about 600 ms to under 40 ms per request.

- Farm finder: new tab "My farm list" with every marked target, whatever the filters of the other tabs (period of
  the spy priority, 30 days). Targets with a spy report show loot, flight and risk like the target list; marked
  targets without a report in the period are listed below with owner, note and the actions menu. It replaces the
  filter "Only my farm list", which hid marked targets without a recent report or behind another filter.

- Bash limit: a solo attack with nothing but espionage probes no longer counts, like in the game (e.g. one probe sent
  to leave a debris field for recyclers during the real attack). Known from the archived combat report (the member's
  fleet is the only attacker and holds only probes; probes in an ACS still count), else from the battle message (the
  attacker lost a whole fleet worth a multiple of the probe's crystal, the defender nothing, no metal in the debris).

## 2026-12-03

- Own farm list: every member can mark planets and moons as farm targets for good (`farm_marks`, migration 108;
  `GET/POST /api/:uni/farm-marks`, `DELETE /api/:uni/farm-marks/:id`). Unlike a claim a mark does not run out and
  does not block the target for the others. Set and removed in the planet actions menu (a flag next to the button);
  the farm finder gets the filter "Only my farm list".

- API: `GET /api/:uni/bash` returns the caller's whole bash limit at once (every counted own attack per planet, moon
  and player, plus the server time) instead of per player or solar system.

## 2026-12-02

- Build order: the timeline is no longer planned anew each minute while a select has the focus (`useSelectFocused`),
  so a phone's native picker does not stall or flicker open twice when the recalculation and rerender hit it.

- Build order on mobile: the element selects of the add and edit forms and of the auto plan shrink to the width of
  the screen instead of reaching past its right edge with long research names.

## 2026-12-01

- Sync streak repaired for foreign espionage stored before the fix: a data migration sets their sync time from the
  raw syncs still kept (exact), else from the member's first counted messages sync at or after the espionage
  (`sync_credits` kind `sync`, key `messages`); rows from before the group's first counted messages sync stay. Past
  streaks that a later synced message had carried over a missed day break there now.
- Fix the sync streak continuing over a missed day: foreign espionage messages counted on the day of the espionage
  instead of the day they were synced, so syncing the messages the next day filled the gap. `hostile_spying` gets
  `created_at` (migration; older rows keep the espionage time), the streak reads it like the other messages.
- Rank badge: "most units destroyed" and "most units lost" use the synced **Units** statistic (destroyed minus lost
  of the player card's "real" block) when it is newer than the player card: the known values (card and battle
  reports) are lower bounds, so the smaller side is raised until the balance matches, and the battles after the
  statistic are added on top. A member who does not sync battle reports is no longer left behind. `MemberRank` gets
  `unitsStat` (time of the statistic used); the badge names it as the source.
- Expeditions: findable ships follow the game's expedition settings of finder ships (`DEFAULT_FINDERS` of
  `@pr0hub/expedition`, optional `finders` setting of `evaluate`): a ship can be found when the fleet holds one of its
  finders. The classic ladder stays the same; storm transporters now find small and large cargos, light and heavy
  fighters, probes and storm transporters and can be found from heavy fighters on, the heavy cruiser finds up to
  bombers and destroyers and is an escort ship. `leadShip` is the ship that alone finds the most kinds.

- Expedition plan API and the planner's live expeditions:
  - `POST /api/{uni}/expeditions/plan` (`planExpeditions`, read-only tokens allowed, the battle simulator's limits):
    the planner's suggestion for the caller from their newest empire page, fleet list, deck, the statistics and the
    group's expeditions, all settings optional in the body (night expedition as "HH:MM" in the universe time zone or
    epoch seconds); the search and the battles run in the battle worker (`runExpeditionInWorker`).
  - The wave is shared code now: `wave.ts` of `@pr0hub/expedition` (`prepareWave`, `runWave`, `startBodies`,
    `pickTarget`, `expoCalcLink`, `wakeTime` with time zones) serves the hub's planner and the API.
  - The planner shows the own expeditions of the start position from the newest fleet list, live until they land.
  - Spy probes alone never make a suggestion (`sendable`): the game refuses such an expedition; the calculator warns.
  - `deckOf` gives the deck state of a member to the deck route and the plan.

- Expeditions: ships can be included and excluded for the fleet suggestion (expedition calculator, share link key
  `u`, and the hub's planner): `shipAllowed` / `applyShipChoice` of `@pr0hub/expedition` drop excluded ships from the
  ships at hand and let included non-escort ships (recyclers, colony ships, …) fill up via the optimizer's new
  `fillers` option. Escort ships are now the findable-ship order from the heavy fighter on (`ESCORT_SHIPS`): the
  large cargo no longer counted as an escort and is gone from the escort choices.

- Expeditions: night expeditions, one escort and the copied empire page.
  - Night expedition in the expedition calculator and the hub's planner: `nightTrip` of `@pr0hub/expedition` picks
    the holding block and speed whose return is the earliest at or after a wake-up time (within 15 minutes of it the
    one using the least deuterium); the calculator's share link keeps it (`n`).
  - The optimizer sends one combat ship at most (the escort raising the findable ships); points and cargo are filled
    with `FILLER_SHIPS` only (small and large cargo, light fighter, storm transporter). The planner's escort is a
    choice (automatic, none or a ship at hand).
  - The text parser of the empire page continues a row at lines starting with "✈" or "⬆": a cell with ships in
    flight or units in the queue holds a second line, which broke the row in a copied page, so the ships of planets
    with fleets away were missing (e.g. pasted into the expedition calculator).

- Expedition planner as a third tab of the expeditions page: the best expedition fleet out of the own ships for the
  next wave, with its yield per hour, computed in the browser (optimizer and battles of `@pr0hub/expedition` in a Web
  Worker with Battlerust).
  - Start per position from its moon when there is one, with the planet's ships and, optionally, the ships of own
    expeditions still flying when the empire page was taken (each flight once: its return line, out and hold lines
    only without one).
  - Rank 1 from the synced statistics (or typed in), slots from the fleet list, the market rate of the group.
  - The cards left in the own deck: `nextDeck` gives each of the next draws the remaining shares and draws past the
    deck's end a fresh deck; `waveDepletion` averages the depletion over a wave to one system (new `depleted`
    setting of `evaluate`).
  - Target system by the group's expeditions of the last 24 hours: the start system while the wave stays within 10,
    else the nearest system that does.
  - Event table, alternative fleets and a link into the expedition calculator with all values; tour steps.
- Lockfile: the expedition package resolves Vitest 5.1.2 like the rest of the workspace, so
  `pnpm install --frozen-lockfile` works again in CI.
- New tool: the expedition calculator (`/expedition-calculator/` in `apps/tools`) on top of the new package
  `@pr0hub/expedition` (ported from the game's `MissionCaseExpedition`, `ExpeditionDeckHandler` and
  `FleetFunctions::calculateMaxFactor`):
  - Caps by the points of rank 1 (ship cap, resource cap twice as high, 2400 instead of 2500 like the game), the
    fleet's expedition points ((metal + crystal) × 5 / 1000 per ship) and cargo against the cap and the largest metal
    find, and the ships a ship find can bring (decided by the largest ship of the fleet).
  - Every deck card with its chance, average outcome and value in DSE: resource finds averaged over the factors and
    resource chances with the cargo limit, ship finds sampled like `determineFoundShips`, faster and slower returns,
    black holes, depleted systems (expeditions to the position within 24 hours).
  - Battles against pirates and aliens of each size on Battlerust in a Web Worker: the enemy is the game's share of
    the own fleet plus the bonus ships, technology −3 / +3, a new share drawn per run.
  - Net yield per expedition and per hour (flight and hold time, fuel, losses at full build costs).
  - Fleet optimizer out of the ships at hand (typed in or from a pasted empire page, split over several expeditions):
    the highest yield per hour or the cheapest fleet reaching the resource cap and a chosen cargo (large, medium or
    small find, or automatic), with a spy probe and an escort ship raising the findable ships; the best candidates
    are refined with battles.
  - `@pr0hub/core/deck` is a subpath export now; the tools index links the calculator.

## 2026-11-30

- Build order ship steps follow the own fleets:
  - Own ships that were in flight when a planet's ship counts were synced and come back count as on the planet
    (`BuildPlanet.away` in `GET /buildings`, from the fleet list synced last before the counts; fleets recalled later
    are left out). A fleet save no longer keeps a "+1 battleship" step open or lets the returning fleet check off one.
  - A deployment between two own planets that has landed (fleet history, counts of both planets synced after the
    arrival) moves the base of the ship steps from the start to the target, once (`BuildOrder.moved`, kept by the
    server and dropped with the fleet history; it raises the revision). Open steps stay "this many more than there
    are": 1 more battleship after stationing 7 elsewhere is 1, not 8, also when it was built before the next sync. The
    base of ships and defense may go below 0 now.
- Dependencies: minor and patch updates (Vite 8.4, Vitest 5.1.2, Vue 3.5.46, vue-router 5.5, vue-i18n 11.4.24,
  driver.js 1.14, vue-datepicker 14.1, Chart.js 4.6.2, @vitejs/plugin-vue 6.0.11, @types/node 24.19.4) with the
  matching lockfile.
- Build order: ships and defense added by hand or from the upgrade and defense advisors count from the units the
  planet has now (shipyard queue included). Before, with earlier steps of the same unit on the planet, the base was
  not raised, so with 7 battleships on the planet a step "+1 battleship" counted as the 1st and was checked off at
  once. The advisors now add their steps like the build order page (`insertSteps`), including the correction for
  building and research levels reached without the build order.
- Build order: a colonization that no astrophysics in the lists allows is no longer "not possible". It is planned
  and founds its planet like any other, with a warning on the step ("astrophysics too low"): members roll planets
  one after the other (colonize, check, give up, colonize again). The step result has `overLimit` (planner
  `StepResult`, `BuildOrderStepResult` in `openapi.yaml`).

## 2026-11-29

- Raid planner retime fixes:
  - A new own fleet in a plan shows the member's drive levels from their empire page (or the newest spy report with
    research) as soon as the fleet form opens; before, it showed 0 and "unknown" until the fleet was saved.
  - Hostile attacks whose ships the overview hides (espionage technology too low) had no speed candidates, so the
    "enemy speed" table stayed empty. The retime panel now says so and lets participants pick the fleet's slowest
    ship; the candidates, the flight calculator link and the server's return home follow it. New column
    `attack_plan_enemy.slowest_ship` (migration 106), `slowest_ship` on `PlanEnemy` and in `PUT /plans/{id}/enemy`.

## 2026-11-28

- The rank table under alliance progress no longer runs off the right edge on phones: below 800 px each condition
  sits on its own line with its holders and value below it, and long names wrap.
- The imperator badge gets the days it missed back: a data migration credits every day with a counted empire sync
  (the recap's sync count) that has no empire credit yet.
- Own pages synced every few minutes earn their credits again: an own page (empire, overview, buildings, research)
  counts at most once an hour, measured from the page that counted last (the credit's `last_at`, set from the page
  time) instead of the page stored last. Syncing the empire every few minutes around the clock never left an hour
  between two stored pages, so the imperator badge, the empire's ranking points and the sync feedback stopped
  counting after the first day. (Replaces the earlier change of today that counted pages with the game's clock
  whenever they were newer.)
- Catch-up bonus near record levels: the game now gives less of the bonus for a building or research close to its
  record level in the universe (`getCatchUpFactorForElement`: the full bonus 3 or more levels below the record, two
  thirds 2 levels below, one third 1 level below, none at or above it; no bonus for an element nobody has built).
  The hub follows it:
  - Costs and times of later levels (buildings and research page, build order timeline, auto plan, upgrade advisor)
    take the record level into account (`buildingCost` / `catchUpAt` with the record).
  - The records page (`page=records`, HTML) is read now: the record level of every building and research.
  - Buildings and research pages tell the record too: the share of the bonus in each cost gives the record (exact 1
    or 2 levels above the next level, at most the next level without bonus, at least 3 above with the full bonus);
    the element's own bonus the page shows ("Bonus: x %") is parsed and must agree (`recordHints`).
  - The bounds are kept per universe (migration `104_catchup_records`, `repo/catchUpRecords.ts`): an upper bound
    holds until a lower bound above it shows the record grew. The buildings state answers them as `catchUpRecords`.
  - The exact general bonus from the costs of a page (`catchUpFromCosts`) leaves out elements with a reduced bonus,
    so their costs no longer spoil it.

## 2026-11-27

- Raid planner: a plan made by hand without any fleet with a start now takes over the running own attack (or ACS) on
  its target that lands in its time window (an hour around it, the closest to its time, not one of another plan) at
  the next catch-up (overview paste or opening the planner). Its fleets are added as launched and later ACS joins
  follow like for a plan made from the attack. Before, such an attack matched no plan fleet and was also hidden from
  the own attacks because the plan covered the target, so the plan stayed without fleets.
- Fleet save from spy reports: with solar satellites the planet's max temperature now comes from the energy the
  report shows (`tempFromEnergy`: the whole degrees whose energy rounds to it, nearest the position's guess) instead
  of the middle of the position's range. The deuterium production depends on it, so the check whether deuterium was
  used since the departure is much closer (Terra [1:101:9]: 1 s off instead of 23 s).
- Fleet save from spy reports: the production level now uses the energy the report shows (the energy produced)
  instead of the formula's power plants and satellites. Those depend on the planet's temperature, which the hub only
  guesses from the position, and on the satellite count; with too little energy a wrong guess shifted metal and
  crystal together and gave a wrong departure second. `productionOf` takes a known `energy`.
- Activity pattern: an attack of a player of the own alliance (the members' players and their in-game alliances)
  counts as activity only when the battle is in the battle hall. Members sync the reports of their attacks, also
  those of fleet saves on inactives that hit at night while they sleep, so those reports said nothing about being
  online. Attacks by foreign players still count from every report.
- Messages page: player messages you received are no longer taken for a page of another universe. The game hides the
  recipient line of a message when you are its only recipient, so such a message names just its sender; the
  plausibility check counted that as "none of your planets involved", and two or more of them in a sync (e.g. the
  "all messages" tab) were refused as `wrong_universe`. Received messages without recipients are not judged any more;
  messages between other players still are.

## 2026-11-26

- Build order timeline: a step that costs more than the storage holds now waits for the transports of the build order
  to its planet that have not left yet, instead of starting as soon as the storage is full and assuming the rest
  arrives. Only what no list brings is still assumed to come by transport, and the step says so ("no transport
  planned for").
- Farm finder and defense advisor: ships a player lost in battles after a sighting are taken off it, like on the
  player page (shared in `repo/fleetLosses.ts`).
  - Farm finder: the fleet of the newest report loses the ships destroyed in the player's battles since; its units,
    combat strength and debris field count what is left, the fleet points gained by the statistics are counted on
    top of the losses (`fleetLost` per target in `GET /api/{uni}/farm`). The fleet finder marks such fleets, and the
    farm simulation fights the ships left.
  - Defense advisor and raid risk: every fleet of an attacker (spy report, battle at the own body, incoming, rebuilt
    from battles) loses the ships destroyed in their battles since; the strongest fleet left counts, one with nothing
    left drops out (`lostPoints`, `lostBattles` on the threat's fleet). The advisor shows the losses.
- Player page, fleet: ships the player lost in battles after a sighting are taken off it.
  - Every sighting (spy report, sum, empire, incoming fleet; a battle from itself on) gets the ships destroyed in the
    synced battle reports since, wherever they took place (`lost`, `lostPoints`, `lostBattles` in
    `GET /api/{uni}/players/{id}/fleet`); the fleet shown is the one with the most points left, destroyed ships
    struck through, a fleet lost entirely marked as such.
  - `shrunk`: the statistics updated since show clearly fewer fleet points than left of the fleet (ships lost in
    battles the hub doesn't know); the page warns.
- Raid planner: syncing the overview no longer breaks plans made from a running own attack.
  - A fleet that joined the ACS fills an empty invitation of its member (no start or no ships yet) instead of
    adding a second row next to it.
  - The planned target time stays when the arrival moves; the later arrival shows as a delay against it (what
    delaying aims at), and the target claim is stretched to last past it. An attack a plan was made from is no
    longer offered again under own attacks when its arrival moves.
  - "Current plans" shows the current arrival next to the planned time when the ACS is delayed; the countdown runs
    to the arrival.

- Farm finder: new tab "Fleets" (fleet finder) listing the spied targets with ships in their newest fleet report
  within the chosen period, ranked by a priority in deuterium value (market rate): debris field of the fleet plus
  loot, weighted by the strength against the own fleet (full weight up to 30 % of the own fleet points, falling to
  0.3 at 50 %, 0.05 above, 0.3 when unknown) and by the age of the fleet report (half life 12 hours; fleets standing
  at players inactive for 12 hours and more do not go stale). "Simulate first 20" runs the own combat ships (no
  cargos, unless there are no combat ships) against the list as shown; the simulated profit (loot + debris − own
  losses) then replaces the estimate. Flight time and fuel are those of the own combat fleet from the empire page at
  the speed of its slowest ship (the chosen cargo when none is known). Ranking in `farmRank.ts` (`fleetFit`,
  `fleetFreshness`, `fleetPriority`), tour steps for the tab.
  - `GET /api/{uni}/farm` answers the group's market rate (`rate`: metal and crystal per deuterium, `source`) and the
    combat ships of the caller's empire page (`own.ships`).
  - `POST /api/{uni}/farm/simulate` takes `combatOnly` to send the combat ships alone.


- Alliance goals: worthwhile players of the spy goal are relative instead of the absolute top-50 ranks (too many in
  a universe of 100–200 players): the best 25 % of the total points ranking (worth a report for the resources, fleet
  or not; the ranking's size is the highest rank seen) and every player whose fleet points reach 20 % of the members'
  average fleet (this takes in the top fleets).
- Alliance goals: the spy goal counts the worthwhile players outside the alliance with a spy report younger than a
  day instead of the likely inactive farm targets. Worthwhile are the top 50 in fleet or total points and every
  player whose fleet points reach 20 % of the members' average fleet (newest statistics of the last two weeks;
  vacation mode and banned left out).
- Rank badge: the condition "best ratio of loot to losses" (`profitRatio`) counts only the last 30 days (loot,
  recycling and the battles' own losses before each instant, without the player card), so a single perfect battle no
  longer holds it forever; the other conditions keep the whole history.
- Activity log: new kind `vacation_end` when a player known before leaves vacation mode, the counterpart of
  `vacation_start`; shown and filterable on the activity page.
- Inactivity check: a fleet save worked back from spy reports counts as proven activity (source `fleetSave`, time
  the earliest second of the departure), like fleet launches, recalls and members' reports; in the reasons, the
  inactivity check's causes and the API enums.
- Fleet saves: reports of the same save count as one, the departure narrowed to what all of them allow. Two probes
  during one save pointed to 18:49:43 and 18:49:42-43, which the history showed as two saves, one of them reading like
  a save of one second.
  - `mergeFleetSaves` in `@pr0hub/core/production`: windows of the same planet that overlap merge into their
    intersection; used by the spy history ("Departure at …" / "Departure between … and …", "from n reports of the
    same fleet save", flight calculator link with the narrowed departure), the activity pattern and the activity log.
  - Activity log: new kind `fleet_save` (chip "Fleet save"), worked out from the spy reports of the period when
    served (`fleetSavesBetween`), linking to the spy history of the planet; `counts.fleet_save` with them.
  - Latest spy reports: filter "Only fleet saves" (`GET /api/{uni}/spy-reports?fleetSave=1`, scanned by the server
    in chunks so keyset paging keeps working), with a tour step.
- Activity pattern: fleet saves worked back from spy reports are proven activity of the player and count as their
  own source "Fleet save" (yellow ticks, full weight, coordinates in the tooltip). `GET /api/{uni}/players/{id}/activity`
  returns them as `source: fleetSave` with the planet's coordinates, computed when served from the player's planet
  reports of the period; several reports after the same save make one event per planet and departure.
- Spy reports: the "Fleet save" badge in the latest reports is green (green text, tinted background and border) so
  it stands out in the list.
- Spy reports: fleet saves worked back. A planet's spy report whose metal and crystal both point to the same second as
  the last time the planet was empty (a fleet save that took everything) gets a `fleetSave` guess in
  `GET /api/{uni}/spy/{g}/{s}/{p}` and `GET /api/{uni}/spy-reports`: departure window, whether deuterium fits too,
  production used and the reports its buildings and research came from.
  - `fleetSaveTime` in `@pr0hub/core/production`: per resource the whole seconds `t` with
    `shown - 1 < t * perSecond < shown + 1` (the game loads only whole units, leaving less than 1, and shows amounts
    rounded down); a guess when metal and crystal overlap, none with a full storage or without production.
  - `productionOf` takes the position bonus (`bonus`, percent per resource) on the mines like the game's
    `ReBuildCache`, not on the basic income.
  - Production from the report's or the position's nearest report with buildings (satellites included), the player's
    nearest research report (else without mining research), the universe's position bonus and resource speed.
  - Spy history: a "Fleet save worked back" card with the departure, the time before the report, the deuterium check
    and a link to the flight calculator (planet as start, departure, the player's drives); recent reports get a
    "Fleet save" badge; spy tour step. `flightCalcLink` takes no target (the calculator keeps its own).

## 2026-11-24

- Activity page: tabs. The activity log stays the default tab; the new tab "Hub activity" shows what members did in
  the hub: syncs that brought the alliance something new (e.g. "X synced 13 galaxy systems", "Y synced 3 espionage
  reports"), comments, new raid plans and target claims, per day with filters by kind and member.
  - Syncs and claims of one member and kind no more than 30 minutes apart make one entry, with the systems, spied
    planets, players or targets behind "Details". A member's own pages (empire, buildings, fleets, …), expeditions and
    in-game messages are left out; members who do not share their syncs (`share_syncs`) appear without name, except to
    themselves and global admins.
  - Read from the stored raw syncs (as long as `RAW_RETENTION_DAYS`), comments, raid plans and claims; no migration.
    A sync's stored summary now also holds its `news`: what was really new per kind (a galaxy system only when new or
    changed, not when it looks as before) with labels of the first 100. Syncs saved before fall back to their counts.
  - New endpoint `GET /api/{uni}/hub-activity` (schema `HubActivityEntry`).

- Incoming resources: the return flight of an own transport no longer counts its cargo when the outward flight is in
  the same fleet list. The game shows the cargo on the return too, but the transport unloads it at the target, so the
  planet it left was credited with resources that never come back (build page, build order, full storages). A
  recalled transport (only its return listed) still brings its cargo back.

- Build order: a colonization that is already checked off (colony ship on its way, planet not synced yet) now founds
  the planned planet with its cargo. Until now the planet worked from now on with the start resources only, so steps
  needing the brought resources (e.g. the robot factory with the deuterium of the colony ship) ended as invalid.
  - The planet is founded when the synced colony ship lands, with the fleet's cargo; once landed (or without a synced
    fleet) it starts with the start resources plus the cargo (the fleet's, else the step's fixed amounts).
  - `GET /api/{uni}/buildings` lists the own colonizations flying out (`colonizing`: target, arrival, cargo); the
    planner's `HubState` takes them as optional `colonizing`.

- Build order: the delete button no longer deletes the whole build order of every planet. It is now "Clear this
  planet's build order" and removes only the steps of the planet shown (those listed when clicked); the other planets,
  the planned planets and the base stay. The page offers no way to delete the whole build order any more (the API's
  `DELETE /api/{uni}/build-order` is unchanged).

## 2026-11-23

- Activity pattern: a member's syncs and open hub tab are one source "In the hub / synced" and count at most once
  per hour (syncs every 15 minutes and hub presence every half hour before). The hour's event lies in the middle of
  its evidence; with a sync among it, it counts fully, an open hub tab alone half as before. The API's activity
  source `sync` is gone, `hub` covers both.
- Player page: new section "Fleet" with the fleet the player has or last had, ship by ship and including probes,
  solar satellites and transporters (`GET /api/{uni}/players/{id}/fleet`, `repo/playerFleet.ts`). Sightings without an
  age limit: per planet or moon the newest spy report with a fleet section, the ships brought into the newest battles
  (also under earlier names) and the most of each type over the battles of 14 days, fleets on their way to members.
  Spy reports of several bodies at most 12 hours apart are added up and checked against the fleet points of the nearest
  statistics update (fits, more: counted twice, less: part unseen); a sum above the statistics is never taken as the
  fleet. The fleet shown is the strongest sighting of the 14 days up to the newest one; all sightings on request.
  - For a member's player the newest empire page counts too (source `empire`): the ships on all planets and moons,
    plus the fleets in flight at that time from a fleet list synced at most 1 hour before or 15 minutes after it (each
    flight once, only fleets the member shares). The empire page is exact: with one, older sightings no longer count
    for the fleet shown.
- Ranking: a synced player profile earns 1 point when it brought something new (the home planet, changed fight
  statistics), once a day per player and member; the recap's sync count follows the same rule (it took a player's card
  only once ever). Migration 103 credits the profiles the recap counted before (the
  first new one of each player per member) back to their days.
- Expeditions: losses are tracked next to the yields. Fights with pirates and aliens store the attacker losses of the
  report's battle summary (`lost_units`); a black hole takes the ships of the own expedition holding at the report's
  position until then from the member's synced fleet lists (`lost_ships`, filled when the report or a fleet list is
  synced), and members can enter the ships of an unsynced fleet by hand (`PUT /api/{uni}/expeditions/{id}/loss`).
  The statistics show a losses column (points lost, subtracted from the points), a losses row in the distribution and
  the loss of each expedition; the CSV export gets `lost_units` and `lost_ships` (migration 102). Reports synced
  before keep no losses until they are synced again.
- Ranking: a universe.json earns one point per percent of the universe's systems it refreshed (a whole fresh
  universe 100, a few systems at least 1) instead of a flat 100; still at most 100 a week, now summed over the uploads
  of the week. The weekly universe credits stored before keep their 100 points (migration 101).
- Rank badge: the insignia also shows before the names of the members online in the online list (it showed only for
  the offline ones) and in the "also viewing" badge of galaxy systems and player profiles.
- Rank order: the explanation of each condition moves into an info tooltip next to its name.
- Recap, section "Rank badge": name and rank change no longer run together, and each condition taken over or lost
  stands on its own line (the spaces between them were dropped).
- Rank badge: units destroyed and lost now follow the "real" block of the game's player card (what the member's own
  fleets shot down and lost) instead of the whole side.
  - Player cards (optional, HTML or the selected table as text, DE/EN) now also yield the fight statistics: wins,
    draws, losses and both unit blocks ("involved" and "real"), stored per change in `player_combat_stats`
    (migration 100).
  - The rank starts from the member's newest player card and adds the battle reports of fights after it; without a
    card it uses the battle reports alone. A battle with a stored combat report counts the losses of the member's
    own fleets and, in an ACS, the opponents' losses in the share of the member's fleets in their side's value; other
    battles count the battle message's side totals. `MemberRank.combatCard` gives the card's time; the rank order
    shows the source under the values.
- Rank badge: units destroyed and lost (and the win streak, resources and ratio built on the battle reports) leave
  out fights on expeditions (pirates, aliens: battle reports at the position behind the last planet), like the game's
  player card; they counted as lost units before. In an ACS the whole side counts, as in the card's first block. The
  condition "most units lost" drops "(consolation rank)" from its name.
- Bash limit tracking: the hub counts each member's own attacks against the game's bash limit (by default 3 attacks
  on one planet or moon and 10 on one player within 24 hours of each impact) from the battle messages they synced
  themselves; other members have their own limits. Battles at the member's own planets and those where they were on
  the defending side of the archived report (holding an ally's planet) do not count.
  - Shown in the player profile (`Bash 3/10` with a countdown to the next attack dropping out, or to the next
    allowed attack at the limit, and a column with `1/3` per planet and moon) and in the galaxy view (next to
    planet, moon and player, only with counted attacks).
  - New universe settings `bashPlanetLimit` (default 3), `bashPlayerLimit` (default 10, 0 turns a limit off) and
    `bashHours` (default 24) in the admin form's combat group.
  - `getPlayer` and `browseSystem` answer with `bash` (`BashLimits`: the rule and, per target and player, when
    each counted attack stops counting); computed in `repo/bash.ts`.
- Rank badge, "most fleet points": also from the members' empire pages, so it works before anyone can sync the fleet
  statistics (espionage 6). Per member the newer source counts: the newest empire page (ships on the planets and in
  flight) when it was synced after the newest fleet statistics, else the statistics; an older empire page without the
  ships in flight only without any statistics. `MemberRank.fleetSource` (`stats`, `empire`, null) tells which; the
  rank order and the insignia's tooltip show it.
- New dynamic rank badge: ten conditions, each held by the member(s) leading it among the group's members (ties: all
  of them) over the whole history; every held condition is a point, the points (0–10) are a rank from private to
  marshal, drawn as a military insignia in a space style (delta-wing chevrons, hull bars, ringed planet, stars in
  orbit). It shows before the name and the other badges wherever a member's name stands (player links in the
  statistics and elsewhere, profile, online list, comments, attack and raid planning, fleets, claims, raid and
  expedition statistics, foreign espionage, loot settlements, alliance progress).
  - Conditions: most fleet, research, building and total points (newest synced statistics); from the member's
    battle reports (units in resource value, an own planet as target makes it a defense) most units destroyed, most
    resources gained (loot plus recycled debris), most units lost (consolation rank), the longest win streak (wins
    in which the opponent lost units; a defeat breaks it unless the opponent is known to be of the own alliance;
    draws neutral), the best ratio of resources gained to units lost, most different players attacked outside the
    own alliance.
  - Computed live in `repo/rank.ts` (`ranksAt`, also as of past days); `getAchievements` returns `rank` per member
    (`MemberRank`), the recap `ranks` (rank changes in the period) and its Discord text a "Promotions" section.
  - Alliance progress, tab "Streaks & badges": below the member cards a table "Rank order" (explained in an info
    tooltip) with the leader and value of each condition, the own value and a legend of all ranks (tour step); the
    legend of all badges moves to the bottom; the recap shows the rank changes.
  - `latestScores` takes an optional `before` to read the statistics as of an instant.

- In-game messages: received player messages sync again. Since its latest release the game hides the "An:"/"To:" line
  when the viewer is the only recipient, and the parser, which recognized player messages by that line, dropped them.
  - HTML: a message with the reply link (`Dialog.PM`) is a player message even without recipient line (`to` empty).
  - Plain text: the "Spieler Nachrichten"/"Player messages" category before sender and subject marks one; the alt
    texts of the action icons (Favorite, Reply, Forward, Delete) some browsers copy no longer end up in the previous
    message's text.
  - The server stores the syncing member (in-game name) as recipient of a message without recipients, so it joins the
    right conversation and matches the sender's copy.
- Recycling reports without the field totals: game versions since September 2026 write "von insgesamt  Metall und
  Kristall" with empty numbers, so these reports were not recognized at all and the debris finder never learned the
  rest of a recycled field. The parser now accepts empty totals and reads the following line (recyclers still
  needed, `recyclersNeeded`): none needed means the field was emptied; otherwise the totals stay `null` in the record
  and the server stores an estimate (that many full recyclers of the universe's capacity, split like the collected
  debris). The loot calculator only takes a field size from reports that state it.

## 2026-11-22

- pr0game tools, auto-plan: steps that reach a target (e.g. "Astrophysik 1" or a colony ship) are shown as a normal
  row of the plan again instead of their cells stacked on separate lines; the row class clashed with the layout of
  the target editor.
- Inactivity score: galaxy activity marks no longer lower the score (a player farmed by other alliances gets them
  from those raids); they stay in the tooltip as information. Repeated successful raids of members (battles won with
  loot at the player's planets and moons, synced battle reports; battles within an hour are one wave) raise it: from
  two waves since the latest sign of activity +4 per wave, at most +12. New reason `raids` in the OpenAPI spec, the
  weights `galaxyFactor`/`galaxyFloor` are replaced by `raidWave`, `raidMin`, `raidBonus` and `raidMax`.
- Build order: a transport step was checked off as soon as it was added when an earlier own fleet to the same target
  existed (any fleet since the import counted, also one that had already checked off an earlier transport). Transport
  steps now record when the server first stored them (`added`, set on PATCH, a sent value is ignored; described in the
  OpenAPI spec) and only fleets arriving after that count; transports already checked off keep the earliest fleet
  that fits them, so it cannot check off a second step.
- Expedition deck: the drawn cards show the range and the expected value ("25–26 (≈ 25.4) / 1000") while uncertain
  "Nothing" results are open, instead of a bare decimal. The deck state has new fields `drawnMin` and `drawnMax`.
- Build order: the list of the other planets of the build order wraps on narrow screens instead of running past the
  edge on phones.
- Build order: a transport with a set departure or arrival time is no longer checked off by an earlier own fleet on
  the same route as soon as it is the next step. A fleet counts only when it lands after the set departure, or at most
  15 minutes before the wanted arrival (`detectDone` in `@pr0hub/planner`).

## 2026-11-21

- Badges explain themselves on phones and tablets: a long press on a badge (online list, player profile, streaks &
  badges, recap) shows its tooltip as a sheet above the tab bar, which closes with the next touch; the press no
  longer opens the link around the badge or the browser's menu (`useLongPress` in `composables.ts`).
- Recap: the number of syncs follows a rule per page type, so a script or a busy tab that syncs the same pages many
  times an hour no longer inflates it. Every sync is still stored and used as before; only the count skips it.
  - The overview counts at most every 15 minutes, Imperium, buildings, research, shipyard and fleets at most once an
    hour, the marketplace once a day, a player card once per player.
  - A galaxy page counts only when a system is new or changed for the group (planets, owners, names, moons, debris,
    destroyed planets, player status; not the activity marks): the group's last view of each system keeps a
    fingerprint (`galaxy_views.fingerprint`).
  - Messages with spy, battle, transport and other reports, statistics with a stand the hub did not have yet and the
    battle hall with new entries count every time, as before.
  - The counts of the days the stored raw syncs still cover are rebuilt with these rules, galaxy and player card
    pages parsed again (migration `099_sync_credits_last_at`, data migration `js:sync_counts_throttled`).
- New badge "Living legend" (eagle icon) that only global admins award or take back by hand, per alliance member, in
  the admin page's member list. It has one level, shows in gold next to the counted badges (online list, player
  profile, streaks & badges, recap) with the plain description "Special achievement" and is stored in
  `member_awards`; API `awardMemberBadge` / `revokeMemberBadge`, the member list returns `awards`.
- Defense advisor: "Compare with research" weighs combat research against defense. The search runs once with the
  combat research after the research queue and once per next and second-next level of weapons, shielding and armour
  technology (requirements met, costs and research time on the planet with the fastest lab), and shows per option
  the research costs, the defense still needed and the total; the cheapest option that stops every chosen attacker
  is marked and can be taken into the result (build order, battle simulator link with the raised research). The
  research costs can be split over the member's planets (on by default), since research strengthens every body.
  - API: `GET /api/{uni}/defense-advice` takes `research=1` and `share` and answers `research` (levels after the
    queue, steps, planets) and `researchAdvice` (new schemas `DefenseSearchResult`, `ResearchStep`,
    `ResearchOption`; the search result of `advice` is `DefenseSearchResult` now).
  - `@pr0hub/battle`: `researchComparison` (the defense search per research step within one engine budget), run in
    the battle worker as job `research` with a 45 s limit.
- Web API types, second part: the remaining views and components (admin, attack assistant, fleet save, Imperium,
  buildings, spy reports, galaxy browser, hostile spying, battle hall, debris and moon finders, search, inactivity
  check, defense advisor, plan fleets and targets, unit editor, claims) take their answer types from the OpenAPI spec;
  only the loot settlement view was left (`MAX_HAND_WRITTEN` 5; 0 together with the settlement types). The spec describes these answers completely now: new
  schemas `AttackAssist` (its attack is the new `IncomingAttack`, `HostileAttack` adds the plans and hidden mark),
  `Imperium` with `EmpirePage` and `OverviewPage`, `BuildPlanet` and `ShownLevels` for the buildings page,
  `DefenseAdvice` with `DefenseThreat` and `ThreatOutcome`, `SpyHistoryReport` and `SpySections`, `PhalanxThreat`,
  `UnitDrives` (drive and cost triples as tuples) and the parsed units of the unit editor, plus `required` fields for
  debris, moon chances, search, hostile spying, galaxy, fleet and building alerts, parser samples and more.
- Web API types, first part: the notifications, plans (with their enemy fleet, guests and member drives), own and
  hostile attacks, universe context, market, comments, push and account settings, tours and presence take their
  answer types from the OpenAPI spec (34 hand-written types fewer, `MAX_HAND_WRITTEN` 48). For that the spec now
  describes these answers completely: notifications are one schema per `kind` (`Notification`), the plan's enemy
  (`PlanEnemy`) and guests (`PlanGuest`), `Context` with its universe, members and own empire data, and `required`
  fields for market, access requests, tours, users, push settings and more. Push and Discord settings answer
  `PushSettings` (all fields), requests send `PushSettingsChange`. The unused `PlanBody` schema is gone (own attacks
  use `Coords`).
- OpenAPI spec: descriptions containing a comma inside a one-line mapping were cut off at the comma (YAML read the
  rest as extra keys); they are quoted now.
- OpenAPI spec: every JSON answer is described now (`MAX_UNDESCRIBED` 0). The writes that answered a bare object
  (claims, comments, raid plans and their fleets, auth, invites, admin universes/groups/members, player notes, deck,
  message sharing) name their fields; plain confirmations share the new `Ok` schema, new plans `ClaimedPlan`. Also
  described: the invite info, the admin's alliance list and sync list, the undo summary of a sync, both directions of
  `universe.json` (the download in the game's export format). A test covers the alliance list.
- API types: the settlement answers are described in full in the OpenAPI spec (`Settlement`, `LootState` with
  `LootRes`, `LootDebris` and `LootShips`, the list of settlements, `from-report` and `done`, all with `required`
  fields), and the loot settlement page and the settlement list take their types from `@pr0hub/api-types`
  (`Settlement`, `SettlementEntry`, `SettlementFromReport`, `SettlementDone` in `apiTypes.ts`; the corrections stay
  typed by `@pr0hub/loot`) instead of hand-written ones. `MAX_HAND_WRITTEN` goes from 82 to 76.

## 2026-11-20

- Raid settlements: members and other players who fought in the battle report without a fleet in the plan (e.g. the
  plan existed before the report was pasted) now join the settlement: members by their name or start planet, others
  as guests. Before, they were left out with their share and their losses.
- Raid settlements: the flight deuterium now also comes from the battle report. Participants without a plan fleet with
  a start planet (e.g. the plan existed before the report was pasted, so `settlements/from-report` took it as it was)
  and guests got none; their flights are now computed from the start planets and ships in the report at 100 % speed
  (`sources.flightDeutFrom` `report`). Archived battle reports keep each fleet's start planet (`combat_reports.fleets`
  gained an optional fourth element; a report synced again from the public page keeps the stored ones), so a report
  archived before needs to be pasted again. The flight time of a return flight in the overview makes the deuterium
  exact only with known drive levels now (with levels 0 it was far too high). `sources` of the settlement is described
  in the OpenAPI spec (`SettlementSources`).
- Loot settlement, mobile: the participants list shows one line per field with the inputs in one column (the share
  field now keeps a slot for the source mark like the others), and the share explanation is a tooltip at the
  heading. Stacked tables no longer copy a header's tooltip text into the cell labels (also the position bonus in
  the admin universe settings).
- Loot calculator: the flight deuterium of the attack fleets is now taken from a pasted battle report even when
  nothing else was pasted. Drive levels are no longer needed for it: without them it is estimated at 100 % speed
  with fuel efficiency from a pasted empire page, else 0 %; with them the fleet return gives the exact flight time.
  The note about missing drive levels concerns recycler deuterium (`missingDrives` of `deriveFromSync`) and, new,
  flights with a fleet return that drive levels would make exact (`returnsWithoutDrives`).
- Raid planner: fleets already in flight no longer count as launching now. A fleet seen in the overview lands at
  the arrival shown there (one marked launched by hand at the target time), so a running ACS is no longer shown as
  delayed and its fleets as late; only an overview showing a later arrival moves it. `planAttack` of
  `@pr0hub/flight` takes the known `arrival` of a fleet in flight.
- Raid planner: the ACS lead of an attack in flight is the fleet the overview lists first in the ACS, no longer the
  fleet with the earliest planned launch (often the plan's creator, e.g. after "plan this attack" with speeds
  assumed at 100 %). A lead outside the plan (a guest) names no member. Plan fleets' `seen` in `GET /plans` gained
  `lead` and is described in the OpenAPI spec.
- Code review of 2026-11-20 in `CODEREVIEW.md` (replaces the one of 2026-11-19): performance, security, bugs and
  architecture with measurements on a synthetic universe (1,999 players, 720k score rows) and parser fuzzing. Urgent:
  two quadratic regular expressions let a member block the hub with one paste (S-01, S-02), the inactivity analysis is
  recomputed for all players on every request (P-01), and web push can stall or drop notifications (B-01, B-02); plus
  new architecture items, improvements and feature ideas from the game's source (rebuild protection, resource stash,
  repair dock).
- Hostile espionage is no longer an attack: incoming spy probes bring no attack notification (bell, push, Discord,
  the attack count at "Fleet"), and the fleet list shows them as foreign instead of red as hostile. The setting
  "Also report hostile espionage" (push, member and alliance Discord) is gone, `spying` left the push and Discord
  settings of the API.
- Build list: the line of incoming resources wraps on narrow screens instead of running past the edge (time and
  mission, and each resource amount, stay together).

## 2026-11-19

- Galaxy: a copied galaxy page is dated by its server clock however old it is (before, a page clock more than a day
  before the paste fell back to the paste time). An old copy pasted again no longer makes the system look freshly
  viewed and earns no galaxy credits; it still never replaces a newer view (review R-T1, for copies with a clock).

- Tests: the sync impact test of galaxy views no longer fails now and then under load. The fixture has no page time,
  so a view counts as seen when synced, and a second sync of the same view a second later was a newer one; the test
  stops the clock (`Date` only) and checks the exact age.

- The theoretical findings of the same review (F-T1 to F-T5):
  - Undoing a sync converts its page times like the sync did (the repeated autumn hour resolves to the same instant).
  - Reopening a loot settlement that is open already does nothing, so a second click no longer forgets the delivery
    ticks kept for finalizing it again.
  - A battle report with its game id takes over a report pasted as text only at the same target (when it shows one).
  - Fleet save: a time window ending the next day counts the next calendar day, so it stays right across a daylight
    saving switch.
  - The never-reached concurrency limit of universe.json uploads (and its `ingest_busy` error) is removed: the
    handler is synchronous.

- Fixes from the full code review (`CODEREVIEW.md`, F-01 to F-06):
  - Push and Discord: removing a member who had a building alert or a build order in the group no longer stops every
    notification of that group (the scheduler planned for the former member and failed). A trigger drops the
    member's building alerts, fleet alerts and full-storage state when a membership ends, existing orphans are
    removed (migration 097), the schedulers only look at members (build orders stay for a member added back), and
    the 30-second ticks deliver each group in its own `try`, so one failing group no longer holds up the others.
  - Live events: a stream opened with an API token is no longer closed at the first heartbeat (it checked only the
    session cookie); a revoked token or session still ends it.
  - Undoing a statistics sync removes only the score rows of its own lines (same rank and points, same in-game id
    when known) and their score events; the snapshot goes only when no rows are left, so other pages and other
    members' syncs of the same update stay.
  - Galaxy: a cut-off plain-text copy no longer logs the debris fields after its end as cleared.
  - Accepting the invitation of a placeholder member moves their participant key in the loot settlements (data,
    corrections, delivery ticks) to the account, so corrections and open deliveries keep working.
  - `backup.js` rejects a `keep` that is not a whole number of at least 1 and never deletes the backup it just wrote.

- Performance (server):
  - New indexes on spy reports by time, pasted pages by age and player activity by time (migration 096, analyzed
    right away): the farm finder, the recent and paged spy report lists and the sync credits no longer sort all of a
    group's spy reports, and the hourly housekeeping no longer scans `raw_ingests` and `player_activity` in full.
  - Galaxy view: the phalanx coverage reads only the moon reports of the shown galaxy (the optional galaxy filter
    `(? IS NULL OR g = ?)` kept SQLite from the coordinates index, so every system read all moon reports of the
    group), and the system's spy history hands only the resources section to JavaScript instead of every report's
    sections.
  - SQLite runs with `synchronous = NORMAL` (safe with WAL): no fsync per sync transaction any more.

- Ranking: a universe.json upload that refreshes systems earns 100 points once a week (Monday to Sunday) per member,
  as its own kind `universe` in the ranking and the recap, instead of no points at all.
- Recap: the badges at the end of the period and the day before it come from one pass (`achievementsAt` reads the
  members' sync days and vacation history once) instead of two full badge computations per recap; the review
  (`CODEREVIEW.md`) lists R-01 to R-09 as fixed (review R-04).

- Weekly recap to Discord: a Monday the server missed is caught up later that week (still once per week), and a round
  that ended gets the recap of its last week up to the end once; documented in `openapi.yaml` (review R-09).

- Recap to Discord: the route takes a body large enough for the documented 8 MB PNG as base64 (the general body
  limit cut it at about 6 MB with a 413); larger or non-PNG images get `recap_image_invalid` (review R-08).

- Threats: the fleet rebuilt from battle reports escapes LIKE wildcards in the player's name (`_` is common) and
  "who threatens me" looks each name up once per request (review R-07).

- Build order writes simulate the timeline for the miner badge at most every ten minutes per member (moving steps
  one by one ran a second simulation on every move); reading the timeline still checks it every time (review R-06).

- Alliance goals: the spy goal counts its farm targets with one light query (`spiedTargets`, shared with the farm
  finder) instead of computing the whole farm finder on every `/goals`, `/recap` and Discord recap, and it leaves
  out the group's alliance (the in-game alliances of all members' players) instead of the viewer's, so every member
  and the Discord recap see the same numbers (review R-04, R-05).

- Syncs do less work: the freshness of one member (the "fresh day" credit after each sync, the sync hints' score)
  reads only that member's pages and the galaxy systems around their planets instead of the whole group's, and a
  universe.json upload skips the member's freshness and sync hints, which it cannot change (review R-03).

- Auto plan API: the server keeps at most the three most recently started ended searches of a member (a new search
  drops older ones), so short searches one after another no longer pile up results in memory for an hour; documented
  in `openapi.yaml` (review R-02).

- Sync credits: a universe.json upload no longer earns galaxy credits for the systems it refreshes (one upload
  outweighed weeks of pasted galaxy views in the ranking and the cartographer badge); its sync feedback still shows
  the systems (review R-01).

- Statistics: players with an alliance note show the pencil icon next to their name (note as tooltip), like on
  the overview; `GET /api/{uni}/stats` returns `note` for player rows.

- Fleet and expedition slots like the game (`1 + computer technology` fleet slots for every own fleet but missile
  attacks, `⌊√astrophysics⌋` expedition slots, each held until the fleet is home), taken from the newest fleet list
  and the research; synced expedition reports correct it (a black hole frees the slot at the end of the stay, fast
  and slow expeditions move the return):
  - Shown above the fleet movements in the Imperium (fleet and expedition slots, free ones, countdown to the next
    one; for other members by the fleets they share) and on the Expeditions page (own expedition slots).
  - New notification `expedition` when an expedition is back or lost and its slot is free (bell, push and Discord;
    setting `expeditions`, off by default), listed six hours or until a newer fleet list.
  - API: new `GET /api/{uni}/fleets/slots`, `slots` in `GET /api/{uni}/imperium` (schemas `FleetSlots`, `SlotCount`).

- Player page: saving the note gives feedback (a "Note saved" toast, the button is disabled while saving and while
  the note is unchanged, Enter saves); the headings read just "Note" and "Comments" (also for spy reports and loot
  settlements).

- Activity log: two new kinds, `player_renamed` (a player known by id shows up with another name; `data` has the
  former name `before` and the new `name`) and `vacation_start` (a player known before is newly in vacation mode),
  logged while syncing statistics and galaxy views; each has a filter chip. The answer of `GET /api/{uni}/activity`
  is now described in the OpenAPI spec and typed in the web app from it.

- Farm finder: new target filter "Hide noob protection" that drops players with the noob status (n), next to the
  vacation mode filter; off by default and shown as a chip when on.

- Recap: a sync counts only when it brought something new (a record of its summary new or changed); pasting the same
  messages again no longer adds to the syncs. The counts are rebuilt from the raw syncs for the whole days they
  still cover (`js:sync_counts_new_only`, replaces `js:sync_counts_from_raw_ingests_2`).

- Recap: new period "Since the start" from the universe's first day (its scheduled start, else the day it was
  created) to today, without a comparison (`period=start` for the recap endpoints, `previous` is null then).

- Recap: the syncs before the release are filled in from the raw syncs still kept; the first data migration read the
  summary's counts as numbers (they are `{ new, duplicate }`) and filled in nothing, so the recap only counted syncs
  since the release (`js:sync_counts_from_raw_ingests_2`, only raw syncs from before the first one ran).

- Recap: a new tab on the alliance progress page looks back on this week, last week or the last 30 days, each number
  against the same days before: syncs, active members, points by kind and per day, badge levels reached in the
  period, highlights (most points, biggest jump, cartographer, scout, longest streak, badge hunter), what is still open
  (galaxy coverage and its oldest galaxy, members without points or empire sync, alliance goals) and a table per
  member. To share it: download a PNG card drawn in the browser, copy the text as Markdown, or (alliance admins) post
  it to the alliance's Discord channel with the card attached; the channel can also get last week's recap every
  Monday from 9 o'clock (new channel setting `recap`, off by default).
  - `GET /api/{uni}/recap`, `GET /api/{uni}/recap/text` and `POST /api/{uni}/recap/discord` (schema `Recap`).
  - Syncs with data are counted per member, day and page (`sync_credits` kind `sync`, for whoever pasted it; not part
    of the points); a data migration fills them in from the raw syncs still kept.
  - Badges can be worked out as of the end of a day (`achievements(…, asOf)`), which gives the levels reached in a
    period; the ranking now sums points per day (`pointUnits`), shared with the recap.

- Farm finder risk tiers by the losses of the own fleet: a simulated attack has to be won in every run with a profit;
  then losses up to 10 % of the fleet's costs are weak, up to 30 % acceptable, up to 50 % risky, more strong
  (`lostShare` per outcome and `fleet.cost` in `POST /api/{uni}/farm/simulate`). Without a simulation targets up to
  50 % of the own fleet points are acceptable; "Beatable" ranks safe and weak before acceptable targets.

- Farm simulation: a target only counts as weak when the attack is won in at least 95 % of the runs and brings a
  clear gain (ships lost cost at most a quarter of loot plus debris); a barely positive profit counts as strong.
  Also fixes an unescaped apostrophe in the English "What's new" entry of the farm finder that broke the web build.

- Farm finder ranks by inactivity and risk instead of loot alone, so strong top players no longer lead the list:
  - Each target has a combat strength (`strength`, `GET /api/{uni}/farm`): combat points of fleet and defense (civil
    ships, satellites, probes and missiles left out) from the newest report showing them plus the points the
    statistics gained since, else the player's fleet/defense statistics as an upper bound; `own` is the viewer's
    combat fleet (newest empire page incl. ships in flight, else the fleet statistics); `fleetDebris` the debris
    field of the reported fleet.
  - Defense counts twice: battle simulations on Battlerust (four fleet mixes against early/mid/late defense, 20k and
    200k points, same research) showed a fleet beats as defense about 15 % (10-31 %) of its points with the losses
    it takes against a fleet of 30 %.
  - Risk tiers safe / weak (≤ 30 % of the own fleet) / unknown / strong; default sort "Recommended" (inactivity tier,
    risk tier, loot per flight hour), plus "Beatable", "Weakest first" (also a click on the risk column) and "Debris
    of the fleet"; filter "Strength up to" 30/60/100 % of the own fleet; badge "Fleet standing" for a reported fleet
    of a player inactive for 12 hours or more.
  - "Simulate first 20": `POST /api/{uni}/farm/simulate` runs the own fleet (combat ships and cargos of the newest
    empire page) against up to 25 targets in the battle worker (raid risk job, one simulation of the rate limit);
    the outcome then decides the target's risk tier.
  - The farm answer and `FarmTarget` are fully described in the OpenAPI spec; the farm finder uses the generated types.
- Dockerfile: the wasm-bindgen version is read from `Cargo.lock` with CRs stripped, so `pnpm build:battle` works on a
  Windows checkout.

- "Sync now" in the page header (desktop; on a phone the tab bar has it): a sync icon button next to the page's
  actions opens the quick sync on overview, empire, build, market, statistics, activity, battle hall, espionage,
  planets/fleet/research, farm, fleet save, expeditions, hostile and messages; the galaxy has it in its "…" menu.
  `PageHeader` takes `sync`, pages with an overflow menu add `useQuickSyncItem()` to it.

- Player profile and online list: the badges next to a name link to the alliance progress, tab "Streaks & badges".

- Auto plan as a public pr0game tool (`/auto-plan/`, card on the tools index): targets of one planet (buildings,
  research, ships, defense), a new planet from 0 or levels typed in or taken from the pasted buildings and research
  pages, start resources, temperature and start time; the search of `@pr0hub/planner` (`standaloneInput`,
  `startOptimizePool`) runs in several Web Workers with budget, economy, production settings, forbidden buildings,
  mine ratio and quiet hours; the result shows the finish against the plain order and the steps with their times,
  copyable as text. Share links carry planet, targets, settings and the universe's economy values.
  - The tools' universe dialog has an "Economy" group (building, research and shipyard speed, production and storage
    factor, TechnoDome factor), stored with the other universe values.
  - `@pr0hub/core/planetPages`: levels (queue counted as built) and resources of a pasted buildings or research page
    on `cheerio/slim`, loaded by the tool only when a page is pasted.

## 2026-11-18

- The alliance health is called "alliance progress" (menu "Progress", DE "Fortschritt"), as it now holds goals,
  streaks, badges and the ranking too; its menu icon is a new medal. The address `/health` stays.

- Player profile: a member's reached badges show next to the name and alliance, highest level first (at most 8, on
  a phone 3, the rest as "+n" with the names in the tooltip). `/api/{uni}/achievements` answers each member's
  `playerId`; the online list sorts its badges the same way.

- Badges: the miner badge needs a build order planning 5 days ahead (was 7); the cartographer levels are 40 / 400 /
  4000 / 8000 / 12000 system days (were 400 / 2000 / 10000 / 40000 / 100000), reachable within a universe's
  lifetime.

- Streaks, badges and ranking (sync incentives), as tabs of the alliance health ("Members", "Streaks & badges",
  "Ranking"):
  - Syncs write credits per member and day in the universe's time zone (`sync_credits`, migration `095`): galaxy
    systems updated (each once a day), a newer empire or overview page (once a day), buildings and research pages
    (per planet and day), the marketplace (once a day), statistics categories added and updates pasted first, a
    freshness of 90 or more after a sync, a build order planning 7 days ahead.
  - 14 badges with levels (bronze, silver, gold and above): imperator, cartographer, scout, fleeter, expeditioner,
    trader, socializer, chronicler, always fresh, streak, raider, debt collector, forist, miner. Counts the group's
    tables hold (reports, expeditions, messages, raids, settlements, comments) include the time before.
  - Sync streak: days with a sync only the member can make (own empire, overview, buildings or research page, own
    reports and messages); a missed day breaks it, vacation mode pauses it.
  - Weekly ranking (Monday to Sunday, last week, 30 days) with points by usefulness: galaxy system 3, spy report 3,
    empire 10, overview 5, foreign espionage 3, battle report 3, buildings/research page 2, marketplace 2, expedition
    1, player message 1, statistics category 1 (first +2).
  - The three highest badges show next to each name in the online list. `GET /api/{uni}/achievements`,
    `GET /api/{uni}/ranking`; tour steps for the new tabs.

- Overview: first steps, "what to paste next" and the alliance goals sit in one section "Sync & goals", folded by
  default; its row sums them up quietly (open first steps, freshness, important or outdated hints, goals reached).
  Goals and onboarding are shared stores in the web app, the onboarding answer is described in the OpenAPI spec.

- Freshness score and alliance goals (sync incentives):
  - Freshness (0–100) of a member's own pages: empire 30, overview/fleets 20, galaxy around the own planets 20,
    buildings pages 15, messages 10, research 5, each fully fresh for a while and worth nothing after days (linear in
    between). Shown in the sync hints (overview, sync page, quick sync; tooltip per page) and as a column of the
    alliance health. `/api/{uni}/sync-hints` answers `freshness`, `/api/{uni}/alliance-health` each member's.
  - Alliance goals with a progress bar and target mark on the overview and the health page: galaxy coverage (systems
    synced within N days), complete statistics (updates of the week with all categories, against the learned
    interval), member freshness (average) and spy reports up to date (likely inactive farm targets with a report
    under 24 h). Defaults 50 % / 7 days, 90 %, 75 %, 50 %; alliance admins switch goals off or change targets under
    administration. `GET /api/{uni}/goals`, `GET`/`PUT /api/admin/groups/{id}/goals`, migration `094_group_goals`.
  - Tour steps for the new parts; the alliance health answer is fully described in the OpenAPI spec and typed from it
    in the web app.

- Statistics: a player without a known home planet (player information not synced yet) shows "Paste now" instead of
  a dash; it opens the quick sync, its tooltip says how to copy the player information in the game. The view takes
  its answer type from the generated API types.

- "You use data that 6 other members pasted": a line under the farm finder (spy reports of its window; debris tab:
  galaxy), the galaxy browser and the statistics names how many members of the alliance synced the data the page
  shows; the names of those who show their syncs are in its tooltip, the others are only counted. New endpoint
  `GET /api/{uni}/contributors?scope=farm|galaxy|stats&days=`.
- Sync feedback: an own page counts as updated only when the pasted page is newer than the stored one (pasting the
  same or an old saved page again no longer claims it), worded "updated, 3 d old before"; a failure while working out
  the feedback never fails the sync.

- Feedback after saving a sync: what it changed for the group, in plain lines on the saved card and per page of a
  collection: galaxy systems updated (how many for the first time, their average age before), targets spied for the
  first time and older spy reports replaced, a statistics update pasted first or categories added to it, own pages
  newer than before (empire, overview, buildings, research; their age before) and the sync hints done now. The
  ingest answer carries it as `impact` (`SyncImpact` in the OpenAPI spec, which now also describes the preview lines
  and the settlements of `IngestSummary`).

- "Data outdated" note on the farm finder, the incoming attack assistant (own attacks), the fleetsave planner and
  Build & research: when the member's own page a page calculates with is too old for it (messages older than a day;
  empire older than 6 h; empire or overview older than 12 h), a note names its age and opens the quick sync over the
  page, now also as a dialog on desktop. `/api/{uni}/sync-hints` answers the times of the own pages in `times`.

- Auto plan: production throttling tries the game's settings, 0 to 100 % in steps of 10, instead of pr0plan's 25 %
  steps (0, 25, 50, 75, 100 % are not all choices of the game: 25 and 75 % cannot be set). Half of the adjustments
  move one factor by 10 %, the others to any level.

- Auto plan in the web app: a dialog next to the pr0plan import searches the fastest build order in the browser.
  - Planet: a synced one (its synced levels and the open steps of its list count), a planned one of the build order,
    or a new planet that starts at 0 (start resources of the universe, the account's research) and is created as a
    planned planet when the plan is taken over. Targets per element with level or count, optional soft deadline and
    weight; search time, economy; under "Advanced" throttling, forbidden buildings, mine ratio, quiet hours, open
    steps as targets, "no later than now", kept steps and the number of parallel searches.
  - The search runs in Web Workers (several at once with other seeds, the best plan wins), shows progress, the
    finish against the current list and every goal's end now and in the plan; "Take over" replaces the planet's
    list (refused when the list changed meanwhile) and writes the raised base.
  - `@pr0hub/planner` runs without the hub: `runOptimizeJob` (one search as a worker job, plain data in, messages
    out; the server's optimize worker uses it too), `startOptimizePool` (several workers, best by the new
    `objective` of `OptimizeResult`) and `standaloneInput` / `emptyHub` (one planet from given levels, for a tool
    without hub access).
  - Fix: a planet with no income of a resource a required step needs (a new planet: no deuterium and no synthesizer,
    but the robotics factory costs 200) failed with "can never start (resources)". The greedy plans build that
    mine first (and the solar plant where it would have no energy); when the required steps alone cannot be built,
    the greedy plan with economy is the start and `baselineFinishAt`.

- Auto plan: `currentFinishAt` is filled again for a planet whose transports fly with ships that are away. The
  rule "a transport after the ships it carries" counted only the ships on the planet, so a colony whose first
  transports use cargos away on a flight (its own cargo step comes later) made the current list invalid
  (`currentError`: "transport … needs 3 of ship 202 built before it") and pushed the cargo step before the first
  transport. Ships the current list sends before it builds them now count as the planet's stock; transports that
  need the ships the list builds still come after them.

- Auto plan: `options.otherPlanetsWeight` sets the weight of the goals of the planets the list's transports feed
  (default `noLaterWeight`; 0 leaves those planets out of the objective).

- Auto plan: kept transports keep their time, and the planets they feed count.
  - A kept transport with a time (`notBefore`, `arriveAt`) keeps its departure from the current timeline: a heavy
    soft deadline on its start (`options.keepTimeWeight`, default 100 seconds per second late), and the greedy plan
    lets it go before a step that would hold it back. Before, all transports of a colony could move to the end of
    its list and leave a week later.
  - With `noLater`, the open ship, defense and research steps of the planets the list's transports feed are goals
    too (deadline at their current end), so a plan that helps the colony by delaying the home planet loses. `goals`
    names each goal's `planet` and `measure` (`end`, or `start` for a departure; source `other` for another planet).
  - `currentError` says why `currentFinishAt` is null; `asIsFinishAt` is the finish of the build order as it is now
    (from the goals' current ends) as a comparison.
  - Target expansion no longer adds the requirements of levels already reached (a research a ship needs that is
    done made the plan build a research lab on a colony without one).

- Auto plan (build order optimizer) usable for fleet players: priorities, the ships of transports, kept steps.
  - Targets can be entries `{ element, level | count, by, weight }` besides the map form: a target finished after
    `by` costs `weight` seconds of penalty per second late. The objective is the finish plus that lateness plus a
    small weighted sum of all completion times, so earlier is still better.
  - With `includeExisting` each ship and defense step of the list stays a step of its own with its count (two steps
    of 2 cruisers no longer become one of 4). `options.noLater` (default with `includeExisting`) gives every open
    ship, defense and research step, kept or not, a soft deadline at its end in the current timeline
    (`noLaterWeight`, default 2), so ships no longer all move behind the economy.
  - A transport with ships comes after the ship steps that build them (the colonization no longer leaves before
    its colony ship is built), and every step after its requirements: checked before each simulation as a hard
    constraint. The greedy plan builds what a kept step needs before it, so keeping ship steps works.
  - `finishAt` includes the kept steps (a colonization landing); new `targetsFinishAt`, `currentFinishAt` (the
    current list as a start of the search, storages added where it counted on transports, so the result is never
    worse) and `goals` (each target and step with its end now and in the result) in the job's answer.

## 2026-11-17

- Build order view: moving steps works again. Since the If-Match change the move was applied to the copy the page
  already showed moved, so the write sent the old order back; changes of a planet's steps are now based on the build
  order before the change (`stepsWrite` in `apps/web/src/buildOrderApi.ts`).

- Auto plan: an optimizer for build orders in `@pr0hub/planner` (`optimize`), ported from the auto plan of pr0plan
  with the permission of its author, and an API to run it as a job.
  - It searches the build order that reaches target levels and unit counts of one planet fastest: the targets with
    their requirements, a greedy plan, then simulated annealing (swap, move, remove, insert economy, then a pass of
    production settings, reheating) with the hub's `simulate` as fitness, so the universe's settings, the other
    planets' lists, transports, fleets and the shared research slot count as in the timeline. Done and queued steps
    stay, kept steps (default: transports, production steps, astrophysics a colonization waits for) keep their order;
    options for economy, production settings, forbidden elements, a mine ratio and quiet hours (soft penalties).
  - Deviations from pr0plan, measured: greedy candidates scored by a rollout of the real simulation, economy levels
    count towards targets of the same element, storages where costs need them; see the header of
    `packages/planner/src/optimize/index.ts`.
  - `simulate` has options for searches: `stop` (end once given steps started or ended), `lean` (no display data) and
    `state` (the state at the end); evaluations take a third of the time they took before (cached costs and checks).
  - `POST /api/{uni}/build-order/optimize` starts a search of 5–300 s in a worker thread (`optimize-worker.mjs`) and
    answers 202 with a job id; `GET …/optimize/{job}` shows progress and the best plan so far (the planet's whole
    list as build order steps with new ids, the base to send along, start and end of each step); `DELETE` cancels.
    One running search per member, at most CPU count − 1 per server (409 / 429), jobs kept an hour, readable only by
    the member and group that started them; allowed with read-only API tokens since it writes nothing.

- Build order simulation (`@pr0hub/planner` `simulate`): planned planets without a colonization no longer count
  against the astrophysics planet limit, so empty placeholders for later colonies no longer make a real colonization
  (and all steps of its colony) invalid.
  - Planned planets are start planets or colonies to come: while the hub has no synced planet, the first
    `maxInitialPlanets` planned planets without a colonization (by number) are start planets and exist from the start;
    a planned planet with a checked-off colonization keeps counting.
  - A colony without a colonization still works through its steps from now on (pr0plan imports keep their timeline)
    but does not count; one without steps and without transports to it is not simulated at all.
  - The simulation and `GET /api/{uni}/build-order/timeline` list these planets in the new field `unscheduled`; the
    build order view shows a hint "not colonized yet – no colonization planned" at them.

- Build order API: optimistic concurrency, so clients writing from a stale copy (web app, autobuild script, API
  tokens) no longer overwrite each other's changes. Each build order has a `revision` (new column, migration 093),
  returned in the body and as `ETag` by `GET /api/{uni}/build-order` and by the answers of `PUT`, `PATCH` and
  `POST …/assign`. These writes and `DELETE` check an `If-Match` revision (`*`: any existing order;
  `If-None-Match: *` on `PUT`: only start a new one) and answer 412 `build_order_conflict` with the current build
  order to merge onto; compare and write run in one transaction with a conditional `UPDATE`.
  - API tokens must send `If-Match` (or `If-None-Match: *`), otherwise 428 `build_order_revision_required`; session
    requests without it write as before.
  - The revision rises with every client write and with the automatic assignment of a planned planet, not when a
    page sync only stores steps seen done.
  - The web app sends the revision on every write; on a conflict it re-applies the change (add, move, check off,
    deactivate, remove steps, planned planets, assign) onto the current build order, and where that no longer
    applies (delete, replacing import) shows the current one with a message.
  - `HttpError` can carry extra fields in its error answer; the web's `ApiError` keeps the error body and `api()`
    takes extra request headers. The build order answers and their `meta` are described in `openapi.yaml`, and
    the web takes their types from the generated API types.
- Colonization planner: systems never pasted from the galaxy but with a known planet (home planets from player
  profiles, spy reports, empire pages) are candidates too, early in a round most of the universe. Their free
  positions are the ones without a known planet, marked "unseen" (`seen` null in `GET /api/{uni}/colonize`), and a
  filter keeps only systems seen in the galaxy.
  - The fleeter profile prefers systems with many points: the targets part weighs 50 % instead of 30 %, half of it
    the points in the system itself (before 30 %), coverage 25 % instead of 40 %.
  - The range field reads "count targets within" and explains that it only rates, while the distance filter
    selects the positions.
- Colonization planner: the range is a free number of systems (1–200) instead of the fixed choice ±10/25/50/100,
  and a new filter "distance to my planets" keeps only positions from–to this many systems away from the nearest
  own planet in the same galaxy (e.g. 61–71 for planets about 66 systems apart, across the edge where systems wrap
  around). The distance is a new sortable column.
  - API: the answer of `GET /api/{uni}/colonize` lists its required fields; the planner takes its type from the
    generated API types instead of a hand-written one.
- Tests: the raid risk test of players without a known fleet runs after the caching test, so it no longer fills
  the cache first when the battle engine is built (CI).
- Raid risk and defense advisor: a player who spied on, attacked or flies at the member but appears in no spy report
  gets a fleet rebuilt from their battle reports of the last 14 days anywhere (battle hall, members' messages, either
  side): the most of each ship type they fought with, spy probes and solar satellites left out (fleet source
  `battles`). Players without any known fleet are listed in the raid risk (`unknown` in `GET /api/{uni}/defense-risk`)
  instead of disappearing silently.
  - Who threatens me: the flight time to the nearest planet takes the fleet rebuilt from battle reports when no spy
    report shows one (`reach.fleet`: `spy`, `battles` or null), else a small cargo below 10 battleships of fleet
    points instead of always a battleship; unknown drives take the member's own levels instead of none.
  - API: the answer of `GET /api/{uni}/defense-risk` and the `Threat` schema are described in full (required fields,
    `ThreatPlayer`, `RiskResources`); the raid risk and the threat list take their types from the generated API types.
- API: the `fleet` of a fleet alert (`FleetAlert`, in `GET /api/{uni}/imperium` and the alert endpoints) is described
  as a `FleetMovement`. The web app's fleet list takes `Fleet`, `FleetBody` and `FleetAlert` from the generated API
  types instead of hand-written ones.
- API: the answer of `GET /api/{uni}/alliance` is described in full in the OpenAPI spec: all member fields required,
  `data` as `AllianceEmpire` (planets with their values, research, spy report times, `flyingShips`) and the fleet
  movements of `fleets` (`SharedFleets`) and `fleetHistory` as `FleetMovement`. The alliance pages of the web app take
  the member type from the generated API types instead of a hand-written one.
- Alliance fleet: the ships tab counts the ships that were on fleets in flight when a member pasted their empire
  page (its Σ column, `flyingShips`), not only the ships stationed on planets and moons.
- Build order: "Resources before/after" of a planned step also shows the planet's energy left over at the start and
  once the step is finished (with everything queued on the planet and the research queued until then), negative in
  red. The simulation records it on the step's result (`energy`); production steps no longer repeat it in their
  production line.
- Build order: a colony founded by a colonization (and planned planets in general) starts with the universe's start
  resources again instead of the home planet's current resources. `planetStartResources` takes the synced home
  planet's resources as a custom universe start only while it has no buildings yet.
- Build order: a transport or deployment to a planned planet that a colonization of the build order founds no longer
  leaves before the colony exists. It waits (`colony`) until the colonization has landed, also when that arrival is
  only set once a later astrophysics starts; without a colonization that lands it is not possible.
- Build order: a planned production step shows the planet's production per hour of metal, crystal and deuterium and
  the energy left over right before and after it. The simulation records them on the step's result (`production`,
  calibrated like the timeline's rates; energy balance from the formula).
- Build order: production settings can be added and edited by hand as a step ("Energy/production"): metal, crystal
  and deuterium at 100 % to 0 % in steps of 10, starting from the planet's synced factors. The simulation already
  counted such steps from pr0plan imports; from that step on it uses the new production and energy use. A new step
  waits for the planet's build slot by default (the building before it, e.g. the mine that makes energy short, is
  finished); editing an imported step keeps its other wait settings and off-grid values.
- Build order: the speed of a colonization can be set. "Automatic" (no speed stored, the default) keeps picking the
  slowest speed that lands right after an astrophysics further down the list; a fixed speed (100 % is stored for
  colonizations too) now flies at exactly that speed and leaves as late as it can, instead of only capping the
  automatic pick. The edit form shows the automatic speed the simulation chose.
- Activity pattern: sync ticks below the curve are thinned to the newest one per half hour of the day (over all days
  shown, `tickEvents` in the web's `activity.ts`), so a member who syncs all the time no longer fills the axis. The
  curve and the server's 15-minute sync buckets are unchanged.

## 2026-11-16

- Build order: adding a building or research step whose level the hub already reaches (built or researched without
  the build order) adds the next level by the hub instead of a done step. `insertSteps` raises the element's base
  so the first new step is the hub's level (queue included) + 1; the element's other steps move up with it.

- Build order: planned and newly founded planets take their start resources from the universe's `metalStart`
  settings, or from the synced homeworld when it still shows a custom start (e.g. 5000/1500) instead of always
  assuming 500/500. Colonizations that found the planet at arrival now add those start resources, not zero.
  (`planetStartResources` in `@pr0hub/core/universe`.)

- Build order: a colonization before the astrophysics that allows the planet no longer ends as "not possible"
  when that research comes later in a list (it deadlocked the list before). The ship leaves without blocking the
  list; once the astrophysics starts, the planner picks the slowest speed step that still makes it and a departure
  that lands it exactly `ASTRO_MARGIN` seconds after the research (full speed right away when even that is too
  slow), refunds the deuterium saved and returns the speed as `speed` in `StepResult` (OpenAPI
  `BuildOrderStepResult`). The step shows "fly at X %". If the astrophysics never starts, the colonization is
  invalid as before.
- Build order: transports wait for their ships while the planet's shipyard is still building them (wait
  `shipyard`); before, a colonization could depart before its colony ship was done. Ships missing without any in
  the shipyard are still not checked.

- Build order: a transport's `all` can name resources (`[901, 903]`; `true` stays all three, all three are stored as
  `true`). The planner loads the fixed amounts of the others first, then the named ones up to the cargo space left,
  metal, crystal, deuterium - like the game's per-resource "max" links (`allOf`/`fixedOf` in the planner;
  `detectDone` compares only the fixed amounts). The form has one checkbox per resource; the long texts of the
  build order (planned planets, adding steps, planned planet form, transport) moved into `Hint` tooltips.

- Build order: ship, defense and transport steps can be edited in place (type and amount; a transport's target,
  mission, ships, cargo, speed and time). The transport fields are one component (`BuildOrderTransportFields.vue`,
  draft helpers in `buildOrderTransport.ts`) for adding and editing. A transport imported from pr0plan without ships
  keeps its flight time (editable while it has no ships) and may keep no target.

- Build order: planned steps show the planet's resources at their start before and after paying
  ("Rohstoffe davor/danach"). The planner returns them as `before`/`after` in `StepResult` (whole units; a
  transport's cost is its cargo plus fuel; with an overflow `before` is what was really there, without the transport).

- Build order: the planner exports `ASTRO_MARGIN`; its transport test takes the expected arrival from it, so the
  test no longer fails when the margin is tuned (raised from 1 to 10 seconds).
- Statistics pasted as plain text rename a player. A line that belongs to a player known by id by its rank and
  points in the snapshot now also gives them its name when they neither have it nor had it at that time
  (`Players.seenAs`): the old name stays as a former name, seen until the last sync with it. Before, the player kept
  the old name until a sync with ids, and plain-text statistics of a later time created a name-only double again,
  which stayed when no statistics with ids followed for that time. A name-only double with the new name is merged
  right away (same rank and points in one snapshot, as before). A page copied before the rename and pasted after the
  sync with ids can rename back wrongly; the next sync with ids corrects it.
- Build order: steps no longer open a second time when the hub's levels fall back.
  - Ship, defense and research steps the hub saw done stay checked off (`detectDone` returns them, stored after a
    paste like production and transport steps): a colony ship that left with its colonization lowered the count and
    the step was offered again.
  - Research: when a newer overview no longer shows a research that an older page had running (or queued ahead of
    the one running now), it counts as done and its level is raised, like the units of the shipyard queue. Before,
    the queue was dropped and the level stayed the old one until the next research or empire page. Entries queued
    behind the running research are kept.
- Build order: a colonization that waits for astrophysics is planned to land ten seconds after the research is done
  (`ASTRO_MARGIN` in the planner), not in the same second.
- Sync: the shipyard and the defense page are read (`page=shipyard`, `mode` fleet or defense; page type and record
  kind `shipyard`). Ships and defense no longer wait for the next empire page.
  - `parseShipyardHtml` / `parseShipyardPage` (`@pr0hub/core`): the selected planet, the unit counts of the list
    (every unit shown, 0 included), the resource bar and the planet's shipyard queue. The queue is only in the page
    script (`data = {"Queue": …}`); a page saved from a running tab already shows raised counts, so its queue is the
    cancel list the script keeps (the same moment). A copy without scripts has `queue: null`. Read from HTML only:
    a text copy stays `unsupported_page`.
  - Migration `092_shipyard_snapshots.sql`: the newest page per planet and list. Not stored when synced for another
    member, like the other build pages.
  - `buildingsState` (`GET /api/{uni}/buildings`): shipyard pages newer than the empire page set the counts of their
    list and the planet's queue; units of the other list that left the queue count as built; the resource bar when
    it is the newest page (`source` `shipyard`). An overview without a shipyard queue clears the queue only when it is
    newer than the page the queue is from. New `unitsTime` per planet (`fleet`, `defense`): when those counts were
    synced.
  - Build order, alerts and the build view are caught up after a shipyard page (data event table `shipyard`).
- API tokens are read-only or read/write, chosen when a token is created under Account. Only read/write tokens may
  write the owner's build order (the routes with `tokenWrite`); tokens created before are read-only.
  - Migration `091_api_token_write.sql` adds `api_tokens.can_write` (default 0); `POST /api/auth/tokens` takes
    `write` (default false), token lists and the created token answer `write`; the request carries `tokenWrite`.
  - The Account page replaces its hand-written token types with `ApiTokenMeta` / `ApiTokenCreated`.

- Fix a renamed player showing up twice in the statistics. Statistics pasted as plain text carry no in-game ids, so
  a line with a name the hub had not seen yet (renamed, not synced with its id since) created a second, name-only
  player; once the real player was synced under the new name both stood in the same snapshot with the same rank and
  points.
  - A plain-text line now goes to the player known by id who already holds its rank with its points in the snapshot
    (`Players.snapshotPlayers`), instead of creating a player.
  - After statistics with ids, name-only doubles of the players in that snapshot are merged into them
    (`Players.mergeDoubles`), which also cleans up the doubles stored so far. The same name alone is never enough
    (an abandoned name is taken over by others): both must hold the same rank with the same points in one snapshot.
  - The merge itself is `mergePlayers` in `repo/players.ts`, shared with the admin's player merge; it no longer keeps
    a former name equal to the target's current name.
- Start resources of a new planet default to 500 metal and 500 crystal, the game's own defaults of `metal_start` and
  `crystal_start` (the hub assumed 5000 and 1500). The game gives every new planet these, home planet and colony
  alike. Universes without the setting now plan colonies and pre-start build orders with 500/500; a universe that
  starts with more sets it in its settings.
- Fix ships and defense vanishing once they are built: `buildingsState` dropped the shipyard queue of the empire page
  when a newer overview showed the shipyard idle, but left the count as the empire page had it (from before they were
  finished). Until the next empire sync the units were neither built nor queued, so a build order step for them was
  open again. The queued units now count as built.
- Build order: planets that do not exist yet, transports with ships, and writing by API token.
  - Planned planets can be added by hand in the build order tab (name, the coordinates they will have, max
    temperature), edited and removed, not only imported from pr0plan. With coordinates a planned planet is assigned
    by itself once a planet at them is synced (`assignSynced` in the catch-up after a paste); the manual assignment
    stays. Their details are `BuildOrder.planned`.
  - Transport steps can be added by hand: transport, deployment or colonization to a planet of the hub or a planned
    one, with ships, speed, fixed amounts or everything that is there, and an optional earliest departure or wanted
    arrival. With ships the simulation takes flight time, fuel and cargo space from `@pr0hub/flight` (coordinates,
    the drives researched at the departure, the universe's settings); the cargo lands on the target at the arrival.
    A colonization founds its planned planet at the arrival (start resources plus cargo, its list starts then) and
    waits until astrophysics allows the planet. New wait reasons `time`, `cargo`, `astro`, `colony`; `StepResult`
    has `fuel`. The ships themselves are not tracked.
  - API tokens may write their owner's build order (`PUT`, `PATCH`, `DELETE /api/{uni}/build-order`,
    `POST …/assign`; route option `tokenWrite`); every other write stays refused. `PATCH` takes `planned`.
    New `GET /api/{uni}/build-order/timeline` returns the simulated timeline (state, start, end, cost, wait reason
    per step), so a script or assistant can check the plan it wrote.
- The open API type cleanups cannot grow any more and are written down for every contributor: a ratchet test in the
  web app counts the API calls that pass a hand-written answer type (102), one in the server counts the JSON answers
  `openapi.yaml` leaves as a bare `type: object` (41); both fail when the number rises and are lowered as the
  cleanup goes on. CLAUDE.md's new rule "API types" says how (generated types only, cleanup with any work in the
  files concerned).

## 2026-11-15

- Types of the HTTP API generated from `openapi.yaml` (step 2 of A-01): new package `@pr0hub/api-types`
  (openapi-typescript, `src/openapi.ts` checked in, `pnpm --filter @pr0hub/api-types gen`; a test fails while the
  file does not match the spec, type tests cover the helpers `Schema<'Name'>` and `ApiResponse<'/api/…', method>`).
  - The web app's `apiTypes.ts` names the generated types instead of hand-written ones; `api<T>` and `uniApi<T>`
    default to `unknown` instead of `any`, so every answer that is used has a type (the 18 places that relied on
    `any` now take theirs from the spec).
  - Spec fixes the switch found (each checked by the contract test): the inactivity `reasons` are a union per
    `code`; `PointsStall`, the overview (players, planets with spy and own points, coverage), the Discord channel
    settings and the vacuum answer list their always-present fields as required; the overview's `player_id`,
    `min_rank` and `max_rank` can be null (the overview now skips planets without a known owner explicitly).
  - Schemas for the ingest summary (`POST /api/{uni}/ingest`, reparse), the crawler status and retry, the activity
    backfill and the creating POSTs (`Created`); a test now calls the reparse and the crawler endpoints.

- Battle simulator: the extra runs of a refined simulation no longer fill the memory (a kept run costs about 17 kB,
  its unit records are keyed by element id). `@pr0hub/battle` sums runs up one by one (`SimTally`); `summarize`
  builds on it and gives the same summary.
- Battle simulator (tools): steady loss risk for small battles. After the runs asked for, the worker goes on while
  the battle is quick (up to 10,000 runs or 2 seconds) until every loss risk is exact to half a percentage point;
  large battles stay at the runs asked for. A risk that is still open by a point or more shows its margin ("4 % ±2",
  95 %, Wilson interval). `@pr0hub/battle` has `simulateRefined`, `chanceMargin` and `lossMargin` for it.
- Player activity pattern: the member reports under the chart show only the latest three; a button expands the
  rest.
- Build order: a step shows when a storage runs full while the list waits for it (resource, since when, production
  lost beyond the capacity until it starts), so delays from full storages are visible; pr0plan has no storage
  limits and cannot show them. The planner's `StepResult` has a new `full` field.
- `openapi.yaml` describes `GET /api/{uni}/stats`, `/browse/{g}/{s}` and `/players` in full, so every JSON GET that
  read-only tokens reach is checked by the contract test (export and live events are CSV and SSE, `universe-json` the
  game's format); a test now also calls the player search. `CLAUDE.md` asks for complete schemas and a calling test
  for new endpoints.
- `openapi.yaml` describes the answers of `GET /api/{uni}/hostile-attacks`, `/battle-hall`, `/combat-reports/{id}`,
  `/claims`, `/messages` and `/plans` (new schemas `HostileAttack`, `BattleHall`, `CombatReport`, `Claim`, `Messages`,
  `Plan`, `PlanFleet`); the contract check showed that a plan fleet's start (`g`, `s`, `p`, `planet_type`) is null
  until the member picks one.
- `openapi.yaml` describes the answers of `GET /api/universes`, `/galaxy-views`, `/spy-reports`, `/comments`,
  `/comments/counts` and the sharing settings under `/api/auth` (`FleetShare`, `Enabled`) in full.
- `openapi.yaml` describes the answers of `GET /api/{uni}/raids`, `/expeditions`, `/deck` and `/players/{id}` in full
  (new schemas `Raids`, `Expeditions`, `Deck`, `PlayerDetails` and their rows, with required fields), so the contract
  check verifies them; a test now also reads `/expeditions`.
- Contract check of the API (step 1 of A-01): every 2xx JSON answer the server tests receive is validated against its
  response schema in `openapi.yaml` (`test/contract.ts`, hooked into every test app by `test/contractSetup.ts`, Ajv
  with JSON Schema 2020-12); a mismatch fails the test file. `CONTRACT_REPORT=1 vitest run --reporter=verbose` lists
  the violations and the operations covered (170 of 185).
  - Spec fixes it found: the 26 `nullable: true` of OpenAPI 3.0 (ignored in 3.1) are `type: [X, 'null']`; the
    members' `fleets` of `/alliance` and `/imperium` are an object (`SharedFleets`: time, data, private), not an
    array; `/overview` `slots` is an array of sections; `/universe-json` answers an array.
- Migration 090 adds a `(group_id, time)` index on `combat_reports` for "who threatens me" (the one of migration 083 is
  partial); `CODEREVIEW.md` marks the small carried-over findings as fixed.
- Stricter compiler checks (I-03 of the review): `noUnusedLocals` in the shared TypeScript config and the tools
  (the web app stays without it, vue-tsc counts template refs by name as unused), the unused imports it found are
  gone; `@pr0hub/flight` compiles with `noUncheckedIndexedAccess` (missile attack and ship speed fall back to 0 on a
  missing entry). `@pr0hub/loot` stays without it: its 56 hits are all bounded parallel-array accesses.
- A link to a universe that does not exist, or one without an alliance of the member, shows its own page with the
  member's universes and a link to the start page instead of the bare API error (I-05 of the review).
- The web app's last untyped loaders are typed (C-02 of the review): `apiTypes.ts` holds the responses of
  `/raids`, `/expeditions`, `/deck` and `/players/{id}`; `useSort`/`useLimit` infer the row types and fall back to
  `fieldOf(row, key)`; no `useLoader<any>` is left.
  - Fix found by it: the missile impacts of `GET /api/{uni}/raids` now carry `created_at`, so an impact without a
    time in the report shows and sorts by its sync time instead of an empty date.
- Universe settings refuse keys that are no setting (C-03 of the review): `settingsError` answers
  `setting_unknown` for them, `SETTING_KEYS` in `@pr0hub/core/universe` lists every key (a test compares it with
  `UniverseSettings`), and the data migration `js:drop_unknown_universe_settings` removes such keys stored before,
  so the admin form, which sends the stored settings back, keeps saving.
- Errors read the same everywhere (C-08 of the review).
  - Web: `readError(e)` in `api.ts` replaces the 52 `(e as Error).message` of the views and components; a request
    that never reaches the hub (offline, connection reset) throws `ApiError` with code `network` and a translated
    message instead of the browser's "Failed to fetch".
  - Server: the battle hall's `page` uses `clampInt` like the other lists (no fractional offsets).
- One source for unit shorts and the phalanx range (C-07, C-10e of the review).
  - The web's `ABBR` keeps buildings and research only; ships, defense and missiles take their shorts from the unit
    catalog.
  - `phalanxRange(level, factor)` lives in `@pr0hub/flight` (with a test); the server's `domain/phalanx.ts` is gone
    and the web's helper only adds the universe's factor.
  - `MISSILE_TARGETS` of `@pr0hub/flight` drops the giant shield domes 409–411, which pr0game does not have and the
    unit catalog leaves out.
- `CODEREVIEW.md`: findings N-01 to N-11 of the 2026-11-15 review are fixed and listed as such; the verification
  table shows the runs with and without the WASM build.
- Planned planets of a build order take their default start resources from `startResourcesOf` and their temperature
  from the new `INITIAL_TEMP` of `@pr0hub/core/production` instead of own copies; the hostile spying page types its
  API response.
- Server cleanup without behavior change.
  - `DISPLAY`, `displayOf`, `likeTerm` and a new `displayNameOf` live in `repo/sql.ts`; `store.ts` and the repos no
    longer import from `routes/` (`routes/util.ts` re-exports them).
  - Dropped `MEMBER()` and the `LEFT JOIN group_members` that only existed for the in-game name before the display
    name change (about 30 statements; the joins that still read `ingame_name`, and the inner joins that filter by
    membership, stay).
  - The identity rule (hub name where a member acts in the hub, in-game name where the game is matched) is written
    down in `repo/sql.ts` and in README.
- `pnpm typecheck` and `pnpm test` pass on a fresh clone without the Battlerust WASM build: the module's types are
  committed in `packages/battle/wasm-types/` (the `@pr0hub/battle/wasm` export points there), and the suites that run
  the engine (battle package, the tools' battle simulator page, the server's simulations) are skipped with a warning
  when `packages/battle/wasm/` is missing; README explains it next to `pnpm build:battle`.
- Server checks tightened after the 2026-11-15 review.
  - Admin: an access request that carries the login name of a member without an account can only be assigned to
    that member; assigning it to another one answers `409 username_of_placeholder` naming them (was
    `username_taken`), and `GET /api/admin/access-requests` gives that member as `placeholder`, which the admin page
    preselects.
  - `GET /api/{uni}/threats` clamps `days` like the other lists (empty or invalid is the default 30, no more
    `400 days_invalid`); `clampInt` treats an empty parameter as missing everywhere.
  - `PUT /api/{uni}/storage-alerts` keeps only the caller's synced planets; `POST /api/{uni}/build-order/assign`
    needs one of the caller's synced planets as `to` (`400 build_order_target_invalid` for a moon, a planned
    planet or someone else's planet).
  - Migration 089 drops the duplicate `stat_snapshots_time` index that migration 086 recreated; a new schema test
    fails on two indexes over the same columns of a table.
- Held notifications (quiet hours) are no longer lost or misdelivered.
  - They are deleted only after their delivery: a push service or Discord webhook that fails keeps them for the
    next flush (until they expire); one flush runs at a time.
  - Migration 088 adds triggers that delete the held rows of a push subscription when it is deleted (unsubscribe,
    prune, push service 404/410, user deletion) or moves to another user (the same browser registered by someone
    else), and the held Discord rows of a deleted user; a reused subscription id can no longer receive another
    member's notifications.
- Fix sync collection: a statistics category (and galaxy system) chosen in the paste box before "Collect" is
  kept for the collected page instead of being asked for again in the list.
- Code review of this week's changes in `CODEREVIEW.md`: the closed findings of the 2026-11-04 review are removed, the
  still open ones re-verified, and the new findings documented (held notifications tied to the push subscription id and
  deleted before delivery, the duplicate `stat_snapshots` index of migration 086, access requests on a placeholder's
  username, `DISPLAY` in the routes layer with dead member joins, the WASM dependency of `pnpm typecheck`).

## 2026-11-14

- Build order: steps can be added by hand (buildings, research, ships, defense; several levels or units at once, at
  any position), also without a pr0plan import, which starts a build order from the hub's levels.
  - `insertSteps` in `@pr0hub/planner` inserts the steps and starts an element without steps yet from the hub's
    level (queues included), so existing steps keep their levels.
  - `PATCH /api/{uni}/build-order` takes an optional `base` (start levels of the added elements).
- Fix comment threads (players, plans, planets) rendering nothing, not even the input: the placeholder named
  `@name` with a bare `@`, which vue-i18n reads as a linked message and fails to compile. The `@` is now escaped
  there and in the display name error; a new test compiles every DE/EN text so such a text fails the tests.
- Fix overview sync: the planet picture is its own block in the game HTML; the parser only looked at that
  first block and missed the running build/research/shipyard. A following overview ingest then cleared the
  build queue (the planet looked idle).

## 2026-11-13

- Sync: a copied **player profile** (the in-game popup) stores the player's home planet in the overview. Select the
  table in the popup; Ctrl+A copies the page behind it.

- Long info hints on phones stay inside the screen and scroll when needed. Build & Research, Overview and the Raid
  planner explain only the open tab (not every tab at once).

- Fix names with umlauts in the online list (they showed with `_` in place of the umlaut). Combining characters are
  stored NFC; new members keep the original letters as display name; existing accounts whose login username was the
  in-game name with umlauts turned into `_` get that name as display name.

- Hub display name on the account (what others see in the online list, comments and similar); login username and
  in-game name stay separate. Empty falls back to the username. Alliance admins can set it per member.

- Fix access requests: requesting a username that only belongs to a placeholder member (no password yet) no longer
  returns “username taken”; real accounts and open requests still block the name.

## 2026-11-12

- Statistics: the **Units** ranking of universes that have it (game `type` 7, since universe 8) can be pasted and
  viewed like the other categories; the category list matches the game dropdown (units before honor points).
- Fix storing Units statistics: migration extends `stat_snapshots` type check to 7 (saving had failed with an
  internal error).
- What's new: tabs **What's new** (default) and **About the hub** with alliance-facing benefits (DE/EN); page tour for the tabs (`changelog` in `tours.ts`).
- Public **`/about`** (benefits only, no changelog) with a link on the login page; `PUBLIC_PATHS` and a web test list the only public hub routes besides invite tokens.

## 2026-11-10

- Universe settings: start resources of a new planet (`metalStart`, `crystalStart`, `deuteriumStart`, hub default
  5000/1500/0, `startResourcesOf` in `@pr0hub/core/universe`) under economy in the admin dialog; planned planets of
  a build order begin with them instead of fixed 500/500/0.

- Universes before their start: the menu shows only what works without synced data (build & research with the
  build order, sync, account, admin, what's new); the sync and every other page show when the universe starts and
  that nothing can be synced until then, with a link to the build order.
  - Build order before the start: a pr0plan file can be imported without synced planets. Planets without
    coordinates get the planned key `0:0:<n>:planet` (`@pr0hub/planner` `planned.ts`) and are simulated as new
    planets from the universe's start (game defaults: 500 metal, 500 crystal, temperature from the file or 50);
    build & research shows only the build order tab until the start.
  - After the first sync a planned planet is assigned to a synced planet (suggested by order) with the new
    `POST /api/{uni}/build-order/assign`; steps, base, transports to it and the import's mapping move along.
  - Build order routes carry the new route option `allowBeforeStart`: writable before the start, not after the end.

- Galaxy browser: the points mode of the system strip scales the bars linearly to the galaxy's top system instead
  of on a square-root scale.

- Dependencies: `web-push` 3.6.7 → 4.0.0 (ESM-only, imported as a namespace in `push.ts`) and `@fastify/compress`
  8.3.1 → 9.3.0 in the server, merged from the two Dependabot branches into one.

- Galaxy browser: a toggle above the system strip switches the bar height between the number of planets (default)
  and the summed total points of the players in the system (each player once, square-root scale of the galaxy's top
  system); the choice is remembered and the bubble/tooltip shows both values. `/api/:uni/browse/:g` returns the new
  `points` per system (documented in `openapi.yaml`); the galaxy tour has a step for the toggle.

- Planet limit for the colony save (follow-up of code review U-3): three optional universe settings
  `maxInitialPlanets`, `maxAdditionalPlanets` and `planetsPerTech` (game config of the same names; admin panel under
  "Colonization", `openapi.yaml`) and `planetLimit` in `@pr0hub/core/universe` (like the game's
  `PlayerUtil::maxPlanetCount`). With them the fleet save options (planner and attack assistant) compare the planets
  of the empire page with the limit for its astrophysics level: below it a red warning says that the colony save
  founds a colony, at it a note says that the fleet comes back. The colony save is offered either way; without the
  three values (they are not assumed) the general warning stays.

- Code review of the new features (`CODEREVIEW_NEW_FEATURES.md`): a status section says that all findings are fixed,
  which of two offered ways was taken and what stays open (colony save only at the planet limit).

- Code review U-10, four small items: the colonization planner writes "(1 inactive)" instead of "(1 i)"
  (`colonize.inactiveShort`). The built-in fleet save presets "Night"/"Work" carry a mark (`builtin: night | work`,
  accepted and returned by `/api/auth/fleetsave-presets`) and show in the viewer's language instead of the one active
  at the first change; presets stored before under a built-in's name and times count as built-in. A hidden onboarding
  checklist can be shown again from the sync page while steps are open. The unit "D" of values in deuterium is one
  text (`common.deutShort`) in the upgrade advisor, defense advisor and raid risk.

- Code review U-9: four things of the desktop tables were missing on the mobile cards and are there now: the "missed"
  mark of a fleet save option, the "battle" badge of the debris finder, the alliance tag in the farm finder and the
  inactivity badge in the spy priority.

- Code review U-7 and U-8: the fleet save planner, the attack assistant, the alliance health and the moon chances show
  the loading placeholder until their data is there, like the farm finder. The moon chances remember period and
  "members only" (`moons.filter`) and say so when the filter hides every battle (`moons.emptyFiltered`) instead of
  leaving only the filter row.

- Code review U-5: the alliance health flagged an outdated empire page as "no empire", next to its age ("5 d"). `GET
  /api/{uni}/alliance-health` now returns `noEmpire` only when no empire page is known and the new flag `staleEmpire`
  when the newest one is older than 3 days (texts `health.flag.staleEmpire`, `health.flagTitle.staleEmpire`).

- Code review U-4: the defense advisor showed the status of an attacker as plain text glued to the alliance tag
  ("[BAD]I"); it uses the status badges of the farm finder and the overview, also on the mobile card (which now shows
  the alliance tag too).

- Code review U-2 and U-3, fleet save options (planner and attack assistant): the rows before "more" are the best
  option of every mission and target instead of one target at 60/70/80 % speed (the sorting of `fleetSaveOptions` is
  unchanged, the rest follows behind "more"). When a colony save is among the shown options, its risk (below the
  planet limit the colony ship founds a colony) is a visible warning line; it was only a tooltip, which touch devices
  do not show.

- Code review U-1: at 1280 px the farm finder cut off "Risk" and the actions, the defense advisor "Flight" and
  "Profit". Farm finder: ships and fuel share one column (as on mobile), long player names are shortened with the full
  name as tooltip. Defense advisor: "Profit" follows the attacker, the fleet and the reasons wrap.

- Code review B-12: the farm finder stores its start planet for all universes; in a second universe no own planet
  matched, every flight time showed "–" and the select was empty. A start planet that is none of the own planets now
  counts as "nearest" and is forgotten once the own planets are loaded. The same for the stored galaxy of the farm
  finder, debris finder and colonization planner when the universe has fewer galaxies.

- Code review B-11: the upgrade advisor remembered added steps by their object in a computed list; a live reload
  created new objects, the mark was gone and the same step could be added again. The state and the rows are keyed by
  planet, kind, element and level.

- Code review B-10: the upgrade advisor compared the production of the synced page (from before the build queue) with
  the formula at the levels after the queue; with a mine in the queue the factor was too low and every gain of that
  planet underrated. `upgradeAdvice` takes `syncedLevels` per planet and `syncedResearch` and calibrates at those, the
  advice still starts after the queues.

- Code review B-9: the CSV export (`GET /api/{uni}/export/{dataset}`) prefixes texts starting with `=`, `+`, `-`, `@`,
  tab or carriage return with `'`. Player, planet and alliance names come from other players and would otherwise run
  as a formula when the file is opened in a spreadsheet. Numbers are unchanged.

- Code review B-4 and B-8, defense advisor: the list and the calculation count their requests together and apply only
  the newest answer, so a long calculation no longer overwrites the data of a planet or option chosen meanwhile;
  options and attacker checkboxes are locked while it runs. An attack on its way shows the time until it lands ("on
  the way · lands in 2:10:00", `defense.reason.incomingIn`) instead of "just now".

- Code review B-5 and B-6, attack assistant: `GET /api/{uni}/attack-assist` returns `target.present`, the planet's
  values without the ships sent away since the empire page (`target.values` stays what the page showed). The fleet
  save options and the simulator link use it, so they no longer suggest saving ships that are gone or show another
  battle than the page. The simulator link takes the attackers the server simulated: when the movement shows no ships,
  the fleet estimated from the spy report instead of no attacker.

## 2026-11-09

- Code review U-6: the attack assistant showed a red "−0" for resources the attacker cannot loot; the loot shows only
  above zero.

- Code review B-7: the mobile cards of the alliance health showed a hard-coded "/ 7 T" behind the growth; it is a text
  now (`health.perWeek`).

- Code review B-3: clearing the "at most members" field of the colonization planner acted as 0 (the emptied number
  field yields `''`) and left a chip without a number. Everything that is not a number now means "no filter", for the
  list and the chip.

- Code review B-2: the farm finder kept the 30-day data of the spy priority when the targets tab was opened by way of
  the debris finder, while "7 days" was selected. The tab change now reloads when the loaded period
  (`FarmResponse.days`) differs from the selected one; `apps/web/test/farm-tabs.test.ts` covers the tab sequence.

- Code review B-1: the texts of the admin panel's "Parser samples" section sat inside `tours.admin` instead of
  `admin`, so the section showed its keys (`admin.samples.title`, …). They are moved in `de.ts` and `en.ts`; a new
  test (`apps/web/test/locale-keys.test.ts`) collects the static `t('…')` keys of the web app and fails on a key
  without a text in either language.

- Backlog (`NEW_FEATURES.md`): item D-3 (sync coverage duties) is dropped by the product owner; the status table
  says so and the references to it are gone.

- Five follow-ups of finished backlog items:
  - **Raid risk in the empire table (A-4):** once the raid risk was calculated (empire section or defense advisor),
    planets and moons where a known attack pays off carry a sword at their name (red: the attacker mostly wins); the
    result is kept while the hub tab stays open (`apps/web/src/raidRisk.ts`).
  - **Phalanx mark per fleet save option (A-3):** an option whose target is an own planet in reach of a hostile phalanx
    carries an eye (a scan of the target shows the flight), next to the existing hint for the start planet.
  - **Who threatens me (A-5):** an attack on its way opens the attack assistant (`incoming.key` in
    `GET /api/{uni}/threats`), the own planets they came for open the defense advisor.
  - **Parser samples (E-4):** the hub admins hear about a new sample by push and Discord (setting `parserSamples`,
    default on, admins only; texts in `push.ts`).
  - **CSV with the view's filters (F-3):** `GET /api/{uni}/export/players` and `/planets` take `q`, `ally`,
    `inactive`, `vacation`, `minPoints`, `maxPoints` and (planets) `galaxy`; the overview's CSV button passes its
    filters and says so. Filters that depend on the viewer (noob, strong, distance, points change) are not exported.

- Notification rules: the fleet points threshold for attacks on other members and in the alliance's Discord channel
  (`attackOthersMinPoints`, `attackMinPoints`, added earlier today) is removed again. The attacker's points in the
  statistics say little about one attack: a weak player's cargos on an undefended planet matter too.

- Who threatens me (backlog item A-5): the hostile spying page has a first tab "Who threatens me" with the viewer's
  own ranking of players who spied on them, fought at their planets or have an attack on its way (the alliance's
  spying is the second tab). Per player: counts and last time, the fleet points with their change in the period, the
  known planet nearest to one of the viewer's with the one-way flight time (slowest ship of the largest fleet in spy
  reports, else a battleship) and the hours of the day they come at, with the four densest hours from five events
  on. New endpoint `GET /api/{uni}/threats?days=` (OpenAPI `getThreats`, `apps/server/src/repo/threats.ts`); ranking:
  espionage 1, battle 4, attack on its way 6, halved per 7 days of age. Tour steps for both tabs; tests in
  `apps/server/test/threats.test.ts`.

- Notification rules for push and Discord (backlog item G-4):
  - **Quiet hours** per push device (`push_subscriptions.quiet`, `PUT /api/push/subscriptions/quiet`, OpenAPI
    `setPushQuietHours`) and for the personal Discord webhook (`quiet` in the Discord settings): two times of day in
    the device's time zone, also over midnight. Notifications are held back (`notify_held`) and sent when the quiet
    hours end or are switched off, as long as they still matter (an attack that landed meanwhile is dropped, at most
    the newest 20). Attacks on the user, their launch reminders and their fleet alerts come through at once unless
    unticked.
  - **Rules per kind** in the push and Discord settings: `spying` (hostile espionage counts as an attack, default on)
    and `mentionsOnly` (comments only when they mention the user). The alliance's Discord channel has `spying`.
    Attack notifications carry `attackerFleetPoints` (information only).
  - **Storages per planet**: `GET`/`PUT /api/{uni}/storage-alerts` (`getStorageAlerts`, `setStorageAlerts`, table
    `storage_muted`) mute the full storage notifications of single planets for push and Discord; the bell still lists
    them.
  - Migration 085; the account page shows the rules below their kinds (shared `NotifyKinds.vue`, `QuietHours.vue`),
    the admin panel the channel's espionage switch. Tests in `apps/server/test/notifyRules.test.ts`.

- Code review of the 20 finished backlog features (`CODEREVIEW_NEW_FEATURES.md`): 12 bugs and 10 display and UX
  items, each with how it was found and a concrete fix; nothing is changed in the code yet.

## 2026-11-07

- Fleet save planner: the offline window presets are stored with the account instead of the browser, so they are the
  same on every device. New column `users.fleetsave_presets` (migration 084) and endpoints `GET`/`POST
  /api/auth/fleetsave-presets` (OpenAPI `getFleetSavePresets`, `setFleetSavePresets`); presets a device kept locally
  are taken over into the account on its first visit. The current window and the mission switches stay per device.

- Backlog (`NEW_FEATURES.md`): item B-4 lists its tour as done (the debris finder's tab steps in the farm finder's
  tour); item C-3 is refined as an alliance trade board (internal offers on the marketplace,
  states from open to closed, delivery matched by transfer reports); the status table lists A-5 and C-3 as open;
  the A-3 leftover now matches the fleet save view.

- Build page (buildings, research and the other tabs): on mobile the planet select takes the full row and shrinks to the
  screen instead of running past its edge with long planet names.

- Farm finder: the spy priority tab shows only its own info hint, no longer the targets tab's as well.

- Fleet save by colonization (colony save): with a colony ship in the fleet, the fleet save planner and the attack
  assistant offer a colonization of a free position and back home (timing and fuel like a transport; with the
  maximum number of planets the game's `MissionCaseColonisation` sends the whole fleet back on arrival). Free
  positions come from the group's galaxy data, one per distance, the most recently seen system first; the planner has
  a "Colony save" switch (on by default) with a tour step. `@pr0hub/flight`: save kind `colonize`, target type
  `free`, `COLONY_SHIP`; new endpoint `GET /api/{uni}/free-positions?g=` (OpenAPI `getFreePositions`).

- Tours for the new tabs: the farm finder's tour has a step per tab button (targets, spy priority, debris finder) and
  steps for the spy priority (reasons, probes, priority) and the debris finder (period and filters, debris now,
  nearest member, recycle and claim); the planets tour has the tabs planets and colonize and steps for the
  colonization planner (profile, range and filters, astrophysics, coverage, members, score). Members who saw a page
  tour get the tab's own tour on its first visit. CLAUDE.md now asks for a tour for every new page and tab.

- The colonization planner is now the second tab of the alliance's planets page (`/:uni/planets?tab=colonize`)
  instead of its own menu item; `/:uni/colonize` leads there. The planets tab comes from the link (`?tab=`) and is
  remembered per device; the profile switch moved into the planner's filter bar.

- User changelog: the debris finder entry names its place as a tab of the farm finder (one entry instead of two).

- The debris finder is now the third tab of the farm finder (`/:uni/farm?tab=debris`) instead of its own menu item;
  `/:uni/debris` leads there. The farm finder's tab comes from the link (`?tab=`) and is remembered per device; the
  targets only load on their tabs.

- README: the features of this day (spy priority, debris finder, colonization planner, moon chances, mentions,
  debris claims, several pages and explained pastes in the sync, onboarding) in the feature list.

- Colonization planner (backlog item C-5): new page "Colonize" under Start (`/:uni/colonize`, `ColonizeView.vue`)
  with `GET /api/:uni/colonize?range=25` (`repo/colonize.ts`, `getColonizeSystems`). Per system with free positions
  in the group's galaxy data: coverage (by how much a planet there shortens the mean distance, game formula, from
  every system of the universe to the viewer's nearest planet), other members and alliance mates within the range,
  other players' planets, inactive ones and their points (each player once) nearby and in the system. The position
  itself comes from the new `@pr0hub/core/colonize` (`positionInfo`: astrophysics needed after the game's
  `allowPlanetPosition`, fields and temperature after `createPlanet` with the default `planet_data`, deuterium factor,
  position bonus). Two profiles weight the parts: fleeter (coverage, points nearby) and miner (fields, temperature,
  bonus); both avoid many members nearby. Filters: range, only colonizable with the own astrophysics, at most members
  in range, galaxy.
  - New optional universe settings `planetSizeFactor` (game `planet_size_factor`) and `positionBonus` (position →
    metal, crystal, deuterium bonus in %, validated −100 … 1000), set in the admin panel's new group "Colonization".

- Moon chances (backlog item B-6): battle reports now keep their moon chance, the extra of the cascading moon
  chance and whether the battle created a moon (`moonChance`, `moonExtra`, `moonCreated` of the combat report parser,
  German, English and the pirate theme; columns in `combat_reports`, migration `083_combat_moon_chance.sql`).
  `GET /api/:uni/moon-chances?days=30` (`repo/moons.ts`) lists the battles with a moon chance or a new moon, the side a
  member fought on and the moon at the position now, per member the battles, expected moons (sum of the chances) and
  moons created, and moons that appeared at members' planets in the galaxy. Shown as section "Moon chances" in the
  battle hall, with the moon destruction calculator (diameter from the galaxy) for a moon at a battle's position. The
  farm finder passes the galaxy diameter of a moon target to its actions menu (`moonDiameter`).

- Comments with mentions (backlog item G-8): `@name` (in-game name or username, a whole name, case ignored;
  `domain/mentions.ts`) in a comment notifies that member on the bell, by push and Discord, also in threads they never
  wrote in (`mention` on comment notifications, push title "📣 … mentioned you on …"); answering in the thread clears
  it as before. In comment threads mentions are highlighted (the own ones stronger), coordinates (`1:234:5`,
  `[1:234:5]`) link to the galaxy view, and typing `@` suggests member names (`apps/web/src/commentText.ts`).

- Onboarding of new members (backlog item D-4): a checklist of the first syncs (empire, statistics, overview,
  research, galaxy, messages, buildings) with a tick when the member first synced such a page and where to find it in
  the game, on the sync page (full list) and the overview (progress and next step); it disappears when everything is
  done or the member hides it. The admin panel's member list has a column "Onboarding" (done steps, the open ones in
  the tooltip). `GET /api/:uni/onboarding`, `onboarding` in `/api/admin/groups/:id/members`; the ingest records the
  first sync per kind of page for the member who pasted it (`onboarding_steps`, migration `082_onboarding.sql`, filled
  for existing members from their stored pages).

- Explain failed pastes (backlog item E-4): when a paste gives no data, the preview says why in plain words instead
  of "no data": almost nothing pasted, not a page of the game, a language the hub does not read, a game page the hub
  does not read (which one), a page the hub reads but found nothing in (a parser gap), or an unknown game page
  (`explainNoData` in `@pr0hub/core`: the page from `<body id>` or the URL's `page=`, the language from
  `<html lang>`, for copied text the menu titles of the game in German, English and its other languages; `explain`
  in the ingest response). Collected pages show the same.
  - Parser samples: the member can send such a page to the hub's admins (`POST /api/:uni/ingest/sample`, with a
    note). It is stored anonymized (`parser_samples`, migration `081_parser_samples.sql`: scripts, styles, form
    values, session tokens in links, e-mail addresses and the sender's own names removed) for the retention of raw
    syncs. Hub admins list, download and delete them in the admin panel (section "Parser samples",
    `/api/admin/parser-samples`).

- Several pages at once (backlog item E-2): the sync panel takes several saved pages at once (file input with
  `multiple`, drag and drop of files or a whole folder, read recursively via `webkitGetAsEntry`) and has a collect
  mode ("Collect" moves the pasted page into the collection and frees the box for the next). Each page of the
  collection gets its own preview (dry run) with its warnings, a statistics category or galaxy system where the page
  needs one, and can be removed; "Save all" saves the ready pages one after another. A single file still goes into
  the box as before. Files other than `.html`, `.htm`, `.txt` or above 8 MB are skipped with a note.

- Debris finder (backlog item B-4): new page "Debris finder" under Combat & expeditions (`/:uni/debris`,
  `DebrisView.vue`) with `GET /api/:uni/debris?days=7` (`repo/debris.ts`, `getDebrisFinder` in `openapi.yaml`). Per
  open debris field the debris expected now: the newer of the galaxy view and a member's recycling report (exact
  rest) plus the debris of battles at the position after it (battle and combat reports, once per battle), the owner
  of the planet there, and the members' recyclers per planet and moon from their newest empire pages with their
  recycler speed. The web app shows recyclers needed, the own flight time and amount per flight hour, and the nearest
  member with enough recyclers.
  - Debris fields can be claimed for recycling: claims take `type: debris` (kind always `recycle`); migration
    `080_debris_claims.sql` rebuilds `target_claims` with the new CHECKs. A debris claim and a farm claim on the planet
    at the same position don't block each other. `PlanetActions` with `type="debris"` offers recycling in the game
    (mission 8), the flight time, the galaxy and the claim; the claims list marks debris claims.

- Spy priority list (backlog item B-2): new tab "Spy priority" in the farm finder on the same data with every report
  of the last 30 days. Each target's need for a new report grows with the report's age (1 − e^(−age/12 h)) and with
  signs that it no longer holds: fleet, defense or other points gained since the report, a battle at the planet
  after it, no buildings or no fleet/defense known (`spyPriority` in `apps/web/src/spyPriority.ts`, weights in
  `SPY_WEIGHTS`); the priority is that need times the loot expected now. The probes column shows how many probes a
  report with buildings needs (`spyProbes` in `@pr0hub/core/spy`, the game's `MissionCaseSpy` formula). The farm
  finder's targets now carry `changes` (points gained per category since the report) and `espionage` (the player's
  espionage level) in `GET /api/:uni/farm`. Tour step `farm.tabs`.

- Defense advisor: every attacker is calculated twice, with the full fleet and with its heavy ships only (hull of a
  battleship and up: battleship, battlecruiser, bomber, destroyer, deathstar; `heavyShips` in `@pr0hub/battle`), as
  raiders send against defense and solar satellites; the heavy variant has its own fuel and goes into the search as
  `<key>:heavy`, the profit column shows both. The tooltip shows the defender's losses (the ships on the planet are
  in the debris field). Shared `threatOutcome` in `@pr0hub/battle`.
- Raid risk (rest of backlog item A-4): `GET /api/:uni/defense-risk` (`getDefenseRisk`) runs `raidRisk` of
  `@pr0hub/battle` in the battle worker (job `risk`): per own planet and moon the known threats in both variants
  against the body as it is, runs within an engine budget (at most 4); the most profitable attack is the risk. Kept
  30 minutes in memory per hash of the input (resources in steps of about 2 %). Shown on top of the defense advisor tab
  (riskiest first, a row selects the body) and as a section "Raid risk" in the own empire view (calculated on a
  click). Tour step `build.defenseRisk`, texts `risk.*`.

- Defense advisor (backlog item A-4): new tab "Defense advisor" in Build & research for each own planet and moon
  (`GET /api/:uni/defense-advice`, `repo/defense.ts`, `getDefenseAdvice` in `openapi.yaml`).
  - Threats: players who spied on the viewer or attacked one of the viewer's bodies in the last 14 days, hostile
    fleets on their way to the viewer and the 5 strongest players with a fleet in a spy report of the planet's galaxy
    (members and the own alliance left out), each with the strongest fleet known (spy report, battle report, fleet
    movement), the newest fleet points of the statistics, the research of the newest spy report (else the viewer's
    levels as an estimate) and the flight with its deuterium.
  - Search in `@pr0hub/battle` (`defenseAdvice`, `src/defense.ts`): the attacker's profit of one attack is loot +
    debris field − ships lost − fuel, valued with the market rate; shield domes are tried first, then the two defense
    types that cut the worst attacker's profit most per resource are mixed and scaled (doubling, then bisection) until
    no chosen attacker profits; capped at 20 times the profit and an engine budget, with the same random numbers for
    every variant. It runs in the battle worker (`runDefenseInWorker`, job `defense`, 30 s limit, one simulation of
    the rate limit). Options: ships stay or are saved, the attacker recycles or not, resources now or full storages.
  - The advised units go into the build order as shipyard steps; a link opens the strongest attacker against the
    planet with the advice in the battle simulator. Tour steps `build.defense`, `build.defenseList`; texts
    `defense.*`, `buildings.tabDefense`, `buildings.hintDefense`.
  - Build order insertion of the upgrade advisor and the defense advisor shares `buildOrderAdd.ts`.

- Debris fields for recycling follow the game's weekly cleaner (`CleanerCronjob`, Saturday 02:45 server time by
  default): it marks all fields inactive, and a harvested empty field can be flown to again only after a battle
  leaves debris there. New universe settings `debrisCleanupDay` (0 Sunday … 6 Saturday), `debrisCleanupHour` and
  `debrisCleanupMinute` (admin panel, combat section; `lastDebrisCleanup` in `@pr0hub/core/universe`).
  `/debris-fields` now returns `active` (debris created since the last run: battle report, debris appearing or
  growing), `sure` (active, or debris seen after the run) and `cleanup`; debris seen only before the run is "DF?". The
  7-day window and recycling reports as signs are gone.

- Alliance health is open to every member of the alliance (menu item for everyone, `GET /api/:uni/alliance-health`
  without the admin check). The last hub visit and the `away` flag of members who hide their online status are only
  shown to themselves and to admins (`onlineHidden`), like on the player page.
- README: a Google Apps Script example that imports export datasets into a sheet with a read-only token in the header
  (no tokens in URLs); the battle simulator `curl` example shows its line breaks again.

- Export (backlog item F-3): `GET /api/:uni/export` (JSON of the group's data: players with alliance, status and
  newest points per category, galaxy planets with moon and debris, spy and battle reports and expeditions of the last
  `days` (default 30), deliveries of finalized loot settlements) and `GET /api/:uni/export/:dataset.csv` (one dataset,
  UTF-8 with BOM, separator comma, semicolon or tab). Both are attachments and work with read-only API tokens. CSV
  buttons in the overview (players or planets), statistics, spy reports, expeditions and the raids' settlements and
  statistics; JSON links per alliance under Account → API tokens.

- Alliance health (backlog item D-1): new page "Health" under Alliance for alliance admins
  (`GET /api/:uni/alliance-health`, `repo/health.ts`, 403 for others). Per member: total points, rank and growth over
  7 days (from the newest statistics update at or before the start), last visit in the hub, the newest sync per page
  type (kept pages and snapshot tables), battle reports and expeditions synced in 7 days with the loot, open
  deliveries of finalized loot settlements; flags for falling behind (below half the median growth), no empire page
  for 3 days, no statistics and not in the hub for 3 days. Flagged members first, cards on mobile.

- Fleet save by recycling only to debris fields that exist: recyclers need a field at the target (harvested empty is
  fine, but the game deletes the fields once a week). `GET /api/:uni/debris-fields` replaces `/positions`: fields
  the galaxy shows now, and fields with a sign in the last 7 days (debris seen or cleared, a battle leaving debris, a
  recycling report), which are marked as unsure ("DF?"). The optimized recycler (227) counts as a recycler.

- Upgrade advisor (backlog item C-1): new tab "Advisor" under Build & research and a "best next step" line in the
  buildings tab. `upgradeAdvice` in `@pr0hub/core/advisor` ranks the next level of each mine, the energy for it
  (solar plant, fusion reactor, solar satellites; a mine short of energy comes with the cheapest energy that covers
  the gap, energy alone only while the mines are short of it) and the account's production research (mining research
  131-133 on all planets, energy technology for the fusion reactor) by payback time: cost (with the catch-up bonus)
  against the extra production per hour, both valued in deuterium with the group's market rate (3 : 2 : 1 without
  one). Production as the game computes it, scaled per resource to the synced empire page, from the levels after the
  build queue. "Add to build order" inserts the steps after the steps checked off, or starts a build order.
  Build & research tabs scroll sideways on narrow screens.

- Fleet save by recycling: fleets with a recycler also get "Recycle" options to a debris field and back home, in the
  fleet save planner (switchable) and the attack assistant. One target per distance; `@pr0hub/flight` has the
  `harvest` kind and `RECYCLERS`.

- Attack assistant: ships the member sent away from the attacked planet after their newest empire page (in a newer
  fleet list, not in one from up to the empire page) and that are not back by the impact are taken off the planet in
  the simulation and named (`away`); return flights are matched by their ships, so two flights on one route stay
  apart. When the movement shows no ships, the flying ships of the newest spy report of the origin stand in as an
  estimate (`attacker.estimated`).

- Attack assistant: the section is now "Expected battle result" with one compact line (outcome, win shares) and one
  line of losses and debris. Hold fleets in the members' synced fleet lists that are at the planet at the impact
  (landed before, still holding after) defend in the simulation and in the battle simulator link and are listed
  (`holds` in `GET /api/:uni/attack-assist`); members' bodies holding are no longer offered as helpers. Shorter texts
  throughout the assistant and the fleet save planner, cards on mobile without repeated labels.
- Phalanx texts no longer claim what a phalanx sees (fleet save planner, assistant, bell, push, empire hint): they name
  the phalanx only.

- Incoming attack assistant (backlog item A-1): a page per hostile attack (`/:uni/attack`, opened from the bell, push
  and Discord notifications of attacks and from the raid planner's detected attacks):
  - Countdown, attacker with combat research from the newest spy reports, mission, ships and target.
  - "Will it hold?": a battle simulation (20 runs on the game's engine) of the attacking ships against the planet from
    the member's newest empire page, with a verdict, losses, debris and a link into the battle simulator.
  - Resources at risk at the impact (production up to the storages) and the loot the attackers can take
    (`@pr0hub/battle` `steal`).
  - Fleet saves before the impact (deploy, transport, deploy + recall) with the shared fleet save math; hostile
    phalanxes reaching the planet are named.
  - Help from the alliance: other members' bodies with ships that can still hold 1 s before the impact at full speed
    (latest launch, strongest first); "Invite" creates the hold plan and invites the member.
  - `GET /api/:uni/attack-assist` (`repo/attackAssist.ts`, `getAttackAssist` in `openapi.yaml`); push and Discord
    links of attacks open the assistant.
- Fleet save planner (backlog item A-2): new page "Fleet save" under Combat & expeditions. The member enters when they
  go offline and are back (presets per device, "Night" and "Work" built in); per planet and moon with ships the hub
  suggests deploys and transports to the own bodies that are in the air at the start and at rest again at the wake-up
  time or just after, with departure, speed, deuterium (red when the body has too little), net cost and free cargo.
  Planets in reach of a hostile phalanx get a hint to start from the moon. Math in `@pr0hub/flight` (`fleetsave.ts`:
  game timing, fuel charged once for there and back, half back for a deploy, recalls); the reminder before the landing
  uses the existing fleet alerts.

- Hostile phalanx exposure (backlog item A-3):
  - My empire shows per planet the moons outside the own alliance whose sensor phalanx reaches it (level from the
    newest moon spy report with buildings, range like the game's `allowPhalanx` incl. circular galaxies and level 1
    reaching its own system), with owner, distance, range and since when it is known (oldest report of the newest run
    reaching the planet). Planets in reach carry an eye in the table and on the mobile cards; new tour step.
  - `GET /api/:uni/imperium` returns `phalanx` (schemas `PhalanxExposure`, `PhalanxOwner`, `MemberPlanet`); members
    without an empire page use the galaxy's planets of their player.
  - New notification `phalanx` (bell, push, Discord webhook, setting `phalanx`, default on): a spy report that reached
    the hub within 24 hours shows a hostile phalanx reaching the viewer's planets, one per moon. Spy report syncs now
    trigger notification delivery.
  - The galaxy browser's phalanx coverage uses the same moon list (`repo/phalanx.ts`) and leaves out moons the galaxy
    shows destroyed since the report.

- Security: changing the password or the username checks the current password at most 10 times wrong per account
  within 15 minutes (both share the count, attempts count from their start, a correct password clears it); before,
  a stolen session could try out the password without limit. The OpenAPI spec documents their 400, 409 and 429.

- Security: the login limit can no longer be bypassed with attempts sent side by side. An attempt counted only once
  its password check (scrypt, tens of milliseconds) had failed, so a burst passed the check before the first of them
  counted; now it counts from its start and a successful login takes its count back. The OpenAPI spec documents the
  login's 401 and 429.

- Faster tests (about 7 s less in total): the empire page and raid planner tests move a fake second clock on instead
  of waiting 2.2 s, the push test shortens the delivery debounce (new `debounceMs` option of the push service, default
  still 2 s), and the login rate limit tests send their failed attempts side by side.

- Performance:
  - The hub compresses its answers: API responses from 1 KB with brotli (fast level) or gzip via `@fastify/compress`,
    the web app's files precompressed by its build (`.br` and `.gz` at the highest level, a small Vite plugin) and
    served by `@fastify/static` with `preCompressed`. The event stream is hijacked and stays uncompressed.
  - Newest empire page per member (`latestEmpires`, used by the overview, members, plans, settlements, players,
    galaxy and imperium): the ids come from the index alone, the pages themselves are only read when not parsed
    before. Before, every page of the last week was read with its data on each call (about 8× faster in a benchmark
    with 40 members and 100 pages each). Parsed pages are kept across requests by snapshot id (500 at most); the
    current ids are read with the request's group every time and an entry is only used for its own group, so neither
    stale pages nor pages of another group can come out. The kept records are frozen.
  - Only the language in use is downloaded: German and English texts are chunks of their own, loaded before the app
    starts and on a language switch (the start chunk with Vue and the texts shrinks from 143 to 46 KB gzip, plus
    about 50 KB for the one language).
  - Charts register only the Chart.js parts they use (line and scatter, linear scales, legend, tooltip, fill).
  - Live reloads after another member's sync wait up to 1.5 s more at random, so the open tabs of a group don't all
    reload in the same moment; an own sync reloads as before.
  - New indexes: players by alliance (the alliance search counted players with a full scan per alliance), activity
    log and attack plans by player (merging/deleting players, taking a sync back), attack plans by target time (launch
    reminders), sent push/Discord notifications by age, loot settlements by group.

- Security: alliance admins can no longer get into another alliance through a placeholder member that is in several
  alliances (e.g. added to the alliance of a new universe). Claim links and access request assignments for such a
  placeholder need a global admin or an admin of every alliance it belongs to (whoever takes it over becomes a member
  of all of them); the access request list only offers alliance admins placeholders that are in their alliances only.

## 2026-11-06

- Inactivity check reads better: false alarms by how soon the player showed activity (within 12, 24 and 72 hours; the
  24-hour share is the false alarm rate, a player back after days really was inactive when scored) and by score band
  (50–69, 70–84, 85+), per player too. Examples show the time of what disproved them first and, for a points gain,
  its size, its share of the median around the rank and the categories that grew. In an ended universe the last
  7 days before the end are counted apart. The score's gain reason carries the gain's size and ratio.

- Statistics times are never assumed: sync hints no longer expect updates at fixed hours or every 6 hours. They name
  the categories missing in the newest synced update (known for sure) and expect a newer update only after the
  interval learned from the synced updates (the shortest gap seen at least twice); without one, statistics older than
  a day count as outdated. The inactivity score's "in the newest statistics" means the newest synced update. Overview
  texts no longer name fixed update hours. New rule in `CLAUDE.md`.

- Sync hints expect the game's statistics update on the grid of the newest synced update instead of 0/6/12/18 o'clock
  local time: servers run it at their own hours, and on U7 those moved to 23/5/11/17 o'clock with the switch to
  winter time, so the hint asked for an update that never comes.
- Inactivity check: more flagged players count (the sightings around the flag may lie up to 7 days apart when a proof
  of activity before the latest possible login narrows the last login down to 2 days); false alarms are also counted
  per player and broken down by what disproved them (points gain or the kind of proof), also in the examples.

- Inactivity score, second version: latest sign of activity, then the absence seen since.
  - Proof of activity: attacks (combat reports, battle hall), espionage on members, messages, fleet launches and
    recalls, reports by hand, and a fleet that shrank between two spy reports without a battle there.
  - Points gains count only when they reach a share of what the active players around the same rank gained (smaller
    ones are build queues running out); fleet or defense lost and not rebuilt and spy reports matching the resource
    projection of the report before raise the score.
  - Galaxy activity marks lower the score instead of capping it (the game also sets them when others spy on or
    attack the planet). The score grows on a curve with the idle time; `reasons` explain it (API and tooltip).
  - Admin panel: "Check the inactivity score" replays the score after the last login of players the game flagged
    inactive later (`GET /api/:uni/inactivity-check`) and counts false alarms over 30 days.

- Sync hints in the overview and the quick sync sheet fold away: a collapsible section with the number of hints,
  folded by default on mobile (one line), open on desktop; the choice is remembered per device and page. The title
  row carries a warning mark with the number of hints, red with an important hint and yellow otherwise, so a
  folded list stays noticeable; its tooltip lists the hints.

- Farm finder (backlog B-1) and inactivity confidence (backlog B-3).
  - `@pr0hub/core/production`: `projectResources` (production since a spy report up to the storage capacity),
    `positionTemp` (default temperature of a position) and `deriveResourceSpeed` (resource multiplier from synced
    empire production).
  - Server: `GET /api/:uni/farm` lists spied targets outside the own alliance with resources expected now, loot,
    fleet and defense risk and inactivity; `repo/inactivity.ts` scores how likely a player is inactive (game flag,
    points stall, activity seen after the last gain), also returned on `/overview` players and `/players/:id`.
  - Web: new page "Farm finder" under Combat & expeditions (ranked by loot per flight hour, flight time, ships and
    fuel from the nearest own planet, filters, claim and game links via the actions menu) with its own tour;
    inactivity badge in the overview and player details.

- Global search (backlog F-1): `Ctrl+K`/`⌘K`, `/` or the search field in the sidebar (mobile: search icon in the
  top bar) opens one search for players (also former names), alliances, coordinates and the hub's pages, with
  arrow keys and Enter.
  - Server: `GET /api/:uni/search` (players and alliances by best match, the planet and owner for coordinates).
  - Web: players open in the player dialog, alliances as the overview's alliance filter (`?ally=`), coordinates in
    the spy history (planet or moon) or the galaxy. Tour step in the overview tour.

- "What should I paste next?" (backlog E-1): a personal list of missing or outdated pages with what each one
  improves and where to find it in the game, most important first.
  - Server: `GET /api/:uni/sync-hints` checks the member's empire, overview/fleet page, galaxy systems ±2 around
    the own planets, buildings pages per planet, research page and messages, and the group's latest statistics
    update per category (0/6/12/18 o'clock in the universe's time zone) and market rate; levels high, medium, low.
  - Web: full list on the sync page, the important ones in short on the overview and in the quick sync sheet;
    reloaded after every save and on live data events. Tour steps on the sync page and the overview.

- ACS loot calculator (tools) fills in a settlement from pasted pages like the hub does from synced data:
  - One paste field recognises a battle report (the same battle again replaces it, another target offers a new
    settlement), the messages page, an empire page and the marketplace.
  - Fleet returns give the loot of each fleet and its real flight time (with one battle at the target, like the
    hub: a return names no ships, so waves cannot be told apart); flight deuterium per fleet from the start
    planet in the report, the drive levels (typed per person as `C/I/H` or from a pasted empire page) and the
    universe settings (new dialog, shared with the other tools), at 100 % speed without a return.
  - Missile impacts count per person; recycling reports are taken only at the target within 24 h of the first
    battle, without duplicates, the recycler found by the home planet of the recyclers' return (else "Messages of",
    a new helper if needed); recycler deuterium from report and return.
  - Computed values show their source; a value typed over stays and ↺ restores the computed one.
  - Several settlements in tabs (`pr0loot.tabs.v1`, the single stored settlement is migrated); a new tab is empty
    and keeps the settings, links open in a new tab.
- `@pr0hub/loot` `paste.ts` (`applyPaste`, `deriveFromSync`, `applyDerived`, `PasteSync`) holds that logic;
  `@pr0hub/core/messages` exports the cheerio-free message, empire and marketplace text parsers.
- Tools: the tab bar of the flight calculator and battle simulator moved into `shared/tabs.js` (`createTabs`), now
  also used by the loot calculator; behavior and stored tabs are unchanged.

- Product backlog `NEW_FEATURES.md`: missing features and improvements from a product point of view (defense
  and fleet save, farming, economy advice, alliance management, sync experience, search and export), each with
  value, effort and what it builds on, plus a suggested roadmap and success measures.

- Statement cache: a plucked statement stays plucked when the same SQL is prepared again elsewhere (plucked and
  plain statements are cached separately instead of resetting `pluck` on the shared one).

- Server tests check group isolation: every SQL statement on a table with `group_id` filters by it or addresses rows
  by a key looked up in the group; the few cross-group statements (monitor, retention, crawler, data migration) are
  listed with their reason, a new one without a group filter fails the test.

- `withUnits` throws when its function returns a promise: the active catalog does not survive an `await`.

- Code review: C-10d closed as not needed (pr0plan does not support the Heavy Cruiser, Optimized Recycler,
  Behemoth and Void Titan for now).

- Code review records the third series (Wave 2) and what is still open.

- Push subscriptions on a known push host must use its default port. The admin page (alliance switch) and the loot
  settlement (live reload) apply only the newest response, like the overview and alliance pages.

- `@pr0hub/flight` no longer falls back to its built-in ship table: `shipSpeed`, `slowestShip`, `fleetConsumption`,
  `retimeCandidates` and `fleetCapacity` require the drives/capacity of the universe's catalog, so a missing
  catalog fails the typecheck instead of silently using the defaults. Server retime helpers require it too.

- Build order: a step whose research requirement another planet's list brings up over several research steps waits
  for them instead of being marked impossible (the planner counts the open research steps ahead in all other
  lists, not only their next step).

- Keyboard and screen reader: dialogs (form sheets, the player dialog, the notification panel) keep Tab inside,
  move the focus in and give it back on close (`useFocusTrap`); Esc closes the notification panel; the player
  dialog is labelled by the player's name; recent spy reports open with Space as well as Enter.

- Invite and recovery links are stored as their SHA-256 hash like sessions and API tokens (a one-time data
  migration hashes open links, they keep working). The link is returned only when created; the admin member list
  shows `invite_expires_at` instead of the token and offers a new link. Migrations can now run one-time JS data steps.

- GET `/build-order`, `/buildings` and `/notifications` are pure reads (read-only tokens and links no longer change
  anything): build order steps seen done and finished building alerts are stored when a page that changes them is
  pasted (empire, overview, buildings, research, fleets, messages); since when a storage is full is kept by the push
  and Discord senders.

- Players: a page that names a player without an id matches a former name only for data from the time the player
  still had it (alias `seen_until` at or after the data). A newer player who took over an abandoned name becomes
  their own player (the id is attached once known) instead of being merged into the old one with scores, planets
  and spy reports. Lookups without a time (search, display) still find any former name.

- Universe settings are one contract in `@pr0hub/core/universe`: the full `UniverseSettings` type (optional game
  values such as phalanx/missile range, noob protection and debris included), defaults, validation (admin API),
  the tools' hash keys (`TOOL_HASH`, `toolsHash`) and the `uo` encoding of unit overrides. Server, web app and tools
  import it instead of keeping their own copies; the casts for optional settings are gone.
  - Hub links into the flight calculator, IPM calculator and battle simulator carry the universe's own units
    (`uo`); the battle simulator link takes ships and defense from the universe's catalog (custom defense such as
    the Bunker included) instead of a fixed id range. The server's battle API link does the same.
  - Admin: new field for the phalanx range factor (already used for the phalanx coverage).
  - OpenAPI: `UniverseSettings` schema for the context and the admin universe endpoints.

- Unit names resolve by the catalog of the universe: `idByName` / `idByShortName` take a catalog (default: the active
  one) and look at its units first; `parsePage` takes `units`. The server parses and stores every paste, re-parse,
  undo, backfill, crawled report, phalanx and simulation with its universe's catalog, so two universes can give the
  same custom name to different units and pasted costs/points follow the universe. Units a universe added are found
  by their short in battle reports (after the game's shorts). `registerUnitNames` only labels (`techName`); the admin
  unit-page parser still looks up names of the other universes explicitly.

## 2026-11-05

- Code review records the second series (Wave 1 leftovers) and what is still open.

- Web, planner and tools leftovers of the review:
  - Build order: steps left when the simulation hits its event cap show "plan too long" (`aborted`) instead of "not
    possible on this planet".
  - Overview and alliance pages apply only the newest response, so an overlapping live reload cannot show older rows.
  - After a deploy the chunk reload no longer loops when sessionStorage is blocked (no reload without it).
  - Flight calculator: a link with own units only (`uo`) no longer opens a new tab with a "link loaded" toast.
  - Admin: the universe "Slug" label is translated; admin and unit editor switch to mobile at 800 px like the rest.
  - Loot calculator docs no longer claim the split is the game's `calculateSteal`.

- Server: access-request usernames are unique regardless of case (like accounts; migration keeps the oldest of a
  clash). A target has at most one unreleased claim (partial unique index); a new claim closes an expired one at its
  expiry. The access-request test title now says what is checked: alliance admins see all requests by design.

## 2026-11-04

- Code review records the first series on `main` (`0b8434d..045e495`): closed findings, partial leftovers, and the next Wave 1 / catalog work.

- Store ingest warnings use a separate logger field so they do not collide with the activity-log helper.

- OpenAPI lists every Fastify `/api` path (writes included). CI fails when a route and the YAML drift. Ingest logs
  group, page type, counts and duration; a statistics page without a time is logged; backups log to stderr.

- Web: an expired session clears the local login, closes live events and sends the tab to login; a non-JSON error
  body is no longer a raw parse error; login `next` stays on the hub; a failed player note save shows the error; a
  non-numeric player id does not open the dialog.

- Paste: syncing for another member is limited to messages and combat reports. Their empire, overview and fleet list
  can only be updated by that member.

- Raid planner: listing plans (GET /plans) no longer writes. ACS joins, recalls, a moved impact and fleets seen in
  flight are applied when an overview is pasted and when the raid planner opens (POST /plans/sync).

- Data: player merge remaps raid plans and every other `players` foreign key; the Optimized Recycler defaults to
  shipyard/shields/impulse 6 (Universe 7 keeps 8/8/9 as an override); fleet HTML is stored even without a selected
  planet; unknown ship or defense names on a pasted page produce a warning.

- Availability: the battle worker releases its slot if it exits without a result; push subscriptions must use a known
  browser push host (FCM, Mozilla, Apple, Windows); paste and universe.json are rate-limited per user and group.

- Auth: passwords are 8–256 characters (rejected before hashing); changing the password also revokes API tokens;
  logout clears the session cookie with the same flags it was set with; placeholder accounts (empty hash) take the
  same login time as unknown usernames.

- Page tours per tab: on build & research, raid planner, expeditions and fleets the tour shows the general steps and
  the open tab's content; the first visit of another tab later starts a short tour of what no tour has shown there
  yet (its tab button, then its content), and nothing when there is nothing new.
  - Steps declare `tabs` (content) and `head` (tab button); a tab counts as seen as `<tour>-<tab>` in the account's
    seen list, and the "?" button runs the whole tour for the open tab.
  - New content steps: research list, ship amount and build order on the build page; settlements list and its
    filters plus every statistics table in the raid planner; ships and defense on the fleet page.
  - The automatic start waits up to 3 seconds for a tab's content that loads on its own, and the seen state is taken
    over locally right away, so a quick tab switch after closing doesn't repeat the tour.

- Page tour for the admin panel, with a "?" in its title: universes, access requests, alliances, members (claim and
  password links), the alliance's Discord channel, fleet movements, battle report archive, system, activity log
  backfill, player merge and syncs; sections an alliance admin doesn't see are skipped.

- Page tours for every other menu page: statistics, my empire, market, galaxy, espionage reports, hostile espionage,
  activity log, in-game messages, planets, fleets, research, battle hall, expeditions (analysis and deck) and the
  account, each with a step per tab, filter and main section.
  - `useAutoTour` takes a changing tour id: planets, fleets and research share one view, and switching between them
    ends the running tour and starts the new page's own one.
  - The account page gets the "?" button in its title.

- Loot settlement: the inputs in the participants table line up under their column headers again; every cell keeps
  room for the check mark or pencil marker instead of shifting its input by it.

- Page tour for the loot settlement: on the first visit it explains that everything is filled in from synced combat,
  fleet return, recycler, transport and missile reports and can still be corrected by hand, then walks through live
  and finalized, data status, own deliveries, settings, participants (check mark and pencil markers), battles,
  recycling and helpers, result and balance, deliveries, distribution chart and comments.

- Page tours in more depth and fixed:
  - Every tab and the main controls get their own step: the overview's planet and player lists, filters, Δ columns
    and planet actions; paste with supported pages, page source and universe.json; each build tab, filter, bell and
    hide; the raid planner's tabs (settlements filled in from synced combat, fleet return and recycler reports),
    phalanx scan, detected and own attacks, current plans and claimed targets.
  - The overview's filter step was always skipped: `FilterBar` (two root nodes) now passes its attributes to the bar.
  - Leaving a page before its tour starts no longer starts it on the next page; leaving during a tour no longer marks
    it as seen; closing during the highlight animation now does (driver.js `onDestroyStarted` instead of
    `onDestroyed`).
  - "Don't show again" stores seen and off in one request; the account's tutorial switch and reset show errors.

- Raid statistics: all six tables (per player, reports, recycling, recycling list, missiles, missile list) have sortable
  columns (mobile: sort selection) and are collapsible sections remembered per device.

- Alliance tag: the online list heading shows the tag only where the full alliance name does not fit on the line
  (measured against the sidebar width, tooltip with the full name either way).

- Alliance tag: an alliance can have a short tag (at most 10 characters; migration 077, `tag` in the context, `/api/auth/me`
  and the admin alliance list, set via `POST`/`PUT /api/admin/groups`; OpenAPI updated). The admin panel has a field
  next to the alliance name (when creating and editing). The online list heading in the sidebar shows the tag
  ("3 online · SIW") with the full name as tooltip; without a tag it shows the name, cut off with "…" when too long.

- Page tours: the first time a user opens overview, paste, build & research or the raid planner, a short guided tour
  (driver.js) explains the tabs and main controls.
  - Close or finish marks a tour as seen; "Don't show again" turns the automatic start off for all tours.
  - A "?" button in the page header starts the tour again at any time; the account page has a switch and
    "Show all tutorials again".
  - Stored on the account: `users.tours` (migration 076), `tours` on the user of `GET /api/auth/me`, new
    `POST /api/auth/tours` (`enabled`, `seen`, `reset`), documented in the OpenAPI spec.

- Sidebar header: the universe name is a heading in the size of the menu sections (no link icon); that it links into
  the game shows on hover (accent colour, underline, arrow). The alliance is no longer a "Alliance: …" line below it
  but part of the online list heading ("3 online · Alliance", one line, shortened with "…" and the full text as
  tooltip); the alliance dropdown stays under the universe name only for users in
  several alliances of the same universe (muted, border on hover).

- Sidebar: the universe name above the menu links to the universe in the game (its configured game URL, new tab)
  when the universe has one.

- Upcoming inactivity: when the newest synced stat updates bring a player no gain in total points, the player profile
  shows the update of the last gain and when the player turns inactive ("no points since the update on …, inactive
  from …"; that update plus the universe's new setting `inactiveDays`, default 7, under general in the admin panel).
  Overview and statistics mark such players with a "Zz" icon next to the name carrying the same text as tooltip
  (left out once the game flags them inactive).
  - The server computes it (`pointsStalls` in `repo/stats.ts`, one window query for many players) and returns
    `points_stall` on overview players and statistics rows and `pointsStall` on the player page (schema
    `PointsStall` in the OpenAPI). Lists look back twice `inactiveDays`; a player without any gain in that range is
    shown as "since at least" the first update in it.

- Expeditions: expedition statistics and expedition deck are one menu entry "Expeditions" with the tabs statistics and
  deck (`?tab=stats|deck` on `/expeditions`; `/deck` redirects to the deck tab). The views are the components
  `ExpeditionStats.vue` and `ExpeditionDeck.vue`; `DeckView.vue` and the deck icon are gone.
  - Statistics: yields, distribution and latest expeditions are collapsible sections; every column sorts by a click on
    its header (on mobile with a sort selection), sums of the distribution stay below the sorted rows. Range and member
    filter sit in one row above; clicking the selected member in the yields again shows the whole alliance.
  - Deck: the card table is a collapsible section sortable by every column, its bars scaled to the most likely card;
    "Add an event" and the settings are collapsible cards (settings folded by default), player selection and reset
    above the content.

## 2026-11-03

- Raids: the claimed targets moved from their own menu entry into the planning tab, as a table between the current
  and the past plans (component `ClaimedTargets.vue`; `/targets` redirects there). "Current plans" and "Targets" are
  collapsible sections like the others. The unused flag icon is gone.

- Raids: the empty plan list no longer repeats the "new plan" button of the actions row.

- Web test of the raid planner's phalanx menu looks for it in the new actions row (`.plan-actions`).

- Raids: the page uses the crosshair icon again (the stopwatch icon is gone); the planning tab has its buttons (new
  plan, phalanx) with a short description in a row above the content like the settlements tab instead of in the page header. The raid
  statistics show the owner of the target (from the galaxy) next to each battle report, like for missile impacts
  (`target_player_name` in `GET /api/{uni}/raids`). Tests for the German missile texts "all intercepted" and "no
  defense".

- Raid statistics: each battle report links the report in the game and, when archived, the local copy (like the
  battle hall); `GET /api/{uni}/raids` returns `archived` per report.

- Raids: raid planner and raid statistics are one menu entry "Raids" with the tabs planning, settlements and
  statistics (`?tab=plans|settlements|stats` on `/raid-planner`; `/raids` redirects to the statistics tab). The
  statistics view is the component `RaidStats.vue`.
  - Missile attacks in the statistics: per member attacks, missiles fired, intercepted (share of the impacts with a
    known result), destroyed units and their value at the universe's unit costs; below the list of impacts, those on
    own planets greyed out as defense. `GET /api/{uni}/raids` returns `missilePerUser` and `missiles`.
  - The missile impact parser reads the result: all intercepted, no defense, or the number intercepted and the
    destroyed units ("NAME (- N)" lines); new fields `result`, `intercepted`, `losses` (migration 075). An impact
    synced before without them gets them filled in on the next sync instead of a second row.
  - Fix: the current English text ("Interplanetary missiles (N) from … have impacted at …") was not recognized.

- Known units of the test server as the start of a new unit (`KNOWN_UNIT_IDS`, `emptyUnit` in `@pr0hub/core/units`):
  Bunker (412), Titan Laser (413) and Decoy (414) with names, costs and requirements; not in the defaults, so no
  universe shows them until they are added there (admin editor, tools, pasted pages).

## 2026-11-02

- Tools: own values for ships, defense and missiles (`shared/units.js`, texts in `shared/unitsTexts.js`). One store
  for all tools (`pr0tools.units.v1`, the differences from the default unit catalog). The editor dialog (star button in
  the header) works like the hub's: paste game page sources with a preview, then a form per unit; hide, reset, add by
  id. The page parser `@pr0hub/core/unitPages` (now on `cheerio/slim`, so it runs in the browser) is loaded only
  when a page is pasted.
  - Share links of the flight calculator, battle simulator, ACS loot and IPM calculator carry the differences of
    the units in them (hash key `uo`). A link's values only apply for the session; "Save" keeps them.
  - The flight calculator takes its ships from the catalog. Its former custom ships (`pr0fc.ships.v1`, link key
    `cs`) become units with free ids from 299 down, once; stored tabs and old links follow.
  - The battle simulator lists, simulates (the worker gets the units) and counts cargo with the catalog. The loot
    calculator offers its ships and counts costs and cargo with it. The IPM calculator takes defense and costs from
    it: `missileAttack`, `missilesNeeded`, `structurePoints`, `primaryTarget` and `destroyedValue` of
    `@pr0hub/flight` take the targets as an option.

- Unit pages from real sources: the hangar and defense page of the test server parse as expected (new fixtures
  `hangar-real-source.html`, `defense-real-source.html`; new defense units 412-414 there). `parseUnitPage` tells which
  list a shipyard page is (`mode`: `fleet`/`defense`). The game lists every unit of the universe there, so the unit
  editor offers to hide units missing on a pasted list and to show hidden ones it lists. The hide offers are only
  preselected when at most half of the list is missing, since more looks like a cut page.

- Admin: section "Ships & defense" in the universe settings dialog (`UnitEditor.vue`). It lists every unit (default,
  changed, new, hidden). Values come from pasted page sources: several pages in a row, a preview of the new and
  changed values per unit to pick from, the rapidfire of info pages also against the unit. A form per unit edits
  names, short labels, costs, attack, shield, cargo, drives, requirements and rapidfire. Units can be hidden, reset to
  the default or added by id. Saved with the dialog (`PUT /api/admin/universes/{slug}/units`).
  - The web app sets the open universe's unit catalog from its context (`units.ts`) and renders the page anew when an
    admin changes it. Ship lists of plans and holds, flight times, short labels, names and the loot view's cargo follow
    it.
  - Fix: `unitCatalog` copies its input, so it no longer freezes the caller's (reactive) objects.

- Units per universe on the server: migration 074 adds `universes.units` (the universe's differences from the default
  unit catalog, part of the universe in `GET /api/{uni}/context`). Ship lists and build order timelines, flight
  times and deuterium (hostile attacks, launch reminders, retimes, battle API flights, settlements), cargo and costs of
  loot settlements, the battle simulator API (its worker gets the universe's units), points of spy reports and empire
  pages and the build order check use the universe's catalog; unit names of every universe are known to the parsers.
  New admin endpoints `GET`/`PUT /api/admin/universes/{slug}/units` (`units_invalid`) and
  `POST /api/admin/universes/{slug}/units/parse` (page source of the shipyard, defense, tech tree or an info page;
  `units_page_invalid`, `units_page_unknown`).

- `parseUnitPage` (`@pr0hub/core`) reads unit values from pasted page sources: shipyard and defense page (id, name,
  costs, requirements while unmet, once per planet), tech tree (requirements) and a unit's info page (structure, attack,
  shield, cargo, drives with their research thresholds, rapidfire against and from other units; the page has no id,
  so the name is matched, also against names passed from an earlier page). Fixtures built from the game's templates.

- Ships, defense and missiles are a unit catalog (`@pr0hub/core/units`): names, short labels, costs, requirements,
  once per planet, cargo, drives, attack, shield and rapidfire per unit, defaults from the data the hub had (the
  combat values moved from `@pr0hub/battle` into core). `unitCatalog(overrides)` merges a universe's differences
  (changed fields, hidden units, new ids), `validateUnits` checks them. Costs, requirements, the ships tab, build
  order timelines, battles (`simulate`/`runBattle` `units`), loot settlements (`settle(input, units)`) and names read
  the active catalog or the one passed; `registerUnitNames` makes names of universe-only units known to the parsers.
  No values changed.

- Existing accounts can join alliances of other universes instead of getting a new placeholder account per universe:
  - `GET /api/admin/groups/{id}/candidates` lists the accounts an admin may add (global admins: all; alliance admins:
    members of the alliances they are admin of, in any universe), with their latest in-game name and alliances.
  - `POST /api/admin/groups/{id}/members` takes `{ userId, ingameName? }` besides `{ name }`; the in-game name defaults
    to the account's latest one. Both operations are now in the OpenAPI spec.
  - The admin panel's members section has a second form to pick such an account.
  - Removing a placeholder from one alliance no longer deletes the account while it is still a member elsewhere; only
    the membership and its open claim link of that alliance go. The members list returns `other_groups`.

- Info tooltips for the universe settings that were not self-explanatory: distance factors and bases, positions,
  circular galaxies/systems and the noob protection factor in the hub's admin dialog; distance factors, bases and the
  highest moon chance in the tools' universe dialog. The hub's `Hint` bubble is now positioned against the viewport
  (`position: fixed`, flipped above near the bottom edge), so scrolling dialogs and cards no longer cut it off.

- Requirements of the heavy cruiser (222), optimized recycler (227, Universe 7 values), Behemoth (231) and Void Titan
  (232) from the pr0game wiki in `ships.json` (`gen:costs`): the ships & defense tab and build orders check them.

- Build orders follow the synced pages and the storage rules more closely:
  - The empire parser reads the mines' production setting (`production`, percent per resource; below 100 % the
    game puts it in a tooltip, page source only); `GET /api/{uni}/buildings` passes it per planet as `factors`. The
    timeline starts from it, and `detectDone` (`@pr0hub/planner`) checks off production steps whose setting the
    empire page shows and transports whose own fleet (transport or deploy, about the resources, after the import)
    the fleet movements show, in list order. The server keeps these checks (`GET /api/{uni}/build-order` and the
    notifications), so they stay when the setting changes again or the fleet leaves the history.
  - A full storage no longer makes a step impossible: production stops at the capacity, but fleets may bring more
    (overflow). Landing fleets and storage builds are waited for, otherwise the timeline assumes the rest arrives by
    transport once the storage is full and shows it on the step (`transport` in the step result).
  - New universe setting `pr0planUrl` (admin panel, default https://pr0sync.pages.dev/, `pr0plan_url_invalid`
    unless http(s)), linked from the build order tab; empty hides the link.

- Build & research: new tab "Build order" (`?tab=order`). Import a pr0plan export (file, drop or paste) in a dialog:
  map its planets onto the own planets, choose the start levels (file settings, hub state, all 0), see the left out
  actions and where the file's speeds or planet temperatures differ from the hub (the hub's values are used, the
  warning stays on the tab). The list of the chosen planet shows each step with its target level, cost, start, end
  and what it waits for from the timeline planned in the browser (`@pr0hub/planner`, again every minute), the next
  step highlighted, done and queued steps collapsible; reorder by dragging or arrows, check off, skip, remove (saved
  with `PATCH`). Bell entry and push / Discord setting for the next step. The ships & defense tab leaves out units
  of install.sql the game does not offer (216-219, 409-411) and shows amount and total in one column.

- Build orders on the server: `GET`, `PUT` (import, replaces), `PATCH` (steps: order, done, deactivated, removed) and
  `DELETE /api/{uni}/build-order`, one per member and group (table `build_orders`, migration 073), validated with
  `@pr0hub/planner`. New notification kind `buildorder` (bell, push, Discord): the next open step of a planet can
  start by the timeline from the member's hub state; the group's alert schedule plans the tick for the next step's
  start. Push and Discord setting `buildOrder` (default on).

- New package `@pr0hub/planner` for build orders:
  - `parsePr0plan` reads pr0plan exports (with or without settings; buildings, research, ships, defense, production
    settings, transports, deactivated actions) and maps pr0plan keys to game ids and hours to seconds;
    `toBuildOrder` puts the lists onto hub planets, `baseFromFile` / `baseFromHub` give the start levels.
  - `targetsOf` derives each step's target level or unit count from the base and the steps before it (reordering
    renumbers), `doneStateOf` tells done / queued / open from the hub's levels, `compareSettings` lists differing
    speeds and planet temperatures.
  - `simulate` plans the timeline from the hub's state like pr0plan's engine (lists in order, build slot, account
    research, shipyard, locks, requirements), with production calibrated against the synced one, storage limits,
    landing fleets and the order's transports; steps that can never start are marked with the reason.

- Build & research: new tab "Ships & defense" (`?tab=ships`) with ships, defense and missiles per planet or moon:
  count (empire page) and units in the shipyard queue, cost and build time per unit, how many fit now, when one is
  affordable, requirements, one-per-planet shields, silo space, the shipyard blocked by a shipyard or nanite factory
  build; an amount gives the total cost and time. `GET /api/{uni}/buildings` adds `temp` per planet, the shipyard
  queue (`planet.shipyard`, cleared by a newer overview without one), `shipyardSpeed` (universe setting, else the
  building speed) and `resourceSpeed`.

- `@pr0hub/core` learns the shipyard and resource production, groundwork for build orders and a ships & defense view:
  - `ships.json` (generated by `gen:costs` from install.sql): requirements of ships, defense and missiles and which
    are one per planet; `requirementsOf` covers them.
  - `shipyardTime` (`getBuildingTime` for fleet, defense, missiles), `missileSpace` (silo slots like
    `getMaxConstructibleRockets`) and `shipsOf`: cost and time of one unit, how many fit now, when one is affordable,
    blocked while the shipyard or nanite factory is in the build queue.
  - `@pr0hub/core/production`: `productionOf` with the game's formulas (mines, solar and fusion plant, satellites,
    energy shortage, mining research, resource multiplier, basic income) and `calibrate` to carry the difference to
    synced production over to planned levels.

- Admin: the universe settings open in a dialog (bottom sheet on mobile) instead of below the list. Settings are grouped
  into collapsible sections (general, schedule, size & distance, speeds, economy, combat, noob protection, expedition
  deck) laid out as a label/value table, each with a short summary in its header. "Create universe" is a button below
  the list that opens its own dialog (with the optional start) and then goes straight to the new universe's settings.

## 2026-11-01

- Universes can be scheduled: a global admin sets a start and an optional end (permanent universes have none) when
  creating or editing a universe (`startsAt`/`endedAt` on `POST /api/admin/universes` and
  `PUT /api/admin/universes/{slug}`, `schedule_invalid` when the end is not after the start; new column
  `universes.starts_at`, migration 072; `ended_at` may now lie ahead). "End now" and "Reopen" stay as shortcuts.
  - Before the start the universe is listed with its start time (`universe_starts_at` in `/api/auth/me`) and takes no
    data: writes are refused with 409 `universe_not_started`, notifications are empty, reminders and the battle hall
    poller skip it. Its pages show a notice with a countdown instead (admin, account and "What's new" stay open, so
    alliances and members can be set up ahead) and open by themselves at the start.
  - A scheduled end takes effect by itself: the web clock stops and the banner appears at that moment, the server
    refuses writes from then on (`isStarted`, `isEnded`, `isRunning` in `context.ts`).
- Universes can be ended: a global admin ends (or reopens) a universe under Admin → Universes (`ended` on
  `PUT /api/admin/universes/{slug}`, new column `universes.ended_at`, migration 071). An ended universe is frozen at
  its end (`endedAt` in the universe, `universe_ended_at` in `/api/auth/me`):
  - Reads keep working and show the data as at that time (`GroupContext.now`, `universeNow`): fleet history, plans,
    claims, hostile and own attacks, markets and buildings use the end instead of the current time.
  - Every other request to its routes is refused with 409 `universe_ended` (central check in the API pre-handler;
    routes that store no game data opt out with `allowToken` or the new route config `allowEnded`: battle simulator,
    presence, hidden buildings). `GET /plans` no longer syncs or recalls plans, presence no longer records activity.
  - Notifications are empty; push and Discord reminders and the battle hall poller skip the universe. The crawler
    keeps archiving the reports already in its battle hall, so the archive is complete before the game deletes them.
  - Web: the shared clock stops at the end (`freezeClock`, `nowSec` everywhere game time is shown), so resources in
    the empire, countdowns and "ago" times stand still; a banner explains it, the sync entry and button are hidden,
    the universe list and the admin table show an "Ended" badge.
- Battle hall: the server reads the public battle hall of every universe with a game URL (`index.php?page=battleHall`,
  no login; farewells hidden and farewells only) every `CRAWLER_HALL_HOURS` hours (default 6, `0` = off) and adds new
  entries to the battle hall of every group of the universe, so the crawler archives their reports even when nobody
  syncs the hall in the game. The public page has no minimum size (top 100 by units) and shows UTC; its farewell
  filter values (0 hide, 1 only) are mapped to the in-game ones.

## 2026-10-31

- Loot settlement: the profit split "equally" becomes "by percent": each participant can have a share in percent
  (`Participant.sharePct`, new column in the participants table); participants without one split what the others
  leave equally, so without any it stays equal shares. Shares that don't add up to 100 % are scaled and warned about
  (`shares_not_100`). `profitPercents` in `@pr0hub/loot`; share links carry the percents (0 % included), corrections
  keep them. The standalone loot calculator (pr0game tools) has the same column, "by percent" and the warning.
- Loot settlement: a "Distribution" section shows where the loot goes as a Sankey diagram (`LootSankey.vue`, plain
  SVG): loot and debris field into the pot (and what was not recycled), the pot into costs covered, profit and the
  helpers' part, and those into what each person gets. Widths by amount (metal, crystal and deuterium added up) or by
  value in deuterium at the settlement's rates; people in the validated categorical order, named next to their bar;
  hovering a flow or node shows its metal, crystal and deuterium. The result table stays the exact view.
- Loot settlement fixes from a code review of today's changes:
  - Settlements saved before finalizing existed no longer show changes that are none (`stateChanges` matches their
    rows to the live ones first) and send no "finalized" notification (`raid_settlements.migrated`, migration `069`).
  - A battle or recycling report added by hand and synced later counts once, from the hub's data; a battle whose key
    changed while it was edited (its report synced meanwhile) stays a correction of that battle instead of becoming a
    copy that no longer follows the data (`diffOverrides`/`applyOverrides` match rows by time and amounts).
  - Transports count for a delivery from the settlement's finalizing on for three days and for one settlement only
    (settlements finalized first take them first), so trades or deliveries of another settlement between the same
    members no longer tick it off.
  - Reopening remembers the deliveries done with their amounts (`raid_settlements.done_before`); finalizing again
    keeps only those whose amounts did not change.
  - Flight deuterium from the real flight time only with one battle (with several waves the planned speed stays).
  - The member who finalizes a settlement gets no notification about it.
  - Deliveries of finalized settlements and the members' planets are worked out once per request
    (`finalizedSettlements`, used by the settlement, the list and the notifications); one `resText` in the web app.
- Loot settlement deliveries by transport report: the members' planets come from their empire pages, the galaxy
  data, their raid plan start planets and the homes of their fleet and recycler returns, so the sender's copy alone
  ticks off a delivery to a member whose planet is not in the galaxy data (found in the browser check). README lists
  the loot settlement and the new messages.
- Sync shows which loot settlements the pasted messages count for (battles, fleet returns, recycling and missiles at a
  launched or done plan's target around its time; `settlements` in the ingest summary, `settlementsFor`), with links,
  in the preview and after saving.
- New notification `settlement` (bell, push, Discord webhook): a loot settlement the member takes part in was finalized
  and they have deliveries open, with what they send and get; listed for 48 hours while deliveries are open (neither
  ticked off nor delivered by transport reports). Push setting `settlements` (default on).
- Sync reads three more messages (DE/EN, pirate language): transport reports (sender's and receiver's copy,
  `transports`), interplanetary missile impacts (`missile_impacts`) and recyclers coming home (`recycle_returns`),
  migration `070`, with preview lines and counts. The loot settlement takes them: each member's missiles fired on the
  target from a day before until the last battle, the recycler deuterium estimated from the recycling report and the
  recyclers' return (flight time, recyclers for the cargo, home planet), and the flight deuterium with the real flight
  time of the attack fleets' return flight in the overview (else the planned speed, marked as an estimate).
  Deliveries of a finalized settlement are ticked off when the transport messages show them delivered in full (both
  copies of a transport count once, several transports add up, a part shows as "delivered so far"; planets by owner in
  the galaxy data or by who synced the copy): `delivered` and `auto_done` in `GET /plans/{id}/settlement`, counted as
  done in `GET /settlements`. Pasting recycling reports in the settlement is folded away as a fallback.
- Loot settlement visibility: a "Data status" section lists what the synced data covers and who still has to sync
  what (battle report archived or only the message, each member's fleet return message or overview estimate, recycling
  reports and an emptied field they do not cover; `checks` in `GET /plans/{id}/settlement`, `settlementChecks`). A
  finalized settlement shows the viewer's open deliveries on top. The settlements list shows a stage per entry
  (waiting for data with the count, data complete, finalized, done; open ones of the last week are checked), the time
  left of the 24 hours, the viewer's open deliveries and a filter "only my deliveries" (`stage`, `missing`,
  `deadline`, `mine` in `GET /settlements`).
- `@pr0hub/loot`: `mergeDraft` removed (replaced by the corrections); the battle and recycling matching it shared lives
  in `match.ts`.
- Loot settlement follows the synced data: instead of a saved snapshot it is the draft from the hub's data with the
  corrections made by hand on top (`raid_settlements.overrides`, migration `069`), so reports synced later (battle
  reports, fleet returns, recycling) flow in without "Update/Refill from hub data" (both buttons removed). A new
  "Finalize" freezes it for the deliveries (`POST/DELETE /plans/{id}/settlement/finalize`); data synced since shows as
  a count of changes with "Reopen". Deliveries are ticked off on the finalized settlement. Values changed by hand are
  marked and go back to the hub's value with a click. Settlements saved before count as finalized; reopening turns
  them into corrections (battles and recycling rows matched by time). `GET /plans/{id}/settlement` returns `state`,
  `overrides`, `corrected`, `finalized`, `result` and `done` instead of `saved`; draft battles and recycling rows carry
  a `key`, `sources.battles` too; the settlements list shows live or finalized.
- `@pr0hub/loot`: corrections on top of the hub's draft (`overrides.ts`): `diffOverrides` stores only what differs from
  the draft (people by id, battles and recycling rows by their new `key`, rows added by hand, settings, transfers),
  `applyOverrides` puts them back on a fresh draft (a battle whose key changed is found again by its time),
  `adoptKeys` gives settlements saved before keys existed the draft's keys, `overriddenPaths` and `stateChanges` for
  the view. Groundwork for settlements that follow synced data without "Update from hub data".
- Battle hall: farewell battles ("Abschiede", a player crashing on purpose when quitting, flagged by the game) are
  recognised from the farewell filter of the synced hall page (`BattleHallRecord.memorial`): "only" flags every entry,
  "hide" clears the flag, "all" leaves it unknown. Stored in `battle_hall.memorial` (migration 068). The hub's battle
  hall hides them by default like the game, with a filter hide/all/only, a "farewell" tag and the number of hidden
  ones; `GET /api/{uni}/battle-hall` takes `memorial=all|only` and returns `memorial` per entry and `memorials`. The
  sync preview names a farewell hall. Player activity still counts them.
- Coordinate fields (tools: flight, IPM, battle simulator, moon destruction; hub: sync system, spy target) no longer
  force the numeric keyboard on mobile, which on many phones has no `:`; they open the normal keyboard.
- Removed `CODEREVIEW.md`: its findings are fixed or decided (see the entries of 2026-10-30 and 2026-10-31).
- Admin, stored fleet attacks: removing one of several waves with the same key keeps the alliance's "hidden" mark of
  the key while another wave is still in a stored fleet list; it goes with the last one.
- Battle hall and combat reports keep the participant names stored first (replaces the rename handling of 2026-10-30):
  the game shows a renamed player's new name and "-" or nothing for a deleted account, the hub keeps the original;
  only a place without a usable name takes the incoming one. Archived combat reports take ships and losses of a new
  parse with the stored names; a parse with more fleets replaces the list. Search keeps matching former and current
  names. Fix: quoted `syncedAt` description in the OpenAPI spec (the colon broke the YAML).
- Activity pattern, galaxy marks (code review finding 2, 10, 15):
  - A galaxy view is dated by the server time of its page (script of the page source, else the "Serverzeit" header of
    a copy; `GalaxyRecord.pageTime`) when it lies at most a day before and five minutes after the paste, else by the
    paste time; also in the activity backfill. Marks and the spy/battle window are then in game time like the
    reports, so a view pasted later or a clock difference between game and hub no longer keeps marks that a spy
    report explains.
  - Reading checks a mark against its sync time like writing does; the estimated mark time is only the fallback for
    rows of a late backfill (more than an hour after the mark), so `syncedAt`, the grouping per sync hour and the
    spy window no longer differ between storing and showing.
  - Members' own fleets arriving at the slot in the hour before the sync (any mission, from their stored fleet lists)
    explain a mark as well, also when the report was never synced.
  - Spy reports, battles and fleet arrivals are loaded once per activity request instead of one query per mark; the
    stored evidence is read with a time bound the index can use.
  - An offline report drops galaxy marks whose activity estimate lies within 15 minutes of it (was one hour on both
    sides, also by the sync time).
  - The curve is scaled by the peak the same evidence would reach at full weight: galaxy marks and hub presence stay
    low when they are all there is; galaxy ticks below the curve are paler and shorter.

## 2026-10-30

- Galaxy text copies cut off before the end of the system (no "planets colonized" footer) no longer delete the planets
  after the cut nor log them as destroyed; the parser reports `lastPosition` and drops the possibly incomplete last row.
- Spy history: endless scrolling pages by report time and id (`before=<report_time>:<id>` on
  `GET /api/{uni}/spy-reports`, documented) instead of an offset, so reports synced meanwhile neither repeat nor go
  missing, reports of the same second keep their order, and a live reload during loading no longer starts the list in
  the middle of the history.
- Battle hall and combat reports: a renamed participant is taken over instead of counting as a lost name; only fewer
  usable names or a name turning blank/"-" keeps the stored names. Winner and units of a battle hall entry always
  follow the newest sync.
- Enemy spying: the spy's player link uses the owner of the start planet only when its current or former name matches
  the report (the planet may have changed hands), else the name; the owner is looked up in the list query instead of
  one query per row.
- Marketplace: a rate synced on behalf of another member is attributed like the offers sync (the member who synced).
- Code review quick wins:
  - Loot settlement: "Update" with nothing new no longer marks a saved settlement as changed (save stayed enabled,
    transfers could not be ticked, live reload stopped).
  - Action menus: arrow keys in embedded form fields (claim box) move inside the field again instead of jumping to a
    menu item; scrolling or resizing (on-screen keyboard) keeps the popover open while one of its fields has focus.
  - Admin, stored fleet attacks: waves with the same route and ships are listed and removed one by one (removal takes
    an optional `arrival`); both endpoints are now documented in the OpenAPI spec.
  - Universe settings: the storage multiplier must be at least 1.
  - Battle hall search loads the names of all matching players in one query instead of one per player.
  - Cleanups: shared `likeTerm`, unused import, no side effect in the tools link `computed`, fleet event lines match
    unit letters case-sensitively again, the marketplace trade pattern uses the game date pattern as is, redundant
    upper bound in the galaxy mark query.
- Action menus on phones (planet and moon, including the galaxy browser) open as a bottom sheet so every item stays on
  screen and tappable.
- Activity pattern: galaxy marks are dropped only when a spy report or battle at that slot is at or before the galaxy
  sync time (within the previous hour); a report after the sync leaves the mark as ambiguous activity. Sync time uses
  `created_at` from the paste (late backfills fall back to the mark estimate). Activity API returns `g`, `s`, `p` and
  `syncedAt` on galaxy events.
- Activity pattern: when filtering stored galaxy marks, use the galaxy sync time to dedupe repeated pastes in the same
  hour (fixes duplicate ticks on old data).
- Activity pattern: galaxy rows are also loaded by sync time, not only estimated activity time.
- Activity pattern: galaxy activity marks count once per planet per hour; one planet weighs less in the curve, several
  planets in the same hour weigh more (up to the previous cap). An offline report drops galaxy marks in that hour.
  Manual online/offline reports are not deduplicated per hour (only galaxy marks are).
- Activity pattern: members can report offline time for a player (alongside online reports); offline is shown in the
  chart but does not raise the activity curve.

## 2026-10-29

- Tests: fix activity debris sequence (moon sync after cleared debris) and spy-reports offset assertion against
  existing group data.
- Spy history: fix “Latest reports” infinite scroll resetting after each server page (append in place for
  `useProgressive`); scroll sentinel stays active while more reports exist on the server; desktop list uses a flat
  table (page scroll, like messages).
- Spy history: “Latest reports” loads more alliance spy reports with infinite scroll (like the overview), paginated via
  `offset` on `/spy-reports`.
- Hostile espionage: spy names in the summary and history link to the hub player profile when the player is known
  (from galaxy data or name), like on the spy reports page.
- Activity: galaxy sync logs when a known planet or moon disappears at a position ("Planet destroyed" / "Moon destroyed");
  a "destroyed planet" slot without prior data is ignored.
- Admin panel: the "Fleet movements" cleanup section and its remove action are limited to hub administrators;
  alliance group admins no longer see or call it.

## 2026-10-28

- Admin panel: the fleet-movements cleanup section shows "Remove" on its button (not a missing translation) and is titled
  "Fleet movements" without the redundant "(attacks)" suffix.
- Admin panel: alliance admins can remove wrongly stored attacks from a member's saved overview fleet lists (section
  "Fleet movements"); the entry disappears from empire, raid planner and notifications in all snapshots.
- Sync: incoming attacks whose overview line omits the ship list (`Eine Flotten vom …` instead of `Eine Flotten(…)`) are
  marked hostile again on the attacked member's paste, not as a foreign fleet.
- Sync: copied overview and phalanx fleet events whose arrival clock shows days (`3T 17:13:37` before the remaining
  time) are parsed again for every mission, not only short flights with `HH:MM:SS` alone.
- Battle Hall: the moon-destruction death-star icon uses a neutral grey badge (like moon icons) instead of inheriting
  the attacker row's win/loss colour.
- Battle Hall and archived combat reports: re-syncing after deleted game accounts no longer replaces stored
  participant names (or archived fleet names) with empty or dash placeholders when the hub already had the real names.
- Battle Hall: the participant search matches former player names (all names of matching players from
  `player_aliases`), not only the substring in the stored hall entry.
- Battle Hall: locally archived moon-destruction reports show a small death-star icon after the attackers' names
  (`moon_destruction` on archived combat reports).
- Battle report archive and pasted moon-destruction reports: the parser recognises the game's moon-destruction intro
  (German and English), so the crawler no longer marks those hall entries as failed after three tries.
- Admin panel: universe settings for resource production (`resource_multiplier`), shipyard speed (`shipyard_speed`)
  and storage factor (`storage_multiplier`), alongside the existing building and research speeds.

## 2026-10-27

- Marketplace: the rate source reads "exact" / "estimated" / "by hand": a page copied in the browser arrives as HTML and
  carries the exact rate as well, only plain text gives an estimate (hints corrected). A sync with an unchanged rate
  moves the newest rate row on in time instead of adding another one to the history.
- Loot settlement: the draft from the hub takes the group's market rate as its rates (two decimals) and as the
  reference, not only as the reference; "Update from hub data" (`mergeDraft` in `@pr0hub/loot`) takes a new market rate
  as the reference and as the rates unless they were changed by hand (still the defaults or the previous market rate).
- Marketplace: the trade history of the page (the universe's last 40 accepted offers) is collected over the syncs
  (migration 066, `market_trades`; dates of a copied page in the universe's time zone, the page source's epoch seconds)
  and shown as a collapsible "Trade history" on the marketplace page with the exchange rate at the current rate;
  `GET /api/{uni}/market` returns it as `trades`. The page's hint explains the "Alliance" mark of an offer: per the game's
  template the own alliance or an accepted main, wing, alliance or trade alliance pact.
- Marketplace sync: the hub reads pr0game's marketplace page (copied page or page source) and keeps the alliance's
  market rate and the open resource offers.
  - Rate (metal and crystal per 1 deuterium): exact from the page source (`#ratioBaselines`); from a copied page it is
    estimated by least squares over the offers' rounded exchange rates (`estimateMarketRate` in `@pr0hub/core`). An
    estimate is not kept when an exact rate lies within an hour of it, and an exact rate removes the estimates around
    it.
  - Offers are recognised again by the game's offer id, a copied page by resources, amounts and end (within 90 s, one to
    one); each new offer is logged once in the activity log (kind `market_offer`).
  - New page "Marketplace" (below Build & Research): current rate with source, time and member, a history of the last
    rates, setting the rate by hand, and the open offers of the latest sync with their exchange rate at the current
    rate and countdowns.
  - The loot settlement gets a "Market rate" button next to its rates, and its draft takes the market rate as the
    reference rate (the existing 75–125 % warning); links to the battle simulator carry it as `rm`/`rk`.
  - Migration 065 (`market_rates`, `market_offers`, `market_syncs`); `GET /api/{uni}/market`, `PUT
    /api/{uni}/market/rate`, `marketRate` in `/api/{uni}/context`.
- Hub: admins can mark a universe as the default universe (universe settings in the admin panel). Opening `/hub/` then
  forwards members straight to it; the universe list stays at `/hub/?list` (menu item Universes). Without a default
  universe the list is shown as before. Stored as `universes.is_default` (migration 064), delivered as `defaultUniverse`
  in `/api/auth/me` and `isDefault` per universe; `PUT /api/admin/universes/{slug}` accepts `isDefault`.
- Hub: the "pr0game Hub" title in the sidebar and the mobile top bar links to the tools index (same tab).
  - The tools location is now configuration instead of a hardcoded domain: new server setting `TOOLS_URL` (default
    `PUBLIC_URL`, else the root of the hub's origin), delivered as `toolsUrl` in `/api/{uni}/context`. All tool links of
    the hub (flight calculator, loot, IPM, battle simulator, moon destruction) and the battle API's `toolsLink` use it;
    a universe's `flightCalculatorUrl` still overrides it.
- Moon destruction calculator: the note that the game rolls whole percent moved from the results into the info
  tooltip of the formula (the calculation is unchanged).
- Moon destruction calculator (`/moon-destruction/` in the tools): chance to destroy a moon with Death Stars and to
  lose the fleet, per wave and in total over several waves, with the formulas of the game's `MissionCaseDestruction`
  (chance rounded to 0.1 % in the report but rolled in whole percent; later waves only fly while the moon stands).
  Recommends the fewest Death Stars per wave for a wanted total chance (1 to 6 waves, with expected losses). The
  diameter is typed in or taken from a pasted moon tooltip / galaxy page.
  - The hub reads moon diameters from the galaxy view HTML (moon tooltip) and stores them per position (migration 063,
    `moon_diameter`, kept like the moon name when a sync carries none); `GET /api/{uni}/browse/{g}/{s}` and
    `GET /api/{uni}/players/{id}` return it. The action menu of a moon links to the calculator with diameter,
    coordinates and name.
- Access requests: the login page links to "Request access", where people without an account choose a username and
  password and leave a message (required). Global admins see the requests in the admin panel and assign one to a player without
  an account (claim link not used yet); that player takes over the username and password (open claim links are
  revoked) and can log in. Requests can be rejected. Public endpoint limited to 5 requests per IP and hour and 100 open
  requests; new table `access_requests` (migration 062).
  - Global admins are told about new requests: the bell lists open requests (opening the admin page), and push and
    Discord (own webhook) send them when set up; the new notification setting `accessRequests` (default on, only shown
    to global admins) switches them off per channel. The notification is sent directly when the request comes in, not
    through the alliance deliveries.
  - Alliance admins see the requests too (on the bell and in the admin panel) and can assign them, but only to players
    of their own alliances (`group_admin_only` otherwise); rejecting stays with global admins. Push and Discord still
    go to global admins only, and the alliances are not disclosed to the requester.
  - API: `POST /api/access-requests`, `GET /api/admin/access-requests`,
    `POST /api/admin/access-requests/{id}/assign`, `DELETE /api/admin/access-requests/{id}`.
- Activity pattern: the defense source is labelled just "Verteidigung"/"Defense" in the chart.
- Activity pattern: point gains are no longer spread as events into the curve (every 6-hourly stat update gave the
  same uninformative wave). They are a separate coarse layer instead: per time of day the age-weighted gain rate of the
  stat windows covering it, relative to the player's best window (nothing gained = 0, hours without a known window
  stay empty; windows with a loss or longer than 12 h are left out), drawn as a stepped area behind the curve; the
  endpoint returns the stat stands as `scores`. Players of the alliance get
  their members' syncs (the member who pasted, 15-minute buckets, weight 1; hidden by `share_syncs` off) and half
  hours with an active hub tab (weight 0.5; hidden by `show_online` off), always visible to the member and global
  admins. Active presence reports note 5-minute slots in the new table `member_online` (migration 061, kept 30 days).
- Activity pattern on the player page: when a player is online over the day, smoothed with a Gaussian kernel (30 min,
  wider for vague evidence), the last 24 hours or 7 days laid on top of each other, evidence halving its weight every
  2 days. Ticks below the curve show the single pieces per source.
  - Sources: espionage on members, battles from the battle hall and archived reports (attackers; defenders only with
    more than one defending fleet), messages the viewer may see, total point gains between two stat times (24 h at
    most), galaxy activity marks (low weight; marks at the time of a member's spy report or battle on that planet are
    left out), hostile fleets that appear or vanish before their arrival between two fleet lists of a member (6 h
    apart at most) and exact launches from a phalanx that shows the return.
  - Members report a player online now or at a picked time, and withdraw their own reports.
  - The galaxy parser keeps the activity mark (`(*)`, `(N min)`) as `activity` on the rows. New table
    `player_activity` (migration 060; rows kept 30 days, moved by player merges) for marks, fleet events and reports.
    The admin's activity backfill reads the marks of the galaxy pages still kept as raw syncs; a reparse dates a
    galaxy view to its sync instead of now.
  - API: `GET`/`POST /api/{uni}/players/{id}/activity`, `DELETE /api/{uni}/players/{id}/activity/{eventId}`.
- Fleet sharing knows the marketplace (16) and transfer (17) missions: both can be hidden in the account's sharing
  settings, the parser reads them from copied fleet lines (`Mission: Marktplatz`/`Transfer`) and push texts name them.

## 2026-10-26

- The battle simulator link of the spy history fills in the viewer as attacker: own research from the latest empire
  page and the nearest own planet as start (ships left empty). Before, the attacker had no research at all.
- Weak/strong from the own points on every page: the status badges in the galaxy, statistics, player info and
  activity log use the universe's noob protection like the overview (status history excepted). The own player and
  total points come with the universe context (`player` in `GET /api/{uni}/context`, reloaded on statistics syncs)
  instead of `me` in the overview; activity entries carry the player's total `points`. Also fixes the build of the
  user changelog (quote in the previous entry). Checked with headless Chrome.

- Noob protection computed in the hub: new optional universe settings `noobLimit`, `noobFactor` and `noobInactives`
  (game config `noob_protection_time`, `noob_protection_multi`, `noob_inactives`). With a limit set, the overview
  derives weak (N) and strong (S) from the requesting member's total points like the game's `CheckNoobProtec`
  (banned players and, without `noobInactives`, inactive ones are never protected; rebuild protection and outlaws are
  unknown to the hub) instead of the status seen by whoever synced last; the badges and the weak/strong filters use
  it. Without a limit or points the synced status stays.
  - Admin: a cleared optional universe setting is sent as `null` and removed, so it falls back to its default instead
    of being rejected.

- Overview filters: "hide weak (N)" and "hide strong (S)" drop players with the weak/strong status (as seen by the
  member who synced the galaxy or statistics last), and "hide planets" next to "hide moons" lists only moons.
  Checked with headless Chrome (desktop and mobile).

- Fleet sharing per fleet, like player messages: in the own empire view an eye on every own fleet (in flight and in
  the history) shares it with the other members or not, ahead of the account setting (also when fleet sharing is off
  or the mission or history is hidden). The later lines of the same flight (holding, return: same mission and
  planets, unambiguous only) take the same choice. Choices are matched against the fleet lists like fleet alerts
  (mission, phase, start, target, arrival) and apply everywhere fleets are shared (empire, alliance fleets, overview
  countdowns, raid planner). `PUT /api/{uni}/fleets/share`, own fleets carry `shared` in the own empire view,
  migration `059_fleet_share_choices`. Checked with headless Chrome (desktop and mobile).

- Account: new option "Show others when I sync something" (on by default). Off, the live events of the member's
  syncs go out without the member's id, so the other members' views still reload but no hint "X synced …" names
  them. Independent of online status and activity. `GET`/`POST /api/auth/share-syncs`, migration `058_share_syncs`.

- Moon badge: only the moon icon (with "Moon" as label for screen readers and as tooltip) instead of icon plus
  word, so the columns of the overview, planets, player info, alliance, empire, spy reports and raid planner get
  narrower; the loot settlement list shows the icon instead of "M". Checked with headless Chrome.

- Overview: the planet table's "Attack" and "Spy" columns show a countdown while an attack (also ACS attack and
  destroy) or spying of a member is flying to the planet/moon, like FF-Hub; the tooltip names the members and the
  arrival. Comes from the members' newest fleet lists (outbound only, their fleet sharing applies), sorted by the
  arrival; once it is due the column falls back to the latest report, as a flight without one counts as recalled.
  `GET /api/{uni}/overview` returns `next_attack` and `next_spy` per planet; the page reloads on fleet syncs.
  Checked with headless Chrome (desktop and mobile).

- Battle simulator: "Next wave" button at the result (like trashsim). It opens a new tab with the inputs that were
  simulated, the fighting fleets of both sides set to what is left of them (rounded average, rebuilt defense included)
  and the planet's resources less the average loot. Waves are numbered in the tab name ("Sim 1 · W2") and stored with
  the tabs. Checked with headless Chrome on the built tools.

- Battle simulator: shorter footer, "Calculated with Battlerust · all inputs stay in your browser", with the link to the
  Battlerust repository on the word instead of a separate link at the end.

- Battle simulator: double-click renames fleet tabs again in real browsers (a click no longer rebuilds the tab bar,
  which replaced the button between the two clicks); a single calculation tab without a close button keeps its right
  padding (flight calculator too). Checked with real mouse clicks in headless Chrome.

- CI: on `main` the tested images are published to the GitHub Container Registry (`ghcr.io/neffez/pr0game-hub`,
  `ghcr.io/neffez/pr0game-tools`, tags `latest` and the commit) before the deployment is triggered, so the deployment
  pulls them instead of building on the server (the Rust and Node builds filled its disk). Builds use Buildx with the
  GitHub Actions cache.

- Tools: the battle simulator uses up to 1680 px of width (two sides and their tables side by side). The page width
  override of the ACS loot calculator never applied (the built shared stylesheet comes after the page's own style):
  both pages now use `body .wrap`, checked in the built image (1680 / 1320 px, others 1240 px).

- Battle simulator: the planet shows its drive research too (defaults of the defender's recyclers); the rebuilt column
  is last in the defender's loss table and the fleet tag sits under the unit's name, so half-width tables fit; space
  between the balances and the debris, moon and rounds tiles; the moon chance in the language's decimals; the
  fleets of a result are labelled in the current language. Checked in the built tools image with headless Chrome.

- Battle simulator: fleets holding at the planet have a start, speed and drive research with fuel efficiency like the
  attackers, so a defense can be simulated with incoming fleets: their flight time is listed and their deuterium is a
  row of the defender's balance. Research and ships of both sides stay on the same rows (the planet keeps empty rows
  of the same height). The hub's links carry start and speed of hold fleets; the API lists their flights
  (`flights[].side`).

- Battle simulator: a link to the IPM calculator in the planet's defense row (target, defense and armour, start,
  weapons and impulse of the first attacking fleet); the running state shows only after 200 ms and the progress bar
  is a line under the row, so a quick simulation no longer makes the result flicker; the attackers' loss table has
  no rebuilt column.

- Battle simulator:
  - recyclers per side: a button in each side's title opens a dialog for recyclers and optimised recyclers, start,
    speed and drives, with flight time, deuterium and cargo space against the average debris field; their deuterium
    is a row of the side's balance (stored per tab);
  - the planet's target and resources share the first row, so the combat research of both sides is on one line
    (holding fleets keep an empty row of the same height);
  - the most likely number of rounds with its share, the average and the range (`roundShares` in `@pr0hub/battle`
    and the API).

- Battle simulator: fleets carry names. The link format has `a0n`/`d0n`; the hub passes the members of a raid plan,
  guest players and the target player (plan or spy history), a pasted spy report names the planet, a double click on
  a fleet tab renames it. Tabs, loss tables and the round report show the names; the simulation tab is named after
  the target player. The API takes optional `name`s and names the planet after the spied player (`spyReport.player`).

- Battle simulator: loss risk per unit (share of the battles in which at least one unit of the type is lost for good)
  and averages with decimals (e.g. 1.8 of 2 small cargos left), so small battles show their risk; `lossChance` per
  fleet in `@pr0hub/battle` and the API (OpenAPI).

- Battle simulator UX: Enter in a field starts the simulation; the win chances stand right of the Simulate button;
  space below the debris switch; the side menus have "Remove all fleets" and "Reset" (clears the units, keeps the
  fleets with research, start and speed), the "Clear units" link is gone; the universe dialog leaves out the
  expedition hold factor (fleet speed and deuterium factor stay: flight time and fuel); shorter label for the
  defense debris share.
  - Defaults: 40 % of the fleet into the debris field (simulator, API and hub universe setting), the simulator starts
    with one galaxy as a ring and 400 linear systems (the flight calculator keeps its defaults).

- Battle simulator: attackers and defenders face each other at the same height: pasting a spy report moved into a
  "⋯" menu in the defenders' title row (opens a dialog, closes when the report is taken over), both sides' menus can
  remove all fleets and reset the side (with confirmation); every fleet tab has an × to remove it after a
  confirmation (not the planet, not the last attacker); the defenders list the solar satellite after the ships.

- Battle simulator: balance of both sides like common simulators: win chances of attacker, draw and defender,
  then per side lost units (rebuilt defense not counted), loot, the attackers' fuel and the debris field with the net
  result in metal, crystal, deuterium and DSU; a switch decides who gets the debris (default: the side that wins most
  often, a draw leaves it to the defender, kept per tab). Market rates for the DSU are universe settings (`rm`/`rk`,
  default 2.8 and 0.8 like the loot calculator). `@pr0hub/battle` sums `lostResources` per side (also in the API).

- Battle simulator: attackers and defenders side by side with the result below across both columns; tabs for
  independent simulations like the flight calculator (copy, rename, close with undo, stored locally, a link opens in a
  new tab, the tab shows the attacker's win chance); the number of simulations is a number input (1-1000). The tab
  styles moved to `shared/tools.css`.

- API: battle simulator for scripts and AI agents, `POST /api/{uni}/battle/simulate` (`simulateBattle` in the
  OpenAPI spec with request and response schemas): attackers and defenders in game ids, or the group's newest spy
  report of a target as the planet; returns win chances, losses with range, rebuilt defense, debris, loot, moon
  chance, flight times, optionally the engine's rounds, and a link to the battle simulator page. The hub's universe
  settings apply (debris percentages, shield domes) unless overridden.
  - Runs in a worker thread (`battle-worker.mjs`) with limits: 5,000,000 pieces per battle, 50,000,000 pieces × runs,
    100 runs, 20 per minute and user, 2 at a time, 20 seconds.
  - Allowed with read-only API tokens, as it writes nothing (route config `allowToken`); every other write still
    refuses tokens.

- Battle simulation: shield domes as ship shields are a universe option now (off by default, not every universe has
  them): `bigShields` in the hub's universe settings (admin checkbox, OpenAPI), "Shield domes first" in the battle
  simulator's universe settings (`bs` in its link), `EngineOptions.bigShields` / `SimSettings.bigShields` in
  `@pr0hub/battle`.

- Hub links to the new battle simulator (pr0game-tools) with the same values as the other simulators:
  - the raid planner's plan menu lists it first (attack and hold plans: target's spy report or hold planet, all
    plan and guest fleets with research, start and speed); the in-game simulator and TrashSim follow, and the battle
    simulator works without a game URL of the universe;
  - the spy history's two simulator links become one "Simulate" menu with all three simulators;
  - new universe settings `fleetDebrisPercent` (default 30) and `defenseDebrisPercent` (default 0), 0-100, set by
    an admin and passed on in the link (documented in the OpenAPI spec); the in-game simulator's menu entry is now
    called "In-game simulator".

- Tools: new battle simulator (`/battle-simulator/`) on the game's battle engine (`@pr0hub/battle`, runs in a Web
  Worker): several attacking (ACS) and holding fleets with research, start and speed; a pasted spy report fills in
  the planet; win chance, losses per unit with range, rebuilt defense, debris and recyclers, loot, moon chance,
  flight time and fuel, and the rounds of a typical battle with the units disabled by stun. Share link with all
  inputs (the format the hub will use), universe settings in the header with a new "Battle" group (fleet and defense
  share of the debris field, moon factor, highest moon chance).
  - The universe settings dialog of the flight calculator moved to `shared/uni.js` (fields, hash keys, texts, styles)
    so both tools share it and its stored values; the flight calculator is unchanged for users.
  - Tools index: tile for the battle simulator.

- Battle simulation package `@pr0hub/battle` on the game's own battle engine Battlerust (Rust, with stun and ship
  shields), built to WebAssembly from a pinned commit in a Docker stage (`pnpm build:battle`, also in CI and the image):
  - engine input and evaluation ported from the game (`createRustJson`, `parseRustJson`: research factors and
    rounding, defense rebuild, debris with fleet and defense percent), loot like `calculateSteal`, moon chance,
    summary over many runs, and a link format shared by the hub and the upcoming simulator page;
  - combat values from `install.sql` (`gen:costs` now writes them too) plus the values of the running game for
    Heavy Cruiser, Assault Transporter, Optimised Recycler, Behemoth and Void Titan (attack, shield, rapidfire both
    ways), the ion cannon's stun and the shield domes as ship shields.

- Docs: the raid planner feature request plan (`FEATURE_REQUEST_RETIME.md`) is removed from the repository, since the
  feature is implemented; the flight library's retime comments no longer refer to it.

- Tools: search engine and link preview metadata in every page head, without changing the pages: descriptions
  name the tools in English and German (Flugzeitrechner, AKS-Beuterechner, IRak-Rechner), Open Graph title,
  description and locales; the index title lists the tools. Domain-specific tags (canonical, `og:url`, preview image)
  and `robots.txt`/`sitemap.xml` belong to the deployment.

- README: new section on the standalone pr0game tools shipped with the deployment (flight, ACS loot and IPM
  calculator), which work without the hub, login or server.

- Tools: labels with an info button look like the other field labels and wrap instead of pushing the button into the
  next column (IPM calculator universe settings and flight calculator settings on phones). The headers show the
  title only, without subtitle; the IPM calculator texts drop "exactly like the game".

## 2026-10-25

- IPM calculator links start from the nearest own planet with a missile silo of level 4 or more (else the nearest)
  and fill in its silo level and interplanetary missiles: the context's `own.planets` carry `silo` and `ipm` from the
  newest empire page (documented in the OpenAPI spec). A real missile impact report (10 missiles, weapons 15,
  120 ion cannons at armour 11, all destroyed) is a test of the missile math.
- Hub links to the IPM calculator: in the spy history next to the simulators (defense, interceptors and armour of the
  newest report; for a moon the interceptors of the planet's newest report, loaded for that), in the planet action
  menu (target and own research only) and in the raid planner's plan menu (the plan's spy values). The start is the
  nearest own planet in the target's galaxy; own impulse drive and weapons come from the empire page
  (`ipmCalcLink`, `ipmStart` in `format.ts`).
  - New universe setting `missileRangeFactor` (game config `missile_range_factor`, default 1), editable under
    Admin → universe and passed on to the calculator; the server validates it like the other factors.
- New static tool: the interplanetary missile calculator at `/ipm-calculator/` (`apps/tools/ipm-calculator/`, glue
  in `src/missile.ts`). It shows the destroyed and remaining defense per type (interceptors, primary target, weapons
  and armour exactly as in the game), the missiles needed to clear everything or the primary target, range, flight
  time, silo capacity and the cost of the missiles against the value destroyed. A pasted spy report fills target,
  defense, interceptors and armour (on a moon the planet's interceptors count, so they are left as entered). Share
  links use short keys like the flight calculator's (`sg/ss/sp`, `tg/ts/tp`, `i`, `w`, `a`, `n`, `pt`, `ic`,
  `d401…`); a link with a target replaces all target values. The tools index has a card for it.
- The static tools share one page shell: `apps/tools/shared/tools.css` (tokens, header, cards, fields, buttons, tables,
  results, toast, tooltips) and `shared/shell.js` (DOM helpers, storage, German/English texts with `data-t*`
  attributes, toast with undo, copying with a fallback, the share link, tooltips). All three pages have the same
  header with an EN/DE switch and a "Share link" button (icon and text, icon only on phones); the language is shared
  across the tools (`pr0tools.lang`, taken over from the loot calculator's earlier key) and English until one is
  chosen (no longer the browser language).
  - The flight calculator is now available in German (texts in `flight-calculator/i18n.js`, German ship names from
    the game data, German number format); English texts and share links are unchanged.
  - The tools index has the language switch and German texts too.
- Interplanetary missile math in `@pr0hub/flight` (`missile.ts`), ported from the game: range and flight time
  (`inMissileRange`, `getMIPDuration`, circular and sphere systems), the attack of `calculateMIPAttack` (interceptors,
  primary target first, damage carried on target by target, the target's own missiles hit too), the fewest missiles
  for clearing everything or the primary target, silo space and the value of destroyed defense. `@pr0hub/core/spy`
  parses pasted spy reports without cheerio for the static tools.
- The source link on the What's new page is a plain "Source Code" link without the license sentence.
- The source links in the tools footers no longer name the license.
- The tools index subtitle reads "Tools for pr0game" and links "pr0game" to pr0game.com.
- The tools index page and the standalone tools (flight calculator, ACS loot calculator, IPM calculator) link to the
  source code in their footer (texts German and English).
- README points to commercial licenses (dual licensing next to the AGPL); CONTRIBUTING states that contributions may also
  be offered under a commercial license.
- The What's new page links to the source code on GitHub (AGPL-3.0 section 13 for users of a network service).
- License changed from MIT to AGPL-3.0-only: forks and modified versions run as a network service must publish their
  source under the same license. `LICENSE`, `package.json`, README and CONTRIBUTING updated; copies obtained earlier
  stay under MIT.
- Dependabot checks npm packages (one grouped pull request for minor and patch updates, majors separately), the Docker
  base images and the GitHub Actions weekly. Majors that are left out on purpose (TypeScript 7, `better-sqlite3` 13,
  `domhandler` 6, `@types/node` and the Node image) are ignored.
- Dependencies to their current majors: Vite 8 (Rolldown), Vitest 5, `@vitejs/plugin-vue` 6, Vue Router 5, vue-tsc 3,
  TypeScript 6, happy-dom 21, Chart.js 4.6, `@types/better-sqlite3` 9; base images Debian trixie (bookworm is
  oldstable) and nginx 1.30 for the tools; CI actions on their Node 24 majors (`actions/checkout` 7,
  `actions/setup-node` 7, `pnpm/action-setup` 6). `pnpm audit` is clean, dev dependencies included. Left out on purpose:
  TypeScript 7 (the native compiler has no JS API, which vue-tsc needs), `better-sqlite3` 13 (no prebuilt binaries),
  `domhandler` 6 (cheerio uses 5, their node types must match) and `@types/node` 26 (types follow the Node runtime).
- Node.js 24 (LTS) instead of 22, which only gets security fixes until April 2027: Docker images, CI, `engines`
  and `@types/node`. `better-sqlite3` 11 → 12.11, version 11 has no prebuilt binary for Node 24 and the slim image
  cannot compile one. The event loop histogram in `monitor.ts` takes its type from `monitorEventLoopDelay` (renamed
  in the Node 24 types).
- CI builds both Docker images and starts the hub image (health, login, web app) before a deployment is triggered,
  so an image that does not build or start no longer reaches the server.
- Security hardening:
  - Only global admins can create password recovery links (invites for members who already have an account); alliance
    admins could otherwise set any member's password, the hub owner's included. The member list no longer shows
    alliance admins open recovery links, and migration `057` withdraws open ones that alliance admins created.
  - Accepting a recovery link ends the account's other sessions and revokes its API tokens.
  - `trustProxy` defaults to one proxy hop (new env `TRUST_PROXY`) instead of `true`, so a forged `X-Forwarded-For`
    no longer picks the IP the login limit counts.
  - Writes (non-GET) carrying an `Origin` of another origin are refused with 403 `cross_origin` (the session cookie
    is also sent from sibling subdomains).
  - `@fastify/static` 8 → 10 (`setHeaders` gets the reply) and `fflate` 0.8.3: `pnpm audit --prod` is clean; new
    test for static serving.
- Parser: pages are loaded with htmlparser2 instead of cheerio's default parse5. The DOM needs less than half the
  memory and loads twice as fast; an 8 MB paste peaks at ~325 MB instead of ~455 MB and takes 3.5 s instead of 6.3 s.
  The output of all fixtures is identical.
- Performance review (memory, disk growth, response times) with fixes and an admin system monitor:
  - The newest score of a player per category no longer aggregates the player's whole statistics history: migration
    055 copies category and stat time onto `player_scores` (index `player_scores_history`, a trigger fills rows
    inserted without them). With 90 days of full statistics for 1,500 players `/stats` went from ~5 s to ~0.3 s and
    `/overview` from ~4 s to ~0.9 s; both no longer grow with the history (`latestScores`, overview, score events).
  - `journal_size_limit` (64 MB): a big transaction (universe.json, migrations) no longer leaves a WAL file of its
    size behind for good.
  - universe.json upload limit 64 → 16 MB: parsing takes about three times the file on top of the ~145 MB the hub
    uses idle, so a large upload could get the 256 MB container OOM-killed (a full universe.json is ~4 MB).
  - Presence keeps at most 20 tabs per member (tab ids come from the client and could pile up in memory).
  - Hourly housekeeping (`monitor.ts`): pasted pages past their retention for every group (also groups that stopped
    syncing), expired sessions, `PRAGMA optimize`; and an hourly sample into `system_samples` (migration 056, 90 days).
  - Admin → System (global admins, `GET /api/admin/system`): database size, free pages, WAL, growth per day,
    size and rows per table, free disk, memory (RSS, heap, container limit), event loop delay, users online and
    active, syncs per day and per alliance, response times per route (p50/p95/max, 5xx) and slow requests, history
    chart of database size and memory. "Compact database" runs `VACUUM` (`POST /api/admin/system/vacuum`).
- Tests no longer depend on the date: the lists of the API tests (raids, activity) ask for an explicit time range
  instead of the default last 8 days, the settlement test dates its battle report relative to today (plans are listed
  for a week), and the time format test builds its time in the local zone. Checked with the clock moved from
  three days to ten years ahead and with other time zones.
- Tests: the hostile fleet notification test only looks at attacks; the fixtures' fixed timestamps let a storage
  become full during the day, which added a second notification and made the test fail from 19:37 UTC on.
- Flight calculator: fixed horizontal scrolling on mobile; the invisible checkbox of the "live (now)" switch was
  as wide as the viewport and stuck out of the page.
- Galaxy browser: the page menu next to the title downloads the universe.json (`downloadUniverseJson` in `api.ts`,
  shared with the sync page; new `download` icon).
- Expeditions: the member filter sits at the distribution it applies to (and the recent expeditions below, which
  name the member), not above the alliance yields it never filtered; it starts with the viewer's own expeditions.
- Consistency pass: messages use the filter bar (sender, recipient and conversation partner as chips) and the shared
  sort bar; empire and deck use the member select (the deck's in the page header); the alliance pages fold the
  per-member sync ages into a section; the deck correction is a collapsible section and creating a settlement from a
  report opens in a sheet; fleet and building alert buttons share one style (`.alert-btn`); the sync page puts Save
  before Clear; the battle hall pager buttons have labels; inline margins became `.mt-0`/`.m-0` and inline tab
  switches `.seg`.
- Statistics page: the green/red page markers compare each category with the newest update over all categories (15
  minutes tolerance, like the overview), so older categories and pages turn red after a newer update.
- Long pages shorter: loot settlement settings, report paste, recycling and comments are collapsible sections; raid
  reports, recycling, expeditions and the hostile spying history show the newest 20 with "show all" (`useLimit`,
  `ShowMore`); the galaxy freshness map is collapsible and fits the phone width (cells share the row).
- Every page title uses the shared `PageHeader` (title, hints, actions on the right), so headings look and wrap the
  same everywhere.
- Feedback and loading: own actions in the raid planner confirm with a short toast (plan created, saved, status,
  fleet removed, member invited, attack hidden; claimed targets and phalanx results as warnings) through a shared
  `toast()` shown with the live hints, replacing the inline info lines. Pages show a shimmering placeholder while
  loading (universe context, overview, statistics, raid planner list and plan page) instead of staying empty.
- Admin panel in collapsible, remembered sections (universes, alliances and members open; Discord, crawler, backfill,
  merge and ingest log folded); remove and undo buttons styled as danger, the renewal button uses the icon set.
  Statistics pick the category from a select on mobile (with the synced pages of the chosen one). Build & research:
  the buildings/research switch sits next to the title, the filters are a segmented control (a select on mobile).
  Spy history: the form fields have labels.
- Removing a member from their last alliance ends their sessions and deletes their API tokens (global admins are
  unaffected), so they no longer reach account settings or tokens.
- New account setting "Activity": when off, other members no longer see which page (system, player) the user is on;
  the online status is unchanged. Global admins still see it. Stored in `users.share_activity` (migration 054).
- Desktop tables on a phone (overview's desktop layout): buttons in the rows stay compact, so rows are as low as on
  desktop.
- Fleet movements (empire, alliance, history): the ships column wraps between ship types instead of running wide.
- Fleet movements on mobile: mission, phase and owner of a fleet card are spaced again ("Angreifen feindlich: …"
  ran together).
- Retime: the speed list is collapsible and folds as soon as a speed is picked (also the default once one is saved);
  its header then shows the chosen speed and when the enemy is back home, opening it again picks another one.
- Raid plan page, clearer structure: retime and hold panels start with a summary of the attack (impact, route,
  ships); retimes show the speeds as a selectable list (two lines per speed on mobile, no sideways scrolling), the
  narrowing inputs (drives, departure and recall windows) folded into one section that opens when a seen recall is
  taken over, and the result (target time, buffer, save) at the end; holds show the landing time prominently, the
  ships on the planet in a collapsible section. Fleets are cards on mobile with the launch time first; section
  actions (add fleet, invite) move below the title when the row is too narrow.
- Mobile and consistency pass over the other pages: no more sideways scrolling in the loot settlement (tables as
  cards, the result as one block per person), the settlements list, the API token list, retime candidates and battle
  reports (one row per ship on mobile). Collapsible, remembered sections for the player's research, comments and status
  log, the empire's fleets and fleet history, the alliance fleet history and the activity days (newest open). "More" in
  the mobile tab bar counts attacks and raid plans waiting in the menu; the player dialog keeps its close button
  reachable on phones; raids and expeditions share the member filter; deleting a comment and revoking an API token ask
  first; login fields have labels; the start page lists universes as large links.
- Overview filters: a toolbar with planets/players switch, player search and a filter button; the filters are grouped
  (player, points, growth, planets) in a panel on desktop and a bottom sheet on mobile, active ones show as removable
  chips with a reset. "Hide inactive" and "only inactive" became one three-way choice (stored filters are migrated).
  The mobile/desktop layout switch moved into the page menu, the mobile sort into the shared sort bar.
- Raid planner split into a plan list and a page per plan (`/:uni/raid-planner/:id`; `?plan=<id>` links from the
  bell, push and Discord lead there). The list starts with the viewer's own launches, then hostile attacks (retime as
  the main action, hold and hide in a menu, hidden ones folded), own attacks without a plan, the current plans as
  compact rows (target, time, fleets, own launch, late or delayed) and the past plans folded away. A plan's page shows
  target and time, one "next step" for the viewer (enter coordinates, add or complete the own fleet, launch with
  countdown and flight calculator, start or finish the plan, settle), the retime/hold panel and a slimmer fleet table
  with a menu per fleet; editing the plan, simulations, status changes and deleting sit in the plan's menu. New plans,
  fleets, phalanx results, simulations and plan edits open in sheets; inviting picks a member from a menu instead of
  acting on a select's change. Shared logic moved to `raidPlanner.ts`, the fleet form to `PlanFleetSheet.vue`.
- UI building blocks and icons: all emoji and Unicode pictographs in the web app (bells, moons, swords, arrows,
  warnings, close buttons …) are replaced by SVG line icons from one icon set (`Icon.vue`, formerly `NavIcon.vue`,
  with `size` and an accessible `label`). New shared components: `Section` (collapsible section that remembers its
  state per device), `Sheet` (dialog on desktop, bottom sheet on mobile), `ActionMenu` (overflow menu with keyboard
  support), `FilterBar`, `SortBar`, `SortMark`, `MemberSelect` and `BackLink`. Global styles for danger buttons,
  icon buttons, segmented controls, chips, form fields, focus rings and a more compact mobile layout; `useSort`
  returns `direction()` instead of the text `indicator()`. The galaxy page's phalanx list and the activity log use
  them already; mobile sort bars in the alliance, admin and messages pages too.
- Battle simulations give recognised member fleets their weapons, shields and armour where the hub knows none of the
  member's research (no empire page or spy report showing it): kept in the plan's simulation per member (research is
  the player's, so one recognised fleet covers all of theirs) and returned per fleet as `sim_research`, used by the simulator links; known research still wins.
- Battle simulations: research levels were read as percent / 10 (250 % as 25); the game shows 100 % plus 10 % per
  level, so 250 % is level 15. Simulations taken over so far are dropped (migration 053) and need pasting again.
  A simulation (every fleet only numbered, "Angreifer Nr.1") is no longer stored as a battle: the sync skips it with the
  warning `simulation_use_raid_planner`, the settlement from a report refuses it (`report_simulation`), so its time
  and placeholder coordinates never end up as a battle; the target's simulator tooltip shows no time for it.
- Recalled attacks reach the raid planner from the overview sync: a plan fleet the member's newest overview shows
  flying back from the target before it would have landed (after an older overview showed it on the way there) is
  withdrawn and marked "recalled per overview"; when no fleet is left, the plan is cancelled and its claim released.
  Done on reading the plans like the ACS sync (`recallOwnPlans`), once per fleet (`attack_plan_fleets.recalled_at`,
  migration 052), so a fleet set back by hand stays; fleets the member does not share are left alone.
- Raid plans can be updated from a shared battle simulation ("Update from simulator" on attack plans,
  `POST /plans/{id}/sim`, removed with `DELETE`). Simulations carry dummy coordinates, so none are used:
  - The first defender becomes the target's ships, defense and combat research for the simulator links; resources and
    buildings stay from the spy report, and a spy report newer than the simulation counts again (`spy.source`).
  - Attacker fleets only change the plan when recognised: by member or guest name, else by the simulator slot (the
    plan's order) with the same ship types, else as the only fleet with those ship types. Member fleets take the ships,
    guests their combat research (and ships, unless the plan follows a running attack).
  - Stored in `attack_plans.sim` (migration 051); `getPlans` returns `sim` (time, by whom).
  - The battle report parser reads the per-fleet weapons/shields/armour percentages as research levels
    (`CombatFleet.research`).
- Raid plans made from a running own attack follow it: fleets that join the ACS afterwards are added to the plan as
  launched fleets (fleets already in the plan, also edited or withdrawn ones, stay untouched), the guests are renewed and
  the target time and claim move with a changed arrival. Plans remember the attack key (`attack_plans.attack_key`,
  migration 050); `getPlans` does the sync on read, `ownAttacks` is split into a collecting part shared with it.
- Loot settlements can be commented by all members: a discussion thread below the settlement (same as on players and
  planets), with live toast, bell entry and push/Discord notification for members who wrote in the thread. Comments
  have a third target `plan` (migration 049 rebuilds `comments`); the API takes `?plan=` and counts per plan.
- Presence shows the tab a member really uses: each tab reports with an id (`tab`) and whether its window has the
  focus, the server keeps the tabs of a member apart and shows an active one first (visible, user not idle), the
  focused before one only visible, then the latest report. Before, the last report of any tab or device won, so a
  raid planner left open in a background tab or second window could stay shown while the member worked elsewhere.
  - Idle detection: without input for 5 minutes a tab counts as away (yellow dot); push and Discord no longer treat
    an idle member as watching the hub.
  - Tabs say when they close (`closed: true`, sent with `keepalive`), report every 5 minutes and are forgotten after
    15 minutes without a report; all tabs report again after a reconnect, also those in the background.
  - `POST /api/{uni}/presence` is now in the OpenAPI spec (`reportPresence`), with the response of `getPresence`.

- ACS loot settlement covers deuterium costs (flights, recyclers, deuterium of lost ships, refunded helper
  deuterium) from the captured deuterium first, like the alliance's spreadsheet with deuterium compensation; only what
  it lacks (e.g. debris only) is paid back in metal and crystal at market rates by the metal share, and only the
  deuterium left over is profit. Before, all deuterium costs were converted to metal and crystal and all captured
  deuterium was profit. Values per person stay the same, the mix of resources changes; with enough captured deuterium
  the result equals the spreadsheet's. Hints in hub and calculator updated.

- ACS loot settlement fixes from a review of the settlement logic:
  - A settlement whose participants have no costs while the helpers (with the recycler deuterium refund) claim more
    than the pot no longer turns into NaN: the coverage is 1 without costs (it was 0/0 when floating point left a
    hair below 0), so helpers no longer got more metal than was collected.
  - The standalone loot calculator shows the right computed loot shares as placeholders when some fleets have their
    loot entered: the rest of the battle's loot is split, no longer the whole loot again (the settlement itself was
    already right).
  - Battle and recycling reports pasted into a hub settlement read their game time in the universe's time zone, like
    synced reports, no longer in the browser's: outside that time zone the deadline was off and "Update" took the
    same battle or recycling report in a second time. `@pr0hub/core/combat` exports `localToEpoch` for this.

- Times in the hour repeated when summer time ends (02:00–03:00 twice) are no longer an hour ahead: a page time of
  that hour counts as the instant already past (it was always taken as the later one, so a spy fleet copied at 02:53
  summer time showed an hour of flight left), and arrival clocks of that hour land on the instant nearest the
  estimate, also when estimate and clock lie on different sides of the switch.

- Fleet arrivals copied with their clock are right around a daylight saving switch: the shown clock is converted with
  the UTC offset of its own time, no longer that of the estimate (an hour off when the switch lay between them). The
  server test checks the Berlin clock instead of a fixed summer-time offset.

## 2026-10-24

- A battle report pasted as text (local id `text-…`) is moved to its game id when the same battle is archived later
  from its link or the battle hall (same time and losses), instead of being kept twice; target and loot of the text
  stay. Settlements are unaffected, they hold no report ids.

- Battle report page: shows the loot and the attacked coordinates; wide fleet tables scroll inside their card instead
  of widening the page on mobile. Archiving a report again fills in what the stored one lacked (target hidden on the
  public page, loot of reports archived before it was read) instead of being ignored, and a report pasted as text
  joins the same battle archived from its link (same time and losses) instead of a second local copy.

- Loot calculator share links are about a quarter as long: the settlement is packed as positional arrays (people by
  index, ships as id/amount pairs) and deflated (`fflate`) before base64url, marked with `z` (`#s=z…`); older links
  (`#s=eyJ…`) still open, in the calculator and when imported into the hub.

- Loot settlement fixes:
  - Deuterium costs (flights, recyclers, deuterium of lost ships, refunded helper deuterium) are paid back in metal
    and crystal at market rates (the setting's share in metal, the rest in crystal); the captured deuterium is profit
    and shared by the shares. Before, the deuterium costs took the captured deuterium first.
  - The loot each fleet brought home comes from the members' fleet return messages ("Flottenrückkehr", synced with
    the messages; new record `fleetReturn`, table `fleet_returns`, migration 048) instead of the overview's flights
    home, which counted later raids on the same target too: per participant the first returns after the battle, one
    per fleet in the battle report, to planets they started from. Without messages the overview's flights home still
    count, now strictly: per fleet in the report the first flight home after the battle with the ships it has left,
    the same flight in several fleet lists once; without either, the shares by cargo space (`sources.returnSource`
    tells which). When they carry more than the battle's loot (cargo from the way out), the shares by cargo space
    count for everyone.

- Loot settlement: "Update from hub data" next to "Refill from hub data" takes what is new in the hub (recycling
  reports, battles, participants and helpers synced since) into the edited or saved settlement and keeps everything
  entered or changed (`mergeDraft` in `@pr0hub/loot`): known battles gain the fleets of new participants and their
  debris field, participants without flight deuterium get the draft's, older recycling rows get their time and field.
  A recycling row removed by hand comes back when the hub still has its report.

- Loot settlement, debris field: the hub's settlement and the loot calculator show the debris field after the last
  battle, how much of it was recycled (with the share), what is left by the latest recycling report and, when that
  report emptied the field, how much others recycled (`debrisSummary` in `@pr0hub/loot`). Battles keep their debris
  field (`Battle.debris`, from the battle report or message), recycling rows the field they collected from and their
  time (`Recycling.field`, `Recycling.time`, from synced or pasted recycling reports; pasted ones take the date of
  their message header).
  - The recycling table no longer overflows on phones: in the hub metal and crystal share a cell and the time sits
    under the name (times stay with their row when one is removed), in the loot calculator each row becomes a small
    card.

- Settlements from a battle report: "Create from battle report" in the raid planner's settlements tab
  (`POST /settlements/from-report`) archives the pasted report like a sync and makes a done plan for it, or opens the
  plan at the same target around that time. Members who attacked get launched fleets from their start planets with
  the ships before the battle (speed 100 %, so the draft computes their deuterium from their drive research),
  non-members join as guests (`guests[].name` when their player is not in the galaxy data). When members defended it
  becomes a hold (first defender as the attacked member, attackers as the enemy); attack or hold can also be chosen.
  - Battle report fleets carry their start planet or moon (`CombatFleet.from`).
  - The hub's settlement takes pasted recycling reports (several at once) for a chosen person; members outside the
    plan join as helpers. Recycling rows can be removed.

- Loot calculator (pr0game tools): recycling reports can be pasted, one or several at once; each adds a recycling row
  with its metal and crystal for the chosen person. The recycling report parser moved into its own module without
  cheerio (`parseRecycleReportsText`, exported from `@pr0hub/core/combat`).

- Raid planner: hostile attacks can be hidden by hand for the whole group (`POST /hostile-attacks/hide` and
  `/unhide`, table `hidden_attacks`, migration 047) and come back from a collapsible "Hidden attacks" section at the
  end of the planning tab. A hide lasts until the attack's latest possible return; a later attack of the same fleet on the
  same route is listed again. `GET /hostile-attacks` gives `hidden` (who, when).

- Loot settlement for holds: a hold (ACS defence) is settled like an ACS. The draft takes the hold fleets and the
  attacked member as participants, the battle report's defenders (ships only, defence left out) and no loot, so the
  debris covers their losses; the attacked member may save it. `battleFromReport` takes the side (`attacker` or
  `defender`), the loot calculator asks for it when a report is pasted.
- Raid planner tabs "Planning" and "Settlements": the second lists the launched and done attacks and holds of the
  last 7/30/90 days and those with a saved settlement, with members, whether a battle is known and how many
  deliveries are done (`GET /settlements`), plus a link to the public loot calculator for an ACS without a plan.
  The settlement link is shown on launched and done holds too.

- Notifications for full storages: a new kind `storage` (bell, push, Discord) when metal, crystal or deuterium storage
  on one of the member's planets is full by the newest synced pages (production up to the capacity, landing fleets
  included; moons have no production and are left out). Listed a day from when it got full; `storage_full`
  (migration 046) keeps since when, so newer syncs of a still full storage do not notify again, and a storage that is
  no longer full notifies again the next time it runs full. New setting `storage` in push and Discord settings
  (default on); `GET /notifications` gives `resource` and `planet`.
  - The push and Discord ticks also look at the groups of members with push or a webhook, planned for the next time
    a storage gets full (`AlertSchedule`); a group with nothing to wait for is only looked at again after a data
    event.

- Loot settlement: refunding the recycling helpers' recycler deuterium on top of their share is an option again
  (`Settings.helperDeut`, default off; `Helper.recDeut` back), as the rule is not settled. Tool and hub show the
  deuterium column of the helpers only when it is on.

- Loot settlement, recycling helpers: they keep at most 20 % of what they recycled (default 20 %, less allowed;
  `MAX_HELPER_KEEP`) and their recycler deuterium is no longer refunded on top (`Helper.recDeut` removed), as the
  game's moderators confirmed.

- Battle reports copied as text are archived when syncing: a report without its id takes the id of the group's
  battle message at the same target and time (same loot), else a local id `text-<epoch>-<g>-<s>-<p>`; archived
  reports keep the attacked planet or moon (`combat_reports.g/s/p/planet_type`, migration 045, also in
  `GET /combat-reports/:id`). "Open in game" is only shown for real report ids.
  - Loot settlement: the draft joins archived reports by id or by target and time and also takes reports without a
    battle message, so a pasted report alone gives a battle with fleets and losses. The settlement page has a
    "Paste battle report" box (new battle or replace one; attackers without a hub account join as guests).

- Battle reports copied as text: the parser recognises them in pasted text (not only in HTML), reads the attacked
  planet or moon from the first defender (`CombatReportRecord.target`, null on public pages) and is tested against a
  real German ACS report (`combat-report-de.txt`: three rounds, two fleets per player, the new damage analysis).
  - `battleFromReport` and `localEpoch` moved into `@pr0hub/loot` for the loot calculator and the hub.
  - Loot calculator: report times are read as the player's local time (the game shows that when logged in), so the
    24 h deadline is no longer off by one or two hours.

- Raid planner, loot settlement page (`/:uni/raid-planner/:id/loot`, link "Settle loot" on launched and done attack
  plans): shows the draft from the hub's data or the saved settlement with the source of each value (battle report,
  plan fleet, returning fleet, recycling report), lets participants, the creator and admins change the settings,
  costs, loot and helper shares, save it, refill it from the hub's data or take over a share link of the loot
  calculator; result and deliveries are computed live with `@pr0hub/loot`, senders and receivers tick off their
  deliveries. "Open in the loot calculator" passes the settlement to the public tool (`lootCalcLink`, next to the
  universe's flight calculator URL).
  - `GET /plans/:id/settlement` also returns the plan's target and time (`plan`) and whether the caller may save
    (`can_edit`).

- Raid planner, loot settlement API: `GET /plans/:id/settlement` returns the saved settlement of an attack plan and
  a draft prefilled from the hub's data (participants from the plan's fleets and guest fleets, battles at the target
  around the plan's time with fleets and losses from the archived battle report, loot of returning fleets in the
  overviews, recycling reports at the target within 24 hours with members outside the plan as helpers, deuterium of
  the attack flights), each with the result of `@pr0hub/loot`. `PUT` saves it (participants, creator, admins),
  `PUT …/settlement/done` marks a delivery done, `DELETE` removes it (`raid_settlements`, migration 044).
  - Archived battle reports keep the loot (`combat_reports.loot_*`, also in `GET /combat-reports/:id`).

- New public tool: ACS loot calculator (`apps/tools/acs-loot/`, served at `/acs-loot/`, card on the tools index).
  Up to 5 participants, several battles (waves), recycling by participants and helpers; pasting the battle report
  fills in participants, ships, losses and loot. Shows what everyone holds, costs, covered, gets and the balance,
  suggests deliveries (editable, with what is still open and a copyable text), the 24 h sharing deadline and rates
  outside 75-125 % of the market. German and English, state in localStorage and in share links (`#s=…`, also
  readable by the hub via `encodeShare`/`decodeShare` and `cleanState` of `@pr0hub/loot`).

- New package `@pr0hub/loot`: settles an ACS for the standalone loot calculator and the hub. It shares a battle's
  loot by the free cargo space of the surviving fleets like the game, covers the participants' costs (lost ships,
  missiles, flight and recycler deuterium) and the recycling helpers' part (the kept share of what they recycled, at most 20 %),
  makes up for a missing resource at market rates, covers the same share of everyone's costs when the pot is too
  small, splits the profit equally or by the value of the ships sent and suggests transfers with few flights.

- Groundwork for the ACS loot calculator: the battle report parser reads the captured resources
  (`CombatReportRecord.loot`, German and English wording), `@pr0hub/core/combat` exports the battle report parser
  without the HTML parsers (no cheerio, for the static tools), and `@pr0hub/flight` knows the cargo capacity of every
  ship (`CAPACITY`, `fleetCapacity`, spy probes left out on raids as in the game).

- Fleet alerts: a bell on each own fleet in flight in the Imperium (own view) notifies at its arrival or 1–10 minutes
  before (bell, web push, the member's Discord webhook), e.g. when recyclers are back.
  - New table `fleet_alerts` (migration 043) with the movement as last seen; matched again against each newer fleet
    list by mission, phase, start, target and an arrival within 5 seconds. Alerts whose fleet is missing from a newer
    list before its arrival (recalled) and alerts arrived more than 10 minutes ago are removed.
  - `PUT /fleets/alerts`, `DELETE /fleets/alerts/{id}`, `fleetAlerts` on `GET /imperium`, notification kind `fleet`,
    push/Discord setting `fleets` (default on); the push and Discord ticks look at a group at its next reminder time.
  - Push texts name more missions (transport, deploy, hold, colonize, harvest, expedition) in the user's language.

- Sync for another member: the sync page and the quick sync sheet have a "For" drop-down with the group's members
  (default: oneself), e.g. for a recycling report a member sent. The data counts for the chosen member
  (`forUser` on `POST /ingest`, must be a member of the group, otherwise `member_not_found`); the member who pasted
  it is kept in `raw_ingests.synced_by` (migration 042) and shown in the admin sync list.
- Raid planner, own attacks in flight: attacks, ACS attacks and destroy missions on the members' newest overviews
  without a plan on the target (within an hour of the arrival) are listed at the top (`GET /own-attacks`), only for
  their participants (own fleet, or a joined ACS fleet from the member's planet by the galaxy data). "Plan"
  (`POST /plans/own`) creates a launched plan with the exact arrival, one launched fleet per member with the ships
  flying (speed 100 %) and the target claim; from then on everyone sees it.
  - ACS fleets of non-members are kept with the plan as guest fleets (`attack_plans.guests`, migration 041) and go
    into the combat simulators with their player's research from spy reports.

- Raid planner, fleets seen in flight:
  - A plan fleet that flies with other ships than planned shows them, with a button to take them into the plan (any
    member who may edit that fleet); `seen` of a plan fleet now carries the `ships` flying.
  - A foreign ACS fleet in another participant's overview only counts for a member when the galaxy data does not
    name another player as the owner of its start; among equal matches the one with the planned ships wins.

- Raid planner, fleets in flight:
  - A plan fleet missing from its member's overview counts as launched when another participant's overview shows it
    as a foreign fleet on the same route (same ACS), with that arrival; a lead that has not synced is no longer taken
    as not launched.
  - The return home of a launched fleet follows from the arrival its overview shows, no longer from the planned ACS
    arrival (which moved on with the clock while the lead counted as not launched).
  - The launch column of a launched fleet says that it shows the arrival.

- Raid planner: hostile attacks stay in the list after their impact, until their latest possible return, so a retime
  can still be planned while the enemy flies home. They come from the member's older fleet lists once a newer overview
  no longer shows them (so they no longer vanish, and a retime plan on them no longer reads as recalled); marked
  "arrived", without the hold button (`POST /plans/hold` answers `attack_arrived`).

- Research checked against a real research page (now a parser fixture): every cost (exact catch-up bonus 10.5058 %
  behind the shown 10.51 %) and research time (research speed 5000, own lab plus three network labs) matches the game.
  - The research page's requirement lines ("Forschungslabor (Stufe 10/5)") are read (`ResearchRecord.known`): the
    planet's lab level at page time, and the levels of research the page leaves out with the game's "hide useless"
    setting (they kept an older level before). The research speed is derived with that lab level.

- Build & Research review fixes:
  - A newer overview merges into the queue of a buildings page by the running entry: entries before it count as
    finished (their levels rise), the ones after it stay queued, also when a research page is newer than the buildings
    page (the waiting entries were dropped, so a queued level could show as buildable and notify).
  - Opening the page from a notification no longer resets the selected planet on every tab switch.
  - A synced research page delivers research alerts right away (not only on the next tick); alerts removed while
    loading the page update the bell on other tabs; the universe setting `universityFactor` is limited to 100.
  - The research speed derived from a research page uses the lab levels of the empire page synced closest to it (a
    later lab upgrade made it wrong) and the research network level shown on the page.
  - The push and Discord ticks look at a group's building alerts only when one may be ready (`AlertSchedule`: the
    earliest ready time, re-checked at least every 15 minutes, planned anew by every delivery) instead of recomputing
    every member's notifications every 30 seconds.

- **Build & Research** (renamed from Buildings, route `/build`, `/buildings` redirects; Start menu now Overview,
  Statistics, My Empire, Build & Research) with a buildings tab and a new research tab:
  - Research per planet like the game's research page: next level (account wide queue counted), requirements (labs and
    research), cost with the catch-up bonus, missing resources, ready time with production and landing fleets, research
    time like `getBuildingTime` (lab levels with the intergalactic research network like `getNetworkLevel`, TechnoDome
    with the new universe setting `universityFactor`, research speed derived from a research page or the new setting
    `researchSpeed`), the game's filter groups and "not useful" past `max_useful_level`. Planets without a lab show it;
    a research lab or TechnoDome in any build queue blocks research (`busy.lab`).
  - The research page is a new sync type (`research_snapshots`, newest per planet): research levels, the whole queue
    with its ends, the lab lock, the planet's resource bar, exact costs and times (and the catch-up bonus behind them).
  - Research levels and queue come from the newest of research page, overview and empire page; finished entries raise
    the levels. The buildings' research lock now lasts until the last queued research ends.
  - Alerts, hidden list and notifications cover research (`🔬 … erforschbar`, links to the research tab).
  - `gen:costs` also writes `research.json` (max level, last useful level, requirements).

- Buildings page, catch-up bonus checked against a real buildings page (now a parser fixture):
  - Costs and build times use the exact bonus behind the page's costs (the page prints it rounded to two decimals,
    which was off by tens of resources); after a newer statistics sync the bonus is calculated like the game's
    `getCatchUpFactor` (own buildings ×1 + research ×0.8 + fleet ×0.6 against the leader's, at most 50 %). The page
    shows the source.
  - Costs and missing resources rounded like the game's `pretty_number`; fields taken from the buildings page.
  - Leader query of the catch-up points shared by the Imperium and the buildings page (`catchUpLeader`).
  - Demolitions in the build queue: the game queues them with the level they take down ("Metallmine 25 Abreißen"
    leaves 24); the buildings page (next level, factories after the queue, finished builds) and the Imperium's live
    points (a finished demolition was never subtracted) now read them that way.

- Buildings page follow-ups:
  - Hidden buildings are kept in the hub account (`users.hidden_buildings`, `PUT /api/{uni}/buildings/hidden`) instead
    of the browser, so they apply on every device; a list hidden in the browser before is moved over once.
  - Locks like the game: research lab and TechnoDome while research runs (account wide), nanite factory and shipyard
    while the planet's shipyard works (state `busy`); from the empire markers, the overview queues (research with its
    end) or "Busy" on a synced buildings page, the newest wins. The ready time waits for a known end; alerts fire only
    once the building is free.
  - Build time with the robot and nanite factories after the build queue (like adding a job now); the time shown on a
    buildings page is used only while no factory is queued.

- Buildings page: buildings can be hidden and shown again (✕/👁 per building, for all planets, kept per browser;
  "show hidden" lists them dimmed), plus a free text name filter next to the group filters.

- **Buildings page** (new menu entry under Start): the own planets and moons like the game's buildings page.
  - Levels, requirements (own/needed), cost of the next level (catch-up bonus included, queued levels counted),
    missing resources, state (buildable, missing resources, requirements, max level, no free fields, storage too small,
    no production) and build time (building speed derived from a synced buildings page, else the new universe setting
    `buildingSpeed`).
  - Time until the resources are there: production per hour up to the storage plus the cargo of fleets landing on the
    planet (own transports/deployments, return flights such as recycling or raids, transports of others).
  - Source: the newest empire page, or the planet's buildings page when newer. The buildings page (HTML/page source)
    is a new sync type (`building_snapshots`, newest per planet); its resource bar gives resources, storage and
    production, its blocks the exact costs and build times.
  - Building alerts (`building_alerts`, one per building and level): a new notification kind `building` on the bell,
    for push and the personal Discord webhook (setting `buildings`, default on), checked by the reminder ticker;
    alerts whose level is built or queued are removed. API: `GET /api/{uni}/buildings`, `PUT /api/{uni}/buildings/alerts`,
    `DELETE /api/{uni}/buildings/alerts/{id}`.
  - `@pr0hub/core/buildings`: building costs, build time, requirements, resource timeline with arrivals (shared by web
    and server; the Imperium's live resources use it too); `gen:costs` also writes `buildings.json` (planet types, max
    level, requirements from install.sql).

- Raid planner hold plans show the fleet on the attacked planet, filled in from the member's empire page (else the
  planet's newest spy report) and editable, e.g. when ships are sent away before the impact; the combat simulator
  links use it in place of the planet's ships. Stored in `attack_plan_enemy.planet_ships` (migration `037`, null takes
  the source again), set with `planet_ships` on `PUT /api/{uni}/plans/{id}/enemy`, returned as `enemy.planet_ships`
  (OpenAPI description of `GET /api/{uni}/plans` updated). On hold plans the attacked member may change the enemy
  inputs too, also without a fleet in the plan.

- Raid planner hold plans get the combat simulator links too (game simulator and TrashSim), with the sides swapped:
  the enemy fleets attack with the attacking player's research from the newest spy report showing it (drives as in
  the plan), the defended planet (fleet, defense, resources, research from the attacked member's empire page, else
  its newest spy report) and the plan's hold fleets defend (game simulator: one defender slot per fleet from the
  second slot on; TrashSim: one defender row per fleet). `GET /api/{uni}/plans` now returns `spy` for hold plans and
  `enemy.research`/`enemy.research_time` (OpenAPI description updated). The link "Simulator im Spiel" is now called
  "Kampfsimulator" ("Combat simulator").

- Fleet parser: the return of a harvest to a moon ("zurück zum Planeten Mond Ra [3:200:1]") is read as the moon
  "Ra" instead of a planet named "Mond Ra"; tests cover an own ACS attack with friendly fleets ("Verbandsflotte")
  as copied text and as page source (new fixture `overview-acs.html`).

- Universe settings: changing distances or fleet speed recalculates the target time of open retime plans (planning or
  launched, still ahead): it moves by the change of the enemy's return home under the new settings, so a target set by
  hand keeps its offset; the claim's expiry follows and the alliances get a live update. A phalanx return and holds are
  unaffected. Before, the plan kept the target time from the old settings while launch times and the retime panel
  used the new ones.

- Retime plans: launch times no longer run on an outdated target time while the retime panel shows another one.
  - A delayed (or otherwise moved) impact of the enemy now moves the plan's target time along with the return home,
    like holds already did (not with a phalanx return or a recall window, which do not depend on the impact); the
    claim's expiry follows. Launch notifications pick it up too.
  - Editing a plan's target ("Ziel/Zeit ändern") only sends the time when it was changed in the form, so an edit
    opened before a retime save no longer resets the target time.
  - The retime panel warns when the plan's target time differs from the one the analysis gives and lets saving
    apply it.

- Account settings on phones: the page no longer gets wider than the screen (the API token table forced a minimum
  width, so the browser zoomed out and the bottom tab bar looked shifted and larger); the token table now scrolls
  inside its card.

## 2026-10-23

- Overview on narrow screens: a Mobile/Desktop switch next to the heading shows the wide desktop tables instead of
  the compact list; remembered per device (`overview.desktopView`), not shown on wide screens.

- Discord alliance channel: meant for a channel only the alliance's members can see (admin hint says so); the
  misleading note about fleet sharing is gone, the channel gets what every member sees in the hub.

- **Discord notifications** via webhooks (no bot): a personal webhook per user and a channel webhook per alliance.
  - Personal: the bell's notifications like push, with their own settings (`users.discord_prefs`, same kinds and lead
    time); set under Account together with an optional Discord user ID used for mentions in the alliance channel.
  - Channel: alliance admins set the webhook, the kinds (attacks on members, new raid planner plans, the members'
    launch reminders), lead time and language on the admin page. Attacks are seen as by a non-member, so the members'
    fleet sharing applies; the attacked or launching member is mentioned (`allowed_mentions` limited to that user).
  - Server: `DiscordService` (`discord.ts`) delivers like push (debounced data events, 30 s ticker), each
    notification once per webhook (`discord_sent`, migration `036`), up to 10 embeds per message, waits once for a
    short rate limit and removes webhooks Discord answers 401/404 for. Only `discord.com` webhook URLs are accepted
    and the API only returns their start. New `PUBLIC_URL` gives the messages links to the hub.
  - API: `GET/POST /api/auth/discord`, `POST /api/auth/discord/test`, `GET/PUT /api/admin/groups/{id}/discord`,
    `POST /api/admin/groups/{id}/discord/test` (OpenAPI updated).
  - Refactor: debounce, ticker constants and the group's universe lookup shared by push and Discord (`notify.ts`);
    the alliance admin check of the admin routes is exported for reuse.

- Push notification texts: the English texts are typed against the German ones (a missing text fails the typecheck);
  `CLAUDE.md` notes that these texts live in the server's `push.ts`, not in the web app's locales.

- **Push notifications (Web Push).** Members get the bell's notifications on their devices even with the hub
  closed; the browser asks for permission only when switched on under Account.
  - Server: `push.ts` sends with VAPID (`web-push`); the key pair is created on the first start and stored in the
    database (migration `035`), push is on once `PUSH_CONTACT` (`mailto:` or `https:`) is set. Data events of a group
    (`fleets`, `attack_plans`, `comments`, `group_members`, debounced 2 s) deliver for that group, a 30 s ticker
    delivers launch reminders. Every member gets what the bell lists for them (same group context and fleet sharing),
    filtered by their settings, each notification once (`push_sent`); comments and invitations are not pushed while
    the member has a hub tab of the group in front. Subscriptions the push service no longer knows are removed.
  - API: `GET /api/push/key`, `POST`/`DELETE /api/push/subscriptions`, `POST /api/push/test`,
    `GET`/`POST /api/auth/push-settings` (per kind: attacks on me, on other members, invitations, comments, launch
    reminders with a lead time of 1–30 minutes).
  - Web app: service worker `sw.js` (push and click only, no caching), web app manifest and icons (iOS needs the hub
    on the home screen), push section under Account, the subscription is removed before logging out, `?group=` in a
    link selects the alliance.
- **Bell: comments and launches.** New kinds `comment` (comments of others in a thread you wrote in, since your last
  comment there, for 48 hours) and `launch` (your fleets of a plan to the second launching within the next hour, with
  countdown). The logic moved to `repo/notifications.ts`; drive lookup, launch detection and hold tracking of the raid
  planner to `repo/plans.ts`.
- Fix: static files got `Cache-Control: public, max-age=0` because `@fastify/static` overwrote the header; hashed
  assets are now cached for a year, everything else (index, service worker, manifest, icons) is revalidated.

- Raid planner plan (`FEATURE_REQUEST_RETIME.md`): planning for others (fleets of other members, spy-report fleet
  data, drives by hand, invitations by everyone) under "Built", browser checks and new known limits under "Still open".

- **Raid planner: fleets of members without an empire page, invitations by everyone.**
  - Drive levels per plan fleet by hand (`attack_plan_fleets.drives`/`drives_time`, migration `034`, `drives` in the
    fleet `PUT`, `null` drops them). A fleet's research comes from the member's empire page, without one from the
    newest spy report of their player showing research; levels by hand count until a newer page or report arrives.
    `GET /plans` returns the source (`empire`, `spy`, `manual`) with the drives.
  - `GET /imperium` returns `spy`: the empire put together from the spy reports when the member has no empire page.
    The fleet form offers those planets and ships, any ship by hand, and "other coordinates" for a typed start.
  - Every member may invite others to a plan (was: creator and admins); the bell names who invited
    (`attack_plan_fleets.invited_by`).

- **Raid planner: participants edit every fleet of a plan.** Every member with a fleet in a plan may now change the
  other fleets (start, ships, speed, status), so a plan can be completed for members who are away or are placeholders
  without an account; removing a fleet stays with its member, the creator and admins. The fleet form loads the
  empire page of the fleet's member (`/imperium?user=`); without one the start planet is typed in as `g:s:p`.

- Raid planner plan (`FEATURE_REQUEST_RETIME.md`): status, phalanx texts, invitations in the bell and the date picker
  under "Built", open items split into input from the requester and known limits.

- **Date and time fields** on desktop use a date picker (`@vuepic/vue-datepicker`, new `DateTimeInput` component)
  instead of the native inputs, whose format followed the browser locale (e.g. mm/dd/yyyy). Below 800 px the native
  inputs stay (system pickers). Same string values as before, so the plan/retime/deck conversions are unchanged.
  - New account setting **Date format**, stored on the account like the language (`users.date_format`, migration
    `033`, `POST /api/auth/date-format`): automatic by language (de `DD.MM.YYYY`, en `DD/MM/YYYY`), or fixed
    `DD.MM.YYYY`, `DD/MM/YYYY`, `YYYY-MM-DD`.
  - Shown dates follow it too: `dateTime()`, raid planner target times, activity day headers, the retime drive date
    and the player chart axis (`numDate`, `clockTime`, `weekday` in `format.ts`).

- Raid planner invitations show up in the notification bell of the invited member (kind `invite` in
  `GET /api/:uni/notifications`, one per plan while it is in planning and its target time has not passed). They count
  as unseen but are calmer than attacks (blue badge, no red bell); a click opens the plan in the raid planner
  (`?plan=<id>`). The bell reloads on plan changes too.

- Phalanx texts (from a real copy): fleet lines are read without the bar between clock and countdown (the phalanx
  separates them with tabs), so "Phalanx einfügen" finds its attacks. A phalanx is recognised by its head
  ("Scan Position [g:s:p]" / "Investigate position", `isPhalanxText`, `phalanxPosition`): the sync no longer stores it
  as the member's own fleet list (page type `phalanx`, warning `phalanx_use_raid_planner`), and the raid planner
  accepts only phalanx texts (`phalanx_not_phalanx`), so an own overview cannot list the member's attacks as hostile.

- Raid planner plan (`FEATURE_REQUEST_RETIME.md`) brought up to date: three ways into a plan (from scratch, retime,
  hold), data model with migrations 028/029, phalanx as a source, endpoints, claims, UI, and the remaining open items.

- **Read-only API tokens** under Account: personal `hubpat_…` tokens (GET only, same group scoping and privacy as the
  web app). OpenAPI 3.1 at `/api/openapi.json` and `/api/openapi.yaml`; `GET /api/catalog` exposes element names and
  costs. Migration `032_api_tokens`. Document OpenAPI upkeep in `CLAUDE.md`.

- Alliance admins can create a **password recovery link** for members who already have a hub account (same table as
  claim links; the invite page asks for a new password only). Unused links can be renewed with the refresh control next
  to the copy field.

- Account setting **Show online status** (on by default): when turned off, other members see the user as offline in
  the presence list and “viewing …” badges. Server filters presence per viewer (`users.show_online`, migration `031`;
  `GET`/`POST /api/auth/show-online`).

- Alliance members without a hub account: alliance admins add them by in-game name (placeholder user, no login).
  A claim invite link sets username and password on the placeholder or merges it into an existing account (raid plans,
  claims and other data follow). Migration `030` adds `invites.user_id`; removing a placeholder deletes the user row.
  Claim links are created only for these members (on add, shown in the members table); generic alliance invite links
  are removed.

- Raid planner overview:
  - Plans collapse to a summary line (target time with countdown, number of fleets, the viewer's own next launch or
    "too late"); the choice is kept per plan in the browser (`raidPlanner.open.<uni>`), by default current plans are
    open while there are at most two, past ones closed; new plans open.
  - Explanations moved into info icons: hold rule, phalanx, creating a plan, rough times and missing coordinates,
    adding ships, coordinates later; the retime panel explains its table.
  - Mobile: in the fleet cards the launch comes right below the member and takes the whole line, ships too; panel
    labels sit above their inputs, the time window inputs share a line, the candidates table is denser.

- Roles: alliance admins are labelled "Allianz-Admin"/"Alliance admin", and the online list colours names by role
  (global admin light blue, alliance admin green; `/api/:uni/context` members carry `global_admin`). Technical
  administration is global admins only: sync history (list, reparse, undo), player merge and activity backfill now
  answer `admin_only` to alliance admins, and the admin panel hides these sections for them. Alliance admins keep
  managing their alliance (name, members, invites) and other members' claims, comments and raid plans.

- Tests: the empire page smoke test waits until the initial loads have rendered before it counts page renders
  (it failed under load in the full parallel run).

- Raid planner, phalanx as a source of attacks (replaces the phalanx field of the retime panel): a phalanx shows the
  fleets starting from or heading for the scanned planet, returns only of the scanned player's own fleets
  (`FlyingFleetsTable` in phalanx mode). "Phalanx einfügen" on the raid planner (`POST /api/:uni/phalanx`, migration
  `029` `phalanx_snapshots`, kept a day) adds its attacks to the hostile attacks list (`source` `phalanx`, the
  attacked player from the galaxy data, the member who pasted it): attacks on the scanned planet with their arrival
  (the retime computes the return as usual), the scanned player's own attacks from it with the return shown, which a
  retime then takes directly (`home`). `POST /api/:uni/plans/:id/phalanx` is gone; `DELETE` drops a taken-over return.

- Raid planner, hold and phalanx:
  - Hold plans: next to "Retime planen" every hostile attack offers "Halten planen" (`POST /api/:uni/plans/hold`): a
    plan on the attacked planet (`mission` `hold`, migration `028`, no claim) whose fleets land on their own
    `hold_offset` seconds from the impact (default -1 s; later only works if the enemy delays). The target time
    follows the impact, also after a delay; holds form no ACS and cannot be delayed (`computePlan`), own hold fleets
    in the overview (mission 5) count as launched. The hostile attack list carries `holdPlanId`.
  - Phalanx: the retime panel takes a pasted phalanx of the origin (`POST`/`DELETE /api/:uni/plans/:id/phalanx`); the
    game writes the phalanxed player's fleets as "yours", the one returning from the attacked planet with the
    followed fleet's ships (else the latest on that route) gives the landing home, and the retime lands its buffer
    after it (`phalanx` on the plan enemy). `parseFleetsText` is exported from `@pr0hub/core`.

- Menu: the raid planner shows the number of current plans, grey for those in planning and green for running ones
  (plan launched or a fleet launched); the layout loads the plans and reloads them on plan and fleet changes
  (`planCounts` in `plans.ts`).

- Raid planner: "Coordinates not known yet" is clickable for the creator, admins and every participant (also only
  invited) and opens a form with the target alone; participants may change a plan's coordinates and type
  (`PUT /api/:uni/plans/:id` with only `g`/`s`/`p`/`type`), the attack claim is then held by the plan's creator.
  The plan's edit button reads "Ziel/Zeit ändern" / "Change target/time".

- Raid planner: the TrashSim link carries the plan's fleets too, as TrashSim's own export string (`sim=`, LZString via
  the new web dependency `lz-string`): target resources, one row per fleet with research, start and speed, the
  defender with the spy report's ships, solar satellites and defense (`trashSimExport` in `format.ts`, checked against
  a real TrashSim export).

- Raid planner: the link to the simulator in the game also carries the plan's fleets, one ACS slot per fleet with
  ships and weapons/shields/armour from the member's empire page (`slots`, `battleinput[slot][0][ID]`); plan fleets
  now carry research 109-111 too. TrashSim still gets the target alone (it takes attackers only from its compressed
  export string `sim=`, which replaces the `im[]` values).

- Combat simulator links: plans with coordinates link the simulator in the game and TrashSim (`battlesim.html` of the
  universe) with the target's newest spy report (`spy` on plans; research missing in it from the owner's newest report
  with research); the spy history links TrashSim next to the game simulator (`simLinks` in `format.ts`).

- Raid planner:
  - Fleets in flight: when a member's newest overview shows an own attack (attack, ACS attack, destroy) from a plan
    fleet's start to the plan's target, landing around the plan's time, the fleet is marked launched and the table
    shows its real arrival against the target time (`seen` on plan fleets, as the fleet sharing setting allows).
  - Recall detection: a retime attack that vanished from the attacked member's overview before its arrival suggests
    a recall window (last paste with it .. first paste without it, `recall_seen` on the plan enemy, `recallWindow` in
    `repo/hostile.ts`); one click takes it over.
  - Links into the flight calculator: every fleet of an exact plan ("timing" mode: start, ships, speed, drives, target
    time) and the retime panel ("retime" mode: followed enemy fleet, drives, arrival and delay, recall, chosen speed,
    the viewer's own fleet as the counter with the buffer). `flightCalcLink` takes extra share-link keys.

- Raid planner, retime: the default buffer after the enemy's return is 1 s instead of 5 s; the panel rates the buffer
  (up to 1 s good, 2-3 s poor, from 4 s very poor). Existing plans keep their buffer.

- Raid planner: the speed of a fleet is a drop-down right in the fleets table (like the status), saved at once, so
  speeds can be tried without opening the fleet form.

- Fleet movements and times:
  - The owner of a foreign or hostile fleet's start comes from the galaxy data when the game names none (attacks):
    served fleets carry `fromPlayer` (`withOrigins` in `repo/fleets.ts`); the fleet list links the player, the bell
    names them.
  - Fleet list: an ACS is one row "Verbandsangriff (n Flotten)" with the ships of all its fleets, opening to the single
    fleets; ship amounts in full numbers (cargo stays short).
  - Times always in 24 hours, also in English (`hourCycle: 'h23'` wherever hours are formatted); the raid planner's
    attack list used the browser's default format.

- Raid planner plan (`FEATURE_REQUEST_RETIME.md`) brought up to date: data model, target time, ACS rules, retime,
  server and UI as built, and the open items (simulator links, phalanx, recall detection, ACS limits per universe,
  calculator link, launched fleets from the own overview, a check in a real browser, test data).

- Fleet history in the alliance view too (all members or the chosen one, newest first), below the fleets in flight.
  New sharing option "Share history" (`history` in the fleet share setting, on by default): off hides the member's
  own fleets from the others' history, fleets that headed for them stay visible. The clock helper `past` lists
  items due within a time window and changes only when one comes due or once a minute.
- Empire view: the fleet history lists the most recent arrival first.
- Raid planner, retime: hostile attacks on members are listed on top of the page (from the members' newest overview
  pastes; an ACS as one attack; until their latest possible return), each with "Retime planen".
  - A retime plan targets the attack's origin and keeps the enemy fleet: which fleet of an ACS to follow (default the
    one with the most ships), the owner's drives (newest spy report with research, or by hand; flagged after 3 days),
    departure and recall window (lead or single fleet recalled) and a buffer.
  - Per speed step the panel shows the enemy's launch (range in an ACS) and return home (after impact or a recall,
    `retimeCandidates`); the chosen candidate plus the buffer becomes the plan's target time, so all launch times
    follow. Every participant may change the inputs; a newer paste of the same attack updates its arrival (delays).
  - Server: `GET /api/:uni/hostile-attacks`, `POST /api/:uni/plans/retime`, `PUT /api/:uni/plans/:id/enemy`, plans
    carry `enemy`; migration `027` adds `attack_plan_enemy`; the server uses `@pr0hub/flight` now.

- Empire view: collapsible history of past fleet movements (last 12 hours, oldest first) below the fleets in flight.
  Fleet lists are no longer pruned to the newest per member but kept for 12 hours (plus the newest older one);
  each list contributes the fleets arriving until the next list was synced, so recalled fleets are left out.
  The history follows the member's fleet sharing setting. Test for history and retention.
- Pages with timers no longer render completely every second: empire and alliance view tick only their resources,
  countdowns and fleet timers (`<Ticker>` and `<Countdown>` share one second clock in `clock.ts`); arrived fleets,
  finished queues, expired notifications and claims change their lists only when something actually runs out
  (`upcoming`). Before, open selects, tooltips and text selections on these pages were reset every second.
  Test for the empire page.
- Admin panel:
  - Sync table restructured: sortable by time, member and content (sort control on mobile), Reparse and Delete side
    by side, one line per result count ("1 new · 0 duplicate"), source column dropped (uploads say "universe.json"
    in the content).
  - Members table sortable; nobody can remove themselves, and the hub owner (first global admin) can be neither
    removed nor demoted (`remove_self`, `owner_protected`); the owner is marked in the list.
  - Alliances can be renamed (`PUT /api/admin/groups/:id`, name unique per universe).
  - Mobile: form fields take the full width, sync cards show content and result one entry per line.
- Raid planner: open drop-down lists no longer lose their highlight every second. The page rendered again with every
  tick of the countdowns; countdowns are now their own component on one shared second clock, and the plan state
  (late, delays, current or past) only moves at the next launch, target time or end of a plan, at least every minute.
  A test counts the page's renders.

- Admin sync table: a "Content" column describes each sync per record kind with a few names or coordinates (top
  players of a statistics page with ranking and category, planet names of an empire page, systems, spy report
  targets …). Stored with the sync; syncs from before get it once from their stored page when listed.
- Universe check for the remaining page types, collected over all records of a paste: hostile espionage (spying
  player at known coordinates, target must be an own planet), own fleets (start/home must be own planets), player
  messages (one of the member's planets among sender and recipients; names are not compared because of renames),
  battle hall of a day/week/month, combat reports and other fleets' players (mostly unknown names). Battle,
  expedition and recycling reports name no players and pass on their own.
- Raid planner, own fleet: the ship list has two groups, ships on the start planet and all own ships (all planets and
  moons plus ships in flight from the empire page), so ships still to be moved to the start can be planned too.
  Picking a ship adds it at once with the maximum of its group; the amount stays editable and "max" restores it.
  Without an empire page every ship can be entered by hand.

- Universe check for spy reports and overview pages: spy reports naming mostly other players than the known owners
  and an overview page on a planet of another player than the member's are refused as `wrong_universe`.
- Admin panel: one sync table ("Synchronisationen") with Reparse and Delete per sync replaces the separate
  statistics and empire cleanup sections. Delete parses the stored page again and, after a preview, removes what it
  stored: statistics snapshots (score rows, score events, players nothing else refers to, alliances left without
  reference), empire, overview and fleet pages, spy reports, and the sync entry itself. Galaxy views are reported as
  not removable.
- Raid planner: plans against a player with coordinates and exact time following later.
  - Target: a player (search, `player_id`) and/or coordinates; coordinates can be added or changed later, picked from
    the player's known planets and moons. The "attack" claim is made once coordinates are known and moves with them.
  - Target time with a precision: day, around an hour, or the exact impact. Launch times, lead and delay warnings need
    coordinates and an exact time; around an hour shows approximate launches.
  - Own fleet: the ship list only offers ships on the chosen start planet (empire page) with their amount, "max" adds
    all of a type, amounts stay editable; the start no longer fills in every ship.
  - Times (target time, countdown, delayed arrival, launch) laid out with fixed gaps instead of relying on spaces.
  - Server: `POST`/`PUT /api/:uni/plans` take `player_id`, `time_precision` and null coordinates; migration `026`
    rebuilds `attack_plans` (coordinates nullable, `player_id`, `time_precision`).

- Empire pages of another universe are refused as `wrong_universe`: their planets belong to several other players in
  the galaxy data, or they share no planet with the member's stored empire pages. The admin panel lists the
  members' stored empire pages with their planets and deletes chosen ones (the imperium falls back to the newest
  remaining page).
- Pasted pages are also checked against the universe's own data, plain text included: statistics pages whose
  players (or alliances) are mostly unknown to the group, or galaxy views showing mostly other owners on known
  planets, are refused as `wrong_universe` (preview included). Groups that know few players and short pages are
  not judged.
- Admin panel: "Remove statistics snapshots" lists a group's snapshots (time, ranking, rows, top names) and deletes
  the chosen ones after a preview, with their score events, the players nothing else refers to and alliances left
  without players or scores; players with other data are kept and listed. Meant for statistics pasted into the
  wrong universe.
- Pages pasted into the wrong universe are rejected: the paste's game links (absolute in browser clipboard HTML) or
  the "Universe N" page title must match the universe's game URL (error `wrong_universe`). Switching universes in
  the web app drops the previous universe's context at once, so views and the sync panel can no longer send to the
  universe left behind while the new one loads.
- Raid planner (menu "Raid-Planer" above "Raids", now "Raid-Statistiken"): attack plans of one or more members on one
  target and target time, solo or ACS.
  - Per fleet: start planet and ships prefilled from the own empire page, speed, flight time, launch time with
    countdown and return; lead, late fleets and the resulting ACS delay, ACS limits (`planAttack` of `@pr0hub/flight`
    with the members' drive research; drives unknown or older than 3 days are flagged).
  - Rights: the creator or a group admin edits the plan (time, note, status, invitations), every member their own
    fleets. A new plan claims the target as "attack" until 10 minutes after the target time; cancelling or finishing
    releases it. "Angriff planen" in the action menu opens the form with the target filled in.
  - Live for the whole alliance (`DataEvent` `attack_plans`); plans stay listed a week after their target time.
  - Server: `GET`/`POST /api/:uni/plans`, `PUT`/`DELETE /api/:uni/plans/:id`, `POST /api/:uni/plans/:id/fleets`,
    `PUT`/`DELETE /api/:uni/plans/:id/fleets/:fleet`; migration `025` adds `attack_plans` and `attack_plan_fleets`.
  - Web tests can render components (happy-dom, Vue plugin in the Vitest config); the raid planner page has a smoke
    test.

- New page "What's new" (Account section of the sidebar and the start page): new features and fixes per day in plain
  words, in German and English, from `apps/web/src/changelog.ts`; filled in back to the first version. `CLAUDE.md`
  now requires an entry there with every user-facing `CHANGELOG.md` entry.

- In-game messages: a profile icon next to each known player (messages and conversation headers) opens the player
  dialog; Ctrl/middle click opens the player page in a new tab.
- In-game messages grouped into conversations: all messages with the same partner in one card (partner, number of
  messages, last message), opened as a chat with the user's (or the members') messages on the right. Switch between
  "Conversations" and "Single" on the page.
  - The parser reads the game's thread id and the partner's in-game id from the reply link (HTML only); a later HTML
    copy of a message first pasted as text adds them.
  - Partners are recognised across renames and several game threads: by name, main planet, hub player (current and
    former names) and thread; for the members also by their account.
  - The link on the player page and a click on a name filter by the hub player instead of the name only.

- Account settings: explanations moved into info tooltips next to each setting; the page now uses the full width
  with cards (general, sharing, username, password) in two columns, one column on mobile.
- In-game messages as cards instead of a table: sender → recipients and time on top, then subject and text (left
  aligned, also on mobile), below who synced it and who sees it; sorting by a selection with direction.
  - Colours: players of the own alliance (members and their in-game alliances) blue, other players orange, also as
    the card's edge by sender. A click on a name shows the conversation with that player.
  - Button per own message "Share with alliance" / "Don't share with alliance"; the choice beats the account
    setting for that message (`POST /api/:uni/messages/:id/share`).

- Player details: link "In-game messages" opens the conversations with that player (sent by or to them, former
  names included); the filter shows on the messages page and can be removed there.
- In-game messages: player messages ("Spieler Nachrichten") can be synced like the reports, by HTML, page source or
  plain text, and are listed on the new page "In-game messages" (newest first, sortable, filter by sender and
  recipient).
  - New account setting "Share in-game messages", off by default: then only the member sees their messages; others
    who share theirs are visible to everyone in the alliance. Applies at once, also to messages already synced.
  - A message synced by both sender and recipient (the game keeps one copy each) is listed once, with who synced it.
  - Reports quoted in a player message (e.g. a pasted "Feindliche Spionagesonden …") no longer count as reports.
  - Others get no live hint about new messages of a member who doesn't share them; a reparse never assigns them to
    another member.

- Overview Δ columns: a statistics update off the 6 h grid (e.g. 21:20 before 00:00) is no longer dropped when
  a closer update takes its grid point; it becomes the start of the section, so the change shows up.
- `@pr0hub/flight`: rules for the raid planner.
  - `planAttack`: launch time per fleet for a target time, lead (earliest launch or chosen), late fleets and the
    resulting ACS arrival when they push it back, ACS limits (16 fleets, 5 players), return per fleet. Checked against
    a step-by-step simulation of the game's sending and `setACSTime`.
  - `retimeCandidates`: per speed step of a hostile fleet the possible launch, whether it fits the departure window
    (exact for a single attack, one-sided in an ACS), the return after impact (also after ACS delays) and the return
    range after a recall.

- Hostile attacks in the fleet movements: the game writes an attack or ACS attack on a member without player name
  ("Eine Flotten(…)"), so it counted as a foreign fleet; it is now hostile (empire view in red, notifications).
  - ACS: the further fleets of an ACS (lines without time in copied text, own spans in the page source) were dropped;
    they are kept with the lead's arrival and share the new field `acs` (first fleet = lead).
  - Notifications show an ACS as one entry ("Verbandsangriff (n Flotten)") with the ships of all its fleets.
  - The player name of foreign fleets no longer ends in the PM link "[PN]".
  - Rules from the game's templates (`FlyingFleetsTable`, `INGAME.yaml`), English templates included.

- Fleet sharing covers the member's own fleets only: fleets of others heading for them (incoming attacks, spying)
  are always visible to the alliance, also when the member shares nothing ("own fleets not shared").
- Notifications: no alarm for "attacks" by players of the own alliance (hub members and everyone in their in-game
  alliances, by name or planet), e.g. moon attempts or shooting debris for saving; they stay in the fleet movements.
- Notification list opens above the page content (the ⓘ hint icons covered it).

- Raid planner plan (`FEATURE_REQUEST_RETIME.md`) rebuilt around one attack plan for solo and ACS attacks, started
  from scratch or from a parsed hostile attack (retime), with data model, target time modes, lead and ACS rules, live
  updates, one menu item and the implementation order.

- Notifications: a bell next to the hub name (top bar on mobile) with the number of unseen notifications; it opens a
  list of what the alliance should notice. First kind: hostile fleets heading for a member (member, target, arrival
  with countdown, attacker and ships), taken from the synced fleet movements; a click leads to the fleet movements.
  - While hostile fleets are on their way the bell turns red and the "Fleet" menu entry shows "⚔ n".
  - Seen notifications are remembered per browser; arrived fleets drop out by themselves, new ones appear live.
  - Server: `GET /api/:uni/notifications` (respects each member's fleet sharing).

- Alliance pages (planets, fleet, research) also show members who don't sync their empire page, from the spy reports
  of the other members: per planet/moon each section (buildings, ships, defense) from the newest report showing it,
  research from the newest report with research; marked "spy" with the report time.
  - Also covers players of the members' in-game alliance who are not in the hub; positions now owned by someone else
    or destroyed are left out. New spy reports update open alliance pages live.
  - The overview already combined spy reports and empire pages (newer one wins) and needs no change.

- Alliance fleet page: fleet movements in a tab of their own, first in the order fleet movements, ships, defense.

- Fleet sharing in the account settings: each user decides whether the other members see their fleet movements and
  which missions (attack, transport, deploy, expedition …); all are shared by default.
  - Applies at once and to fleets already synced (filtered when served, not when stored); the own empire view always
    shows everything. A member who shares nothing shows "not shared" instead of "missing".
  - Server: `GET`/`POST /api/auth/fleet-share`, column `users.fleet_share`; a change updates open pages live.

- Fleet movements laid out as a table (cards on mobile): arrival time with seconds, remaining time, member, mission,
  start, target, ships (short names, full list as tooltip) and cargo. Missions in the game's colours (own, foreign,
  return), hostile fleets highlighted; the alliance list can be filtered by member.

- Fleet movements in the alliance: the fleet page lists the fleets in flight of all members (next arrival first,
  with the member and when they last synced), above the ship table.
  - Syncing fleet movements now updates open empire and alliance pages live and shows a hint to the others.
  - Copied event lines are also read when the clock and the timer end up on lines of their own.

- Raid planner plan (`FEATURE_REQUEST_RETIME.md`): ACS planning merged with the retime plan (shared flight math, live
  updates via SSE, target claims, "counter-attack as ACS"), ACS rules from the game source (no delay limit, fleet and
  participant limits), and the gaps of the new fleet movements parser for hostile ACS attacks.

- Fleet movements: the events of the game overview are synced with the whole overview page (text or page source) or on
  their own (select and copy only the event lines). The empire view shows the member's fleets in flight with a
  countdown, mission, route, ships and cargo; hostile fleets in red, arrived fleets drop out by themselves.
  - Arrivals: page time plus remaining seconds (page source: matches the game's arrival timestamp to the second);
    copied lines use the shown arrival clock, so a late paste doesn't shift them.
  - A copied overview with the events shown ("Ausblenden") and none listed clears the list; hidden events keep it.
  - Server: table `fleet_snapshots` (newest per member), `fleets` in `GET /api/:uni/imperium`, page type `fleets`.

## 2026-10-22

- Flight calculator moved into this repository as `apps/tools` (static pages: tools index and
  `flight-calculator/`), now calculating with `@pr0hub/flight`:
  - Same results as before (30,000 random cases compared, incl. custom ships, sphere universes, recalls and ACS
    delays); new: the Heavy Cruiser in the ship list.
  - `@pr0hub/flight` takes custom ship catalogs and sphere layouts ("all galaxies/systems equally far").
  - Tests: the former in-page self-test as unit tests plus a page smoke test (share link -> ships, speeds, results).
  - Docker: `docker build --target tools` builds an nginx image with the tools; the hub image stays the default target.

- Live updates also after saving a player note (the ✎ in the overview, the note in open player details unless it is
  being typed there) and after adding or deleting an expedition result by hand in the deck; before, only syncs,
  claims and comments were pushed.

- Ship data from universe 7: the Schwerer Kreuzer (hyperspace drive, speed 7,500, 500 deuterium) is part of the
  flight library, and the Schwerer Jäger costs 6,500 metal / 3,500 crystal as in the game (install.sql still has
  6,000 / 4,000; the points stay the same).

- Comments: the alliance discusses a player (player details) or a planet/moon (spy history, also without spy
  reports) in a thread, oldest first. Members edit and delete their own comments, alliance admins can delete any.
  - Planets and moons with comments show "💬 n" next to their action menu (galaxy, player details, overview, targets),
    linked to the thread; the menu entry reads "Spy history & comments (n)".
  - New comments appear live and as a hint ("X commented on 1:234:5"), linked to the thread. The single player
    note stays as it is.
  - Merging players moves their comments along.
  - Server: `GET`/`POST /api/:uni/comments`, `GET /api/:uni/comments/counts`, `PUT`/`DELETE /api/:uni/comments/:id`;
    migration `019` adds `comments`.

- Flight library `@pr0hub/flight` (first step of the raid planner, see `FEATURE_REQUEST_RETIME.md`):
  - Distance, ship speed with the drive switch per research level, slowest ship, flight duration, deuterium, launch /
    arrival / return times (also for delayed ACS) and recall, ported from the game's `FleetFunctions` and second-exact
    with the standalone flight calculator.
  - The hub's distance (best start planet in the planet menu, overview) now comes from the library; the unused
    `flightTime()` helper is gone.
  - Developers: build all packages with `pnpm --filter "./packages/*" build` (CI and Docker image do the same).
- Retime feature request: decisions, overview text format and the verified return/recall rules for ACS delays.

- Points of the newer ships: Schwerer Kreuzer, Sturmtransporter, Optimierter Recycler, Behemoth and Void Titan had no
  costs (they are missing in the game's install.sql) and counted 0 points, e.g. in the live points, spy reports and
  fleet values. Their costs are now part of the element data (kept by `pnpm gen:costs`).

- Target claims: a member claims a planet or moon for 30 minutes up to 24 hours (farming, attack or espionage, with
  an optional note) in its action menu, so nobody of the alliance farms or attacks it twice.
  - The claim shows as "🎯 name" next to the target's action menu everywhere (galaxy, player details, overview,
    spy reports, now with an action menu too); the menu shows who claimed it, for what and how long, and lets the
    member extend or release it. Claims run out by themselves; alliance admins can take a claim over.
  - New page "Targets" (section Combat) with all active claims, the own ones first.
  - Updated live in all open tabs; on a phone the action menu stays open while typing the note.
  - Server: `GET`/`POST /api/:uni/claims`, `PUT`/`DELETE /api/:uni/claims/:id`; migration `018` adds
    `target_claims`.

- Imperium live points: ships in flight count in the fleet. The empire page now shows them (✈ in the total column);
  the parser reads them and the live fleet adds them directly instead of estimating from the last statistics update,
  which went wrong when the fleet had been at home at that update and is flying now. Older synced pages keep the estimate.

- Overview: clearing the points or point delta filter now really turns it off. A cleared number field was kept as an
  empty string, counted as 0 and (being stored) kept hiding players after a reload, e.g. everyone without a delta.

- Presence: the sidebar lists, below the menu, the alliance members who have the hub open (the viewer first, counted too), with the page, galaxy system or player
  they are looking at (linked) and a dot for active/in the background; the others below with "last online". The
  galaxy browser and the player page show "👁 name" when another member looks at the same system or player.
  - Server: `GET`/`POST /api/:uni/presence`, `presence` live events; migration `017` adds
    `group_members.last_seen_at`, written when a member's last connection ends.
  - Shutting the server down also closes the sockets of open live streams.

- Live updates: data a member syncs appears in the open hub tabs of the alliance without F5. The server pushes a short
  "what changed" event per group (Server-Sent Events, `GET /api/:uni/events`); the pages load their data again,
  debounced, and a hidden tab only once it is shown again.
  - Galaxy browser: only when the shown system or galaxy was synced; overview, statistics, player details, spy
    history, activity, raids, expeditions, deck, hostile spying, battle hall, empire and alliance pages when their
    data changed. Lists keep their scroll position, a player note being typed and the deck settings stay.
  - A hint shows who synced what (e.g. "X synced: galaxy 3:120, 4 spy reports"), linked to the page; it can be turned
    off in the account settings.
  - All tabs of a browser share one connection. Events never carry game data, every member loads it through the
    normal group-scoped endpoints; logged out or removed members' streams end at the next heartbeat.
  - Developers: `events.ts` (server, `EventBus`), `live.ts` (web, `useLive`/`useLiveReload`); `useProgressive` takes
    an optional `resetOn` source.

- Developers: the web app has unit tests (`apps/web/test`, Vitest in Node with a minimal `document`/`localStorage`
  stand-in): number and date formatting per language, `useSort`, `useLoader` (only the newest answer applies),
  `useProgressive` and the alliance fallback of `selectedGroup`.
- Developers: `@pr0hub/core/tech` exports `METAL`, `CRYSTAL`, `DEUTERIUM`, `RESOURCES` and `STORAGE` (storage building
  per resource); the web app uses them instead of the ids 901–903 in its calculations and resource lists.
- Developers: empire pages stored before moon detection get their planet types once (migration `016`) instead of
  on every read; `withMoonTypes` is gone. The parser marks moons by `MOON_BASE` from `@pr0hub/core/tech`.
- Empire, live points: the fleet keeps counting fleets in flight right after a statistics sync. It is based on the
  newest fleet or total statistics update that has an empire page synced after it, instead of only the newest update
  (which dropped back to the ships on the planets until the next empire sync). The remaining warning, when no such
  pair exists, is just a ⚠ with a tooltip.
- Overview: the filters at the top have their spacing back, and on mobile the lists also render more rows while
  scrolling when the filters are folded away (the end-of-list marker shared a class name with the filters).
- Overview: the planet and player lists render 150 rows at first and the next ones while scrolling (no pages, the
  row count stays the full one). Opening, sorting and filtering large lists only cost the rendered rows; sorting or
  filtering starts the table at the top again. On mobile the browser also skips layout and painting of cards out of
  sight.
  - Developers: `useProgressive(list)` (`composables.ts`) returns the rendered part and a sentinel ref for the end of
    the list.
- Admin and user settings open inside the universe from its sidebar (`/<uni>/admin`, `/<uni>/account`): the menu stays,
  there is no back link, and the admin page preselects the universe's current alliance. From the start page they
  still open as standalone pages.
- Empire, live points: the header no longer repeats the Δ in parentheses behind the live points (it is in the table).
  A category whose statistics come from an older update than the total points shows that date, with a tooltip
  explaining why its Δ differs from the total's (the total is synced more often and already contains the changes).
- Developers: the overview's Δ calculation is a pure function (`scoreEntry` in `domain/stats.ts`, with a unit test),
  and context, imperium and alliance read a member's newest empire page through `latestEmpire` (`repo/empire.ts`)
  instead of their own queries.
- The own player of an alliance member is found the same way everywhere (own row and alliance in the statistics,
  imperium, own planets in the overview, comparison in the player details): the owner of a planet on the member's
  newest empire page, otherwise the player with their in-game name (also a former name), without one their hub
  username. Before, statistics and imperium only looked at the in-game name.
  - Developers: `memberPlayers`/`memberPlayer` (`repo/members.ts`) and `latestScores` (`repo/stats.ts`, newest score
    per player and category) replace four and three separate lookups.
- Empire live points:
  - The live fleet is anchored on the newest fleet or total statistics update. The total is synced far more often
    than the fleet category; its fleet is the total minus the other points of the first empire page after it. Before,
    ships built between an old fleet update and the next empire page were missing, so the live sum could fall below
    the statistics.
  - Live catch-up bonus: the maximum bonus (100 − the universe's `catchup_percent`) is at least the overview value
    when it cannot be derived, instead of falling back to 50 %. Universes with a higher maximum showed about half the
    real bonus.
- Developers: the server routes are split by topic (`routes/overview.ts`, `players.ts`, `spy.ts`, `galaxy.ts`,
  `reports.ts`, `deck.ts`, `imperium.ts`, shared helpers in `routes/util.ts`); statistics windows and the 6 h grid
  live in `domain/stats.ts`, the phalanx range in `domain/phalanx.ts` and the members' newest empire pages in
  `repo/empire.ts`.
- Developers: the sync is split up: `ingest.ts` (entry points: ingest, reparse, activity backfill), `store.ts`
  (writes the parsed records) and `repo/players.ts` (`Players`: finding and creating players and alliances by id or
  current/former name, shared with the routes).
- Battle report archive: reports of attackers shot down in the first round (the game shows "Contact with the attacking
  fleet was lost" instead of a report) are marked "no report" in the battle hall and the admin counts; before, the
  worker took this page for maintenance and paused the whole universe again and again.
- Developers: player status parsing is shared: `statusFromSpans` reads the status spans of statistics and galaxy
  pages, `UNIVERSE_JSON_STATUS` (`@pr0hub/core`) is the one table of universe.json status letters for import and
  export, and the activity mark behind planet names is one regular expression.
- Developers: spy report sections are recognized with `json_extract` instead of a text search, element ids and
  sections use the constants of `@pr0hub/core/tech` (new: `MOON_BASE`, `PHALANX`), and the battle hall query is
  written with its table alias instead of rewriting the SQL with a regular expression (which contained control
  characters and never matched).
- Admin: universe settings are validated: sizes (galaxies, systems, positions, fleet speed) must be whole numbers ≥ 1,
  distance factors numbers ≥ 0 and the circular options yes/no, so a typo no longer breaks distance, flight time and
  phalanx calculations.
- Large tables render faster: number and date formatters are created once per language instead of for every value,
  and sorting the overview by building, fleet or defense points no longer builds the tooltip texts for each comparison.
- Faster queries: "inactive since" in the overview no longer compares every status entry with every other, raids,
  recycling and expeditions use an index for their time range (migration `015`), and the session is only loaded for
  API requests, not for the static files.
- A player's spy reports are also found when the name in the report differs in upper/lower case, and are looked up
  through indexes instead of scanning all reports of the alliance.
- Sync: a pasted HTML page is loaded and turned into text once instead of up to four times.
- Galaxy browser, overview, raids and player details read the members' empire pages once per request instead of up
  to three times.
- Battle report archive: a report in the hall of several alliances of the same universe is fetched from the game once
  and archived for each of them. The search for the next report uses an index instead of scanning the whole hall
  every few seconds. Migration `014` turns the old status "no game URL" into pending.
- An older spy report synced later no longer changes the planet: owner, name and moon only follow a report that is
  newer than the system's galaxy view and the other reports of the position. Spy reports also find the player by a
  former name.
- Players only known by id from a universe.json ("Spieler #123") get their real name with the next statistics or
  galaxy paste, also from older data, and the placeholder no longer shows up as a former name or in the search.
  Migration `013` fixes players stored before; the universe.json download leaves placeholder alliance names out too.
- Synced game overview pages keep only the newest per member, empire pages the newest plus those of the last 7 days
  (the live fleet in the imperium needs the first empire page after the last fleet statistics update). Older pages
  were never read; migration `012` removes the ones stored so far.
- Login hardening: failed logins are also limited per IP (30 per 15 minutes, across all usernames), and passwords are
  checked asynchronously, so many login attempts no longer block the server.
- Pasted pages (raw data for reparsing) are deleted after 14 days (`RAW_RETENTION_DAYS`); uploaded universe.json files
  are no longer stored at all, only their result in the sync log. Synced data and statistics stay. The admin's sync
  log offers "Reparse" only for entries that still have their page.
- Fast navigation shows the data that was asked for last: stepping through the galaxy, switching the member in the
  imperium or deck, the category in the statistics, the player in the details or the universe no longer lets an older,
  slower answer overwrite the current one. Loading errors in the deck, expeditions, raids, hostile spying and the
  galaxy page are shown instead of failing silently.
  - Developers: `useLoader(fetch)` (`composables.ts`) gives `data`, `error` and `load()` and applies only the newest
    answer.
- Battle reports, expeditions, recycling and hostile spying synced once as HTML and once as text are stored once:
  the sync recognizes the copy by its content (two messages with different message ids still count twice, e.g.
  expeditions with the same result in the same second) and fills in the message/report id the text lacks. Migration
  `011` removes such copies stored before, so the expedition deck and raid totals no longer count them twice.
- The overview loads faster and no longer slows down as the round goes on: it reads only the last week of statistics
  (plus each player's newest score before it) instead of the whole history, and per position only the newest spy
  report per section instead of all reports. Players without statistics in the last week keep their latest points
  but get no Δ values.
- Overview: the planet view only warns about outdated total points; older fleet, research, building or defense
  statistics are still marked in the coverage tooltip, and the player view still warns about every category.
- Fixes from the code review:
  - A stored alliance the user is no longer a member of (removed, deleted, other account in the same browser) no
    longer locks the universe; the hub falls back to the first alliance.
  - Merging players keeps their activity log entries.
  - Raids, recycling and expeditions are summed per member instead of per display name (members with the same name
    or deleted users no longer fall together).
  - Hostile spying without a parsed time is listed again.
  - Alliance admins can't remove or demote the last admin of their alliance.
  - Player notes (max. 5000 characters) and deck settings are validated; negative limits no longer lift the limit of
    the spy report lists.
  - The planet action menu no longer leaves its listeners behind when closed right after opening.
  - Faster sync: SQL statements are compiled once and reused (a universe.json import prepared them per planet),
    time zone formatters are cached, and a galaxy view reads the system's planets once.
  - Developers: migration `010` drops two indexes that duplicated the tables' `UNIQUE` constraints.
- The battle report archive pauses per universe: a universe whose game is unreachable (e.g. maintenance) no longer
  blocks the others. The admin page lists each paused or stopped universe with its error.
- The remaining wide tables become cards on mobile: statistics, battle hall, raids, expeditions, expedition deck,
  hostile activity, the planets in the player details and the admin tables. Each row shows its title (e.g. player or
  time and target) and below it "label … value" pairs in two columns.
  - Developers: `v-stack` (`composables.ts`) on a `table.data` copies the column headers into the cells; `v-stack="n"`
    puts the first n cells into the title line, `m-wide` cells take a whole line and `m-hide` cells are left out.
- Planets, fleet and research on mobile show one card per planet or member with the levels/counts as a grid
  (fleets with full names in two columns) and a sort selection instead of the wide tables.
- Spy reports on mobile: the recent reports are a two-line list, the spy history shows one block per report with
  name and value (and the change) per entry, like the report in the game; also in the player details.
- Overview on mobile shows a two-line list instead of the wide tables: player, alliance, coordinates and actions,
  below them points, Δ6h, spy age and resource sum plus the value the list is sorted by. Sorting is a selection
  above the list, tapping the values shows all of them. The player view shows the five categories with their Δ,
  and the filters beyond the player search fold away behind a "Filters" button. The desktop tables are unchanged.
- Imperium on mobile shows cards instead of the wide planet table: totals first, then one card per planet (moons
  marked blue), with the queues and their countdowns as lines and each resource as value and storage with a fill
  bar and "full in …" instead of a tooltip. The desktop table is unchanged.
- Imperium: the live points table no longer runs past the screen edge on mobile; the "without fleets in flight" note
  wraps and the table scrolls inside its card if needed.
- Sync: the galaxy view can be pasted as copied text. The copy has no galaxy/system, so the sync form asks for
  them ("1:234") and counts the system up after saving, for the next system. Players are matched by name; the same
  input also completes copied galaxy HTML without its form.
- Sync: the game overview can be pasted as copied text (no HTML needed, e.g. on mobile browsers); queues, the
  current planet or moon, the server time and the catch-up bonus are read from the text. Remaining times of the
  other planets are rounded as shown in game.
- Sync: the preview button is gone; the preview also follows typed or edited text automatically (after a short pause),
  as it already did for pasting and file uploads.
- Overview galaxy filter is a selection of the universe's galaxies and hidden in universes with a single galaxy;
  a stored galaxy that does not exist in the universe no longer hides all planets.
- The overview table is always shown, like in the FF-Hub: every known player (also only from galaxy views or spy
  reports) is listed with the latest points available, missing statistics just leave their columns empty.
- Overview Δ columns follow the 6 h statistics grid like the FF-Hub: each column is one section (0, 6, 12, 18 o'clock)
  back from the newest synced update. A missed update no longer shifts the older columns; the change across the gap
  shows in the newer column and the spanned column stays empty. Updates off the grid (test server) count for the
  section they fall into.
- Empire live points show the catch-up bonus: the value from the synced game overview next to a live value computed
  from the live points against the player with the most weighted points (buildings ×1, research ×0.8, fleet ×0.6),
  like the game's formula. The overview parser now reads the bonus line.
- Docs: `CONTRIBUTING.md` (pull request workflow, guidelines) and `CODEOWNERS` requiring the maintainer's review.
- Docs: README gets a tech stack overview and more development notes (commands, parsers, migrations, group context, locales).
- Docs: personal rules (such as the commit author) move from `CLAUDE.md` to a gitignored `CLAUDE.local.md`.
- Docs: README in English with an updated feature list and a link to the pr0game source on Codeberg; this changelog; `CLAUDE.md` with the repository rules.
- Add the MIT license.
- CI: after green tests on `main`, trigger the deployment via `repository_dispatch` (target repository and token are secrets) instead of deploying from this repository.
- Ingest API: drop the unused `url` field.
- Quick sync: series mode – after saving, "next page" reads the clipboard again.
- Mobile tab bar: my empire and activity instead of galaxy and spy reports.
- Mobile UI:
  - Top bar and bottom tab bar below 800 px; the sidebar becomes a flyout drawer behind "More".
  - Quick sync bottom sheet with paste from clipboard; the sync logic is shared with the sync page.
  - Galaxy browser: position cards instead of the wide table, swipe and a step bar to change systems, the system strip as a drag scrubber, collapsible phalanx list.
  - Touch fixes: tooltips as a sheet, larger menu targets, 16 px inputs, scrollable tabs and admin tables.
- Battle report crawler: backs off while the game is unreachable and pauses after `CRAWLER_GIVE_UP_HOURS`; the admin page shows the archive state and can resume the worker.
- Localization: web app in German and English, language per user; server errors carry stable codes. The galaxy freshness map moved to the bottom of the galaxy page.
- Live points on the empire page, overview deltas per statistics update, pirate language ("pi") of the SetSail theme, element costs for shield domes, special defenses and missiles.

## 2026-10-21

- Accounts and admin: users can change their username, admins can rename users, universe settings and the expedition deck are edited with form fields.
- New menu structure with SVG icons; "Paste" renamed to "Sync" with the universe.json upload on that page.
- Parser: English date format and battle summaries, honor points ranking, alliance rankings with member counts, moon names.
- universe.json download, statistics page, expedition deck reset and manual events, expedition yields per member.
- Code review fixes: login rate limit and hardening, input validation in the admin API, reparse without uploader, deck regeneration, robust URL parsing, escaped search wildcards.
- Commit the generated element data.
- Initial version: parser package (DE/EN, HTML/source/plain text), Fastify + SQLite server and Vue SPA; sync of statistics, messages, galaxy, empire, overview and battle hall; overview, empire, galaxy browser, activity, alliance, spy history, raids, expeditions and expedition deck; battle hall archive with crawler; invite-based accounts and admin tools; Dockerfile and CI.
