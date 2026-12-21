-- Look of the hub per user: 'classic' (the default) or 'space' (the style of the pr0game tools)
ALTER TABLE users ADD COLUMN theme TEXT NOT NULL DEFAULT 'classic' CHECK (theme IN ('classic', 'space'));
