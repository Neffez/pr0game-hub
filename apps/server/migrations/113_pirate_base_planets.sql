-- Spy reports of a pirate base (PvE, behind the planets of a system) mapped it as a planet. Slots behind the
-- universe's planet positions are no planets: drop them.
DELETE FROM planets
WHERE p > COALESCE(
  (SELECT json_extract(u.settings, '$.positions') FROM groups g JOIN universes u ON u.id = g.universe_id WHERE g.id = planets.group_id),
  15
);
-- the base's name took the place of the player in the report title
UPDATE spy_reports SET player_id = NULL
WHERE player_id IS NOT NULL AND p > COALESCE(
  (SELECT json_extract(u.settings, '$.positions') FROM groups g JOIN universes u ON u.id = g.universe_id WHERE g.id = spy_reports.group_id),
  15
);
