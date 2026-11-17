import { spawnSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import fs from 'node:fs';
const out = new URL('./', import.meta.url);
const container = 'repp-consolidado-' + Date.now();
const password = randomBytes(24).toString('hex');
function docker(...args) {
  const r = spawnSync('wsl', ['-d', 'Ubuntu', '--', 'docker', ...args], { encoding: 'utf8', windowsHide: true });
  if (r.status !== 0) throw Error('Docker ' + args[0] + ' falhou: ' + r.stderr);
  return r.stdout.trim();
}
let started = false;
try {
  docker('image', 'inspect', 'postgres:17-alpine');
  docker('run', '-d', '--pull=never', '--name', container, '--label', 'marcell.scope=repp-consolidacao-local',
    '-p', '127.0.0.1::5432', '-e', 'POSTGRES_PASSWORD=' + password, '-e', 'POSTGRES_DB=k110_isolado', 'postgres:17-alpine');
  started = true;
  let ready = false;
  for (let i = 0; i < 40; i++) {
    try { docker('exec', container, 'pg_isready', '-U', 'postgres', '-d', 'k110_isolado'); ready = true; break; }
    catch { await new Promise(r => setTimeout(r, 250)); }
  }
  if (!ready) throw Error('Banco nao iniciou');
  const port = Number(docker('port', container, '5432/tcp').split(':').at(-1));
  if (!Number.isInteger(port) || port < 1024) throw Error('Porta nao isolada');
  const env = Object.fromEntries(Object.entries(process.env).filter(([k]) => /^(PATH|SYSTEMROOT|WINDIR|TEMP|TMP|COMSPEC|PATHEXT|USERPROFILE|LOCALAPPDATA|APPDATA|PROGRAMFILES)$/i.test(k)));
  env.PONTO_PG_URL = `postgres://postgres:${password}@127.0.0.1:${port}/k110_isolado`;
  fs.writeFileSync(new URL('postgres-environment.json', out), JSON.stringify({ container, host: '127.0.0.1', port, database: 'k110_isolado', syntheticOnly: true, productionAccess: false }, null, 2));
  const r = spawnSync(process.execPath, ['node_modules/vitest/vitest.mjs', 'run',
    'server/ponto-eletronico/arp/arp-concorrencia.pg.test.js', 'server/ponto-eletronico/fiscal/historico-concorrencia.pg.test.js',
    '--maxWorkers=1', '--reporter=json', '--outputFile=artifacts/consolidacao-20261117/postgres.json'],
  { env, encoding: 'utf8', windowsHide: true, timeout: 180000, maxBuffer: 4 * 1024 * 1024 });
  fs.writeFileSync(new URL('postgres.log', out), (r.stdout || '') + (r.stderr || ''));
  process.exitCode = r.status ?? 1;
} finally {
  if (started) docker('rm', '-f', container);
}
