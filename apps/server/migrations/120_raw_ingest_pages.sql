-- The pasted pages of the raw syncs move into a table of their own. In `raw_ingests` they sat in front of `summary`,
-- `created_at` and `synced_by`: reading those columns walked each row's page blobs, and a scan of the small columns
-- read the whole table (about 90 % of the database). Without them the sync list is a few megabytes and stays cached.
-- The list is rebuilt (DROP COLUMN would leave each shrunk row alone on its old page).
CREATE TABLE raw_ingests_new (
  id INTEGER PRIMARY KEY,
  group_id INTEGER NOT NULL REFERENCES groups(id) ON DELETE CASCADE,
  user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  synced_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
  source TEXT NOT NULL,
  page_type TEXT NOT NULL,
  url TEXT,
  summary TEXT,
  created_at INTEGER NOT NULL DEFAULT (unixepoch())
);
INSERT INTO raw_ingests_new (id, group_id, user_id, synced_by, source, page_type, url, summary, created_at)
  SELECT id, group_id, user_id, synced_by, source, page_type, url, summary, created_at FROM raw_ingests;

CREATE TABLE raw_ingest_pages (
  id INTEGER PRIMARY KEY REFERENCES raw_ingests(id) ON DELETE CASCADE,
  html_gz BLOB,
  text_gz BLOB
);
INSERT INTO raw_ingest_pages (id, html_gz, text_gz)
  SELECT id, html_gz, text_gz FROM raw_ingests WHERE html_gz IS NOT NULL OR text_gz IS NOT NULL;

DROP TABLE raw_ingests;
ALTER TABLE raw_ingests_new RENAME TO raw_ingests;
CREATE INDEX raw_ingests_group ON raw_ingests (group_id, created_at);
CREATE INDEX raw_ingests_created ON raw_ingests (created_at);
ANALYZE raw_ingests;
