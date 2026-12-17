import {describe, expect, it} from 'vitest';
import {readFileSync} from 'node:fs';
import {deployBlockers, deploymentUrlFrom, projectBlockers, smokeFailures} from './deploy-production.mjs';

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

describe('publicação só no projeto de produção da Vercel', () => {
  const target = JSON.parse(readFileSync('scripts/deploy-target.json', 'utf8'));
  it('o destino versionado tem projeto e equipe', () => {
    expect(projectBlockers({target, link: null})).toEqual([]);
  });
  it('libera pasta sem vínculo ou ligada ao mesmo projeto', () => {
    expect(projectBlockers({target, link: {projectId: target.projectId, orgId: target.orgId, projectName: 'mrc'}})).toEqual([]);
  });
  it('barra pasta ligada a outro projeto, como os criados por engano em 16 e 17/12/2026', () => {
    const [motivo] = projectBlockers({target, link: {projectId: 'prj_outro', orgId: target.orgId, projectName: 'trusting-lewin-32aeba'}});
    expect(motivo).toContain('trusting-lewin-32aeba');
    expect(projectBlockers({target, link: {projectId: target.projectId, orgId: 'team_outro'}})).toHaveLength(1);
    expect(projectBlockers({target, link: {}})).toHaveLength(1);
  });
  it('barra quando o destino versionado está ausente ou incompleto', () => {
    expect(projectBlockers({target: null, link: null})).toHaveLength(1);
    expect(projectBlockers({target: {projectId: target.projectId}, link: null})).toHaveLength(1);
  });
});
