-- One row per recorded joint; a joint without a row is not recorded. No user_id: the owner is the measurement's user
CREATE TABLE measurement_joint_pain (
  measurement_id TEXT NOT NULL REFERENCES measurements(id) ON DELETE CASCADE,
  joint TEXT NOT NULL,
  level INTEGER NOT NULL CHECK (level BETWEEN 1 AND 5),
  PRIMARY KEY (measurement_id, joint)
);
