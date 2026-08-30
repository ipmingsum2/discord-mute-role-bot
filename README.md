# Discord Mute Role Bot

A small Node.js bot that keeps one mute-role permission overwrite synchronized across every channel in each Discord server it joins.

## What it does

- `!set_mute_role <Role Mention or Role ID>` saves that server's mute role and immediately updates every channel.
- `!update_mute_channels` manually reconciles every channel.
- Reconciles saved servers whenever the bot starts.
- Automatically fixes the overwrite when a channel is created or edited.
- Removes reactions made by muted members (Discord otherwise permits selecting an emoji already present on a message).
- Stores each server's role ID in `/app/data/config.json`, backed by a Docker volume.
- Preserves unrelated permission-overwrite settings.

The mute overwrite denies sending messages, reactions, polls, public/private thread creation, messages in threads, voice/stage speaking, voice messages, and soundboard/external sounds. It explicitly allows **Read Message History**. It does not explicitly allow **View Channel**, so a muted member will not gain access to private channels they could not already see.

## Discord setup

1. Create an application and bot at the [Discord Developer Portal](https://discord.com/developers/applications).
2. On the **Bot** page, enable the privileged **Message Content Intent**.
3. Copy the application ID and generate a least-privilege invite URL:

   ```sh
   npm install
   npm run invite -- YOUR_APPLICATION_ID
   ```

4. Open the printed URL and add the bot to your server.
5. Keep the bot's role above the mute role in **Server Settings → Roles**.

Only the server owner or members with **Manage Server** can run the setup commands. The bot needs **Manage Roles** (shown as **Manage Permissions** in some Discord screens) to edit channel overwrites and **Manage Messages** to remove the existing-emoji reaction edge case.

## Run with Docker Compose

```sh
cp .env.example .env
# Edit .env and set DISCORD_TOKEN. Never commit this file.
docker compose up -d --build
docker compose logs -f bot
```

Then run this in a Discord channel:

```text
!set_mute_role @Muted
```

The named Docker volume keeps the configuration across container rebuilds and restarts.

## Run without Docker

Requires Node.js 22 or newer.

```sh
npm install
DISCORD_TOKEN=your_token_here npm start
```

On PowerShell:

```powershell
$env:DISCORD_TOKEN = 'your_token_here'
npm start
```

Optional environment variables:

| Variable | Default | Purpose |
| --- | --- | --- |
| `COMMAND_PREFIX` | `!` | Prefix for both commands |
| `CONFIG_PATH` | `./data/config.json` | Persistent JSON configuration path |

## Checks

```sh
npm run check
```

## Discord permission caveats

- Discord roles with **Administrator** bypass channel overwrites, so the bot rejects an administrator role as the mute role.
- A member-specific channel overwrite can take precedence over role overwrites.
- Discord combines overwrites from all of a member's roles. A conflicting allow from another role can override a mute-role deny. Avoid explicit per-channel allows on other roles assigned to muted members.
- The bot manages channel permissions; assigning and removing the mute role from members is intentionally left to moderators or another moderation bot.

## License

MIT
