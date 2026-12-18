// Publica em produção só a partir do commit da main no GitHub.
// A CLI da Vercel envia a pasta, não o commit: com alterações locais, o que
// vai ao ar não existe em nenhum commit (incidente de 04/12/2026). Publicar de
// outra branch deixa a produção fora da main: em 08/12/2026 duas branches
// publicadas em sequência desfizeram uma a outra. Para voltar uma versão, use
// Instant Rollback no painel da Vercel; isso não passa por este script.
import {execFileSync, spawnSync} from 'node:child_process';
import {existsSync, readFileSync} from 'node:fs';

export function deployBlockers({status, head, upstream, main}) {
  const blockers = [];
  if (status.trim()) blockers.push('Há alterações sem commit ou arquivos não rastreados. Faça o commit ou remova antes de publicar.');
  if (!upstream) blockers.push('A branch atual não está ligada a uma branch no GitHub. Envie-a com git push -u.');
  else if (head !== upstream) blockers.push('O commit atual não está no GitHub. Rode git push antes de publicar.');
  if (head !== main) blockers.push('Só se publica o commit atual da main do GitHub. Faça o merge do PR e rode a partir da main atualizada.');
  return blockers;
}

// O projeto de destino é versionado (scripts/deploy-target.json) e vai à CLI
// por VERCEL_PROJECT_ID/VERCEL_ORG_ID. Sem isso a CLI usa o .vercel/project.json
// da pasta, que não é versionado: em 16 e 17/12/2026 pastas sem esse arquivo
// criaram os projetos cool-gates-568ac7 e trusting-lewin-32aeba por engano.
export function projectBlockers({target, link}) {
  if (!target?.projectId || !target?.orgId) return ['scripts/deploy-target.json precisa de projectId e orgId do projeto de produção.'];
  if (link && (link.projectId !== target.projectId || link.orgId !== target.orgId)) {
    return [`Esta pasta está ligada ao projeto "${link.projectName || link.projectId}" na Vercel, não ao "${target.projectName}". Apague a pasta .vercel desta cópia; o script publica no projeto certo sem ela.`];
  }
  return [];
}

// A CLI imprime a URL do deploy como última linha do stdout.
// A CLI imprimia só a URL na última linha; desde a v50 imprime um JSON com deployment.url.
export function deploymentUrlFrom(stdout) {
  const text = String(stdout || '');
  const fromJson = text.match(/"url":\s*"(https:\/\/[^"\s]+\.vercel\.app)"/);
  if (fromJson) return fromJson[1];
  return text.split(/\r?\n/).map(line => line.trim()).reverse()
    .find(line => /^https:\/\/\S+\.vercel\.app$/.test(line)) || '';
}

// Antes de pôr no ar, o deploy novo precisa responder pelas funções. Em
// 15/12/2026 um import sem extensão derrubou /api/data e /api/client: testes e
// CI passaram, mas a função caía ao carregar na Vercel. Qualquer resposta
// abaixo de 500 prova que a função carregou (401 e 405 sem login são normais).
export const SMOKE_PATHS = ['/api/data', '/api/client/auth/session'];
export function smokeFailures(results) {
  return results.filter(({status}) => !(Number(status) >= 100 && Number(status) < 500))
    .map(({path, status}) => `${path} respondeu ${status || 'sem resposta'}`);
}

// vercel curl passa pela proteção dos deploys com o login da CLI.
export function smokeCheck(url, scope = []) {
  return SMOKE_PATHS.map(path => {
    const call = spawnSync('npx', ['vercel', 'curl', path, '--deployment', url, '--yes', ...scope, '--', '-s', '-o', process.platform === 'win32' ? 'NUL' : '/dev/null', '-w', '%{http_code}'],
      {stdio: ['ignore', 'pipe', 'inherit'], shell: true, encoding: 'utf8', env: {...process.env, MSYS_NO_PATHCONV: '1'}});
    return {path, status: String(call.stdout || '').trim().split(/\s+/).pop()};
  });
}

if (process.argv[1]?.endsWith('deploy-production.mjs')) {
  const git = args => { try { return execFileSync('git', args, {encoding: 'utf8'}).trim(); } catch { return ''; } };
  git(['fetch', '--quiet']);
  const blockers = deployBlockers({
    status: git(['status', '--porcelain']),
    head: git(['rev-parse', 'HEAD']),
    upstream: git(['rev-parse', '@{u}']),
    main: git(['rev-parse', 'origin/main']),
  });
  const readJson = file => { try { return JSON.parse(readFileSync(file, 'utf8')); } catch { return null; } };
  const target = readJson(new URL('./deploy-target.json', import.meta.url));
  blockers.push(...projectBlockers({target, link: existsSync('.vercel/project.json') ? readJson('.vercel/project.json') || {} : null}));
  if (blockers.length) {
    console.error('Publicação bloqueada:\n- ' + blockers.join('\n- '));
    process.exit(1);
  }
  process.env.VERCEL_PROJECT_ID = target.projectId;
  process.env.VERCEL_ORG_ID = target.orgId;
  console.log(`Publicando o commit ${git(['rev-parse', '--short', 'HEAD'])} (${git(['branch', '--show-current'])}).`);
  const args = process.argv.slice(2);
  // O projeto não atribui os domínios a deploys da CLI: o script promove em
  // seguida, para que publicar nunca dependa de um vercel promote manual.
  const deploy = spawnSync('npx', ['vercel', 'deploy', '--prod', ...args], {stdio: ['inherit', 'pipe', 'inherit'], shell: true, encoding: 'utf8'});
  process.stdout.write(deploy.stdout || '');
  const url = deploymentUrlFrom(deploy.stdout);
  if (deploy.status !== 0 || !url) {
    console.error('O deploy não terminou; nada foi colocado no ar.');
    process.exit(deploy.status || 1);
  }
  const scope = args.filter((arg, i) => arg === '--scope' || args[i - 1] === '--scope');
  const results = smokeCheck(url, scope);
  const failures = smokeFailures(results);
  if (failures.length) {
    console.error(`O deploy ${url} foi criado, mas NÃO foi colocado no ar: a checagem das funções falhou.\n- ${failures.join('\n- ')}\nA produção continua na versão anterior. Veja os registros desse deploy na Vercel.`);
    process.exit(1);
  }
  console.log(`Checagem das funções: ${results.map(({path, status}) => `${path} ${status}`).join(', ')}.`);
  const promote = spawnSync('npx', ['vercel', 'promote', url, '--yes', ...scope], {stdio: 'inherit', shell: true});
  if (promote.status !== 0) console.error(`O deploy ${url} foi criado, mas não foi colocado no ar. Rode o script de novo ou promova esse deploy no painel da Vercel.`);
  process.exit(promote.status ?? 1);
}
