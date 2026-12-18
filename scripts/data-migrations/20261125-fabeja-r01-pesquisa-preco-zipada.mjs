import assert from 'node:assert/strict';
import { readFile, writeFile } from 'node:fs/promises';
import postgres from 'postgres';
import { decodeAppData, encodeAppData } from '../../server/data-codec.js';
import { calculateBudget, budgetIsImmutable } from '../../src/domains/orcamentos/calculations.js';
import { calculateItemMemory, itemMemorySignature } from '../../src/domains/orcamentos/item-memory-models.js';

const [mode, backup] = process.argv.slice(2);
assert.ok(['--dry-run','--apply','--verify'].includes(mode) && (mode==='--dry-run'||backup));
const db = postgres(process.env.POSTGRES_URL_NON_POOLING,{ssl:'require',max:1,connect_timeout:12});
const target = 'dieurms4og6f';
const itemId = 'rdz77eg5sgpa';
const journalKey = 'pesquisaPrecoCoberturaZipada20261125';
const rule = 'https://licitacoesecontratos.tcu.gov.br/4-4-3-6-orcamento-detalhado-do-custo-global-da-obra/';
const references = [
  {name:'Grupo Engeseg, Mix Bongi, Recife/PE', value:null, url:'https://grupoengeseg.net/work/mix-bongi/',
    finding:'Execução local de cobertura dupla com telha superior zipada, lã de vidro e telha inferior trapezoidal. Portfólio sem preço.'},
  {name:'ArtServ, Brasalpla, Cabo de Santo Agostinho/PE', value:null, url:'https://artservengenharia.com.br/wp-content/uploads/2023/08/ArtServ-Atestados-de-Capacidade-Tecnica.pdf',
    finding:'Atestado de montagem zipada com forro isolante, sem preço e sem chapa inferior metálica no trecho termoacústico.'},
  {name:'CRCN, Recife/PE, CPU 19, 10/2021', value:373.55, url:'https://www.gov.br/crcnne/pt-br/acesso-a-informacao/licitacoes-e-contratos-1/planilhas_de_orcamento_v02.pdf',
    finding:'Composição de remoção e substituição com duas faces trapezoidais, sem zipagem.'},
  {name:'Mauá/SP, CP 012/2023, CPU 28, item 7.1.4', value:159.69, url:'https://dom.maua.sp.gov.br/public/docs/416222fdfa9ed2cf3758d6ff210679a1.pdf',
    finding:'Zipada sanduíche em lã de rocha, orçamento de São Paulo de 2023. Escopo analítico de instalação e equivalência de praça não demonstrados.'},
  {name:'Senac, Santos/SP, 06/02/2024, CPU 3.1.1', value:541.25, url:'https://licitacao.sp.senac.br/wp-content/uploads/2024/01/CT-14216-PROPOSTA-COMERCIAL-DOFER-ENGENHARIA-E-CONSTRUCOES-LTDA_compressed.pdf',
    finding:'Subtotal sem BDI. R$ 275,11 de materiais e R$ 266,14 de serviço, com retirada e instalação agregadas.'},
  {name:'Paraí/RS, 06/2026, itens 1.16.8.0.1 e 1.16.8.0.2', value:117.02, url:'https://www.parai.rs.gov.br/uploads/licitacao/32POassinado.pdf',
    finding:'R$ 112,50 de materiais e perfilação e R$ 4,52 de mão de obra. Zipada ZF65 sem demonstrar chapa inferior e isolante no item.'},
];
const outcome = 'Pesquisa de 25/11/2026, restrita a fontes públicas. SINAPI e ORSE vinculados sem item comparável de cobertura zipada dupla instalada. Obras em Pernambuco demonstram execução, sem preço unitário público para o mesmo escopo em Belo Jardim. Valores de outras praças ou escopos foram registrados sem adoção. Mantida a reserva anterior de R$ 221,15/m² pelo SINAPI 94216 para o rascunho. Esse valor remunera telhamento trapezoidal na composição de origem. Pendência de preço da zipada dupla identificada antes da emissão do orçamento de referência.';

