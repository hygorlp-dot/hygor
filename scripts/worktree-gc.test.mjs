import {describe, expect, it} from 'vitest';
import {avaliarPasta} from './worktree-gc.mjs';

const limpa = {principal: false, arquivosAlterados: 0, stashes: 0, naMain: true, guardadoNoRemoto: true, idadeDias: 10};

describe('limpeza das pastas de trabalho', () => {
  it('remove pasta limpa, parada e já na main', () => {
    expect(avaliarPasta(limpa)).toEqual({remover: true, motivo: 'já está na main'});
  });
  it('remove pasta cujo commit só está guardado no GitHub (tag de arquivo)', () => {
    expect(avaliarPasta({...limpa, naMain: false})).toEqual({remover: true, motivo: 'guardada no GitHub'});
  });
  it('nunca remove trabalho não guardado', () => {
    expect(avaliarPasta({...limpa, arquivosAlterados: 1}).remover).toBe(false);
    expect(avaliarPasta({...limpa, arquivosAlterados: Infinity}).remover).toBe(false);
    expect(avaliarPasta({...limpa, stashes: 1}).remover).toBe(false);
    expect(avaliarPasta({...limpa, naMain: false, guardadoNoRemoto: false}).remover).toBe(false);
  });
  it('mantém a pasta principal e as mexidas há pouco tempo', () => {
    expect(avaliarPasta({...limpa, principal: true}).remover).toBe(false);
    expect(avaliarPasta({...limpa, idadeDias: 1}).remover).toBe(false);
    expect(avaliarPasta({...limpa, idadeDias: 1}, {idadeMinimaDias: 0}).remover).toBe(true);
    expect(avaliarPasta({...limpa, idadeDias: undefined}).remover).toBe(false);
  });
});

import {execFileSync} from 'node:child_process';
import {existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {afterAll, beforeAll} from 'vitest';
import {ignoradoRecriavel, limpar} from './worktree-gc.mjs';

describe('limpeza com git de verdade', () => {
  let raiz, repo;
  // Sem as variáveis GIT_* do processo (no pre-push elas apontam para o repositório real).
  // Configuração global e do sistema também fora (pushInsteadOf, hooksPath...).
  const env = {...Object.fromEntries(Object.entries(process.env).filter(([nome]) => !/^GIT_/i.test(nome))), GIT_CONFIG_NOSYSTEM: '1', GIT_CONFIG_GLOBAL: join(tmpdir(), 'wtgc-sem-config-global')};
  const g = (cwd, ...args) => {
    const norm = s => s.replace(/\\/g, '/').toLowerCase();
    if (args[0] === 'push' && !norm(g(cwd, 'remote', 'get-url', '--push', 'origin')).startsWith(norm(raiz))) throw new Error('push fora do repositório temporário');
    return execFileSync('git', ['-C', cwd, ...args], {encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], env}).trim();
  };
  const pasta = (nome, branch) => { const p = join(raiz, nome).replace(/\\/g, '/'); g(repo, 'worktree', 'add', '-q', '-b', branch, p, 'origin/main'); return p; };

  beforeAll(() => {
    // limpar() roda git com o ambiente deste processo: sem GIT_*, ele não alcança o repositório real.
    for (const nome of Object.keys(process.env)) if (/^GIT_/i.test(nome)) delete process.env[nome];
    raiz = mkdtempSync(join(tmpdir(), 'wtgc-'));
    const origem = join(raiz, 'origem.git');
    execFileSync('git', ['init', '-q', '--bare', '-b', 'main', origem], {env});
    repo = join(raiz, 'repo');
    execFileSync('git', ['clone', '-q', origem, repo], {stdio: 'ignore', env});
    g(repo, 'config', 'user.email', 't@t'); g(repo, 'config', 'user.name', 't');
    writeFileSync(join(repo, '.gitignore'), 'node_modules/\n.env*\n');
    g(repo, 'add', '.'); g(repo, 'commit', '-q', '-m', 'base'); g(repo, 'push', '-q', 'origin', 'HEAD:main'); g(repo, 'fetch', '-q', 'origin');
  }, 60000);
  afterAll(() => { rmSync(raiz, {recursive: true, force: true}); });

  it('remove só o que está guardado e sem nada a perder', () => {
    const naMain = pasta('na-main', 'a');
    const comEnv = pasta('com-env', 'b'); writeFileSync(join(comEnv, '.env.local'), 'SEGREDO=1');
    const comModulos = pasta('com-modulos', 'c'); mkdirSync(join(comModulos, 'node_modules')); writeFileSync(join(comModulos, 'node_modules', 'x.js'), '');
    const tagLocal = pasta('tag-local', 'd'); writeFileSync(join(tagLocal, 'f.txt'), '1'); g(tagLocal, 'add', 'f.txt'); g(tagLocal, 'commit', '-q', '-m', 'só local'); g(repo, 'tag', 'archive/local', g(tagLocal, 'rev-parse', 'HEAD'));
    const tagRemota = pasta('tag-remota', 'e'); writeFileSync(join(tagRemota, 'g.txt'), '2'); g(tagRemota, 'add', 'g.txt'); g(tagRemota, 'commit', '-q', '-m', 'guardado'); g(repo, 'tag', '-a', 'archive/remota', '-m', 'x', g(tagRemota, 'rev-parse', 'HEAD')); g(repo, 'push', '-q', 'origin', 'refs/tags/archive/remota');
    const log = [];
    limpar(repo, {aplicar: true, idadeMinimaDias: 0, log: l => log.push(l)});
    expect(existsSync(naMain)).toBe(false);
    expect(existsSync(comModulos)).toBe(false);
    expect(existsSync(tagRemota)).toBe(false);
    expect(existsSync(join(comEnv, '.env.local'))).toBe(true);
    expect(existsSync(join(tagLocal, 'f.txt'))).toBe(true);
    expect(log.join('\n')).toMatch(/com-env — 1 arquivo\(s\) ignorado/);
    expect(log.join('\n')).toMatch(/tag-local — commit não está na main nem no GitHub/);
  }, 60000);

  it('só node_modules, dist, build e relatórios de teste contam como recriáveis', () => {
    expect(['node_modules/x', 'dist/a.js', 'test-results-2/x', 'playwright-report/i.html'].every(ignoradoRecriavel)).toBe(true);
    expect(['.env.local', '.claude/settings.local.json', 'output/r.json', 'artifacts/a.png'].some(ignoradoRecriavel)).toBe(false);
  });
});
