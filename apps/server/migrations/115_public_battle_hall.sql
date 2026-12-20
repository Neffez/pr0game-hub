-- Public battle hall of each universe (index.php?page=battleHall, no login), kept per universe and independent of
-- groups: the source of the public battle charts of the tools. `last_seen` is the start of the last poll that listed
-- the entry (the current hall: the entries of the latest poll). `report` holds the battle report as its public page
-- shows it, as JSON without coordinates and research; `report_status` like battle_hall's (archived, gone, lost).
CREATE TABLE public_battle_hall (
  universe_id INTEGER NOT NULL REFERENCES universes(id) ON DELETE CASCADE,
  report_id TEXT NOT NULL,
  time INTEGER,
  attackers TEXT NOT NULL,
  defenders TEXT NOT NULL,
  winner TEXT,
  units INTEGER NOT NULL,
  memorial INTEGER NOT NULL DEFAULT 0,
  first_seen INTEGER NOT NULL DEFAULT (unixepoch()),
  last_seen INTEGER NOT NULL DEFAULT (unixepoch()),
  report TEXT,
  report_status TEXT,
  report_tries INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (universe_id, report_id)
);
CREATE INDEX public_battle_hall_units ON public_battle_hall (universe_id, units);
CREATE INDEX public_battle_hall_time ON public_battle_hall (universe_id, time);
