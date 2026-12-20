-- The universe as the game names it, for the public battle charts instead of the hub's own (internal) name and slug:
-- the game's universe id and its configured name (`uni_name`, not translated, e.g. "Universe 8" or a speed universe's
-- own name), read by the hall poller from the public battle hall's universe select, the id else from the game URL
-- (/uniN/).
ALTER TABLE universes ADD COLUMN game_uni INTEGER;
ALTER TABLE universes ADD COLUMN game_uni_name TEXT;
