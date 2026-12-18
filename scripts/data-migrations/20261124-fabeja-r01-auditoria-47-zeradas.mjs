import assert from 'node:assert/strict';
import { writeFile } from 'node:fs/promises';
import postgres from 'postgres';
import { decodeAppData, encodeAppData } from '../../server/data-codec.js';
import { calculateBudget, budgetIsImmutable } from '../../src/domains/orcamentos/calculations.js';
import { assertBudgetHierarchy } from '../../src/domains/orcamentos/hierarchy.js';
import { calculateItemMemory, itemMemorySignature } from '../../src/domains/orcamentos/item-memory-models.js';

const company = 'arcd';
const key = 'arced_ponto_v1__orcamentos';
const budgetId = 'dieurms4og6f';
const memoryKey = 'auditoria47Zeradas20261124';
const sinapi = '0988a487-3678-4dd2-a607-917b97cf8e93';
const externalCoating = 'u951ia9zog6f';
const externalPaint = 'b3trzinhog6f';
const source = 'CFP27.rvt, cortes FACHADA FRONTAL, POSTERIOR e LATERAIS, materiais de parede e áreas líquidas de face.';
const faces = [
  {
    "id": 32047910,
    "level": "Térreo",
    "side": "Exterior",
    "area": 17.2525,
    "material": "AB_PNT_Pintura Branca",
    "orientation": [
      -1,
      0
    ],
    "inserts": []
  },
  {
    "id": 32047991,
    "level": "Térreo",
    "side": "Exterior",
    "area": 26.337,
    "material": "Paisagem Urbana - SW",
    "orientation": [
      0,
      1
    ],
    "inserts": [
      32080133,
      32079942
    ]
  },
  {
    "id": 32048059,
    "level": "Térreo",
    "side": "Exterior",
    "area": 17.2525,
    "material": "Paisagem Urbana - SW",
    "orientation": [
      1,
      0
    ],
    "inserts": []
  },
  {
    "id": 32048151,
    "level": "Térreo",
    "side": "Exterior",
    "area": 13.81875,
    "material": "Inverno Cinzento - SW",
    "orientation": [
      0,
      1
    ],
    "inserts": []
  },
  {
    "id": 32048323,
    "level": "Térreo",
    "side": "Exterior",
    "area": 113.3125,
    "material": "AB_PNT_Pintura Branca",
    "orientation": [
      1,
      0
    ],
    "inserts": [
      32099810
    ]
  },
  {
    "id": 32049364,
    "level": "Térreo",
    "side": "Exterior",
    "area": 89.5275,
    "material": "Inverno Cinzento - SW",
    "orientation": [
      -1,
      0
    ],
    "inserts": [
      32087452,
      32087498,
      32087874,
      32087877,
      32087965,
      32087968
    ]
  },
  {
    "id": 32049748,
    "level": "Térreo",
    "side": "Exterior",
    "area": 29.34,
    "material": "Inverno Cinzento - SW",
    "orientation": [
      -1,
      0
    ],
    "inserts": [
      32088121,
      32088124
    ]
  },
  {
    "id": 32049864,
    "level": "Térreo",
    "side": "Exterior",
    "area": 72.2115,
    "material": "Inverno Cinzento - SW",
    "orientation": [
      -1,
      0
    ],
    "inserts": [
      32155861,
      32156066,
      32156099,
      32156132,
      32156165,
      32156198,
      32156231
    ]
  },
  {
    "id": 32049959,
    "level": "Térreo",
    "side": "Exterior",
    "area": 26.54375,
    "material": "Inverno Cinzento - SW",
    "orientation": [
      0,
      -1
    ],
    "inserts": []
  },
  {
    "id": 32103448,
    "level": "1º pavimento",
    "side": "Exterior",
    "area": 16.2225,
    "material": "Inverno Cinzento - SW",
    "orientation": [
      -1,
      0
    ],
    "inserts": []
  },
  {
    "id": 32103449,
    "level": "1º pavimento",
    "side": "Exterior",
    "area": 24.597,
    "material": "Inverno Cinzento - SW",
    "orientation": [
      0,
      1
    ],
    "inserts": [
      32103488,
      32103493
    ]
  },
  {
    "id": 32103450,
    "level": "1º pavimento",
    "side": "Exterior",
    "area": 16.2225,
    "material": "Inverno Cinzento - SW",
    "orientation": [
      1,
      0
    ],
    "inserts": []
  },
  {
    "id": 32103451,
    "level": "1º pavimento",
    "side": "Exterior",
    "area": 12.99375,
    "material": "Paisagem Urbana - SW",
    "orientation": [
      0,
      1
    ],
    "inserts": []
  },
  {
    "id": 32103452,
    "level": "1º pavimento",
    "side": "Exterior",
    "area": 113.3625,
    "material": "AB_PNT_Pintura Branca",
    "orientation": [
      1,
      0
    ],
    "inserts": [
      32099810
    ]
  },
  {
    "id": 32103460,
    "level": "1º pavimento",
    "side": "Exterior",
    "area": 83.4375,
    "material": "Inverno Cinzento - SW",
    "orientation": [
      -1,
      0
    ],
    "inserts": [
      32103583,
      32103586,
      32103601,
      32103604,
      32103619,
      32103622
    ]
  },
  {
    "id": 32103464,
    "level": "1º pavimento",
    "side": "Exterior",
    "area": 32.415,
    "material": "Inverno Cinzento - SW",
    "orientation": [
      -1,
      0
    ],
    "inserts": [
      32103649,
      32103652
    ]
  },
  {
    "id": 32104298,
    "level": "1º pavimento",
    "side": "Exterior",
    "area": 21.45,
    "material": "Inverno Cinzento - SW",
    "orientation": [
      0,
      -1
    ],
    "inserts": []
  },
  {
    "id": 32104415,
    "level": "1º pavimento",
    "side": "Exterior",
    "area": 63.68,
    "material": "Paisagem Urbana - SW",
    "orientation": [
      -1,
      0
    ],
    "inserts": [
      32105794,
      32105718,
      32105504,
      32105418
    ]
  },
  {
    "id": 32182221,
    "level": "Térreo",
    "side": "Exterior",
    "area": 5,
    "material": "Inverno Cinzento - SW",
    "orientation": [
      -1,
      0
    ],
    "inserts": []
  },
  {
    "id": 32251021,
    "level": "Térreo",
    "side": "Exterior",
    "area": 1,
    "material": "Inverno Cinzento - SW",
    "orientation": [
      -1,
      0
    ],
    "inserts": []
  },
  {
    "id": 32317242,
    "level": "Térreo",
    "side": "Exterior",
    "area": 0.875,
    "material": ".pintura branca_growarq",
    "orientation": [
      0,
      -1
    ],
    "inserts": []
  }
];
const measureNote = 'Área líquida de face de alvenaria do tipo AB_PRD_Parede Alvenaria 15 cm, obtida da geometria Revit, com vãos já deduzidos. Por pano, 19 pontos de conferência na face oposta para ambiente interno e 19 raios no sentido externo sem cruzar ambientes ou outra alvenaria de pé-direito no mesmo nível. Excluídos cobogós, granito, ripado, faces oclusas e faces sem esse critério. Medição parcial.';

