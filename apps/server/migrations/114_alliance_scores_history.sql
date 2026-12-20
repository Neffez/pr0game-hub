-- The statistics change view looks up an alliance's score at a past statistics update: without an index on the
-- alliance that scans every alliance score row of the group once per alliance.
CREATE INDEX alliance_scores_alliance ON alliance_scores (alliance_id);
