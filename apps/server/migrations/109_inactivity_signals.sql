-- Inactivity signals precomputed per group (repo/inactivityCache.ts): the expensive part of the inactivity of every
-- player, kept until data it is made of changes. One row per group and production settings of the viewer
-- (`eco_key`: resource speed and storage factor); `dirty` is set by the triggers below on every change of a table
-- the signals are read from, whatever code path wrote it.
CREATE TABLE inactivity_signals (
  group_id INTEGER NOT NULL REFERENCES groups(id) ON DELETE CASCADE,
  eco_key TEXT NOT NULL,
  version INTEGER NOT NULL,
  as_of INTEGER NOT NULL,
  stamp INTEGER NOT NULL,
  dirty INTEGER NOT NULL DEFAULT 0,
  data TEXT NOT NULL,
  PRIMARY KEY (group_id, eco_key)
);

CREATE TRIGGER inactivity_dirty_players_insert AFTER INSERT ON players
  WHEN EXISTS (SELECT 1 FROM inactivity_signals WHERE dirty = 0) BEGIN
  UPDATE inactivity_signals SET dirty = 1 WHERE dirty = 0 AND group_id = NEW.group_id;
END;

CREATE TRIGGER inactivity_dirty_players_update AFTER UPDATE OF status, name, group_id ON players
  WHEN EXISTS (SELECT 1 FROM inactivity_signals WHERE dirty = 0) BEGIN
  UPDATE inactivity_signals SET dirty = 1 WHERE dirty = 0 AND group_id IN (OLD.group_id, NEW.group_id);
END;

CREATE TRIGGER inactivity_dirty_players_delete AFTER DELETE ON players
  WHEN EXISTS (SELECT 1 FROM inactivity_signals WHERE dirty = 0) BEGIN
  UPDATE inactivity_signals SET dirty = 1 WHERE dirty = 0 AND group_id = OLD.group_id;
END;

CREATE TRIGGER inactivity_dirty_hostile_spying_insert AFTER INSERT ON hostile_spying
  WHEN EXISTS (SELECT 1 FROM inactivity_signals WHERE dirty = 0) BEGIN
  UPDATE inactivity_signals SET dirty = 1 WHERE dirty = 0 AND group_id = NEW.group_id;
END;

CREATE TRIGGER inactivity_dirty_hostile_spying_update AFTER UPDATE ON hostile_spying
  WHEN EXISTS (SELECT 1 FROM inactivity_signals WHERE dirty = 0) BEGIN
  UPDATE inactivity_signals SET dirty = 1 WHERE dirty = 0 AND group_id IN (OLD.group_id, NEW.group_id);
END;

CREATE TRIGGER inactivity_dirty_hostile_spying_delete AFTER DELETE ON hostile_spying
  WHEN EXISTS (SELECT 1 FROM inactivity_signals WHERE dirty = 0) BEGIN
  UPDATE inactivity_signals SET dirty = 1 WHERE dirty = 0 AND group_id = OLD.group_id;
END;

CREATE TRIGGER inactivity_dirty_combat_reports_insert AFTER INSERT ON combat_reports
  WHEN EXISTS (SELECT 1 FROM inactivity_signals WHERE dirty = 0) BEGIN
  UPDATE inactivity_signals SET dirty = 1 WHERE dirty = 0 AND group_id = NEW.group_id;
END;

CREATE TRIGGER inactivity_dirty_combat_reports_update AFTER UPDATE OF time, fleets ON combat_reports
  WHEN EXISTS (SELECT 1 FROM inactivity_signals WHERE dirty = 0) BEGIN
  UPDATE inactivity_signals SET dirty = 1 WHERE dirty = 0 AND group_id IN (OLD.group_id, NEW.group_id);
END;

CREATE TRIGGER inactivity_dirty_combat_reports_delete AFTER DELETE ON combat_reports
  WHEN EXISTS (SELECT 1 FROM inactivity_signals WHERE dirty = 0) BEGIN
  UPDATE inactivity_signals SET dirty = 1 WHERE dirty = 0 AND group_id = OLD.group_id;
END;

CREATE TRIGGER inactivity_dirty_battle_hall_insert AFTER INSERT ON battle_hall
  WHEN EXISTS (SELECT 1 FROM inactivity_signals WHERE dirty = 0) BEGIN
  UPDATE inactivity_signals SET dirty = 1 WHERE dirty = 0 AND group_id = NEW.group_id;
END;

