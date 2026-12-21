-- A counter per group that every change of its statistics raises (player scores and their updates). What is worked
-- out from the score history (points stalls, the overview's Δ columns) is kept in memory while the counter stays
-- (repo/stats.ts `byScores`): the triggers catch every write, so no code path can forget to say so.
CREATE TABLE score_versions (
  group_id INTEGER PRIMARY KEY REFERENCES groups(id) ON DELETE CASCADE,
  version INTEGER NOT NULL
);

CREATE TRIGGER score_versions_snapshots_insert AFTER INSERT ON stat_snapshots BEGIN
  INSERT INTO score_versions (group_id, version) VALUES (NEW.group_id, 1)
    ON CONFLICT (group_id) DO UPDATE SET version = version + 1;
END;

CREATE TRIGGER score_versions_snapshots_update AFTER UPDATE ON stat_snapshots BEGIN
  INSERT INTO score_versions (group_id, version) SELECT id, 1 FROM groups WHERE id IN (OLD.group_id, NEW.group_id)
    ON CONFLICT (group_id) DO UPDATE SET version = version + 1;
END;

CREATE TRIGGER score_versions_snapshots_delete AFTER DELETE ON stat_snapshots BEGIN
  INSERT INTO score_versions (group_id, version) SELECT id, 1 FROM groups WHERE id = OLD.group_id
    ON CONFLICT (group_id) DO UPDATE SET version = version + 1;
END;

CREATE TRIGGER score_versions_scores_insert AFTER INSERT ON player_scores BEGIN
  INSERT INTO score_versions (group_id, version) SELECT s.group_id, 1 FROM stat_snapshots s JOIN groups g ON g.id = s.group_id WHERE s.id = NEW.snapshot_id
    ON CONFLICT (group_id) DO UPDATE SET version = version + 1;
END;

CREATE TRIGGER score_versions_scores_update AFTER UPDATE ON player_scores BEGIN
  INSERT INTO score_versions (group_id, version) SELECT DISTINCT s.group_id, 1 FROM stat_snapshots s JOIN groups g ON g.id = s.group_id WHERE s.id IN (OLD.snapshot_id, NEW.snapshot_id)
    ON CONFLICT (group_id) DO UPDATE SET version = version + 1;
END;

-- a score deleted with its update (cascade) may find no update any more: the update's own trigger counts. Joined
-- with `groups`: rows deleted with their group leave no counter behind.
CREATE TRIGGER score_versions_scores_delete AFTER DELETE ON player_scores BEGIN
  INSERT INTO score_versions (group_id, version) SELECT s.group_id, 1 FROM stat_snapshots s JOIN groups g ON g.id = s.group_id WHERE s.id = OLD.snapshot_id
    ON CONFLICT (group_id) DO UPDATE SET version = version + 1;
END;
