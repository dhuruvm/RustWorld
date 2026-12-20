CREATE TABLE IF NOT EXISTS greyline_users (
  id uuid PRIMARY KEY,
  username text NOT NULL,
  username_key text NOT NULL UNIQUE,
  tag text NOT NULL,
  portrait_seed bigint NOT NULL CHECK (portrait_seed BETWEEN 1 AND 4294967295),
  portrait_data text,
  password_hash text NOT NULL,
  bot_verified_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  last_login_at timestamptz NOT NULL DEFAULT now(),
  CHECK (username ~ '^[A-Za-z0-9 _-]{1,16}$'),
  CHECK (tag ~ '^[A-Za-z0-9 _-]{1,18}$'),
  CHECK (portrait_data IS NULL OR octet_length(portrait_data) <= 65536)
);

CREATE TABLE IF NOT EXISTS greyline_sessions (
  token_hash char(64) PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES greyline_users(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL
);

CREATE INDEX IF NOT EXISTS greyline_sessions_user_id_idx ON greyline_sessions (user_id);
CREATE INDEX IF NOT EXISTS greyline_sessions_expires_at_idx ON greyline_sessions (expires_at);

CREATE TABLE IF NOT EXISTS greyline_login_limits (
  username_hash char(64) PRIMARY KEY,
  window_started_at timestamptz NOT NULL DEFAULT now(),
  attempts integer NOT NULL CHECK (attempts > 0)
);
