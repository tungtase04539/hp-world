CREATE TABLE IF NOT EXISTS ops_settings (id integer PRIMARY KEY, value text NOT NULL);
INSERT INTO ops_settings (id,value) VALUES (1,'{}') ON CONFLICT DO NOTHING;
CREATE TABLE IF NOT EXISTS registration_daily (day text NOT NULL, ip_hash text NOT NULL, n integer NOT NULL, PRIMARY KEY(day,ip_hash));
