import { PermissionFlagsBits } from 'discord.js';

export const DENIED_PERMISSION_NAMES = Object.freeze([
  'AddReactions',
  'SendMessages',
  'CreatePublicThreads',
  'CreatePrivateThreads',
  'SendMessagesInThreads',
  'Speak',
  'RequestToSpeak',
  'UseSoundboard',
  'UseExternalSounds',
  'SendVoiceMessages',
  'SendPolls',
]);

export const ALLOWED_PERMISSION_NAMES = Object.freeze(['ReadMessageHistory']);

export const MUTE_OVERWRITE = Object.freeze({
  ...Object.fromEntries(DENIED_PERMISSION_NAMES.map((name) => [name, false])),
  ...Object.fromEntries(ALLOWED_PERMISSION_NAMES.map((name) => [name, true])),
});

export const DENIED_PERMISSION_MASK = DENIED_PERMISSION_NAMES.reduce(
  (mask, name) => mask | PermissionFlagsBits[name],
  0n,
);

export const ALLOWED_PERMISSION_MASK = ALLOWED_PERMISSION_NAMES.reduce(
  (mask, name) => mask | PermissionFlagsBits[name],
  0n,
);

export function overwriteMatchesPolicy(overwrite) {
  if (!overwrite) return false;

  const allowed = overwrite.allow.bitfield;
  const denied = overwrite.deny.bitfield;

  return (
    (allowed & ALLOWED_PERMISSION_MASK) === ALLOWED_PERMISSION_MASK &&
    (denied & ALLOWED_PERMISSION_MASK) === 0n &&
    (denied & DENIED_PERMISSION_MASK) === DENIED_PERMISSION_MASK &&
    (allowed & DENIED_PERMISSION_MASK) === 0n
  );
}
