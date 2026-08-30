import test from 'node:test';
import assert from 'node:assert/strict';
import { parseCommand, parseRoleId } from '../src/commands.js';

test('parseRoleId accepts a role mention and a raw snowflake', () => {
  assert.equal(parseRoleId('<@&123456789012345678>'), '123456789012345678');
  assert.equal(parseRoleId('123456789012345678'), '123456789012345678');
});

test('parseRoleId rejects other input', () => {
  assert.equal(parseRoleId('<@123456789012345678>'), null);
  assert.equal(parseRoleId('<@&123456789012345678'), null);
  assert.equal(parseRoleId('123456789012345678>'), null);
  assert.equal(parseRoleId('Muted'), null);
  assert.equal(parseRoleId('123'), null);
});

test('parseCommand recognizes configured prefix and ignores other messages', () => {
  assert.deepEqual(parseCommand('!SET_MUTE_ROLE <@&123456789012345678>'), {
    command: 'set_mute_role',
    args: ['<@&123456789012345678>'],
  });
  assert.deepEqual(parseCommand('?update_mute_channels', '?'), {
    command: 'update_mute_channels',
    args: [],
  });
  assert.equal(parseCommand('hello there'), null);
});
