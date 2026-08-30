import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { ConfigStore } from '../src/config-store.js';

test('ConfigStore persists and reloads a guild mute role', async (t) => {
  const directory = await mkdtemp(path.join(os.tmpdir(), 'mute-role-bot-'));
  t.after(() => rm(directory, { recursive: true, force: true }));
  const filePath = path.join(directory, 'nested', 'config.json');

  const first = await new ConfigStore(filePath).load();
  await first.setRoleId('123456789012345678', '987654321098765432');

  const raw = JSON.parse(await readFile(filePath, 'utf8'));
  assert.equal(raw.guilds['123456789012345678'].muteRoleId, '987654321098765432');

  const second = await new ConfigStore(filePath).load();
  assert.equal(second.getRoleId('123456789012345678'), '987654321098765432');
});
