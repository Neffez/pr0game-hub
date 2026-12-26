-- Activity mark of the galaxy view behind the planet name when the position was synced (`updated_at`): minutes since
-- the planet or its moon was last active, 0 for "(*)" (under 15 minutes), NULL without a mark or when the source has none.
ALTER TABLE planets ADD COLUMN activity INTEGER;
