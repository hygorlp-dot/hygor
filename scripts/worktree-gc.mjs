// Limpeza das pastas de trabalho (worktrees). Por padrão só relata; remove com
// --apply, e só quando TODAS as travas passam. Nunca usa --force. Em 17/12/2026
// havia 97 pastas, 80 com trabalho fora da main (ver AGENTS.md, seção 5).
//
//   npm run worktrees:gc            relatório (não altera nada além de atualizar origin)
//   npm run worktrees:gc -- --apply remove as que passam nas travas
//   --dias=N                        idade mínima sem mexer (padrão 3)
import {execFileSync} from 'node:child_process';
import {existsSync, statSync} from 'node:fs';

export const IDADE_MINIMA_PADRAO = 3;

// Ignorados que podem ser recriados sem perda. Qualquer outro ignorado (.env,
// .claude/settings.local.json, /output/, /artifacts/ etc.) segura a pasta.
const RECRIAVEL = /^(node_modules|dist|build|coverage|test-results[^/]*|playwright-report|\.vite)(\/|$)/;
export const ignoradoRecriavel = caminho => RECRIAVEL.test(caminho);

// Decide por pasta, só com os fatos coletados. Devolve {remover, motivo}.
export function avaliarPasta(p, {idadeMinimaDias = IDADE_MINIMA_PADRAO} = {}) {
  if (p.principal) return {remover: false, motivo: 'pasta principal'};
  if (p.bloqueada) return {remover: false, motivo: 'pasta bloqueada (git worktree lock)'};
  if (p.arquivosAlterados > 0) return {remover: false, motivo: `${p.arquivosAlterados} arquivo(s) sem commit`};
  if (p.ignoradosGuardar > 0) return {remover: false, motivo: `${p.ignoradosGuardar} arquivo(s) ignorado(s) que não se recriam (ex.: .env, /output/)`};
  if (p.stashes > 0) return {remover: false, motivo: 'tem stash da branch'};
  if (!p.naMain && !p.guardadoNoRemoto) return {remover: false, motivo: 'commit não está na main nem no GitHub'};
  if (!(p.idadeDias >= idadeMinimaDias)) return {remover: false, motivo: `mexida há menos de ${idadeMinimaDias} dia(s)`};
  return {remover: true, motivo: p.naMain ? 'já está na main' : 'guardada no GitHub'};
}

// Sem as variáveis GIT_* herdadas: dentro de um hook elas fariam o -C apontar
// para o repositório errado (e o status leria outro índice).
const ambiente = Object.fromEntries(Object.entries(process.env).filter(([nome]) => !/^GIT_/i.test(nome)));
const git = (cwd, args) => execFileSync('git', ['-C', cwd, ...args], {encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], maxBuffer: 1e8, env: ambiente}).trim();
const ok = (cwd, args) => { try { git(cwd, args); return true; } catch { return false; } };

// Tags que existem no GitHub com o mesmo commit (tag só local não conta).
function tagsNoRemoto(repo) {
  const remotas = new Map();
  for (const linha of git(repo, ['ls-remote', '--tags', 'origin']).split('\n').filter(Boolean)) {
    const [sha, ref] = linha.split('\t');
    remotas.set(ref.replace(/\^\{\}$/, ''), ref.endsWith('^{}') ? sha : (remotas.get(ref) || sha));
  }
  return remotas;
}

export function coletar(repo) {
  const blocos = git(repo, ['worktree', 'list', '--porcelain']).split(/\r?\n\r?\n+/).filter(Boolean);
  const principal = blocos[0].match(/^worktree (.*)$/m)[1];
  const stashes = git(repo, ['stash', 'list', '--format=%gs']).split('\n').filter(Boolean);
  const remotas = tagsNoRemoto(repo);
  return blocos.map(bloco => {
    const caminho = bloco.match(/^worktree (.*)$/m)[1];
    const branch = (bloco.match(/^branch refs\/heads\/(.*)$/m) || [])[1] || '';
    const head = (bloco.match(/^HEAD (.*)$/m) || [])[1] || '';
    let arquivosAlterados = 0, ignoradosGuardar = 0, idadeDias = 0;
    try {
      const status = git(caminho, ['status', '--porcelain', '--ignored', '-uall']).split('\n').filter(Boolean);
      arquivosAlterados = status.filter(l => !l.startsWith('!! ')).length;
      ignoradosGuardar = status.filter(l => l.startsWith('!! ') && !ignoradoRecriavel(l.slice(3))).length;
      const ultimo = Math.max(statSync(caminho).mtimeMs, statSync(git(caminho, ['rev-parse', '--path-format=absolute', '--git-path', 'index'])).mtimeMs);
      idadeDias = (Date.now() - ultimo) / 864e5;
    } catch { arquivosAlterados = Infinity; }
    const tagsLocais = head ? git(repo, ['for-each-ref', '--contains', head, '--format=%(refname)\t%(*objectname)%(objectname)', 'refs/tags']).split('\n').filter(Boolean) : [];
    const tagGuardada = tagsLocais.some(l => { const [ref, sha] = l.split('\t'); return remotas.has(ref) && sha.startsWith(remotas.get(ref)); });
    return {
      caminho, branch, head, arquivosAlterados, ignoradosGuardar, idadeDias,
      principal: caminho === principal,
      bloqueada: /^locked/m.test(bloco),
      stashes: branch ? stashes.filter(s => s.includes(` on ${branch}:`) || s.includes(`On ${branch}:`)).length : 0,
      naMain: Boolean(head) && ok(repo, ['merge-base', '--is-ancestor', head, 'origin/main']),
      guardadoNoRemoto: Boolean(head) && (git(repo, ['for-each-ref', '--count=1', '--contains', head, '--format=%(refname)', 'refs/remotes/origin']) !== '' || tagGuardada),
    };
  });
}

export function limpar(repo, {aplicar = false, idadeMinimaDias = IDADE_MINIMA_PADRAO, log = console.log} = {}) {
  let removidas = 0;
  for (const p of coletar(repo)) {
    const {remover, motivo} = avaliarPasta(p, {idadeMinimaDias});
    if (!remover) { log(`mantém  ${p.caminho} — ${motivo}`); continue; }
    if (!aplicar) { log(`remove  ${p.caminho} — ${motivo}`); continue; }
    try {
      git(repo, ['worktree', 'remove', p.caminho]);
      if (p.branch) ok(repo, ['branch', '-d', p.branch]);
      removidas++;
      log(`removida ${p.caminho} — ${motivo}`);
    } catch {
      log(existsSync(p.caminho)
        ? `mantém  ${p.caminho} — o git recusou a remoção ou algum arquivo está aberto; confira a pasta`
        : `removida ${p.caminho} — ${motivo}`);
    }
  }
  return removidas;
}

if (process.argv[1]?.endsWith('worktree-gc.mjs')) {
  const aplicar = process.argv.includes('--apply');
  const dias = Number((process.argv.find(a => a.startsWith('--dias=')) || '').split('=')[1]) || IDADE_MINIMA_PADRAO;
  const repo = git(process.cwd(), ['rev-parse', '--show-toplevel']);
  git(repo, ['fetch', '--quiet', '--prune', 'origin']);
  const removidas = limpar(repo, {aplicar, idadeMinimaDias: dias});
  console.log(aplicar ? `${removidas} pasta(s) removida(s).` : 'Relatório apenas; use --apply para remover.');
}
