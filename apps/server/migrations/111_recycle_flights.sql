-- Recyclers flying home from a debris field as the member's fleet lists (overview) showed them: home planet, arrival
-- and the exact ships. Kept beyond the fleet lists (12 hours) for the recyclers' deuterium in the loot settlement.
CREATE TABLE recycle_flights (
  id INTEGER PRIMARY KEY,
  group_id INTEGER NOT NULL REFERENCES groups(id) ON DELETE CASCADE,
  user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  -- the debris field
  g INTEGER NOT NULL,
  s INTEGER NOT NULL,
  p INTEGER NOT NULL,
  home_g INTEGER NOT NULL,
  home_s INTEGER NOT NULL,
  home_p INTEGER NOT NULL,
  arrival INTEGER NOT NULL,
  -- element id -> amount
  ships TEXT NOT NULL,
  -- cargo when shown
  metal INTEGER,
  crystal INTEGER,
  created_at INTEGER NOT NULL DEFAULT (unixepoch())
);
CREATE INDEX recycle_flights_target ON recycle_flights (group_id, g, s, p, arrival);
