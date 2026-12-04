CREATE TABLE goals (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  type TEXT NOT NULL,
  target_weight_kg REAL NOT NULL,
  tolerance_kg REAL,
  deadline TEXT,
  weekly_rate_kg REAL,
  target_body_fat_percentage REAL,
  target_muscle_percentage REAL,
  target_waist_cm REAL,
  start_weight_kg REAL NOT NULL,
  start_body_fat_percentage REAL,
  start_muscle_percentage REAL,
  start_waist_cm REAL,
  start_date TEXT NOT NULL,
  end_date TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

-- At most one active goal per user
CREATE UNIQUE INDEX goals_one_active_per_user ON goals (user_id) WHERE end_date IS NULL;

CREATE INDEX goals_user_id_start_date_idx ON goals (user_id, start_date);
