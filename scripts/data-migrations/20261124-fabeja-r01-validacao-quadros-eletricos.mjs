import assert from 'node:assert/strict';
import { writeFile } from 'node:fs/promises';
import postgres from 'postgres';
import { decodeAppData, encodeAppData } from '../../server/data-codec.js';
import { budgetIsImmutable, calculateBudget } from '../../src/domains/orcamentos/calculations.js';
import { assertBudgetHierarchy } from '../../src/domains/orcamentos/hierarchy.js';
import { calculateBdi, classifyBdi } from '../../src/domains/orcamentos/bdi.js';

const company = 'arcd';
const key = 'arced_ponto_v1__orcamentos';
const budgetId = 'dieurms4og6f';




const memoryKey='auditoriaQuadrosEletricos20261124';
const sheetSource='Elétrico CFP2027.pdf, lista de materiais na folha EL-11/11 (página PDF 10), diagrama unifilar nas páginas PDF 9 e 11.';
const closures=[
  [
    "ohxfeqqoog6g",
    "91943",
    "Caixa retangular de parede 4 × 4 — referência incompatível com a lista",
    "O quadro de materiais identifica 507 caixas retangulares 4 × 2 e 436 caixas octogonais 4 × 4 com fundo móvel. As 436 octogonais já estão na SINAPI 91936. O quadro não traz caixa retangular 4 × 4 de parede. Não há quantidade adicional comprovada para a referência 91943.",
    [
      [
        "fabeja-r01-el-caixa-pvc-4x2",
        507
      ],
      [
        "fabeja-r01-el-caixa-octogonal",
        436
      ]
    ]
  ],
  [
    "y0rxj4jxog6g",
    "91934",
    "Cabo de 16 mm² — especificação e quantidade já contempladas",
    "O quadro de fiação especifica EPR/XLPE 0,6/1 kV. Os 81,13 m de 16 mm² já constam na linha FABEJA-EL-CABO-16. A referência 91934 tem isolação 450/750 V. Eventual parcela de aterramento segue a memória própria.",
    [
      [
        "fabeja-r01-el-cabo-16",
        81.13
      ]
    ]
  ],
  [
    "c56myxwhog6g",
    "93672",
    "Disjuntor tripolar 40 A — configuração sem quantidade no projeto",
    "O quadro lista três disjuntores de 40 A monopolares, registrados pela SINAPI 93658. O unifilar também tem IDR bipolar de 40 A, com seis unidades orçadas. A referência de disjuntor tripolar 40 A não corresponde a esses dispositivos.",
    [
      [
        "silkuh3oog6g",
        3
      ],
      [
        "fabeja-r01-el-idr-40",
        6
      ]
    ]
  ],
  [
    "za9wtxyzog6g",
    "452",
    "Disjuntor tripolar 63 A — configuração sem quantidade no projeto",
    "O quadro e o unifilar indicam IDR bipolar 63 A / 30 mA, com duas unidades ativas no ERP. O disjuntor tripolar DIN da lista tem 80 A, lançado pela ORSE 13457. A referência tripolar 63 A não corresponde ao IDR.",
    [
      [
        "mgj3nx0xog6g",
        2
      ],
      [
        "fabeja-r01-el-disjuntor-tripolar-80",
        1
      ]
    ]
  ],
  [
    "mgecek1dog6g",
    "91961",
    "Interruptor paralelo de duas teclas — quadro especifica teclas simples",
    "A lista indica dois conjuntos 2xS, 4 × 2, já orçados pela SINAPI 91959. Os dois comandos paralelos da lista têm uma tecla, registrados pela 91955.",
    [
      [
        "pua8x7asog6g",
        2
      ],
      [
        "cp5konjvog6g",
        2
      ]
    ]
  ],
  [
    "hjd4s33xog6g",
    "91969",
    "Interruptor paralelo de três teclas — quadro especifica teclas simples",
    "A lista indica um conjunto 3xS, 4 × 2, já orçado pela SINAPI 91967. Os dois comandos paralelos da lista têm uma tecla, registrados pela 91955.",
    [
      [
        "eycwdlxoog6g",
        1
      ],
      [
        "cp5konjvog6g",
        2
      ]
    ]
  ],
  [
    "u6x282hjog6g",
    "91968",
    "Módulos paralelos de três teclas — quadro especifica teclas simples",
    "A lista indica um conjunto 3xS, 4 × 2, já orçado com placa e suporte pela SINAPI 91967. A lista não indica um ponto de três teclas paralelas.",
    [
      [
        "eycwdlxoog6g",
        1
      ]
    ]
  ],
  [
    "kd3gvsyfog6g",
    "91960",
    "Módulos paralelos de duas teclas — quadro especifica teclas simples",
    "A lista indica dois conjuntos 2xS, 4 × 2, já orçados com placa e suporte pela SINAPI 91959. A lista não indica ponto de duas teclas paralelas.",
    [
      [
        "pua8x7asog6g",
        2
      ]
    ]
  ],
  [
    "iblcltguog6g",
    "91974",
    "Interruptor simples de quatro módulos — configuração sem quantidade na lista",
    "A lista discrimina conjuntos simples montados de uma, duas e três teclas, já registrados no ERP. Não há conjunto de quatro módulos na lista de materiais.",
    [
      [
        "z1znnjzkog6g",
        35
      ],
      [
        "pua8x7asog6g",
        2
      ],
      [
        "eycwdlxoog6g",
        1
      ]
    ]
  ],
  [
    "gayzh00cog6g",
    "91976",
    "Interruptor simples de seis módulos — configuração sem quantidade na lista",
    "A lista discrimina conjuntos simples montados de uma, duas e três teclas, já registrados no ERP. Não há conjunto de seis módulos na lista de materiais.",
    [
      [
        "z1znnjzkog6g",
        35
      ],
      [
        "pua8x7asog6g",
        2
      ],
      [
        "eycwdlxoog6g",
        1
      ]
    ]
  ]
];
const stillOpen=[
  ['3d3rnn6sog6g','98307','Página PDF 1, legenda. Símbolo de ponto de telefone RJ45 embutido em caixa 4 × 2. A legenda indica o tipo. Contar os pontos implantados nas plantas e conciliar caixas com a lista elétrica.'],
  ['b09a8ph7og6g','12657','Página PDF 1, legenda. Símbolo de ponto de TV com cabo coaxial. A legenda indica o tipo. Contar os pontos implantados e confirmar conectores e extensão do cabeamento.'],
];
const [mode, filePath] = process.argv.slice(2);
assert.ok(['--dry-run', '--apply', '--verify'].includes(mode));
if (mode === '--apply') assert.ok(filePath);
const db = postgres(process.env.POSTGRES_URL_NON_POOLING, { ssl: 'require', max: 1, connect_timeout: 10 });

