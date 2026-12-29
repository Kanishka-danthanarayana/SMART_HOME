-- AURA Smart Home — Cloudflare D1 Schema (Milestone 0–4 Evolution)
-- Fresh install:
--   npx wrangler d1 execute aura-smart-home-db --file=./schema.sql
--
-- Existing database migration note:
--   ALTER TABLE projects ADD COLUMN project_id TEXT;
--   ALTER TABLE projects ADD COLUMN home_id TEXT;
--   ALTER TABLE projects ADD COLUMN customer_id TEXT;
--   ALTER TABLE projects ADD COLUMN status TEXT NOT NULL DEFAULT 'design';

CREATE TABLE IF NOT EXISTS projects (
  slug TEXT PRIMARY KEY,
  username TEXT NOT NULL DEFAULT '',
  project_id TEXT,
  home_id TEXT,
  customer_id TEXT,
  status TEXT NOT NULL DEFAULT 'design',
  customer_name TEXT NOT NULL DEFAULT '',
  home_name TEXT NOT NULL DEFAULT '',
  local_hub_url TEXT NOT NULL DEFAULT '',
  remote_hub_url TEXT NOT NULL DEFAULT '',
  hub_token TEXT NOT NULL DEFAULT '',
  pin TEXT NOT NULL DEFAULT '',
  cad_project_json TEXT NOT NULL,
  ai_blueprint_json TEXT NOT NULL,
  home_config_json TEXT NOT NULL,
  studio_meta_json TEXT NOT NULL DEFAULT '{}',
  updated_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_projects_updated_at ON projects(updated_at DESC);

-- ==================== Multi-Customer & Home Isolation ====================

CREATE TABLE IF NOT EXISTS customers (
  customer_id TEXT PRIMARY KEY,
  display_name TEXT NOT NULL,
  email TEXT NOT NULL DEFAULT '',
  phone TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'active',
  created_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS users (
  user_id TEXT PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'customer', -- 'admin' | 'installer' | 'customer'
  status TEXT NOT NULL DEFAULT 'active',
  created_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS homes (
  home_id TEXT PRIMARY KEY,
  customer_id TEXT,
  display_name TEXT NOT NULL,
  project_slug TEXT,
  hardware_type TEXT NOT NULL DEFAULT 'intel_n100_mini_pc', -- 'intel_n100_mini_pc' | 'raspberry_pi_5' | 'ha_green'
  created_at INTEGER NOT NULL,
  FOREIGN KEY (customer_id) REFERENCES customers(customer_id)
);

CREATE TABLE IF NOT EXISTS memberships (
  user_id TEXT NOT NULL,
  home_id TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'owner', -- 'owner' | 'member' | 'installer'
  created_at INTEGER NOT NULL,
  revoked_at INTEGER,
  PRIMARY KEY (user_id, home_id),
  FOREIGN KEY (user_id) REFERENCES users(user_id),
  FOREIGN KEY (home_id) REFERENCES homes(home_id)
);

CREATE INDEX IF NOT EXISTS idx_memberships_home ON memberships(home_id);

CREATE TABLE IF NOT EXISTS sessions (
  session_id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  token_hash TEXT NOT NULL UNIQUE,
  expires_at INTEGER NOT NULL,
  revoked_at INTEGER,
  created_at INTEGER NOT NULL,
  FOREIGN KEY (user_id) REFERENCES users(user_id)
);

CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions(user_id);

CREATE TABLE IF NOT EXISTS invitations (
  invite_id TEXT PRIMARY KEY,
  home_id TEXT NOT NULL,
  email TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'owner',
  token_hash TEXT NOT NULL UNIQUE,
  expires_at INTEGER NOT NULL,
  accepted_at INTEGER,
  created_at INTEGER NOT NULL,
  FOREIGN KEY (home_id) REFERENCES homes(home_id)
);

-- ==================== Hub & Device Mapping Registry ====================

CREATE TABLE IF NOT EXISTS hubs (
  hub_id TEXT PRIMARY KEY,
  home_id TEXT NOT NULL,
  name TEXT NOT NULL,
  hardware_type TEXT NOT NULL DEFAULT 'intel_n100_mini_pc',
  adapter_type TEXT NOT NULL DEFAULT 'home_assistant',
  status TEXT NOT NULL DEFAULT 'unconfigured',
  last_seen_at INTEGER,
  updated_at INTEGER NOT NULL,
  FOREIGN KEY (home_id) REFERENCES homes(home_id)
);

CREATE INDEX IF NOT EXISTS idx_hubs_home ON hubs(home_id);

CREATE TABLE IF NOT EXISTS device_mappings (
  device_id TEXT PRIMARY KEY,
  home_id TEXT NOT NULL,
  model_object_id TEXT NOT NULL DEFAULT '',
  room_id TEXT NOT NULL DEFAULT '',
  display_name TEXT NOT NULL,
  device_type TEXT NOT NULL DEFAULT 'light',
  installation_status TEXT NOT NULL DEFAULT 'proposed', -- 'proposed' | 'installed'
  integration TEXT NOT NULL DEFAULT 'home_assistant',
  entity_id TEXT NOT NULL DEFAULT '',
  allowed_actions_json TEXT NOT NULL DEFAULT '[]',
  updated_at INTEGER NOT NULL,
  FOREIGN KEY (home_id) REFERENCES homes(home_id)
);

CREATE INDEX IF NOT EXISTS idx_device_mappings_home ON device_mappings(home_id);
CREATE INDEX IF NOT EXISTS idx_device_mappings_entity ON device_mappings(entity_id);

-- ==================== Audit Log ====================

CREATE TABLE IF NOT EXISTS audit_events (
  event_id TEXT PRIMARY KEY,
  home_id TEXT,
  actor_user_id TEXT,
  actor_role TEXT NOT NULL,
  action TEXT NOT NULL,
  target_id TEXT,
  outcome TEXT NOT NULL, -- 'ok' | 'denied' | 'error'
  details_json TEXT NOT NULL DEFAULT '{}',
  created_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_audit_events_home_created ON audit_events(home_id, created_at DESC);