const auditGroups = [
  ['Sem quantidade comprovada','Piscina','Implantação DWG, CFP27.rvt, pranchas estruturais R02 e H01/H04/H09. O projeto consultado mostra reservatórios e recalque. A etapa de piscina aguarda identificação do escopo, planta, cortes e esquema de filtração.',
    'fl2v78fjog6g c4u0trl5og6g p00ypiynog6g vvdiafqoog6g mo59j4maog6g bbcyukbwog6g hee3hb15og6g 57hhfluyog6g upn2bg4uog6g m9ar2pydog6g jaadkh4xog6g z2ljh8pkog6g'],
  ['Detalhe necessário','Lastro de baldrames','Estrutural R02, E20. A nota manda verificar a existência de lastro sob o apoio. Espessura e extensão estão em aberto. As E02–E04 e o lastro de sapatas já orçado não justificam extrapolar para os baldrames.',
    'zxd433wtog6g'],
  ['Detalhe necessário','Piso sobre solo','CFP27.rvt: o piso arquitetônico 32046144 está em tipo de laje com camada genérica de concreto de 1,65 m. A planta permite conferir a implantação dos pisos, mas falta corte executivo com lastro granular, tela, lona e concreto. O estrutural R02 e as concretagens de laje já orçadas devem ser conciliados antes de medir.',
    'nh7scpn2og6g lg305exsog6g k2n3f9saog6g 3n0pftjyog6g'],
  ['Detalhe necessário','Alvenaria','CFP27.rvt, plantas e esquadrias. Contagem de janelas principais em alvenaria de 15 cm: 46 no térreo e 36 no 1º pavimento. Larguras somadas de 84,41 m e 70,96 m para conferência de vãos, antes de apoios. Contraverga e encunhamento aguardam seções, apoios, juntas superiores, método de fixação e aplicabilidade por pano.',
    'lnew2kozog6g 30g7rbe5og6g 3a0orqzyog6g wcf1n26dog6g jguzojr3og6g'],
  ['Sem quantidade comprovada','Acabamentos internos','CFP27.rvt: existe forro em gesso e o modelo registra placa de gesso acartonado em elementos específicos. Sanca e gesso sarrafeado de 15 mm em parede carecem de indicação e medição próprias.',
    '2k0fnx5eog6g e0iox7dzog6g'],
  ['Sem quantidade comprovada','Pintura externa complementar','CFP27.rvt, faces e vistas de fachadas. O modelo indica cores nas faces, mas massa acrílica e textura em duas cores requerem quadro de acabamento. A pintura simples já foi lançada nas faces medidas. Uma futura textura precisa substituir o custo de pintura correspondente.',
    'uyhad4g5og6g f2hrp5tlog6g'],
  ['Detalhe necessário','Climatização','EL-11 e provisão de cobre da R01. A bitola de 1/2 pol. aguarda seleção dos equipamentos e projeto frigorígeno com o comprimento aplicável.',
    'v2m5ex5cog6g'],
  ['Sem quantidade comprovada','Implantação e paisagismo','Plantadepiso-PLANTADELOCAÇÃO.dwg, modelo e layouts, e CFP27.rvt. Intertravado aparece na escada 32323172 e como material aplicado no piso geral de situação 32395536, com 29.819,615475 m² de material. Sem planta que delimite o passeio executável, o número não representa área contratável de pavimento de 6 cm. Guias, sarjetas, demolições e plantio também aguardam delimitação, detalhes e espécies.',
    '5oixpo0jog6g j7q08n38og6g ybg09i5tog6g onk9jz6sog6g'],
  ['Detalhe necessário','Serviços sem vinculação','H01/H09 e estrutural R02. Impermeabilização asfáltica, lastro com seixo e vala com alta interferência precisam de indicação de localização e seção. H01 prevê revestimento semiflexível para caixas de inspeção e H09 distingue lastro de brita nº 2 em detalhes de caixas. Essas indicações não confirmam emulsão asfáltica, lastro com seixo nem a condição de alta interferência.',
    'tnf7mxziog6g n696v6soog6g j99thrayog6g'],
  ['Sem quantidade comprovada','Instalações elétricas','Elétrico CFP2027, EL-11, página PDF 10 e diagramas adjacentes. A lista traz 626,84 m de PVC corrugado DN 32 e 29,58 m de PEAD DN 50, sem correspondência aos PEAD DN 32 liso e DN 40 em laje. A indicação de 10 mm na nota de aterramento é o diâmetro da barra de aço, sem metragem de cabo 10 mm². Os conjuntos mistos 92023/92027 e placa de parede 4 × 4 precisam de pontos individualizados para conciliar com os conjuntos já orçados.',
    'rwmnppg9og6g 9lpqogtrog6g 0s1hovoqog6g vhxfqfx1og6g wll58qiqog6g rnkxkgicog6g'],
];
const notes = [
  ['lmdr894eog6g','98555','Impermeabilização dos reservatórios — referência de três demãos conciliada',
    'H01/09 e Hidrossanitário.rvt. Os 92 m² de piso e paredes internas dos dois reservatórios já têm custo na linha FABEJA-RES-IMPERM. Não se acumulam os dois sistemas nessa área. Tampa, juntas e passagens continuam no detalhamento executivo.',
    'pjknqk85og6g'],
  ['6dgrqsydog6g','103290','Cobre 3/8 pol. — referência alternativa ao ramal já orçado',
    'O cenário de rede frigorígena já remunera o tubo de cobre isolado de 3/8 pol. no item 97328. Tipo de instalação em forro e trechos específicos devem ser conciliados após emissão da planta frigorígena para substituir o que couber.',
    'ofe20g68og6g'],
  ['ia995q7zog6g','91946','Placa e suporte 4 × 2 — incluídos nos conjuntos elétricos',
    'Elétrico CFP2027, EL-11, quadro da página PDF 10. Os conjuntos de tomadas e interruptores de parede já remuneram placa e suporte 4 × 2. A referência de placa não corresponde a tomadas ou interruptores adicionais. Caso o executivo identifique placas cegas avulsas, orçar o item específico.',
    'fabeja-r01-el-tomada-10'],
];
const [mode, backup] = process.argv.slice(2);
assert.ok(['--dry-run','--apply','--verify'].includes(mode));
assert.ok(mode !== '--apply' || backup);
const db=postgres(process.env.POSTGRES_URL_NON_POOLING,{ssl:'require',max:1,connect_timeout:12});
const sum=(rows,fn)=>rows.reduce((a,x)=>a+fn(x),0);
const round=(v,d=2)=>Number(v.toFixed(d));

