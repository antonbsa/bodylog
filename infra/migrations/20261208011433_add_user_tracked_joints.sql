-- NULL means no joint is tracked (ADR 0058)
ALTER TABLE users ADD COLUMN tracked_joints TEXT;
