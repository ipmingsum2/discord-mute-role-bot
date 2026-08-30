import {
  Client,
  Events,
  GatewayIntentBits,
  Partials,
} from 'discord.js';
import { ConfigStore } from './config-store.js';
import { createCommandHandler } from './commands.js';
import { reconcileChannel, reconcileGuild } from './reconciler.js';

const token = process.env.DISCORD_TOKEN;
const prefix = process.env.COMMAND_PREFIX || '!';
const configPath = process.env.CONFIG_PATH || './data/config.json';

if (!token) {
  console.error('DISCORD_TOKEN is required. Copy .env.example to .env and add your token.');
  process.exit(1);
}

const store = await new ConfigStore(configPath).load();
const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.GuildMessageReactions,
    GatewayIntentBits.MessageContent,
  ],
  partials: [Partials.Channel, Partials.Message, Partials.Reaction],
});

const commandHandler = createCommandHandler({ store, reconcileGuild, prefix });

function logFailure(context, error) {
  console.error(`[${context}]`, error?.stack ?? error);
}

async function synchronizeGuild(guild, reason) {
  const roleId = store.getRoleId(guild.id);
  if (!roleId) return;

  const role = await guild.roles.fetch(roleId).catch(() => null);
  if (!role) {
    console.warn(`[${guild.name}] Saved mute role ${roleId} no longer exists.`);
    return;
  }

  const summary = await reconcileGuild(guild, roleId, reason);
  console.log(
    `[${guild.name}] mute permissions: ${summary.updated} updated, ${summary.unchanged} unchanged, ${summary.failed} failed`,
  );
  for (const failure of summary.failures) {
    logFailure(`${guild.name}/#${failure.channelName ?? failure.channelId}`, failure.error);
  }
}

client.once(Events.ClientReady, async (readyClient) => {
  console.log(`Logged in as ${readyClient.user.tag}; checking ${readyClient.guilds.cache.size} server(s).`);

  const tasks = readyClient.guilds.cache.map((guild) =>
    synchronizeGuild(guild, 'Mute role startup synchronization').catch((error) =>
      logFailure(`${guild.name}/startup`, error),
    ),
  );
  await Promise.all(tasks);
  console.log('Startup mute-role synchronization complete.');
});

client.on(Events.MessageCreate, (message) => {
  commandHandler(message).catch((error) => {
    logFailure('command', error);
    message.reply('The command failed. Check my permissions and the bot logs.').catch(() => {});
  });
});

async function synchronizeChangedChannel(channel, source) {
  if (!channel.guild) return;
  const roleId = store.getRoleId(channel.guild.id);
  if (!roleId || !channel.guild.roles.cache.has(roleId)) return;

  const result = await reconcileChannel(channel, roleId, `Automatic mute update after ${source}`);
  if (result.status === 'updated') {
    console.log(`[${channel.guild.name}/#${channel.name}] restored mute-role permissions after ${source}.`);
  }
}

client.on(Events.ChannelCreate, (channel) => {
  synchronizeChangedChannel(channel, 'channel creation').catch((error) =>
    logFailure(`${channel.guild?.name ?? 'unknown'}/channelCreate`, error),
  );
});

client.on(Events.ChannelUpdate, (_oldChannel, newChannel) => {
  synchronizeChangedChannel(newChannel, 'channel update').catch((error) =>
    logFailure(`${newChannel.guild?.name ?? 'unknown'}/channelUpdate`, error),
  );
});

client.on(Events.GuildCreate, (guild) => {
  if (!client.isReady()) return;
  synchronizeGuild(guild, 'Mute role synchronization after server availability').catch((error) =>
    logFailure(`${guild.name}/guildCreate`, error),
  );
});

client.on(Events.MessageReactionAdd, async (reaction, user) => {
  if (user.bot) return;

  try {
    if (reaction.partial) await reaction.fetch();
    const guild = reaction.message.guild;
    if (!guild) return;

    const roleId = store.getRoleId(guild.id);
    if (!roleId) return;

    const member = guild.members.cache.get(user.id) ?? await guild.members.fetch(user.id);
    if (!member.roles.cache.has(roleId)) return;

    // Discord's Add Reactions deny still permits selecting an emoji that is
    // already on a message, so remove that edge-case reaction immediately.
    await reaction.users.remove(user.id);
  } catch (error) {
    logFailure('reaction-enforcement', error);
  }
});

client.on(Events.GuildRoleDelete, (role) => {
  if (store.getRoleId(role.guild.id) !== role.id) return;
  store.deleteGuild(role.guild.id)
    .then(() => console.warn(`[${role.guild.name}] The configured mute role was deleted; configuration cleared.`))
    .catch((error) => logFailure(`${role.guild.name}/roleDelete`, error));
});

client.on(Events.Error, (error) => logFailure('discord-client', error));

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.once(signal, () => {
    console.log(`Received ${signal}; disconnecting.`);
    client.destroy();
    process.exit(0);
  });
}

await client.login(token);
