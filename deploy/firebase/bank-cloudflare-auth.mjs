import { readFile, readdir, access } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

const execute = promisify(execFile);
export function parseWranglerSession(content, now = Date.now()) {
  const token = content.match(/^oauth_token\s*=\s*"([^"]+)"/m)?.[1];
  const expiration = content.match(/^expiration_time\s*=\s*"([^"]+)"/m)?.[1];
  return { token, expired: Boolean(expiration && Date.parse(expiration) <= now + 60_000) };
}
async function findWrangler(explicit) {
  const candidates = [explicit, process.env.WRANGLER_CLI_PATH, resolve('node_modules/wrangler/bin/wrangler.js')].filter(Boolean);
  const cache = join(process.env.LOCALAPPDATA || '', 'npm-cache/_npx');
  try { for (const folder of await readdir(cache)) candidates.push(join(cache, folder, 'node_modules/wrangler/bin/wrangler.js')); }
  catch (error) { if (error.code !== 'ENOENT') throw error; }
  for (const candidate of candidates) {
    try { await access(candidate); return candidate; } catch (error) { if (error.code !== 'ENOENT') throw error; }
  }
  return null;
}
export async function cloudflareSession({ configPath, wranglerPath } = {}) {
  const defaultPath = join(process.env.APPDATA || '', 'xdg.config/.wrangler/config/default.toml');
  const path = configPath || defaultPath;
  let session = parseWranglerSession(await readFile(path, 'utf8'));
  if (session.expired && resolve(path) === resolve(defaultPath)) {
    const cli = await findWrangler(wranglerPath);
    if (cli) {
      // Let Wrangler renew its own existing session. No credentials go into args or output.
      await execute(process.execPath, [cli, 'whoami'], { windowsHide: true, timeout: 60_000,
        env: { ...process.env, WRANGLER_HIDE_BANNER: 'true' } });
      session = parseWranglerSession(await readFile(path, 'utf8'));
    }
  }
  if (!session.token || session.expired) throw Error('Phiên Cloudflare cần được làm mới bằng wrangler login.');
  return session.token;
}
