import { MUTE_OVERWRITE, overwriteMatchesPolicy } from './mute-policy.js';

export function supportsPermissionOverwrites(channel) {
  return Boolean(
    channel?.guild &&
      !channel.isThread?.() &&
      typeof channel.permissionOverwrites?.edit === 'function',
  );
}

export async function reconcileChannel(channel, muteRoleId, reason = 'Mute role synchronization') {
  if (!supportsPermissionOverwrites(channel)) {
    return { status: 'skipped', channelId: channel?.id };
  }

  const current = channel.permissionOverwrites.cache.get(muteRoleId);
  if (overwriteMatchesPolicy(current)) {
    return { status: 'unchanged', channelId: channel.id };
  }

  await channel.permissionOverwrites.edit(muteRoleId, MUTE_OVERWRITE, { reason });
  return { status: 'updated', channelId: channel.id };
}

async function runWithConcurrency(items, concurrency, worker) {
  const results = new Array(items.length);
  let nextIndex = 0;

  async function consume() {
    while (nextIndex < items.length) {
      const index = nextIndex++;
      try {
        results[index] = await worker(items[index]);
      } catch (error) {
        results[index] = {
          status: 'failed',
          channelId: items[index]?.id,
          channelName: items[index]?.name,
          error,
        };
      }
    }
  }

  await Promise.all(
    Array.from({ length: Math.min(concurrency, items.length) }, () => consume()),
  );
  return results;
}

export async function reconcileGuild(guild, muteRoleId, reason = 'Mute role synchronization') {
  await guild.channels.fetch();
  const channels = [...guild.channels.cache.values()].filter(supportsPermissionOverwrites);
  const results = await runWithConcurrency(channels, 3, (channel) =>
    reconcileChannel(channel, muteRoleId, reason),
  );

  const summary = { total: channels.length, updated: 0, unchanged: 0, skipped: 0, failed: 0, failures: [] };
  for (const result of results) {
    summary[result.status] += 1;
    if (result.status === 'failed') summary.failures.push(result);
  }
  return summary;
}