async function read(sql,lock){
  const rows=await sql`select value,updated_at from public.company_app_data where company_id=${company} and key=${key}
    ${lock ? sql`for update` : sql``}`;
  assert.equal(rows.length,1);
  return rows[0];
}

async function build(sql,budget){
  const codes=['87905','87894','87775','87792','87292','88415','95626'];
  const catalog=await sql`select code,unit,price_not from public.budget_reference_items where company_id=${company}
    and base_id=${sinapi} and source='SINAPI' and code in ${sql(codes)}`;
  assert.equal(catalog.length,codes.length);
  assert.ok(catalog.every(r=>Number(r.price_not)>0));
  const rates=new Map(catalog.map(r=>[r.code,Number(r.price_not)]));
  const mortar=await sql`select composition_code,coefficient from public.budget_reference_components where
    company_id=${company} and base_id=${sinapi} and composition_code in ('87775','87792') and item_code='87292'`;
  const coefficients=new Map(mortar.map(r=>[r.composition_code,Number(r.coefficient)]));
  assert.equal(coefficients.size,2);
  const withOpenings=faces.filter(w=>w.inserts.length>0);
  const withoutOpenings=faces.filter(w=>w.inserts.length===0);
  assert.equal(faces.length,21);
  assert.equal(new Set(faces.map(w=>w.id)).size,faces.length);
  assert.equal(round(sum(withOpenings,x=>x.area),6),648.2205);
  assert.equal(round(sum(withoutOpenings,x=>x.area),6),148.63125);
  const stages=new Set([externalCoating,externalPaint]);
  assert.equal(budget.itens.filter(i=>stages.has(i.etapaId)&&i.tipo==='item'&&i.quantidade>0).length,0);
  const sources={withOpenings,withoutOpenings,all:faces};
  const paintNote='O modelo atribui branco, Inverno Cinzento e Paisagem Urbana às faces medidas. A referência SINAPI 95626 usa tinta branca fosca para custo. Tipo comercial, custo de pigmentação, presença de textura e detalhes de substrato devem ser validados na especificação. Foram medidas as faces da alvenaria, sem multiplicar por duas demãos.';
  const plan=[
    {id:'bftt0q1fog6g',previous:'87905',code:'87905',name:'Chapisco externo em panos com vãos',stage:externalCoating,scope:'withOpenings'},
    {id:'fabeja-r01-fachada-chapisco-cego',code:'87894',name:'Chapisco externo em panos sem vãos',stage:externalCoating,scope:'withoutOpenings'},
    {id:'olpna0ntog6g',previous:'87775',code:'FABEJA-EMB-EXT-CV',base:'87775',name:'Emboço e reboco de fachada em panos com vãos',stage:externalCoating,scope:'withOpenings'},
    {id:'fabeja-r01-fachada-emboco-cego',code:'FABEJA-EMB-EXT-SV',base:'87792',name:'Emboço e reboco de fachada em panos sem vãos',stage:externalCoating,scope:'withoutOpenings'},
    {id:'rk45y7j5og6g',previous:'88415',code:'88415',name:'Selador acrílico nas fachadas de alvenaria medidas',stage:externalPaint,scope:'all',
      note:'Custo do preparo de reboco novo antes da pintura. Adotar após validar absorção, cura e compatibilidade. A composição de pintura 95626 não contém o selador 6085. Referência técnica https://sherwin.com.br/produto/complementos-acrilicos-selador/'},
    {id:'ajqtn3dvog6g',previous:'88423',previousStage:externalCoating,code:'95626',name:'Pintura acrílica externa nas faces de alvenaria medidas',stage:externalPaint,scope:'all',note:paintNote},
  ];
  const cost=plan.map(p=>{
    const old=budget.itens.find(x=>x.id===p.id);
    assert.ok(p.previous ? old?.codigo===p.previous && old?.quantidade===0 && old?.etapaId===(p.previousStage??p.stage) : !old,p.id);
    const group=sources[p.scope];
    const quantity=round(sum(group,x=>x.area),6);
    const coefficient=coefficients.get(p.base);
    const nominalRate=rates.get(p.base??p.code);
    const rate=round(p.base ? nominalRate-coefficient*0.5*rates.get('87292') : nominalRate);
    assert.ok(rate>0);
    const note=[measureNote,p.note,
      p.base ? 'Custo adaptado da SINAPI '+p.base+' para 12,5 mm de acabamento modelado, sendo emboço de 10 mm e reboco de 2,5 mm. Reduzido pela metade apenas o coeficiente de argamassa 87292, de '+coefficient+' para '+coefficient*0.5+' m³/m². Preço da argamassa R$ '+rates.get('87292')+'/m³. Mantidos mão de obra e reforço. Traço e espessuras precisam de validação executiva.' : '',
      ['87905','87894'].includes(p.code) ? 'A camada de chapisco consta no tipo de parede. O preço usa a execução convencional SINAPI, sem assumir a espessura genérica de 15 mm do tipo.' : '',
    ].filter(Boolean).join(' ');
    const entry={...old,id:p.id,etapaId:p.stage,tipo:'item',codigo:p.code,
      fonte:p.base?'EXTERNO':'SINAPI',descricao:p.name,unidade:'M2',quantidade:quantity,
      precoUnit:rate,precoRef:p.base?0:rate,baseData:'2026-07',baseUf:'PE',detailUrl:'',
      bdi:old?.bdi??'',codigoNaoEncontrado:false,composicao:source+' '+note};
    const rows=group.map(f=>({id:'face-'+f.id+'-'+f.side,local:f.level+' · parede '+f.id+' · face '+f.side+' · '+f.material,
      operation:'add',values:{quantity:f.area}}));
    const memory={version:1,model:'direct',unit:'M2',signature:itemMemorySignature(entry),active:true,
      source,note,origin:'manual',rows};
    const calculation=calculateItemMemory(memory,entry.unidade);
    assert.ok(calculation.valid&&Math.abs(calculation.total-quantity)<0.000001,p.id);
    return {...entry,memorialMedicao:memory};
  });
  const existing=new Map(budget.itens.map(x=>[x.id,x]));
  const references=notes.map(([id,code,descricao,composicao,target])=>{
    const old=existing.get(id);
    assert.ok(old?.quantidade===0&&old?.codigo===code);
    assert.ok(existing.get(target)?.quantidade>0,target);
    const {memorialMedicao,...fields}=old;
    return {...fields,tipo:'titulo',descricao,composicao};
  });
  const captured=auditGroups.flatMap(([status,group,reason,ids])=>ids.split(' ').map(id=>({id,status,group,reason})));
  const audited=[
    ...cost.filter(x=>existing.has(x.id)).map(i=>({id:i.id,status:'Medido e orçado',group:'Fachadas',reason:i.descricao})),
    ...references.map(x=>({id:x.id,status:'Referência conciliada',group:'Sobreposições',reason:x.composicao})),
    ...captured,
  ].map(a=>({...a,originalCode:existing.get(a.id)?.codigo,originalDescription:existing.get(a.id)?.descricao}));
  const zeros=calculateBudget(budget).items.filter(x=>x.quantidade===0).map(x=>x.id).sort();
  assert.deepEqual(audited.map(a=>a.id).sort(),zeros);
  const duplicates=new Set(references.map(x=>x.id));
  const pending=captured.map(a=>{
    assert.ok(!duplicates.has(a.id));
    const original=existing.get(a.id);
    return {...original,composicao:[original.composicao,'Auditoria de 24/11/2026: '+a.reason].filter(Boolean).join(' ')};
  });
  return {cost,references,pending,audited};
}

