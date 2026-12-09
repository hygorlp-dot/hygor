import {describe, expect, it} from 'vitest';
import {deployBlockers} from './deploy-production.mjs';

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
