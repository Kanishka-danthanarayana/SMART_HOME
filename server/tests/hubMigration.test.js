import { describe, it, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { exportHubBundle, importHubBundle } from '../../scripts/migrate-bundle.mjs';

const tmpDirs = [];

function makeTempDir() {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'aura-mig-'));
  tmpDirs.push(d);
  return d;
}

afterEach(() => {
  while (tmpDirs.length > 0) {
    fs.rmSync(tmpDirs.pop(), { recursive: true, force: true });
  }
});

describe('hub migration bundle export/import', () => {
  it('redacts secrets by default and restores cleanly into a fresh DATA_DIR', () => {
    const srcDir = makeTempDir();
    const dstDir = makeTempDir();
    const bundlePath = path.join(makeTempDir(), 'redacted.hub-bundle.json');

    fs.writeFileSync(
      path.join(srcDir, 'projects-db.json'),
      JSON.stringify({
        'silva-villa': {
          slug: 'silva-villa',
          homeName: 'Silva Villa',
          hubToken: 'super_secret_hub_token',
          pin: '9988',
          homeConfig: { homeName: 'Silva Villa', hubToken: 'nested_secret', pin: '1234' },
        },
      })
    );
    fs.writeFileSync(
      path.join(srcDir, 'hub-state.json'),
      JSON.stringify({
        version: 1,
        homes: { home_a: { homeId: 'home_a', displayName: 'Home A' } },
        users: {
          usr_1: { userId: 'usr_1', email: 'a@example.com', passwordHash: 'scrypt:salt:hash' },
        },
        sessions: { tokhash: { sessionId: 'ses_1' } },
        invitations: { invhash: { inviteId: 'inv_1' } },
        deviceMappings: { 'home_a::dev_1': { deviceId: 'dev_1', entityId: 'light.a' } },
      })
    );

    const bundle = exportHubBundle({ dataDir: srcDir, outPath: bundlePath, includeSecrets: false });
    assert.equal(bundle.secretsIncluded, false);

    const rawBundleText = fs.readFileSync(bundlePath, 'utf-8');
    assert.equal(rawBundleText.includes('super_secret_hub_token'), false);
    assert.equal(rawBundleText.includes('nested_secret'), false);
    assert.equal(rawBundleText.includes('scrypt:salt:hash'), false);
    assert.equal(rawBundleText.includes('ses_1'), false);

    const res = importHubBundle({ bundlePath, dataDir: dstDir });
    assert.deepEqual(res.restored.sort(), ['hub-state.json', 'projects-db.json']);

    const restoredProjects = JSON.parse(fs.readFileSync(path.join(dstDir, 'projects-db.json'), 'utf-8'));
    assert.equal(restoredProjects['silva-villa'].homeName, 'Silva Villa');
    assert.equal(restoredProjects['silva-villa'].hubToken, '');
  });

  it('preserves secrets when includeSecrets is explicitly enabled', () => {
    const srcDir = makeTempDir();
    const dstDir = makeTempDir();
    const bundlePath = path.join(makeTempDir(), 'full.hub-bundle.json');

    fs.writeFileSync(
      path.join(srcDir, 'projects-db.json'),
      JSON.stringify({
        home1: { slug: 'home1', hubToken: 'keep_me', pin: '4321' },
      })
    );

    exportHubBundle({ dataDir: srcDir, outPath: bundlePath, includeSecrets: true });
    importHubBundle({ bundlePath, dataDir: dstDir });

    const restored = JSON.parse(fs.readFileSync(path.join(dstDir, 'projects-db.json'), 'utf-8'));
    assert.equal(restored.home1.hubToken, 'keep_me');
    assert.equal(restored.home1.pin, '4321');
  });
});
