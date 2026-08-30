import test from 'node:test';
import assert from 'node:assert/strict';
import { PermissionsBitField } from 'discord.js';
import {
  ALLOWED_PERMISSION_MASK,
  DENIED_PERMISSION_MASK,
  overwriteMatchesPolicy,
} from '../src/mute-policy.js';

function overwrite(allow, deny) {
  return {
    allow: new PermissionsBitField(allow),
    deny: new PermissionsBitField(deny),
  };
}

test('overwriteMatchesPolicy accepts the complete mute overwrite', () => {
  assert.equal(overwriteMatchesPolicy(overwrite(ALLOWED_PERMISSION_MASK, DENIED_PERMISSION_MASK)), true);
});

test('overwriteMatchesPolicy rejects missing and contradictory permissions', () => {
  assert.equal(overwriteMatchesPolicy(null), false);
  assert.equal(overwriteMatchesPolicy(overwrite(0n, DENIED_PERMISSION_MASK)), false);
  assert.equal(
    overwriteMatchesPolicy(
      overwrite(ALLOWED_PERMISSION_MASK | DENIED_PERMISSION_MASK, DENIED_PERMISSION_MASK),
    ),
    false,
  );
});