CREATE TRIGGER inactivity_dirty_battle_hall_update AFTER UPDATE OF time, attackers ON battle_hall
  WHEN EXISTS (SELECT 1 FROM inactivity_signals WHERE dirty = 0) BEGIN
  UPDATE inactivity_signals SET dirty = 1 WHERE dirty = 0 AND group_id IN (OLD.group_id, NEW.group_id);
END;

CREATE TRIGGER inactivity_dirty_battle_hall_delete AFTER DELETE ON battle_hall
  WHEN EXISTS (SELECT 1 FROM inactivity_signals WHERE dirty = 0) BEGIN
  UPDATE inactivity_signals SET dirty = 1 WHERE dirty = 0 AND group_id = OLD.group_id;
END;

CREATE TRIGGER inactivity_dirty_player_messages_insert AFTER INSERT ON player_messages
  WHEN EXISTS (SELECT 1 FROM inactivity_signals WHERE dirty = 0) BEGIN
  UPDATE inactivity_signals SET dirty = 1 WHERE dirty = 0 AND group_id = NEW.group_id;
END;

CREATE TRIGGER inactivity_dirty_player_messages_update AFTER UPDATE OF time, from_name, share, user_id ON player_messages
  WHEN EXISTS (SELECT 1 FROM inactivity_signals WHERE dirty = 0) BEGIN
  UPDATE inactivity_signals SET dirty = 1 WHERE dirty = 0 AND group_id IN (OLD.group_id, NEW.group_id);
END;

CREATE TRIGGER inactivity_dirty_player_messages_delete AFTER DELETE ON player_messages
  WHEN EXISTS (SELECT 1 FROM inactivity_signals WHERE dirty = 0) BEGIN
  UPDATE inactivity_signals SET dirty = 1 WHERE dirty = 0 AND group_id = OLD.group_id;
END;

CREATE TRIGGER inactivity_dirty_player_activity_insert AFTER INSERT ON player_activity
  WHEN EXISTS (SELECT 1 FROM inactivity_signals WHERE dirty = 0) BEGIN
  UPDATE inactivity_signals SET dirty = 1 WHERE dirty = 0 AND group_id = NEW.group_id;
END;

CREATE TRIGGER inactivity_dirty_player_activity_update AFTER UPDATE ON player_activity
  WHEN EXISTS (SELECT 1 FROM inactivity_signals WHERE dirty = 0) BEGIN
  UPDATE inactivity_signals SET dirty = 1 WHERE dirty = 0 AND group_id IN (OLD.group_id, NEW.group_id);
END;

CREATE TRIGGER inactivity_dirty_player_activity_delete AFTER DELETE ON player_activity
  WHEN EXISTS (SELECT 1 FROM inactivity_signals WHERE dirty = 0) BEGIN
  UPDATE inactivity_signals SET dirty = 1 WHERE dirty = 0 AND group_id = OLD.group_id;
END;

CREATE TRIGGER inactivity_dirty_spy_reports_insert AFTER INSERT ON spy_reports
  WHEN EXISTS (SELECT 1 FROM inactivity_signals WHERE dirty = 0) BEGIN
  UPDATE inactivity_signals SET dirty = 1 WHERE dirty = 0 AND group_id = NEW.group_id;
END;

CREATE TRIGGER inactivity_dirty_spy_reports_update AFTER UPDATE ON spy_reports
  WHEN EXISTS (SELECT 1 FROM inactivity_signals WHERE dirty = 0) BEGIN
  UPDATE inactivity_signals SET dirty = 1 WHERE dirty = 0 AND group_id IN (OLD.group_id, NEW.group_id);
END;

CREATE TRIGGER inactivity_dirty_spy_reports_delete AFTER DELETE ON spy_reports
  WHEN EXISTS (SELECT 1 FROM inactivity_signals WHERE dirty = 0) BEGIN
  UPDATE inactivity_signals SET dirty = 1 WHERE dirty = 0 AND group_id = OLD.group_id;
END;

CREATE TRIGGER inactivity_dirty_battle_reports_insert AFTER INSERT ON battle_reports
  WHEN EXISTS (SELECT 1 FROM inactivity_signals WHERE dirty = 0) BEGIN
  UPDATE inactivity_signals SET dirty = 1 WHERE dirty = 0 AND group_id = NEW.group_id;
END;

CREATE TRIGGER inactivity_dirty_battle_reports_update AFTER UPDATE ON battle_reports
  WHEN EXISTS (SELECT 1 FROM inactivity_signals WHERE dirty = 0) BEGIN
  UPDATE inactivity_signals SET dirty = 1 WHERE dirty = 0 AND group_id IN (OLD.group_id, NEW.group_id);
