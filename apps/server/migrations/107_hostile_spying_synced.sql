-- When a foreign espionage message was synced: the sync streak counts the day of the sync like for the other
-- messages, not the day of the espionage (a message of a missed day synced the next day filled the gap). Older rows
-- only know the espionage time.
ALTER TABLE hostile_spying ADD COLUMN created_at INTEGER;
UPDATE hostile_spying SET created_at = time;