async function read(sql, lock=false) {
  const rows=await sql`select value,updated_at from public.company_app_data where company_id='arcd'
    and key='arced_ponto_v1__orcamentos' ${lock?sql`for update`:sql``}`;
  assert.equal(rows.length,1);
  return rows[0];
}

async function run(sql) {
  const state=await read(sql,mode==='--apply');
  const data=decodeAppData(state.value);
  const budget=data.orcamentos.find(x=>x.id===target);
  assert.ok(budget?.obraId==='da3v6mk9nhy5' && budget.status==='rascunho' && !budgetIsImmutable(budget));
  const item=budget.itens.find(x=>x.id===itemId);
  const current=calculateBudget(budget);
  const line=current.items.find(x=>x.id===itemId);
  const oldResearch=budget.memoriaCalculo[journalKey];
  if (oldResearch) {
    assert.deepEqual(item,oldResearch.entry);
    assert.equal(current.totalCentavos,oldResearch.totalCentavos);
    if(mode==='--verify'){
      const old=JSON.parse(await readFile(backup,'utf8')).before;
      assert.deepEqual(budget.itens.filter(x=>x.id!==itemId),old.itens.filter(x=>x.id!==itemId));
      const original=old.itens.find(x=>x.id===itemId);
      for(const field of ['quantidade','precoUnit','codigo','fonte','bdi']) assert.equal(item[field],original[field]);
      assert.equal(budget.bdi,old.bdi);
    }
  } else {
    assert.notEqual(mode,'--verify');
    assert.deepEqual(item,budget.memoriaCalculo.validacaoCoberturaZipada20261124.entry);
    assert.ok(budget.local.includes('Belo Jardim') && item.codigo==='94216' && item.quantidade===1508.13);
    const visible={...item,descricao:'PROVISÓRIO — Telhamento termoacústico. Preço da zipada dupla pendente',
      composicao:[item.composicao,outcome,rule].join(' ')};
    const entry={...visible,memorialMedicao:{...item.memorialMedicao,signature:itemMemorySignature(visible),
      note:[item.memorialMedicao.note,outcome].join(' ')}};
    const measurement=calculateItemMemory(entry.memorialMedicao,entry.unidade);
    assert.ok(measurement.valid&&measurement.total===entry.quantidade);
    const research={entry,date:'2026-11-25',outcome,rule,totalCentavos:current.totalCentavos,references,
      scope:{quantityHorizontal:1508.13,quantityInclined:1509.095835,projectSlope:3.579453,longestRun:8.305315,
        site:'Belo Jardim/PE',system:'Zipada metálica dupla com isolamento, fornecimento e montagem'}};
    const revised={...budget,updatedAt:new Date().toISOString(),
      itens:budget.itens.map(x=>x.id===itemId?entry:x),
      memoriaCalculo:{...budget.memoriaCalculo,[journalKey]:research}};
    assert.equal(calculateBudget(revised).totalCentavos,current.totalCentavos);
    if (mode==='--apply') {
      await writeFile(backup,JSON.stringify({before:budget,rowTimestamp:state.updated_at}),{flag:'wx',mode:0o600});
      const next={...data,orcamentos:data.orcamentos.map(x=>x.id===target?revised:x)};
      const changes=await sql`update public.company_app_data set value=${sql.json(encodeAppData(next))},
        updated_at=greatest(clock_timestamp(),updated_at+interval '1 millisecond')
        where company_id='arcd' and key='arced_ponto_v1__orcamentos' returning key`;
      assert.equal(changes.length,1);
      assert.deepEqual(decodeAppData((await read(sql)).value),next);
    }
  }
  return {mode,total:current.total,bdi:budget.bdi,quantity:line.quantidade,rate:line.custoUnitario,
    direct:line.custoDiretoCentavos/100,roof:line.totalCentavos/100,references:references.length};
}

try {
  console.log(JSON.stringify(mode==='--apply'?await db.begin(run):await run(db)));
} catch (err) {
  console.error(err.stack.replace(/postgres(?:ql)?:\S+/g,'[conexão omitida]'));
  process.exitCode=1;
} finally {
  await db.end();
}
