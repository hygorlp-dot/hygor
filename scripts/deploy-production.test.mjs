import {describe, expect, it} from 'vitest';
import {deployBlockers} from './deploy-production.mjs';

describe('publicação só a partir de commit enviado', () => {
  it('libera pasta limpa com o commit no GitHub', () => {
    expect(deployBlockers({status: '', head: 'a1', upstream: 'a1'})).toEqual([]);
  });
  it('bloqueia alterações sem commit, branch sem remoto e commit não enviado', () => {
    expect(deployBlockers({status: ' M api/data.js', head: 'a1', upstream: 'a1'})).toHaveLength(1);
    expect(deployBlockers({status: '?? novo.js', head: 'a1', upstream: 'a1'})).toHaveLength(1);
    expect(deployBlockers({status: '', head: 'a1', upstream: ''})).toHaveLength(1);
    expect(deployBlockers({status: '', head: 'a2', upstream: 'a1'})).toHaveLength(1);
  });
});
