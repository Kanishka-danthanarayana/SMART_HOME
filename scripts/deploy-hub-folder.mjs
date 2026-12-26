/**
 * AURA Smart Home — 1-Click Intel Hub Deploy Folder Builder
 * Creates a clean, self-contained deployment folder (or USB stick package)
 * containing:
 *   - aura.hub-bundle.json (CAD projects, homes, device mappings)
 *   - .env (ready for the Intel Mini PC)
 *   - docker-compose.yml (identical amd64 stack)
 *   - ha-addon/ (Home Assistant OS Add-on files)
 *   - INSTALL_ON_INTEL_HUB.txt (simple step-by-step instructions)
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { exportHubBundle } from './migrate-bundle.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DEFAULT_REPO_ROOT = path.resolve(__dirname, '..');

function copyDirRecursive(src, dest) {
  if (!fs.existsSync(src)) return;
  fs.mkdirSync(dest, { recursive: true });
  for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
    const srcPath = path.join(src, entry.name);
    const destPath = path.join(dest, entry.name);
    if (entry.isDirectory()) {
      copyDirRecursive(srcPath, destPath);
    } else {
      fs.copyFileSync(srcPath, destPath);
    }
  }
}

export function createIntelHubDeployFolder({
  dataDir,
  targetDir,
  adminToken = '',
  haBaseUrl = 'http://homeassistant:8123',
  haToken = '',
  hardwareProfile = 'universal',
  includeSecrets = false,
  repoRoot = DEFAULT_REPO_ROOT,
} = {}) {
  if (!targetDir) throw new Error('targetDir is required');
  const resolvedTarget = path.resolve(targetDir);
  fs.mkdirSync(resolvedTarget, { recursive: true });

  // 1. Export portable hub data bundle
  const bundlePath = path.join(resolvedTarget, 'aura.hub-bundle.json');
  const bundle = exportHubBundle({
    dataDir,
    outPath: bundlePath,
    includeSecrets: Boolean(includeSecrets),
  });

  // 2. Write portable .env tailored for the Intel Mini PC
  const safeAdmin = includeSecrets ? adminToken : 'REPLACE_WITH_STRONG_RANDOM_SECRET';
  const safeHaToken = includeSecrets ? haToken : 'REPLACE_WITH_HA_LONG_LIVED_TOKEN';
  const envContent = [
    '# AURA Smart Home — Universal Plug & Play Hub Environment (Intel PC / Raspberry Pi / HA OS)',
    'PORT=3000',
    'DATA_DIR=/data',
    `HARDWARE_PROFILE=${hardwareProfile}`,
    `ADMIN_TOKEN=${safeAdmin}`,
    `HA_BASE_URL=${haBaseUrl || 'http://homeassistant:8123'}`,
    `HA_TOKEN=${safeHaToken}`,
    '',
  ].join('\n');
  fs.writeFileSync(path.join(resolvedTarget, '.env'), envContent, 'utf-8');

  // 3. Copy docker-compose.yml and ha-addon/ when available
  const composeSrc = path.join(repoRoot, 'docker-compose.yml');
  if (fs.existsSync(composeSrc)) {
    fs.copyFileSync(composeSrc, path.join(resolvedTarget, 'docker-compose.yml'));
  }
  const addonSrc = path.join(repoRoot, 'ha-addon');
  if (fs.existsSync(addonSrc)) {
    copyDirRecursive(addonSrc, path.join(resolvedTarget, 'ha-addon'));
  }

  // 4. Write clear installer guide
  const guide = [
    '==========================================================',
    'AURA Smart Home — Universal Hub Install (Plug & Play)',
    'Works identically on Intel PC (amd64) & Raspberry Pi (aarch64)',
    '==========================================================',
    '',
    `Generated      : ${new Date().toISOString()}`,
    `Hub Profile    : ${hardwareProfile}`,
    `Secrets Passed : ${includeSecrets ? 'YES (keep this folder private!)' : 'NO (redacted — edit .env before starting)'}`,
    `Exported Files : ${Object.keys(bundle.files).join(', ') || '(none yet — fresh hub)'}`,
    '',
    '--- OPTION A: Home Assistant OS Appliance (Plug & Play — Recommended) ---',
    '1. Flash Home Assistant OS (x86_64 for Intel PC, or Raspberry Pi 5/4 image for Pi).',
    '2. Pair Zigbee / Shelly devices, install Tailscale & Nabu Casa.',
    '3. Copy ha-addon/ into /addons/aura_smart_home on the hub and install it.',
    '4. Set admin_token and home_id in Add-on Configuration and start it.',
    '',
    '--- OPTION B: Any Linux PC / Pi with Docker Compose ---',
    '1. Install Docker on the hub.',
    '2. Clone SMART_HOME and copy .env + aura.hub-bundle.json from this folder.',
    '3. Run:',
    '     node scripts/migrate-bundle.mjs import aura.hub-bundle.json',
    '     docker compose up -d --build',
    '4. Open http://<hub-ip>:3000/ (3D App) and /cad/ (2D CAD Studio).',
    '',
  ].join('\n');
  fs.writeFileSync(path.join(resolvedTarget, 'INSTALL_ON_HUB.txt'), guide, 'utf-8');

  return {
    targetDir: resolvedTarget,
    bundlePath,
    exportedFiles: Object.keys(bundle.files),
    secretsIncluded: Boolean(includeSecrets),
  };
}
