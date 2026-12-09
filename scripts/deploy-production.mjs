// Publica em produção só a partir do commit da main no GitHub.
// A CLI da Vercel envia a pasta, não o commit: com alterações locais, o que
// vai ao ar não existe em nenhum commit (incidente de 04/12/2026). Publicar de
// outra branch deixa a produção fora da main: em 08/12/2026 duas branches
// publicadas em sequência desfizeram uma a outra. Para voltar uma versão,
// promova um deploy anterior na Vercel; isso não passa por este script.
import {execFileSync, spawnSync} from 'node:child_process';

export function deployBlockers({status, head, upstream, main}) {
  const blockers = [];
  if (status.trim()) blockers.push('Há alterações sem commit ou arquivos não rastreados. Faça o commit ou remova antes de publicar.');
  if (!upstream) blockers.push('A branch atual não está ligada a uma branch no GitHub. Envie-a com git push -u.');
  else if (head !== upstream) blockers.push('O commit atual não está no GitHub. Rode git push antes de publicar.');
  if (head !== main) blockers.push('Só se publica o commit atual da main do GitHub. Faça o merge do PR e rode a partir da main atualizada.');
  return blockers;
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
  if (blockers.length) {
    console.error('Publicação bloqueada:\n- ' + blockers.join('\n- '));
    process.exit(1);
  }
  console.log(`Publicando o commit ${git(['rev-parse', '--short', 'HEAD'])} (${git(['branch', '--show-current'])}).`);
  const result = spawnSync('npx', ['vercel', 'deploy', '--prod', ...process.argv.slice(2)], {stdio: 'inherit', shell: true});
  process.exit(result.status ?? 1);
}
