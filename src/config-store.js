import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import path from 'node:path';

const EMPTY_CONFIG = Object.freeze({ version: 1, guilds: {} });

function isSnowflake(value) {
  return typeof value === 'string' && /^\d{17,20}$/.test(value);
}

export class ConfigStore {
  constructor(filePath) {
    this.filePath = path.resolve(filePath);
    this.data = structuredClone(EMPTY_CONFIG);
    this.writeQueue = Promise.resolve();
  }

  async load() {
    try {
      const raw = await readFile(this.filePath, 'utf8');
      const parsed = JSON.parse(raw);

      if (parsed?.version !== 1 || typeof parsed.guilds !== 'object' || parsed.guilds === null) {
        throw new Error('unsupported or malformed config structure');
      }

      const guilds = {};
      for (const [guildId, entry] of Object.entries(parsed.guilds)) {
        if (isSnowflake(guildId) && isSnowflake(entry?.muteRoleId)) {
          guilds[guildId] = { muteRoleId: entry.muteRoleId };
        }
      }

      this.data = { version: 1, guilds };
    } catch (error) {
      if (error.code !== 'ENOENT') {
        throw new Error(`Could not load ${this.filePath}: ${error.message}`, { cause: error });
      }
    }

    return this;
  }

  getRoleId(guildId) {
    return this.data.guilds[guildId]?.muteRoleId ?? null;
  }

  async setRoleId(guildId, muteRoleId) {
    if (!isSnowflake(guildId) || !isSnowflake(muteRoleId)) {
      throw new TypeError('Guild and role IDs must be Discord snowflakes.');
    }

    this.data.guilds[guildId] = { muteRoleId };
    await this.persist();
  }

  async deleteGuild(guildId) {
    if (!(guildId in this.data.guilds)) return false;
    delete this.data.guilds[guildId];
    await this.persist();
    return true;
  }

  async persist() {
    const snapshot = `${JSON.stringify(this.data, null, 2)}\n`;

    this.writeQueue = this.writeQueue.catch(() => {}).then(async () => {
      const directory = path.dirname(this.filePath);
      const temporaryPath = `${this.filePath}.${process.pid}.tmp`;
      await mkdir(directory, { recursive: true });
      await writeFile(temporaryPath, snapshot, { encoding: 'utf8', mode: 0o600 });
      await rename(temporaryPath, this.filePath);
    });

    return this.writeQueue;
  }
}
