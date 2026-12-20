-- Battle reports with fleets holding at the attacked planet: their target was read from the first defender, the start
-- planet of a holding fleet. The game lists the attacked planet last; take its coordinates where the stored target is
-- the first defender's start planet and the last defender stands elsewhere.
CREATE TEMP TABLE hold_target AS
SELECT group_id, report_id, g, s, p, planet_type,
  (SELECT json_extract(f.value, '$[3]') FROM json_each(c.fleets) f WHERE json_extract(f.value, '$[0]') = 1 ORDER BY f.key LIMIT 1) AS first_from,
  (SELECT json_extract(f.value, '$[3]') FROM json_each(c.fleets) f WHERE json_extract(f.value, '$[0]') = 1 ORDER BY f.key DESC LIMIT 1) AS last_from
FROM combat_reports c
WHERE g IS NOT NULL AND json_valid(fleets);

DELETE FROM hold_target
WHERE first_from IS NULL OR last_from IS NULL OR first_from = last_from
  OR json_extract(first_from, '$[0]') <> g OR json_extract(first_from, '$[1]') <> s OR json_extract(first_from, '$[2]') <> p
  OR (CASE json_extract(first_from, '$[3]') WHEN 1 THEN 'moon' ELSE 'planet' END) <> planet_type;

UPDATE combat_reports AS c SET
  g = json_extract(h.last_from, '$[0]'),
  s = json_extract(h.last_from, '$[1]'),
  p = json_extract(h.last_from, '$[2]'),
  planet_type = CASE json_extract(h.last_from, '$[3]') WHEN 1 THEN 'moon' ELSE 'planet' END
FROM hold_target h
WHERE c.group_id = h.group_id AND c.report_id = h.report_id;

DROP TABLE hold_target;
