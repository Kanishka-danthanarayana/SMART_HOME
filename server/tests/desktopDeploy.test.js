import { describe, it, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createIntelHubDeployFolder } from '../../scripts/deploy-hub-folder.mjs';
import {
  deleteLocalProject,
  getLocalProject,
  readLocalProjects,
  upsertLocalProject,
} from '../../shared/projectsFileStore.mjs';

const tmpDirs = [];

function makeTempDir() {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'aura-deploy-'));
  tmpDirs.push(d);
  return d;
}

afterEach(() => {
  while (tmpDirs.length > 0) {
    fs.rmSync(tmpDirs.pop(), { recursive: true, force: true });
  }
});

describe('createIntelHubDeployFolder', () => {
  it('generates bundle, .env, docker-compose, ha-addon, and install guide with redacted secrets by default', () => {
    const dataDir = makeTempDir();
    const targetDir = path.join(makeTempDir(), 'AURA-Intel-Hub-Deploy');

    fs.writeFileSync(
      path.join(dataDir, 'projects-db.json'),
      JSON.stringify({
        test: { slug: 'test', homeName: 'Test Villa', hubToken: 'secret_abc', pin: '1111' },
      })
    );

    const result = createIntelHubDeployFolder({
      dataDir,
      targetDir,
      adminToken: 'admin_secret_123',
      haBaseUrl: 'http://192.168.1.50:8123',
      haToken: 'ha_secret_456',
      hardwareProfile: 'intel_micro_pc',
      includeSecrets: false,
    });

    assert.equal(result.secretsIncluded, false);
    assert.ok(fs.existsSync(path.join(targetDir, 'aura.hub-bundle.json')));
    assert.ok(fs.existsSync(path.join(targetDir, '.env')));
    assert.ok(fs.existsSync(path.join(targetDir, 'docker-compose.yml')));
    assert.ok(fs.existsSync(path.join(targetDir, 'ha-addon', 'config.yaml')));
    assert.ok(fs.existsSync(path.join(targetDir, 'INSTALL_ON_HUB.txt')));

    const envText = fs.readFileSync(path.join(targetDir, '.env'), 'utf-8');
    assert.equal(envText.includes('admin_secret_123'), false);
    assert.equal(envText.includes('ha_secret_456'), false);
    assert.ok(envText.includes('HARDWARE_PROFILE=intel_micro_pc'));

    const bundleText = fs.readFileSync(path.join(targetDir, 'aura.hub-bundle.json'), 'utf-8');
    assert.equal(bundleText.includes('secret_abc'), false);
  });
});

describe('projectsFileStore project-first metadata & CRUD', () => {
  it('computes stage, floor/wall/device counts, and supports get/list/delete', () => {
    const dbPath = path.join(makeTempDir(), 'projects-db.json');
    upsertLocalProject(dbPath, {
      slug: 'villa-01',
      homeName: 'Villa 01',
      customerName: 'Mr. Perera',
      phone: '+94770000000',
      phone2: '+94710000000',
      address: 'No. 12, Galle Road',
      hardwareProfile: 'universal',
      stage: 'quote',
      cadProject: {
        layers: [
          { id: 'g', name: 'Ground', kind: 'floor', elevationMeters: 0 },
          { id: 'r', name: 'Roof', kind: 'roof', elevationMeters: 3 },
        ],
        lines: [
          { id: 'w1', kind: 'wall' },
          { id: 'w2', kind: 'wall' },
          { id: 'd1', kind: 'door' },
        ],
        devices: [
          { id: 'dev1', kind: 'bulb', installationStatus: 'installed' },
          { id: 'dev2', kind: 'fan', installationStatus: 'proposed' },
        ],
      },
    });

    const list = readLocalProjects(dbPath);
    assert.equal(list.length, 1);
    assert.equal(list[0].stage, 'quote');
    assert.equal(list[0].floorCount, 1);
    assert.equal(list[0].wallCount, 2);
    assert.equal(list[0].deviceCount, 2);
    assert.equal(list[0].installedDeviceCount, 1);

    const full = getLocalProject(dbPath, 'villa-01');
    assert.equal(full.phone, '+94770000000');
    assert.equal(full.phone2, '+94710000000');
    assert.equal(full.address, 'No. 12, Galle Road');
    assert.equal(full.hardwareProfile, 'universal');

    assert.equal(deleteLocalProject(dbPath, 'villa-01'), true);
    assert.equal(readLocalProjects(dbPath).length, 0);
  });
});