function summarize(budget,saved){
  const result=calculateBudget(budget);
  const ids=new Set(saved.cost.map(i=>i.id));
  const lines=result.items.filter(x=>ids.has(x.id)).map(x=>({
    id:x.id,code:x.codigo,name:x.descricao,quantity:x.quantidade,rate:x.custoUnitario,
    direct:x.custoDiretoCentavos/100,total:x.totalCentavos/100,
  }));
  assert.equal(lines.length,6);
  return {mode,before:saved.before,total:result.total,bdi:budget.bdi,zeros:result.items.filter(x=>x.quantidade===0).length,
    direct:round(sum(lines,x=>x.direct)),impact:round(sum(lines,x=>x.total)),lines,
    audited:saved.audited,faces:saved.faces};
}

async function run(sql){
  const row=await read(sql,mode==='--apply');
  const data=decodeAppData(row.value);
  const budget=data.orcamentos.find(x=>x.id===budgetId);
  assert.equal(budget?.obraId,'da3v6mk9nhy5');
  assert.equal(budget.status,'rascunho');
  assert.ok(!budgetIsImmutable(budget));
  assertBudgetHierarchy(budget);
  const saved=budget.memoriaCalculo?.[memoryKey];
  if(saved){
    for(const x of [...saved.cost,...saved.references,...saved.pending]){
      assert.deepEqual(budget.itens.find(i=>i.id===x.id),x);
    }
    if(mode==='--verify'){
      const {readFile}=await import('node:fs/promises');
      const original=JSON.parse(await readFile(backup,'utf8')).before;
      const changed=new Set([...saved.cost,...saved.references,...saved.pending].map(x=>x.id));
      assert.deepEqual(budget.itens.filter(i=>!changed.has(i.id)),original.itens.filter(i=>!changed.has(i.id)));
      assert.deepEqual(budget.etapas,original.etapas);
      assert.equal(budget.bdi,original.bdi);
    }
    return summarize(budget,saved);
  }
  assert.notEqual(mode,'--verify');
  const plan=await build(sql,budget);
  const changes=new Map([...plan.cost,...plan.references,...plan.pending].map(x=>[x.id,x]));
  const before=calculateBudget(budget);
  const journal={...plan,faces,before:before.total,date:'2026-11-24'};
  const present=new Set(budget.itens.map(x=>x.id));
  const updated={...budget,updatedAt:new Date().toISOString(),
    itens:[...budget.itens.map(i=>changes.get(i.id)??i),...plan.cost.filter(i=>!present.has(i.id))],
    memoriaCalculo:{...budget.memoriaCalculo,[memoryKey]:journal}};
  assertBudgetHierarchy(updated);
  const output=summarize(updated,journal);
  assert.equal(output.zeros,40);
  assert.equal(calculateBudget(updated).totalCentavos-before.totalCentavos,Math.round(output.impact*100));
  if(mode==='--apply'){
    await writeFile(backup,JSON.stringify({company,key,before:budget,rowTimestamp:row.updated_at}),{flag:'wx',mode:0o600});
    const payload={...data,orcamentos:data.orcamentos.map(i=>i.id===budgetId?updated:i)};
    const written=await sql`update public.company_app_data set value=${sql.json(encodeAppData(payload))},
      updated_at=greatest(clock_timestamp(),updated_at+interval '1 millisecond') where company_id=${company} and key=${key} returning key`;
    assert.equal(written.length,1);
    assert.deepEqual(decodeAppData((await read(sql,false)).value),payload);
  }
  return output;
}
try {
  console.log(JSON.stringify(mode==='--apply'?await db.begin(run):await run(db),null,2));
} catch(error){
  console.error(error.stack.replace(/postgres(?:ql)?:\S+/g,'[conexão omitida]'));
  process.exitCode=1;
} finally { await db.end(); }
