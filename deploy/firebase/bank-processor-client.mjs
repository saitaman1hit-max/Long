import { execFile, spawn } from 'node:child_process';
import { promisify } from 'node:util';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const execute = promisify(execFile);
const here = dirname(fileURLToPath(import.meta.url));
export const credentialPath = resolve(here, '../../.data/firebase-setup/bank-processor-token.dpapi');
export async function processorToken(create = false) {
  const script = resolve(here, 'bank-processor-credential.ps1');
  const args = ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-File', script];
  const env = { ...process.env, PSModulePath: resolve(process.env.SystemRoot || 'C:/Windows', 'System32/WindowsPowerShell/v1.0/Modules') };
  if (create) await execute('powershell.exe', [...args, '-Action', 'Create', '-CredentialPath', credentialPath], { windowsHide: true, env });
  let result;
  try { result = await execute('powershell.exe', [...args, '-Action', 'Read', '-CredentialPath', credentialPath], { windowsHide: true, env }); }
  catch { throw Error('Không đọc được thông tin truy cập ngân hàng đã mã hóa trên máy.'); }
  const token = result.stdout.trim();
  if (!/^[A-Za-z0-9_-]{32,128}$/.test(token)) throw Error('Invalid private bank processor credential');
  return token;
}
export async function installProcessorCredential(cli) {
  const token = await processorToken(true);
  await new Promise((resolveDone, reject) => {
    const child = spawn(process.execPath, [resolve(cli), 'secret', 'put', 'BANK_PROCESSOR_TOKEN', '--name', 'mindclock-ai'],
      { cwd: resolve(here, '../ai-worker'), windowsHide: true, stdio: ['pipe', 'pipe', 'pipe'], env: { ...process.env, WRANGLER_HIDE_BANNER: 'true' } });
    let output = '';
    child.stdout.on('data', chunk => { output += chunk; });
    child.stderr.on('data', chunk => { output += chunk; });
    child.on('error', reject);
    child.on('close', code => code === 0 ? resolveDone() : reject(Error('Could not install private processor access: ' + output.replaceAll(token, '[redacted]'))));
    child.stdin.end(token);
  });
}
export async function processorRequest(path, body = {}, timeout = 150_000) {
  const token = await processorToken();
  const response = await fetch('https://mindclock-ai.saitaman1hit.workers.dev' + path, { method: 'POST',
    headers: { Origin: 'https://mindclock-study.web.app', Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
    body: JSON.stringify(body), signal: AbortSignal.timeout(timeout) });
  return { status: response.status, body: await response.json() };
}
