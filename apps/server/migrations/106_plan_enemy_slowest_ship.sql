-- Retime plans: the slowest ship of the followed enemy fleet entered by hand, for attacks whose ships the overview
-- does not show (espionage technology too low); the speed candidates then follow it.
ALTER TABLE attack_plan_enemy ADD COLUMN slowest_ship INTEGER;
