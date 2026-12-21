-- Whether the user has chosen a look (at sign-up, in the hub's one-time introduction of the space look or in the
-- account settings); until then the hub presents the new look once. Who already picked space has chosen.
ALTER TABLE users ADD COLUMN theme_asked INTEGER NOT NULL DEFAULT 0;
UPDATE users SET theme_asked = 1 WHERE theme = 'space';
