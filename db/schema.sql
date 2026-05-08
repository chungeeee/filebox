-- Drive Cloud schema
-- Single users table; the rest of the app is filesystem-based.

CREATE TABLE IF NOT EXISTS users (
  id              SERIAL PRIMARY KEY,
  nickname        VARCHAR(50) NOT NULL UNIQUE,
  password_hash   VARCHAR(255) NOT NULL,
  is_approved     CHAR(1) NOT NULL DEFAULT 'N' CHECK (is_approved IN ('Y', 'N')),
  login_failures  INTEGER NOT NULL DEFAULT 0,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_users_nickname ON users(nickname);
