CREATE TABLE IF NOT EXISTS backup_versions (
  vault TEXT NOT NULL,
  seq INTEGER NOT NULL,
  id TEXT NOT NULL,
  created INTEGER NOT NULL,
  iv TEXT NOT NULL,
  data TEXT NOT NULL,
  PRIMARY KEY (vault, seq),
  UNIQUE (vault, id)
);
CREATE TABLE IF NOT EXISTS backup_limits (
  bucket INTEGER NOT NULL,
  subject TEXT NOT NULL,
  writes INTEGER NOT NULL,
  PRIMARY KEY (bucket, subject)
);
