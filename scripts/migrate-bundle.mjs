/**
 * AURA Smart Home — Portable Hub State Bundle Export / Import
 * Moves customer projects, home records, device mappings, and CAD sync files
 * cleanly from your Windows laptop to any Intel Mini PC or Raspberry Pi 5 hub.
 *
 * Usage:
 *   node scripts/migrate-bundle.mjs export [--out ./aura.hub-bundle.json] [--data-dir ./data/aura-data] [--include-secrets]
 *   node scripts/migrate-bundle.mjs import <bundlePath> [--data-dir ./data/aura-data]
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '..');
const DEFAULT_DATA_DIR = path.join(ROOT_DIR, 'data', 'aura-data');
const BUNDLE_FILES = [
  'projects-db.json',
  'hub-state.json',
  'live-cad-project.json',
  'live-home-config.json',
];

function parseArgs(argv) {
  const args = { _: [] };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--include-secrets') {
      args.includeSecrets = true;
    } else if (a === '--out' && argv[i + 1]) {
      args.out = argv[++i];
    } else if (a === '--data-dir' && argv[i + 1]) {
      args.dataDir = argv[++i];
    } else {
      args._.push(a);
    }
  }
  return args;
}

function redactProjectsDb(db) {
  if (!db || typeof db !== 'object') return {};
  const clean = {};
  for (const [slug, row] of Object.entries(db)) {
    if (!row || typeof row !== 'object') continue;
    const safeHomeConfig = { ...(row.homeConfig || {}) };
    delete safeHomeConfig.hubToken;
    delete safeHomeConfig.pin;
    clean[slug] = {
      ...row,
      hubToken: '',
      pin: '',
      homeConfig: safeHomeConfig,
    };
  }
  return clean;
}

function redactHubState(state) {
  if (!state || typeof state !== 'object') return {};
  const cleanUsers = {};
  for (const [uid, user] of Object.entries(state.users || {})) {
    if (!user || typeof user !== 'object') continue;
    const { passwordHash: _ph, ...safeUser } = user;
    cleanUsers[uid] = safeUser;
  }
  return {
    ...state,
    users: cleanUsers,
    sessions: {},
    invitations: {},
  };
}

function writeJsonAtomic(targetPath, data) {
  const dir = path.dirname(targetPath);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  const tmpPath = `${targetPath}.${process.pid}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(data, null, 2), 'utf-8');
  fs.renameSync(tmpPath, targetPath);
}

export function exportHubBundle({
  dataDir = DEFAULT_DATA_DIR,
  outPath,
  includeSecrets = false,
} = {}) {
  const resolvedDataDir = path.resolve(dataDir);
  const files = {};
  for (const name of BUNDLE_FILES) {
    const filePath = path.join(resolvedDataDir, name);
    if (!fs.existsSync(filePath)) continue;
    const parsed = JSON.parse(fs.readFileSync(filePath, 'utf-8'));
    if (!includeSecrets && name === 'projects-db.json') {
      files[name] = redactProjectsDb(parsed);
    } else if (!includeSecrets && name === 'hub-state.json') {
      files[name] = redactHubState(parsed);
    } else {
      files[name] = parsed;
    }
  }

  const bundle = {
    schema: 'aura-hub-bundle-v1',
    exportedAt: new Date().toISOString(),
    secretsIncluded: Boolean(includeSecrets),
    files,
  };

  if (outPath) {
    writeJsonAtomic(path.resolve(outPath), bundle);
  }
  return bundle;
}

export function importHubBundle({ bundlePath, dataDir = DEFAULT_DATA_DIR } = {}) {
  if (!bundlePath) throw new Error('Bundle path is required');
  const resolvedBundlePath = path.resolve(bundlePath);
  if (!fs.existsSync(resolvedBundlePath)) {
    throw new Error(`Bundle file not found: ${resolvedBundlePath}`);
  }
  const bundle = JSON.parse(fs.readFileSync(resolvedBundlePath, 'utf-8'));
  if (bundle?.schema !== 'aura-hub-bundle-v1' || typeof bundle.files !== 'object') {
    throw new Error('Invalid bundle format (expected schema "aura-hub-bundle-v1")');
  }

  const resolvedDataDir = path.resolve(dataDir);
  const restored = [];
  for (const name of BUNDLE_FILES) {
    if (bundle.files[name] !== undefined) {
      writeJsonAtomic(path.join(resolvedDataDir, name), bundle.files[name]);
      restored.push(name);
    }
  }
  return { dataDir: resolvedDataDir, restored, secretsIncluded: Boolean(bundle.secretsIncluded) };
}

const isMain =
  Boolean(process.argv[1]) &&
  path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));

if (isMain) {
  const args = parseArgs(process.argv.slice(2));
  const cmd = args._[0];
  const dataDir = args.dataDir || process.env.DATA_DIR || DEFAULT_DATA_DIR;

  if (cmd === 'export') {
    const outPath =
      args.out ||
      path.join(ROOT_DIR, `aura-${new Date().toISOString().slice(0, 10)}.hub-bundle.json`);
    const bundle = exportHubBundle({
      dataDir,
      outPath,
      includeSecrets: Boolean(args.includeSecrets),
    });
    const fileList = Object.keys(bundle.files);
    console.log(`[EXPORT] Saved ${fileList.length} file(s) to ${path.resolve(outPath)}`);
    console.log(`[EXPORT] Secrets included: ${bundle.secretsIncluded ? 'YES' : 'NO (redacted)'}`);
    if (fileList.length > 0) console.log(`[EXPORT] Files: ${fileList.join(', ')}`);
  } else if (cmd === 'import') {
    const bundlePath = args._[1];
    if (!bundlePath) {
      console.error('Usage: node scripts/migrate-bundle.mjs import <bundlePath> [--data-dir <dir>]');
      process.exit(1);
    }
    const result = importHubBundle({ bundlePath, dataDir });
    console.log(`[IMPORT] Restored ${result.restored.length} file(s) into ${result.dataDir}`);
    if (result.restored.length > 0) console.log(`[IMPORT] Files: ${result.restored.join(', ')}`);
  } else {
    console.error('Usage:');
    console.error('  node scripts/migrate-bundle.mjs export [--out <path>] [--data-dir <dir>] [--include-secrets]');
    console.error('  node scripts/migrate-bundle.mjs import <bundlePath> [--data-dir <dir>]');
    process.exit(1);
  }
}
