import test from 'node:test';
import assert from 'node:assert/strict';
import { PermissionsBitField } from 'discord.js';
import {
  ALLOWED_PERMISSION_MASK,
  DENIED_PERMISSION_MASK,
  MUTE_OVERWRITE,
} from '../src/mute-policy.js';
import { reconcileChannel } from '../src/reconciler.js';

const roleId = '123456789012345678';

function makeChannel(overwrite) {
  const edits = [];
  return {
    id: '987654321098765432',
    guild: {},
    isThread: () => false,
    permissionOverwrites: {
      cache: new Map(overwrite ? [[roleId, overwrite]] : []),
      edit: async (...args) => edits.push(args),
    },
    edits,
  };
}

test('reconcileChannel does not rewrite an already-correct overwrite', async () => {
  const channel = makeChannel({
    allow: new PermissionsBitField(ALLOWED_PERMISSION_MASK),
    deny: new PermissionsBitField(DENIED_PERMISSION_MASK),
  });

  const result = await reconcileChannel(channel, roleId);
  assert.equal(result.status, 'unchanged');
  assert.equal(channel.edits.length, 0);
});

test('reconcileChannel applies only the mute policy when correction is needed', async () => {
  const channel = makeChannel(null);
  const result = await reconcileChannel(channel, roleId, 'test reason');

  assert.equal(result.status, 'updated');
  assert.deepEqual(channel.edits, [[roleId, MUTE_OVERWRITE, { reason: 'test reason' }]]);
});
