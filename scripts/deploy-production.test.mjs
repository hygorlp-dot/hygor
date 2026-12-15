import {describe, expect, it} from 'vitest';
import {deployBlockers, deploymentUrlFrom, smokeFailures} from './deploy-production.mjs';

describe('publicação só a partir do commit da main no GitHub', () => {
  it('libera pasta limpa no commit atual da main', () => {
    expect(deployBlockers({status: '', head: 'a1', upstream: 'a1', main: 'a1'})).toEqual([]);
  });
  it('bloqueia alterações sem commit, branch sem remoto e commit não enviado', () => {
    expect(deployBlockers({status: ' M api/data.js', head: 'a1', upstream: 'a1', main: 'a1'})).toHaveLength(1);
    expect(deployBlockers({status: '?? novo.js', head: 'a1', upstream: 'a1', main: 'a1'})).toHaveLength(1);
    expect(deployBlockers({status: '', head: 'a1', upstream: '', main: 'a1'})).toHaveLength(1);
    expect(deployBlockers({status: '', head: 'a2', upstream: 'a1', main: 'a2'})).toHaveLength(1);
  });
  it('bloqueia commit enviado de outra branch ou main local à frente do GitHub', () => {
    expect(deployBlockers({status: '', head: 'b1', upstream: 'b1', main: 'a1'})).toHaveLength(1);
    expect(deployBlockers({status: '', head: 'a1', upstream: 'a1', main: ''})).toHaveLength(1);
  });
});

describe('URL do deploy para colocar no ar', () => {
  it('pega a URL da última linha da CLI', () => {
    expect(deploymentUrlFrom('Vercel CLI 50\nhttps://mrc-abc123-team.vercel.app\n')).toBe('https://mrc-abc123-team.vercel.app');
    expect(deploymentUrlFrom('aviso\r\nhttps://mrc-x-team.vercel.app\r\n')).toBe('https://mrc-x-team.vercel.app');
  });
  it('pega a URL do deploy no JSON da CLI nova, não a do painel', () => {
    const out = '  Inspect  https://vercel.com/team/mrc/abc\n  Production  https://mrc-83k-team.vercel.app\n{\n  "status": "ok",\n  "deployment": {\n    "id": "dpl_x",\n    "url": "https://mrc-83k-team.vercel.app",\n    "productionUrl": null,\n    "inspectorUrl": "https://vercel.com/team/mrc/abc"\n  },\n  "next": [{"command": "vercel curl https://mrc-83k-team.vercel.app"}]\n}\n';
    expect(deploymentUrlFrom(out)).toBe('https://mrc-83k-team.vercel.app');
  });
  it('não devolve nada quando a CLI não imprimiu URL', () => {
    expect(deploymentUrlFrom('Error: build failed\n')).toBe('');
    expect(deploymentUrlFrom('')).toBe('');
  });
});

describe('checagem das funções antes de pôr no ar', () => {
  it('aceita a recusa sem login e o método não permitido, que provam que a função carregou', () => {
    expect(smokeFailures([{path: '/api/data', status: '405'}, {path: '/api/client/auth/session', status: '401'}])).toEqual([]);
  });
  it('barra erro do servidor, como o import quebrado de 15/12/2026, e falta de resposta', () => {
    expect(smokeFailures([{path: '/api/data', status: '500'}, {path: '/api/client/auth/session', status: '500'}])).toHaveLength(2);
    expect(smokeFailures([{path: '/api/data', status: '000'}])).toEqual(['/api/data respondeu 000']);
    expect(smokeFailures([{path: '/api/data', status: ''}])).toEqual(['/api/data respondeu sem resposta']);
  });
});
