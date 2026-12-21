-- A counter per group that every change of what the overview's planet list is built from raises (planets, spy and
-- battle reports, the members' empire pages, membership and players). The list is kept in memory while the counter
-- stays (routes/overview.ts `planetRows`, repo/versions.ts); the triggers catch every write.
CREATE TABLE planet_list_versions (
  group_id INTEGER PRIMARY KEY REFERENCES groups(id) ON DELETE CASCADE,
  version INTEGER NOT NULL
);

CREATE TRIGGER planet_list_versions_planets_insert AFTER INSERT ON planets BEGIN
  INSERT INTO planet_list_versions (group_id, version) SELECT id, 1 FROM groups WHERE id = NEW.group_id
    ON CONFLICT (group_id) DO UPDATE SET version = version + 1;
END;

CREATE TRIGGER planet_list_versions_planets_update AFTER UPDATE ON planets BEGIN
  INSERT INTO planet_list_versions (group_id, version) SELECT id, 1 FROM groups WHERE id = OLD.group_id OR id = NEW.group_id
    ON CONFLICT (group_id) DO UPDATE SET version = version + 1;
END;

CREATE TRIGGER planet_list_versions_planets_delete AFTER DELETE ON planets BEGIN
  INSERT INTO planet_list_versions (group_id, version) SELECT id, 1 FROM groups WHERE id = OLD.group_id
    ON CONFLICT (group_id) DO UPDATE SET version = version + 1;
END;

CREATE TRIGGER planet_list_versions_spy_reports_insert AFTER INSERT ON spy_reports BEGIN
  INSERT INTO planet_list_versions (group_id, version) SELECT id, 1 FROM groups WHERE id = NEW.group_id
    ON CONFLICT (group_id) DO UPDATE SET version = version + 1;
END;

CREATE TRIGGER planet_list_versions_spy_reports_update AFTER UPDATE ON spy_reports BEGIN
  INSERT INTO planet_list_versions (group_id, version) SELECT id, 1 FROM groups WHERE id = OLD.group_id OR id = NEW.group_id
    ON CONFLICT (group_id) DO UPDATE SET version = version + 1;
END;

CREATE TRIGGER planet_list_versions_spy_reports_delete AFTER DELETE ON spy_reports BEGIN
  INSERT INTO planet_list_versions (group_id, version) SELECT id, 1 FROM groups WHERE id = OLD.group_id
    ON CONFLICT (group_id) DO UPDATE SET version = version + 1;
END;

CREATE TRIGGER planet_list_versions_battle_reports_insert AFTER INSERT ON battle_reports BEGIN
  INSERT INTO planet_list_versions (group_id, version) SELECT id, 1 FROM groups WHERE id = NEW.group_id
    ON CONFLICT (group_id) DO UPDATE SET version = version + 1;
END;

CREATE TRIGGER planet_list_versions_battle_reports_update AFTER UPDATE ON battle_reports BEGIN
  INSERT INTO planet_list_versions (group_id, version) SELECT id, 1 FROM groups WHERE id = OLD.group_id OR id = NEW.group_id
    ON CONFLICT (group_id) DO UPDATE SET version = version + 1;
END;

CREATE TRIGGER planet_list_versions_battle_reports_delete AFTER DELETE ON battle_reports BEGIN
  INSERT INTO planet_list_versions (group_id, version) SELECT id, 1 FROM groups WHERE id = OLD.group_id
    ON CONFLICT (group_id) DO UPDATE SET version = version + 1;
END;

CREATE TRIGGER planet_list_versions_empire_snapshots_insert AFTER INSERT ON empire_snapshots BEGIN
  INSERT INTO planet_list_versions (group_id, version) SELECT id, 1 FROM groups WHERE id = NEW.group_id
    ON CONFLICT (group_id) DO UPDATE SET version = version + 1;
END;

