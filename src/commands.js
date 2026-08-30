import { PermissionFlagsBits } from 'discord.js';

export function parseRoleId(value) {
  if (!value) return null;
  const match = /^(?:<@&(\d{17,20})>|(\d{17,20}))$/.exec(value);
  return match?.[1] ?? match?.[2] ?? null;
}

export function parseCommand(content, prefix = '!') {
  const parts = content.trim().split(/\s+/);
  const command = parts.shift()?.toLowerCase();
  const known = new Set([`${prefix}set_mute_role`, `${prefix}update_mute_channels`]);
  if (!known.has(command)) return null;
  return { command: command.slice(prefix.length), args: parts };
}

function canConfigure(message) {
  return (
    message.guild.ownerId === message.author.id ||
    message.member?.permissions.has(PermissionFlagsBits.ManageGuild)
  );
}

function formatSummary(summary) {
  const base = `Updated ${summary.updated}, already correct ${summary.unchanged}, failed ${summary.failed} (out of ${summary.total} channels).`;
  if (summary.failed === 0) return base;
  return `${base} Check the bot logs and make sure it has Manage Roles plus the permissions it is applying.`;
}

async function fetchConfiguredRole(guild, roleId) {
  try {
    return await guild.roles.fetch(roleId);
  } catch {
    return null;
  }
}

export function createCommandHandler({ store, reconcileGuild, prefix = '!' }) {
  return async function handleCommand(message) {
    if (!message.inGuild() || message.author.bot) return;

    const parsed = parseCommand(message.content, prefix);
    if (!parsed) return;

    if (!canConfigure(message)) {
      await message.reply('You need the **Manage Server** permission to use this command.');
      return;
    }

    if (parsed.command === 'set_mute_role') {
      const roleId = parseRoleId(parsed.args[0]);
      if (!roleId) {
        await message.reply(`Usage: \`${prefix}set_mute_role @Muted\` (a role ID also works).`);
        return;
      }

      const role = await fetchConfiguredRole(message.guild, roleId);
      if (!role) {
        await message.reply('I could not find that role in this server.');
        return;
      }
      if (role.id === message.guild.id) {
        await message.reply('The @everyone role cannot be used as the mute role.');
        return;
      }
      if (role.managed) {
        await message.reply('Integration-managed roles cannot be used as the mute role.');
        return;
      }
      if (role.permissions.has(PermissionFlagsBits.Administrator)) {
        await message.reply('That role has Administrator, which bypasses channel overwrites. Remove Administrator or choose another role.');
        return;
      }
      if (!role.editable) {
        await message.reply('Move my bot role above the mute role, then try again.');
        return;
      }

      await store.setRoleId(message.guild.id, role.id);
      const summary = await reconcileGuild(
        message.guild,
        role.id,
        `Mute role configured by ${message.author.tag}`,
      );
      await message.reply(`Mute role saved. ${formatSummary(summary)}`);
      return;
    }

    const roleId = store.getRoleId(message.guild.id);
    if (!roleId) {
      await message.reply(`No mute role is configured. Run \`${prefix}set_mute_role @Muted\` first.`);
      return;
    }

    const role = await fetchConfiguredRole(message.guild, roleId);
    if (!role) {
      await message.reply(`The saved mute role no longer exists. Run \`${prefix}set_mute_role @Muted\` again.`);
      return;
    }

    const summary = await reconcileGuild(
      message.guild,
      role.id,
      `Manual mute channel update by ${message.author.tag}`,
    );
    await message.reply(formatSummary(summary));
  };
}
