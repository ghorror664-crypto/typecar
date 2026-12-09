-- NULL preserves the existing automatic choice of the highest unlocked frame.
ALTER TABLE typecar_pilots ADD COLUMN equipped_frame TEXT;
