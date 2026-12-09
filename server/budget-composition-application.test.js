import {describe,expect,it} from 'vitest';
import {applyBudgetComposition,previewBudgetComposition,retainBudgetCompositionHistory} from './budget-composition-application.js';
import {projectDataForUser} from './data-projection.js';
import {buildFinancialLedger,selectCashFlow,selectDRE} from '../src/domains/financeiro/ledger.js';

const actor={id:'engineer',role:'engenheiro',obraId:'a',active:true};
const line={id:'line',etapaId:'stage',tipo:'item',codigo:'OWN-1',fonte:'PRÓPRIA',descricao:'Serviço sintético',
  unidade:'M2',quantidade:3,bdi:12,precoUnit:20,composicao:'[]'};
const budget={id:'draft',obraId:'a',versionStatus:'rascunho',versionNumber:2,itens:[line,{...line,id:'second'}]};
const approved={...budget,id:'approved',versionStatus:'aprovado',versionNumber:1};
const comp={id:'own',codigo:'OWN-1',descricao:'Composição própria',unidade:'m²',
  itens:[{id:'material',descricao:'Insumo QA',unidade:'UN',coeficiente:2.5,precoUnit:12}]};
const data={usuarios:[actor],orcamentos:[budget,approved,{...budget,id:'other',obraId:'b'}],
  composicoesEmpresa:[comp,{...comp,id:'unit',unidade:'H'}],
  medicoes:[{id:'receipt',obraId:'a',competencia:'2026-11',valorPrevisto:1000,recebimentos:[{id:'paid',valor:400,data:'2026-11-16'}]}]};
const target={budgetId:'draft',itemId:'line'};
const preview=previewBudgetComposition(data,actor.id,target);
const request={...target,compositionId:comp.id,compositionVersion:preview.compositions[0].version,itemVersion:preview.version};
const now='2026-12-01T15:00:00Z';
const apply=(state=data,input=request,user=actor.id)=>applyBudgetComposition(state,user,input,now);

describe('D5A — aplicar composição própria',()=>{
  it('oferece a versão da biblioteca da empresa na unidade compatível',()=>{
    expect(preview.kind).toBe('preview');
    expect(preview.compositions).toHaveLength(1);
    expect(preview.compositions[0]).toMatchObject({id:'own',precoUnit:30,version:expect.stringMatching(/^[a-f0-9]{64}$/)});
  });
  it('congela a versão, muda apenas a linha confirmada e deixa DRE e caixa iguais',()=>{
    const result=apply();
    expect(result.kind).toBe('save');
    const applied=result.data.orcamentos[0].itens[0];
    expect(applied).toMatchObject({id:line.id,etapaId:line.etapaId,quantidade:3,unidade:'M2',bdi:12,precoUnit:30,precoRef:30,
      composicaoPropriaVersao:{id:comp.id,version:request.compositionVersion}});
    expect(JSON.parse(applied.composicao)).toEqual(comp.itens);
    expect(result.data.orcamentos[0].itens[1]).toBe(budget.itens[1]);
    expect(result.data.orcamentos.slice(1)).toEqual(data.orcamentos.slice(1));
    expect(result.data.composicoesEmpresa).toBe(data.composicoesEmpresa);
    const before=buildFinancialLedger(data),after=buildFinancialLedger(result.data);
    expect(selectDRE(before,{obraId:'a'}).revenue).toBe(1000);
    expect(selectCashFlow(before,{obraId:'a'}).cashIn).toBe(400);
    expect(selectDRE(after,{obraId:'a'})).toEqual(selectDRE(before,{obraId:'a'}));
    expect(selectCashFlow(after,{obraId:'a'})).toEqual(selectCashFlow(before,{obraId:'a'}));
    expect(apply(result.data)).toEqual({kind:'unchanged',data:result.data});
  });
  it('recusa aprovado, baseline, item de texto e obra alheia',()=>{
    expect(apply(data,{...request,budgetId:'approved'}).status).toBe(409);
    expect(apply({...data,budgetBaselines:[{budgetId:'draft',ativo:true}]}).status).toBe(409);
    expect(apply({...data,orcamentos:[{...budget,itens:[{...line,tipo:'titulo'}]}]}).status).toBe(404);
    expect(apply(data,{...request,budgetId:'other'}).status).toBe(403);
  });
  it('recusa perfil sem a aba e origem de outra empresa',()=>{
    expect(apply({...data,usuarios:[{...actor,accessTabs:['med']}]}).status).toBe(403);
    expect(apply(data,request,'foreign-user').status).toBe(403);
    expect(apply(data,{...request,compositionId:'foreign-composition'}).status).toBe(409);
  });
  it('exige nova conferência se os coeficientes ou a quantidade mudarem',()=>{
    expect(apply({...data,composicoesEmpresa:[{...comp,itens:[{...comp.itens[0],coeficiente:4}]}]}).status).toBe(409);
    expect(apply({...data,orcamentos:[{...budget,itens:[{...line,quantidade:4}]}]}).status).toBe(409);
  });
  it('descarta composições sem componentes ou preço válido',()=>{
    const invalid={...data,composicoesEmpresa:[{...comp,itens:[]},{...comp,itens:[{coeficiente:2,precoUnit:-1}]}]};
    expect(previewBudgetComposition(invalid,actor.id,target).compositions).toEqual([]);
  });
  it('arquiva a versão substituída e aplica seu preço com a mesma proteção do aprovado',()=>{
    const current={...comp,descricao:'Revisão atual',itens:[{...comp.itens[0],precoUnit:16}]};
    const updated=retainBudgetCompositionHistory(data,{...data,composicoesEmpresa:[current]},now);
    const options=previewBudgetComposition(updated,actor.id,target).compositions;
    expect(options).toEqual([
      expect.objectContaining({id:comp.id,precoUnit:40}),
      expect.objectContaining({id:comp.id,precoUnit:30,version:request.compositionVersion,archivedAt:now}),
    ]);
    expect(projectDataForUser(updated,{role:'admin'})).not.toHaveProperty('budgetCompositionHistory');
    const result=apply(updated);
    expect(result.data.orcamentos[0].itens[0]).toMatchObject({precoUnit:30,descricao:comp.descricao});
    expect(result.data.orcamentos[1]).toBe(approved);
    expect(result.data.composicoesEmpresa).toEqual([current]);
    expect(apply(updated,{...request,budgetId:'approved'}).status).toBe(409);
    expect(apply(result.data)).toEqual({kind:'unchanged',data:result.data});
  });
  it('mantém histórico mesmo com mudança de unidade e evita entradas duplicadas ao alternar versões',()=>{
    const changed={...comp,unidade:'H'};
    const update=(before,composition)=>retainBudgetCompositionHistory(before,{...before,composicoesEmpresa:[composition]},now);
    const revised=update(data,changed);
    expect(previewBudgetComposition(revised,actor.id,target).compositions.map(row=>row.version)).toEqual([request.compositionVersion]);
    const restored=update(revised,comp);
    expect(previewBudgetComposition(restored,actor.id,target).compositions).toHaveLength(1);
    expect(update(restored,changed).budgetCompositionHistory).toHaveLength(2);
    expect(update(revised,changed).budgetCompositionHistory).toEqual(revised.budgetCompositionHistory);
    const removed=retainBudgetCompositionHistory(revised,{...revised,composicoesEmpresa:[]},now);
    expect(previewBudgetComposition(removed,actor.id,target).compositions).toEqual([]);
    expect(removed.budgetCompositionHistory).toEqual(revised.budgetCompositionHistory);
  });
});
