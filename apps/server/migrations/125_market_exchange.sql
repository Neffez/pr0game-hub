-- The game's market is an anonymous exchange since its rework of January 2027. What the latest sync showed next to the
-- rate: the average of 7 days (metal and crystal per 1 deuterium) and the amounts on offer (NULL: fewer than three
-- players offer the resource, the game tells no amount then).
ALTER TABLE market_syncs ADD COLUMN reference_metal REAL;
ALTER TABLE market_syncs ADD COLUMN reference_crystal REAL;
ALTER TABLE market_syncs ADD COLUMN available_metal INTEGER;
ALTER TABLE market_syncs ADD COLUMN available_crystal INTEGER;
ALTER TABLE market_syncs ADD COLUMN available_deuterium INTEGER;

-- Closing rates of past days from the exchange's chart (first and last second of the day in the universe's time zone);
-- they fill the days without a rate of the group in the rate history.
CREATE TABLE market_daily_rates (
  group_id INTEGER NOT NULL REFERENCES groups(id) ON DELETE CASCADE,
  day_start INTEGER NOT NULL,
  day_end INTEGER NOT NULL,
  metal REAL NOT NULL,
  crystal REAL NOT NULL,
  PRIMARY KEY (group_id, day_start)
) WITHOUT ROWID;

-- Offers of other players are no longer shown by the game. The activity log keeps the ones it has noted.
DROP TABLE market_offers;
