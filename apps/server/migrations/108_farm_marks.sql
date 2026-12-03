-- A member's own farm list: planets and moons they keep farming (inactive players the game does not flag yet, say).
-- Unlike a claim it does not run out and does not block the target for the others.
CREATE TABLE farm_marks (
  id INTEGER PRIMARY KEY,
  group_id INTEGER NOT NULL REFERENCES groups(id) ON DELETE CASCADE,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  g INTEGER NOT NULL,
  s INTEGER NOT NULL,
  p INTEGER NOT NULL,
  planet_type TEXT NOT NULL CHECK (planet_type IN ('planet', 'moon')),
  note TEXT,
  created_at INTEGER NOT NULL DEFAULT (unixepoch()),
  UNIQUE (group_id, user_id, g, s, p, planet_type)
);