async function readRow(sql, lock = false) {
  const rows = await sql`select value, updated_at from public.company_app_data
    where company_id = ${company} and key = ${key} ${lock ? sql`for update` : sql``}`;
  assert.equal(rows.length, 1);
  return rows[0];
}





function auditBudget(budget, calc) {
  const positive = calc.items.filter(item => item.quantidade > 0);
  const zeros = calc.items.filter(item => item.quantidade === 0);
  const stages = new Map(budget.etapas.map(stage => [stage.id, stage]));
  const root = id => stages.get(id).parentId ? root(stages.get(id).parentId) : stages.get(id).nome;
  const totals = positive.reduce((sum, item) => {
    const direct = Math.round(item.quantidade * item.custoUnitario * 100);
    sum.direct += direct;
    sum.bdi += Math.round(direct * item.bdiEfetivo / 100);
    return sum;
  }, { direct: 0, bdi: 0 });
  const rootTotal = calc.etapas.filter(stage => !stage.parentId).reduce((sum, stage) => sum + stage.totalCentavos, 0);
  const audit = {
    status: budget.status, total: calc.total, direct: calc.custoDireto, bdiValor: calc.valorBDI, bdi: budget.bdi,
    calcBdi: calculateBdi(budget.bdiParams).bdi, faixa: classifyBdi(budget.bdi, budget.bdiTipo).st,
    quantityPositive: positive.length, zeros: zeros.length, unpriced: positive.filter(item => item.custoUnitario <= 0).length,
    reconcilia: totals.direct === calc.custoDiretoCentavos && totals.bdi === calc.valorBDICentavos && rootTotal === calc.totalCentavos,
    zeroGroups: Object.fromEntries(Object.entries(Object.groupBy(zeros, item => root(item.etapaId))).map(([name, items]) => [name, items.length])),
    zeroIds: zeros.map(item => item.id),
  };
  assert.ok(audit.reconcilia && audit.unpriced === 0 && audit.faixa === 'dentro');
  return audit;
}





