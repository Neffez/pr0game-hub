-- Messages a member sent were stored with the member as their recipient when the game showed no recipient line, so
-- they appeared twice (next to the copy with recipients) and joined conversations with other partners.
-- Copies of the same message with recipients make them redundant.
DELETE FROM player_messages
WHERE json_array_length(recipients) = 1
  AND lower(json_extract(recipients, '$[0].name')) = lower(from_name)
  AND EXISTS (
    SELECT 1 FROM player_messages o
    WHERE o.group_id = player_messages.group_id AND o.user_id = player_messages.user_id AND o.id <> player_messages.id
      AND o.time = player_messages.time AND o.from_name = player_messages.from_name
      AND o.subject = player_messages.subject AND o.body = player_messages.body
  );
-- The others: recipient from the other side of the member's thread, else unknown.
UPDATE player_messages
SET recipients = COALESCE(
  (SELECT json_array(json_object('name', o.from_name, 'coords', o.from_coords)) FROM player_messages o
   WHERE o.group_id = player_messages.group_id AND o.user_id = player_messages.user_id AND o.thread = player_messages.thread
     AND lower(o.from_name) <> lower(player_messages.from_name)
   ORDER BY o.time DESC LIMIT 1),
  '[]')
WHERE json_array_length(recipients) = 1
  AND lower(json_extract(recipients, '$[0].name')) = lower(from_name);
