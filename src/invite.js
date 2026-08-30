import { PermissionFlagsBits, PermissionsBitField } from 'discord.js';
import { ALLOWED_PERMISSION_NAMES, DENIED_PERMISSION_NAMES } from './mute-policy.js';

const clientId = process.argv[2] || process.env.DISCORD_CLIENT_ID;
if (!clientId || !/^\d{17,20}$/.test(clientId)) {
  console.error('Usage: npm run invite -- YOUR_APPLICATION_ID');
  process.exit(1);
}

const permissions = new PermissionsBitField([
  PermissionFlagsBits.ManageRoles,
  PermissionFlagsBits.ManageMessages,
  PermissionFlagsBits.ViewChannel,
  PermissionFlagsBits.SendMessages,
  ...ALLOWED_PERMISSION_NAMES.map((name) => PermissionFlagsBits[name]),
  ...DENIED_PERMISSION_NAMES.map((name) => PermissionFlagsBits[name]),
]);

const url = new URL('https://discord.com/oauth2/authorize');
url.searchParams.set('client_id', clientId);
url.searchParams.set('scope', 'bot');
url.searchParams.set('permissions', permissions.bitfield.toString());
console.log(url.toString());
