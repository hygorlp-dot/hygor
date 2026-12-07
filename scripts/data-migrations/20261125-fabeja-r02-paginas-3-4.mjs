import assert from 'node:assert/strict';
import {createHash,randomUUID} from 'node:crypto';
import {readFile,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import postgres from 'postgres';
import {decodeAppData,encodeAppData} from '../../server/data-codec.js';
import {calculateBudget,budgetIsImmutable} from '../../src/domains/orcamentos/calculations.js';

const [mode,folder]=process.argv.slice(2);
assert.ok(folder&&['--dry-run','--apply'].includes(mode));
const documents=JSON.parse(await readFile(join(folder,'fabeja-pagina34-fontes.json'),'utf8'));
for(const [name,d] of Object.entries(documents)) {
  const actual=createHash('sha256').update(await readFile(join(folder,name))).digest('hex');
  assert.equal(actual,d.sha256);
}
const hydraulic=JSON.parse(await readFile(join(folder,'fabeja-paginas34-hidraulica.json'),'utf8'));
assert.equal(hydraulic.length,115.94);
const db=postgres(process.env.POSTGRES_URL_NON_POOLING,{ssl:'require',max:1,connect_timeout:12});
const company='arcd',key='arced_ponto_v1__orcamentos',id='01629a6b3cec';
const memoryKey='conferenciaDocumentalPaginas3e4R0220261125';
const money=n=>new Intl.NumberFormat('pt-BR',{style:'currency',currency:'BRL'}).format(n);
async function load(sql,lock=false) {
  const rows=await sql`select value,updated_at from public.company_app_data where company_id=${company} and key=${key} ${lock?sql`for update`:sql``}`;
  assert.equal(rows.length,1);
  return rows[0];
}
async function run(sql) {
  const row=await load(sql,mode==='--apply');
  const data=decodeAppData(row.value);
  const b=data.orcamentos.find(x=>x.id===id);
  assert.ok(b?.obraId==='da3v6mk9nhy5'&&b.versionNumber===2&&b.status==='rascunho'&&!budgetIsImmutable(b));
  if(b.memoriaCalculo[memoryKey]?.publico.hydraulic)return b.memoriaCalculo[memoryKey].publico;
  const c=calculateBudget(b);
  assert.equal(c.total,7092263.33);
  const m=b.memoriaCalculo;
  const admin=c.etapas.find(x=>x.id==='us7lhhr8lewo').custoDireto;
  assert.equal(admin,511224.89);
  const percent=100*admin/c.custoDireto;
  const percentText=percent.toLocaleString('pt-BR',{minimumFractionDigits:2,maximumFractionDigits:2})+'%';
  const roof=b.itens.find(x=>x.codigo==='FABEJA-COB-ZIP-DUPLA');
  const gutter=b.itens.find(x=>x.id==='fabeja-r01-cob-calhas');
  const planes=m.projecaoCumeeirasIcamento20261124.planes;
  assert.equal(planes.length,7);
  assert.ok(Math.abs(planes.reduce((s,p)=>s+p.projection,0)-roof.quantidade)<0.00001);
  assert.equal(gutter.quantidade,69.6);
  const adminText=money(admin)+' de custo direto em 24 meses, equivalente a '+percentText+' do custo direto vigente ('+money(c.custoDireto)+'). Dedicações por fase registradas. Validar efetivo por canteiro, cobertura das frentes e enquadramento da segurança.';
  const roofText='Dimensionamento existente preservado. E23 a E27 documentam as formas e vigas de concreto. A cobertura tem sete águas, 1.508,13 m² e 3,58%. A tabela de calhas do Revit registra 115,94 m em seis trechos, frente a 69,60 m em dois encontros no orçamento. Anexos 18 a 21. Conciliar os escopos e vincular os detalhes de apoios metálicos, ligações, bocais e extravasores.';
  const guttersText='Tabela Revit 12075836, modelo Hidrossanitário com calha e treliça. Seção retangular em aço galvanizado n.º 24, 15 × 10 cm, caimento de 0,5% e chuva informada de 150 mm/h. Os seis registros repetem 90 m² e 225 L/min de vazão de projeto. O total da tabela supera os 69,60 m orçados em 46,34 m. A H07 mostra nove chamadas DN100, com AP-08 em duas posições. Vincular cada trecho à área contribuinte e à saída correspondente, conferir os parâmetros repetidos, a diferença de extensão e o desenvolvimento de chapa da composição antes de consolidar o preço.';
  const enc='A medição do CFP27 confirma 868,507 m candidatos em 95 paredes. A junta de topo e o material precisam de detalhe de projeto para validar o serviço orçado.';
  const tank='Dois reservatórios de 32.000 L confirmados. A área interna de 92,00 m² decorre da medição geométrica. Falta a especificação do sistema para água potável, incluindo tratamento de encontros e passagens e ensaio de estanqueidade.';
  const pumps='A H04/09 anexa confirma os dois conjuntos e as quatro bombas. A EL-10 identifica os dois pontos de alimentação. O diagrama e a definição dos quadros e da alternância ainda precisam ser vinculados ao projeto.';
  const prices='Referências rastreadas na planilha. Submeter ao responsável técnico a equivalência das analogias de climatização, a atualização do insumo histórico da cobertura e a provisão dos perfis separadores.';
  const art='Anexar o registro de responsabilidade técnica do orçamento da R02 e colher as assinaturas do responsável técnico e da contratante previstas no termo.';
  const rows=[
    ['Elétrica','Reconciliação registrada','A página 3 distingue o histórico do PE de 16 mm² e o total vigente. A curva DN60 tem memória própria, com cinco unidades.'],
    ['ISS','Fundamentação confirmada','ISS de 5% conforme a Lei Municipal 3.738/2025. BDI de 24,89% no orçamento.'],
    ['Encargos ORSE','Demonstrativo no anexo 07','ORSE de junho/2026, com coeficientes horista e mensalista da base vigente.'],
    ['Cobertura e calhas','Tabela e pranchas anexadas',roofText],
    ['Encunhamento','Junta a especificar',enc],
    ['Impermeabilização','Sistema a especificar',tank],
    ['Comando de bombas','Diagrama a vincular',pumps],
    ['Administração local','Participação corrigida',adminText],
    ['Analogias de preços','Aceite técnico pendente',prices],
    ['Responsabilidade técnica','Registro e assinaturas pendentes',art],
  ];
  const evidence={date:'2026-11-25',total:c.total,count:c.qtdItens,direct:c.custoDireto,admin,adminPercent:percent,adminText,roofText,guttersText,
    enc,tank,pumps,prices,art,rows,planes,documents,hydraulic,
    roofQuantity:roof.quantidade,gutterQuantity:gutter.quantidade};
  const notes=new Map([[roof.id,'Revisão documental das páginas 3 e 4. '+roofText],
    [gutter.id,'Revisão documental das páginas 3 e 4. '+guttersText],
    ['fabeja-r01-frentes-recalque','Revisão documental das páginas 3 e 4. '+pumps]]);
  const newer={...b,updatedAt:new Date().toISOString(),memoriaCalculo:{...m,[memoryKey]:{publico:evidence}},
    itens:b.itens.map(i=>notes.has(i.id)?{...i,memorialMedicao:{...i.memorialMedicao,note:[i.memorialMedicao.note.split('\n\nRevisão documental das páginas 3 e 4.')[0],notes.get(i.id)].filter(Boolean).join('\n\n')}}:i)};
  const after=calculateBudget(newer);
  assert.deepEqual(after.items.map(x=>[x.id,x.quantidade,x.custoDiretoCentavos,x.totalCentavos]),c.items.map(x=>[x.id,x.quantidade,x.custoDiretoCentavos,x.totalCentavos]));
  assert.deepEqual(after.etapas,c.etapas);
  assert.equal(after.total,c.total);
  if(mode==='--apply') {
    await writeFile(join(folder,'antes-paginas34-'+randomUUID()+'.json'),JSON.stringify(b),{flag:'wx'});
    const updated={...data,orcamentos:data.orcamentos.map(i=>i.id===id?newer:i)};
    const result=await sql`update public.company_app_data set value=${sql.json(encodeAppData(updated))},
      updated_at=greatest(clock_timestamp(),updated_at+interval '1 millisecond') where company_id=${company} and key=${key} returning key`;
    assert.equal(result.length,1);
    assert.deepEqual(decodeAppData((await load(sql)).value),updated);
  }
  return evidence;
}
try {
  const output=mode==='--apply'?await db.begin(run):await run(db);
  if(mode==='--apply')assert.deepEqual(decodeAppData((await load(db)).value).orcamentos.find(i=>i.id===id).memoriaCalculo[memoryKey].publico,output);
  console.log(JSON.stringify({total:output.total,adminPercent:output.adminPercent,documents:Object.keys(output.documents),count:output.count}));
} finally {await db.end();}