END;

CREATE TRIGGER inactivity_dirty_battle_reports_delete AFTER DELETE ON battle_reports
  WHEN EXISTS (SELECT 1 FROM inactivity_signals WHERE dirty = 0) BEGIN
  UPDATE inactivity_signals SET dirty = 1 WHERE dirty = 0 AND group_id = OLD.group_id;
END;

CREATE TRIGGER inactivity_dirty_planets_insert AFTER INSERT ON planets
  WHEN EXISTS (SELECT 1 FROM inactivity_signals WHERE dirty = 0) BEGIN
  UPDATE inactivity_signals SET dirty = 1 WHERE dirty = 0 AND group_id = NEW.group_id;
END;

CREATE TRIGGER inactivity_dirty_planets_update AFTER UPDATE OF g, s, p, player_id ON planets
  WHEN EXISTS (SELECT 1 FROM inactivity_signals WHERE dirty = 0) BEGIN
  UPDATE inactivity_signals SET dirty = 1 WHERE dirty = 0 AND group_id IN (OLD.group_id, NEW.group_id);
END;

CREATE TRIGGER inactivity_dirty_planets_delete AFTER DELETE ON planets
  WHEN EXISTS (SELECT 1 FROM inactivity_signals WHERE dirty = 0) BEGIN
  UPDATE inactivity_signals SET dirty = 1 WHERE dirty = 0 AND group_id = OLD.group_id;
END;

CREATE TRIGGER inactivity_dirty_empire_snapshots_insert AFTER INSERT ON empire_snapshots
  WHEN EXISTS (SELECT 1 FROM inactivity_signals WHERE dirty = 0) BEGIN
  UPDATE inactivity_signals SET dirty = 1 WHERE dirty = 0 AND group_id = NEW.group_id;
END;

CREATE TRIGGER inactivity_dirty_empire_snapshots_update AFTER UPDATE ON empire_snapshots
  WHEN EXISTS (SELECT 1 FROM inactivity_signals WHERE dirty = 0) BEGIN
  UPDATE inactivity_signals SET dirty = 1 WHERE dirty = 0 AND group_id IN (OLD.group_id, NEW.group_id);
END;

CREATE TRIGGER inactivity_dirty_empire_snapshots_delete AFTER DELETE ON empire_snapshots
  WHEN EXISTS (SELECT 1 FROM inactivity_signals WHERE dirty = 0) BEGIN
  UPDATE inactivity_signals SET dirty = 1 WHERE dirty = 0 AND group_id = OLD.group_id;
END;

CREATE TRIGGER inactivity_dirty_stat_snapshots_insert AFTER INSERT ON stat_snapshots
  WHEN EXISTS (SELECT 1 FROM inactivity_signals WHERE dirty = 0) BEGIN
  UPDATE inactivity_signals SET dirty = 1 WHERE dirty = 0 AND group_id = NEW.group_id;
END;

CREATE TRIGGER inactivity_dirty_stat_snapshots_update AFTER UPDATE ON stat_snapshots
  WHEN EXISTS (SELECT 1 FROM inactivity_signals WHERE dirty = 0) BEGIN
  UPDATE inactivity_signals SET dirty = 1 WHERE dirty = 0 AND group_id IN (OLD.group_id, NEW.group_id);
END;

CREATE TRIGGER inactivity_dirty_stat_snapshots_delete AFTER DELETE ON stat_snapshots
  WHEN EXISTS (SELECT 1 FROM inactivity_signals WHERE dirty = 0) BEGIN
  UPDATE inactivity_signals SET dirty = 1 WHERE dirty = 0 AND group_id = OLD.group_id;
END;

CREATE TRIGGER inactivity_dirty_group_members_insert AFTER INSERT ON group_members
  WHEN EXISTS (SELECT 1 FROM inactivity_signals WHERE dirty = 0) BEGIN
  UPDATE inactivity_signals SET dirty = 1 WHERE dirty = 0 AND group_id = NEW.group_id;
END;

CREATE TRIGGER inactivity_dirty_group_members_delete AFTER DELETE ON group_members
  WHEN EXISTS (SELECT 1 FROM inactivity_signals WHERE dirty = 0) BEGIN
  UPDATE inactivity_signals SET dirty = 1 WHERE dirty = 0 AND group_id = OLD.group_id;
END;

