-- AURA Smart Home — Cloudflare D1 Schema
-- Run once on Cloudflare D1:
--   npx wrangler d1 execute aura-smart-home-db --file=./schema.sql

CREATE TABLE IF NOT EXISTS projects (
  slug TEXT PRIMARY KEY,
  customer_name TEXT NOT NULL DEFAULT '',
  home_name TEXT NOT NULL DEFAULT '',
  local_hub_url TEXT NOT NULL DEFAULT '',
  remote_hub_url TEXT NOT NULL DEFAULT '',
  hub_token TEXT NOT NULL DEFAULT '',
  pin TEXT NOT NULL DEFAULT '',
  cad_project_json TEXT NOT NULL,
  ai_blueprint_json TEXT NOT NULL,
  home_config_json TEXT NOT NULL,
  updated_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_projects_updated_at ON projects(updated_at DESC);
