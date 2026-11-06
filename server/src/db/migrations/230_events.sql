-- G15 occurrence history only. No account link, fare receipt, ride or outbox.
-- Names follow the migration runner's search_path (public or game).
CREATE TABLE IF NOT EXISTS v2_street_events (
  occurrence_key text PRIMARY KEY CHECK (length(occurrence_key) BETWEEN 1 AND 160
    AND occurrence_key ~ '^k[1-8]\.-?[0-9]+\.[01]$'),
  area text NOT NULL CHECK (area ~ '^K[1-8]$'),
  type text NOT NULL CHECK (length(type) BETWEEN 1 AND 96 AND type ~ '^[a-z][a-z0-9_]*$'),
  game_day bigint NOT NULL CHECK (game_day BETWEEN -9007199254740991 AND 9007199254740991),
  start_hour integer NOT NULL CHECK (start_hour BETWEEN 0 AND 23),
  end_hour integer NOT NULL CHECK (end_hour BETWEEN 1 AND 24 AND end_hour > start_hour
    AND end_hour - start_hour BETWEEN 1 AND 3),
  started_at timestamptz,
  ended_at timestamptz,
  CHECK (ended_at IS NULL OR started_at IS NULL OR ended_at >= started_at)
);
CREATE INDEX IF NOT EXISTS v2_street_events_day_area_idx ON v2_street_events (game_day, area);
CREATE INDEX IF NOT EXISTS v2_street_events_open_idx ON v2_street_events (game_day, end_hour)
  WHERE ended_at IS NULL;