CREATE TRIGGER inactivity_dirty_player_aliases_insert AFTER INSERT ON player_aliases
  WHEN EXISTS (SELECT 1 FROM inactivity_signals WHERE dirty = 0) BEGIN
  UPDATE inactivity_signals SET dirty = 1 WHERE dirty = 0 AND group_id = (SELECT group_id FROM players WHERE id = NEW.player_id);
END;

CREATE TRIGGER inactivity_dirty_player_aliases_update AFTER UPDATE ON player_aliases
  WHEN EXISTS (SELECT 1 FROM inactivity_signals WHERE dirty = 0) BEGIN
  UPDATE inactivity_signals SET dirty = 1 WHERE dirty = 0 AND group_id IN (SELECT group_id FROM players WHERE id IN (OLD.player_id, NEW.player_id));
END;

CREATE TRIGGER inactivity_dirty_player_aliases_delete AFTER DELETE ON player_aliases
  WHEN EXISTS (SELECT 1 FROM inactivity_signals WHERE dirty = 0) BEGIN
  UPDATE inactivity_signals SET dirty = 1 WHERE dirty = 0 AND group_id = (SELECT group_id FROM players WHERE id = OLD.player_id);
END;

CREATE TRIGGER inactivity_dirty_player_status_log_insert AFTER INSERT ON player_status_log
  WHEN EXISTS (SELECT 1 FROM inactivity_signals WHERE dirty = 0) BEGIN
  UPDATE inactivity_signals SET dirty = 1 WHERE dirty = 0 AND group_id = (SELECT group_id FROM players WHERE id = NEW.player_id);
END;

CREATE TRIGGER inactivity_dirty_player_status_log_update AFTER UPDATE ON player_status_log
  WHEN EXISTS (SELECT 1 FROM inactivity_signals WHERE dirty = 0) BEGIN
  UPDATE inactivity_signals SET dirty = 1 WHERE dirty = 0 AND group_id IN (SELECT group_id FROM players WHERE id IN (OLD.player_id, NEW.player_id));
END;

CREATE TRIGGER inactivity_dirty_player_status_log_delete AFTER DELETE ON player_status_log
  WHEN EXISTS (SELECT 1 FROM inactivity_signals WHERE dirty = 0) BEGIN
  UPDATE inactivity_signals SET dirty = 1 WHERE dirty = 0 AND group_id = (SELECT group_id FROM players WHERE id = OLD.player_id);
END;

CREATE TRIGGER inactivity_dirty_player_scores_insert AFTER INSERT ON player_scores
  WHEN EXISTS (SELECT 1 FROM inactivity_signals WHERE dirty = 0) BEGIN
  UPDATE inactivity_signals SET dirty = 1 WHERE dirty = 0 AND group_id = (SELECT group_id FROM stat_snapshots WHERE id = NEW.snapshot_id);
END;

CREATE TRIGGER inactivity_dirty_player_scores_update AFTER UPDATE ON player_scores
  WHEN EXISTS (SELECT 1 FROM inactivity_signals WHERE dirty = 0) BEGIN
  UPDATE inactivity_signals SET dirty = 1 WHERE dirty = 0 AND group_id IN (SELECT group_id FROM stat_snapshots WHERE id IN (OLD.snapshot_id, NEW.snapshot_id));
END;

CREATE TRIGGER inactivity_dirty_player_scores_delete AFTER DELETE ON player_scores
  WHEN EXISTS (SELECT 1 FROM inactivity_signals WHERE dirty = 0) BEGIN
  UPDATE inactivity_signals SET dirty = 1 WHERE dirty = 0 AND group_id = (SELECT group_id FROM stat_snapshots WHERE id = OLD.snapshot_id);
END;

CREATE TRIGGER inactivity_dirty_users_message_share AFTER UPDATE OF message_share ON users
  WHEN EXISTS (SELECT 1 FROM inactivity_signals WHERE dirty = 0) BEGIN
  UPDATE inactivity_signals SET dirty = 1 WHERE dirty = 0 AND group_id IN (SELECT group_id FROM group_members WHERE user_id = NEW.id);
END;

CREATE TRIGGER inactivity_dirty_universes_update AFTER UPDATE ON universes
  WHEN EXISTS (SELECT 1 FROM inactivity_signals WHERE dirty = 0) BEGIN
  UPDATE inactivity_signals SET dirty = 1 WHERE dirty = 0 AND group_id IN (SELECT id FROM groups WHERE universe_id = NEW.id);
END;
