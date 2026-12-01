ALTER TABLE characters ADD COLUMN n1_gender smallint NOT NULL DEFAULT 0 CHECK (n1_gender IN (0, 1));
