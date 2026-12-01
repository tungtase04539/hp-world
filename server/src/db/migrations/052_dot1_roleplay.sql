-- 052_dot1_roleplay.sql — D1-8: role-play wardrobe stored on the character (DOT1_SPEC §2.5, §2.8 "Nhập vai").
-- The two spare appearance bytes (b4 = outfit, b7 = prop) are DERIVED from these columns at admit, so a legacy random
-- byte never shows up as a costume. 0 = everyday clothes / empty hands. Level-1 play carries no money and no powers.
ALTER TABLE characters ADD COLUMN rp_outfit smallint NOT NULL DEFAULT 0 CHECK (rp_outfit BETWEEN 0 AND 12);
ALTER TABLE characters ADD COLUMN rp_prop smallint NOT NULL DEFAULT 0 CHECK (rp_prop BETWEEN 0 AND 12);
