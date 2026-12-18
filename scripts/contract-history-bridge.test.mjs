import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { bridgeContractHistory } from './lib/contract-history-bridge.mjs';

const read = path=>JSON.parse(readFileSync(new URL(path,import.meta.url),'utf8'));
const extract=()=>read('./fixtures/contract-history-extract.json');
const projection=()=>read('./fixtures/contract-history-projection.json');

describe('ponte de conciliação por origem contratual',()=>{
  it('recompõe apenas origens comparáveis e preserva lacunas e montantes independentes',()=>{
    const result=bridgeContractHistory(extract(),projection());
    const byId=Object.fromEntries(result.rows.map(row=>[row.id,row]));
    expect(byId['DATA-02']).toMatchObject({state:'recomposto',priorCents:0,actualCents:12001,trialBalanceCents:12001});
    expect(byId['EST-03']).toMatchObject({state:'recomposto',actualCents:0,historicalDeltaCents:-40000});
    expect(byId['ENT-02-REV']).toMatchObject({state:'recomposto',actualCents:0,historicalDeltaCents:-20000});
    expect(byId['ENT-02-PAS']).toMatchObject({state:'recomposto',actualCents:20000,priorCents:null});
    expect(byId['AUS-02']).toMatchObject({state:'evidencia_pendente',actualCents:20000,trialBalanceCents:null});
  });

  it('sinaliza diferença de um centavo e não relabela ausência como saldo zero',()=>{
    const changed=extract();
    changed.balances[0].cents-=1;
    const [first]=bridgeContractHistory(changed,projection()).rows;
    expect(first).toMatchObject({state:'divergencia',actualCents:12001,trialBalanceCents:12000});
  });

  it('recusa cruzamento de empresa ou reuso da mesma linha contábil',()=>{
    const foreign=extract();
    foreign.balances[0].entityId='outra';
    expect(()=>bridgeContractHistory(foreign,projection())).toThrow('Linha contábil incompatível');
    const duplicate=extract();
    duplicate.comparisons.push({...duplicate.comparisons[0],id:'repetida'});
    expect(()=>bridgeContractHistory(duplicate,projection())).toThrow('Linha contábil incompatível');
  });
});
