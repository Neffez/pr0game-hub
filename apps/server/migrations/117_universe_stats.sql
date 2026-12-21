-- Archive of pr0game's public statistics files (stats_Universe_N.json): the game only serves the latest snapshot
-- (one a week old), so the hub keeps every snapshot it saw to compare weeks. Public game data, not a group's.
CREATE TABLE universe_stats (
  uni INTEGER NOT NULL,
  -- the snapshot's own time (`timestamp` of its rows, unix seconds)
  taken_at INTEGER NOT NULL,
  fetched_at INTEGER NOT NULL DEFAULT (unixepoch()),
  players INTEGER NOT NULL,
  -- the file as the game served it, gzip-compressed JSON
  data_gz BLOB NOT NULL,
  PRIMARY KEY (uni, taken_at)
);