async function run(sql){
  const row=await readRow(sql,mode==='--apply');
  const data=decodeAppData(row.value);
  const matches=data.orcamentos.filter(b=>b.id===budgetId);
  assert.equal(matches.length,1);
  const [before]=matches;
  assert.equal(before.obraId,'da3v6mk9nhy5');
  assert.equal(before.status,'rascunho');
  assert.ok(!budgetIsImmutable(before));
  const byId=new Map(before.itens.map(i=>[i.id,i]));
  const saved=before.memoriaCalculo?.[memoryKey];
  if(mode==='--verify')assert.ok(saved);
  const originals=saved?.originals??[...closures,...stillOpen].map(([id])=>byId.get(id));
  const index=new Map(originals.map(x=>[x.id,x]));
  const revised=new Map();
  for(const [id,code,title,note,covered] of closures){
    const item=index.get(id);
    assert.ok(item?.tipo==='item'&&item.codigo===code&&item.quantidade===0&&!item.memorialMedicao?.active);
    for(const [activeId,qty] of covered)assert.ok(byId.get(activeId)?.tipo==='item'&&byId.get(activeId)?.quantidade===qty);
    const {memorialMedicao:_previous,...rest}=item;
    revised.set(id,{...rest,tipo:'titulo',descricao:title,composicao:sheetSource+' '+note+' Referência original mantida na memória de auditoria.'});
  }
  for(const [id,code,note] of stillOpen){
    const item=index.get(id);
    assert.ok(item?.tipo==='item'&&item.codigo===code&&item.quantidade===0);
    revised.set(id,{...item,composicao:[item.composicao,'Elétrico CFP2027.pdf. '+note].filter(Boolean).join(' ')});
  }
  if(saved)for(const [id,i] of revised)assert.deepEqual(byId.get(id),i);
  const after=saved?before:{...before,updatedAt:new Date().toISOString(),
    itens:before.itens.map(i=>revised.get(i.id)??i),
    memoriaCalculo:{...before.memoriaCalculo,[memoryKey]:{data:'2026-11-24',sheetSource,originals,impact:'Revisão de escopo. Sem mudança de preço ou efeito no DRE.'}}};
  assertBudgetHierarchy(after);
  const c=calculateBudget(after),prior=calculateBudget(before);
  const audit=auditBudget(after,c);
  assert.equal(c.totalCentavos,prior.totalCentavos);
  if(!saved)assert.equal(prior.items.filter(i=>i.quantidade===0).length-audit.zeros,closures.length);
  if(mode==='--apply'&&!saved){
    await writeFile(filePath,JSON.stringify({company,key,before,rowTimestamp:row.updated_at}),{flag:'wx',mode:0o600});
    const payload={...data,orcamentos:data.orcamentos.map(i=>i.id===budgetId?after:i)};
    const updated=await sql`update public.company_app_data set value=${sql.json(encodeAppData(payload))},
      updated_at=greatest(clock_timestamp(),updated_at+interval '1 millisecond')
      where company_id=${company} and key=${key} returning key`;
    assert.equal(updated.length,1);
    assert.deepEqual(decodeAppData((await readRow(sql)).value),payload);
  }
  return {audit,closed:closures.length};
}
try{
  const {audit,closed}=mode==='--apply'?await db.begin(run):await run(db);
  if(mode==='--verify'&&filePath)await writeFile(filePath,JSON.stringify(audit));
  const {zeroIds,...status}=audit;
  console.log(JSON.stringify({mode,closed,...status},null,2));
}catch(error){
  console.error(error.message.replace(/postgres(?:ql)?:\S+/g,'[conexão omitida]'));
  process.exitCode=1;
}finally{await db.end();}