CREATE TRIGGER planet_list_versions_empire_snapshots_update AFTER UPDATE ON empire_snapshots BEGIN
  INSERT INTO planet_list_versions (group_id, version) SELECT id, 1 FROM groups WHERE id = OLD.group_id OR id = NEW.group_id
    ON CONFLICT (group_id) DO UPDATE SET version = version + 1;
END;

CREATE TRIGGER planet_list_versions_empire_snapshots_delete AFTER DELETE ON empire_snapshots BEGIN
  INSERT INTO planet_list_versions (group_id, version) SELECT id, 1 FROM groups WHERE id = OLD.group_id
    ON CONFLICT (group_id) DO UPDATE SET version = version + 1;
END;

CREATE TRIGGER planet_list_versions_group_members_insert AFTER INSERT ON group_members BEGIN
  INSERT INTO planet_list_versions (group_id, version) SELECT id, 1 FROM groups WHERE id = NEW.group_id
    ON CONFLICT (group_id) DO UPDATE SET version = version + 1;
END;

CREATE TRIGGER planet_list_versions_group_members_update AFTER UPDATE ON group_members BEGIN
  INSERT INTO planet_list_versions (group_id, version) SELECT id, 1 FROM groups WHERE id = OLD.group_id OR id = NEW.group_id
    ON CONFLICT (group_id) DO UPDATE SET version = version + 1;
END;

CREATE TRIGGER planet_list_versions_group_members_delete AFTER DELETE ON group_members BEGIN
  INSERT INTO planet_list_versions (group_id, version) SELECT id, 1 FROM groups WHERE id = OLD.group_id
    ON CONFLICT (group_id) DO UPDATE SET version = version + 1;
END;

CREATE TRIGGER planet_list_versions_players_insert AFTER INSERT ON players BEGIN
  INSERT INTO planet_list_versions (group_id, version) SELECT id, 1 FROM groups WHERE id = NEW.group_id
    ON CONFLICT (group_id) DO UPDATE SET version = version + 1;
END;

CREATE TRIGGER planet_list_versions_players_update AFTER UPDATE ON players BEGIN
  INSERT INTO planet_list_versions (group_id, version) SELECT id, 1 FROM groups WHERE id = OLD.group_id OR id = NEW.group_id
    ON CONFLICT (group_id) DO UPDATE SET version = version + 1;
END;

CREATE TRIGGER planet_list_versions_players_delete AFTER DELETE ON players BEGIN
  INSERT INTO planet_list_versions (group_id, version) SELECT id, 1 FROM groups WHERE id = OLD.group_id
    ON CONFLICT (group_id) DO UPDATE SET version = version + 1;
END;

-- members without a player found by planet are matched by their login name
CREATE TRIGGER planet_list_versions_users_username AFTER UPDATE OF username ON users BEGIN
  INSERT INTO planet_list_versions (group_id, version) SELECT group_id, 1 FROM group_members WHERE user_id = NEW.id
    ON CONFLICT (group_id) DO UPDATE SET version = version + 1;
END;

-- former names of players match members by name too
CREATE TRIGGER planet_list_versions_player_aliases_insert AFTER INSERT ON player_aliases BEGIN
  INSERT INTO planet_list_versions (group_id, version) SELECT group_id, 1 FROM players WHERE id = NEW.player_id
    ON CONFLICT (group_id) DO UPDATE SET version = version + 1;
END;

CREATE TRIGGER planet_list_versions_player_aliases_update AFTER UPDATE ON player_aliases BEGIN
  INSERT INTO planet_list_versions (group_id, version) SELECT DISTINCT group_id, 1 FROM players WHERE id IN (OLD.player_id, NEW.player_id)
    ON CONFLICT (group_id) DO UPDATE SET version = version + 1;
END;

CREATE TRIGGER planet_list_versions_player_aliases_delete AFTER DELETE ON player_aliases BEGIN
  INSERT INTO planet_list_versions (group_id, version) SELECT p.group_id, 1 FROM players p JOIN groups g ON g.id = p.group_id WHERE p.id = OLD.player_id
    ON CONFLICT (group_id) DO UPDATE SET version = version + 1;
END;
