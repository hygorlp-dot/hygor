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
const memoryKey = 'reservatoriosIncendioAcabamentos20261124';
const sinapi = '0988a487-3678-4dd2-a607-917b97cf8e93';
const orse = 'a94158b3-9dd5-4f33-bb9a-a6636c929254';
const stages = {
  reservoir: 'fh8fl0drog6f', fire: 'fabeja-r01-pci-alarme', chase: 'pcwetns9og6f',
  ground: 'ftjgdpyuog6f', upper: 'je4rgizxog6f', wall: 'wx0eatpiog6f', paint: 'obcidmnqog6f',
};
const groups = {reservoir:'Reservatórios e recalque', fire:'Combate a incêndio', chase:'Rasgos elétricos',
  ground:'Áreas molhadas e pisos – térreo', upper:'Áreas molhadas e pisos – 1º pavimento',
  wall:'Revestimento de paredes', paint:'Pintura interna'};
const sources = {
  membrane: 'https://www.viapol.com.br/produtos/viaplus-7000/',
  membraneBase: 'https://www.viapol.com.br/produtos/viaplus-1000/',
  membranePrice: 'https://persimateriais.com.br/impermeabilizante-flexivel-com-fibras-viaplus-7000-18kg-viapol',
  panel1: 'https://www.leomarbombas.com.br/acessorios-para-bombas/quadros-de-comando/chave-de-revezamento-de-bombas-altronic-qrm03-0-751cv-monofasico-220v',
  panel2: 'https://eletrotecnicaveracruz.com.br/produtos/quadro-revezamento-bombas-rele-63-10a-monofasico-220vca/',
};
const pending = {
  reservoir: 'H01/H04 e Hidrossanitário anterior. Fechar capacidade útil, projeto de fôrmas e aço das paredes, tampa e camadas da base. Coordenar impermeabilização das faces restantes, cantos, juntas, passagens, teste de estanqueidade e sanitização. Confirmar diagramas, corrente das bombas, sensores, acionamento e interligações dos quadros de recalque.',
  fire: 'Fechar topologia e retorno pelo diagrama de laços, passagens e selagem corta-fogo conforme compartimentação, caixas de inspeção adicionais e roteamento e origem da alimentação. Ensaios do alarme endereçável incluídos por ponto. Verificar registros de aceitação da iluminação autônoma e eventual escopo de rede hidráulica de incêndio na versão aprovada do projeto.',
  chase: 'Separar por rota, pavimento, suporte e altura todas as descidas e subidas embutidas. Conciliar as caixas e os eletrodutos no modelo executivo. Excluir trechos aparentes, passagens em laje e infraestrutura já embutida. O chumbamento lançado restitui a alvenaria. A pintura geral está na etapa de acabamentos.',
  wet: 'Confirmar mapa de cada ralo, rodapé técnico, áreas de cozinha/serviço, subidas de impermeabilização, altura de revestimento e perímetro real dos sanitários. Completar rodapés nos demais ambientes e faces de pintura além das superfícies já orçadas. Validar espessuras e substratos dos contrapisos.',
};

const wetRooms = {
  ground: [
    ['WC feminino 20,86 m²',20.86,'C7DE/C7DC'], ['WC masculino 20,86 m²',20.86,'C7E0/C7DF'],
    ['WC feminino 12,67 m²',12.67,'D303/D302'], ['WC masculino 13,74 m²',13.74,'D2FF/D2FE'],
    ['BWC térreo',2.5575,'CFP27.rvt / piso 87261'],
  ],
  upper: [['WC feminino',20.86,'132CA/132C9'],['WC masculino',20.86,'132C8/132C7']],
};
const drains = {
  ground: [25380026,25384494,25387922,25399992,25407166,25407667,25408037,25408816,25409347,25456625],
  upper: [25413101,25413145,25424724],
};
const [mode, path] = process.argv.slice(2);
assert.ok(['--dry-run','--apply','--verify'].includes(mode));
assert.ok(mode === '--dry-run' || path);
const db = postgres(process.env.POSTGRES_URL_NON_POOLING,{ssl:'require',max:1,connect_timeout:12});
const rounded = (x, digits = 2) => Number(x.toFixed(digits));
const sum = (xs, fn) => xs.reduce((n, x) => n + fn(x), 0);
const prefix = 'fabeja-r01-frentes-';
const stageFor = new Map(Object.entries(stages).map(([group, id])=>[id,group]));

async function read(sql, lock) {
  const rows = await sql`select value,updated_at from public.company_app_data
    where company_id=${company} and key=${key} ${lock ? sql`for update` : sql``}`;
  assert.equal(rows.length,1);
  return rows[0];
}

async function build(sql, budget) {
  const sinapiCodes = ['97083','95241','97090','99814','98556','88316','88264','88247','95795','93660',
    '90447','104766','98558','98555','87745','87640','88650','87273','87535','88485','88484'];
  const orseCodes = ['13613','11855','13639'];
  const refs = await sql`select source,code,unit,description,price_not from public.budget_reference_items
    where company_id=${company} and ((base_id=${sinapi} and code in ${sql(sinapiCodes)})
    or (base_id=${orse} and code in ${sql(orseCodes)}))`;
  const rates = new Map(refs.map(r=>[r.code,r]));
  assert.equal(rates.size,sinapiCodes.length+orseCodes.length);
  const inputCodes = ['135','1292','45190','1381','37595'];
  const inputs = await sql`select code,price_not from public.budget_reference_inputs
    where company_id=${company} and base_id=${sinapi} and code in ${sql(inputCodes)}`;
  const prices = new Map(inputs.map(x=>[x.code,Number(x.price_not)]));
  assert.equal(prices.size,inputCodes.length);

  const changes = [];
  const item = id => budget.itens.find(i=>i.id===id);
  const current = id => {
    const row=item(id);
    assert.ok(row?.quantidade>0 && row?.precoUnit>0,id);
    return row;
  };
  const rate = code => {
    const price=Number(rates.get(code)?.price_not);
    assert.ok(price>0,code);
    return price;
  };
  const put = (group, id, code, source, name, unit, quantity, price, note, provisional=false, url='', externalDate='2026-11') => {
    const currentId = id.startsWith(prefix) ? null : id;
    const previous = currentId ? item(currentId) : null;
    assert.ok(quantity>0 && price>0 && note.length>10);
    if (currentId) {
      assert.equal(previous?.quantidade,0,currentId);
      assert.equal(previous?.etapaId,stages[group],currentId);
    } else assert.ok(!item(id),id);
    const date = source==='SINAPI' ? '2026-07' : source==='ORSE' ? '2026-06' : externalDate;
    const entry = {...previous,id,etapaId:stages[group],tipo:'item',codigo:code,fonte:source,
      descricao:name+(provisional?' (provisão)':''),unidade:unit,quantidade:rounded(quantity,6),
      precoUnit:rounded(price),precoRef:source==='EXTERNO'?0:rounded(price),baseData:date,
      baseUf:source==='SINAPI'||externalDate==='2026-07'?'PE':'',detailUrl:url,bdi:previous?.bdi??'',
      codigoNaoEncontrado:false,composicao:(provisional?'Provisão orçamentária. ':'')+note};
    entry.memorialMedicao={version:1,model:'direct',unit,signature:itemMemorySignature(entry),active:false,
      source:source+' '+date,note:entry.composicao,origin:'manual',
      rows:[{id:'row-1',local:groups[group],operation:'add',values:{quantity:entry.quantidade}}]};
    if (group in wetRooms && ['98555','87745'].includes(code)) {
      entry.memorialMedicao.rows=wetRooms[group].map(([local,quantity,ref],index)=>({
        id:'row-'+(index+1),local:local+' ('+ref+')',operation:'add',values:{quantity},
      }));
    }
    const measurement=calculateItemMemory(entry.memorialMedicao,unit);
    assert.ok(measurement.valid && Math.abs(measurement.total-entry.quantidade)<0.000001,id);
    changes.push(entry);
  };
  const add = (group,id,code,quantity,note,provisional=false,name='') => {
    const ref=rates.get(code);
    put(group,id,code,ref.source,name||ref.description,ref.unit.toUpperCase(),quantity,rate(code),note,provisional);
  };
  const custom = (group,id,code,name,unit,quantity,price,note,url='',date='2026-11') =>
    put(group,id,code,'EXTERNO',name,unit,quantity,price,note,true,url,date);
  const newId = suffix=>prefix+suffix;

  assert.equal(current('fabeja-r01-bombas-recalque-inferior').quantidade,4);
  assert.equal(current('fabeja-r01-concreto-reservatorios-inferiores').quantidade,19.38792);
  const width=4-2*0.16;
  const height=5.419008/(4**2-width**2);
  const wetTank=rounded(2*(width**2+4*width*height));
  const tankNote='H01/09 e Hidrossanitário.rvt, elementos 25435830 e 25453238. 2 × [3,68² + 4 × 3,68 × 2,205] = 92,00 m² de pisos e paredes internos. Altura 2,205 m obtida do volume das paredes: 5,419008 ÷ (4,00² − 3,68²).';
  add('reservoir','5xl6wbhtog6g','97083',32,'H01 e Hidrossanitário anterior. Dois fundos de 4,00 × 4,00 m, total 32,00 m². Compactação do apoio das bases. Reaterro lateral é distinto.',false,'Compactação do apoio das bases dos reservatórios');
  add('reservoir','i0j8gq61og6g','95241',32,'2 × 4,00 × 4,00 = 32,00 m². Lastro de 5 cm como referência, volume de 1,60 m³. Substitui a composição anterior de lastro em sapatas, que estava zerada.',true,'Lastro de concreto magro de 5 cm sob as duas bases');
  add('reservoir','w2efbnhhog6g','97090',70.4,'32,00 m² × 2,20 kg/m² = 70,40 kg para uma camada de tela Q-138. Massa nominal Gerdau. Verificar seções, taxas, camadas, transpasses e armaduras das paredes e tampas no projeto estrutural.',true,'Armação de referência para as duas bases com tela Q-138');
  custom('reservoir','7oj91sihog6g','FABEJA-RES-PREPARO','Preparo de pisos e paredes internos para impermeabilização','M2',wetTank,
    rate('99814')+0.20*rate('88316'),tankNote+' Composição de custo: lavagem SINAPI 99814 a R$ 1,75/m² e lixamento manual leve 0,20 h/m² de servente SINAPI 88316 a R$ 24,98/h. Sem reparos extensivos nem regularização integral.',sources.membrane,'2026-07');
  const tankPrice=rate('98556')-4.6154*prices.get('135')+(2*68.45+4.5*273.23)/18;
  custom('reservoir','pjknqk85og6g','FABEJA-RES-IMPERM','Impermeabilização de pisos e paredes dos dois reservatórios','M2',wetTank,tankPrice,
    tankNote+' Custo adaptado da SINAPI 98556: mantidos aplicação e véu, retirados 4,6154 kg/m² de insumo SINAPI 135 a R$ 4,48/kg. Provisão de 2 kg/m² de Viaplus 1000 como camada inicial e 4,5 kg/m² de Viaplus 7000 pela ficha de reservatório enterrado. Caixas de 18 kg por R$ 68,45 e R$ 273,23 na Persi, sem frete, consulta de 24/11/2026. Validar sistema para água potável, consumo da camada inicial, teto e detalhes. '+sources.membraneBase+' '+sources.membranePrice,sources.membrane);
  const panelPrice=(1239+1260)/2 + 2*rate('88264')+2*rate('88247');
  custom('reservoir',newId('recalque'),'FABEJA-RES-COMANDO','Quadro de comando e alternância para um par de bombas de recalque','UN',2,panelPrice,
    'H04, detalhes 4 a 9, duas bombas monofásicas de ¾ CV por conjunto, dois conjuntos. Premissa de um painel por conjunto. QRM03 0,75–1 CV/220 V: preços regulares de R$ 1.239,00 e R$ 1.260,00 sem frete, média de R$ 1.249,50. Cada painel inclui 2 h de eletricista e ajudante para montagem e teste local. P3/A4 são referências elétricas, sem confirmação de lógica, sensores, corrente de placa e intertravamentos. '+sources.panel1+' '+sources.panel2,sources.panel1);

  const detectors=current('fabeja-r01-pci-detector-fumaca').quantidade+current('fabeja-r01-pci-detector-termico').quantidade;
  const stations=current('fabeja-r01-pci-alarme-acionador').quantidade;
  const central=current('fabeja-r01-pci-central').quantidade;
  const horizontal=current('fabeja-r01-pci-trechos-eletroduto').quantidade;
  assert.equal(horizontal,current('fabeja-r01-pci-trechos-cabo').quantidade);
  assert.equal(detectors+stations*2+central,41);
  const rise=3.5;
  const riserNote='Provisão de uma ligação vertical entre os pavimentos. Diferença de nível de 3,50 m verificada no modelo. Implantação e quantidade de prumadas a validar. Adicional aos '+horizontal+' m já medidos em planta. Retorno de laço a medir pelo diagrama.';
  add('fire',newId('prumada-eletroduto'),'13613',rise,riserNote,true,'Eletroduto galvanizado 3/4 pol. para uma prumada do alarme');
  add('fire',newId('prumada-cabo'),'11855',rise,riserNote,true,'Cabo blindado de alarme para uma prumada');
  add('fire',newId('caixas'),'95795',detectors+stations,'30 pontos de detecção e 5 postos com acionador e sirene agrupados. Uma caixa por ponto ou conjunto, como provisão. O condulete T de alumínio compatível com eletroduto de aço é referência de custo, com tipo e localização a confirmar nos detalhes.',true,'Caixas de derivação e ligação do alarme');
  add('fire',newId('comissionamento'),'13639',41,'29 detectores de fumaça + 1 detector térmico + 5 acionadores + 5 sirenes + 1 central. ORSE 13639 cobre endereçamento e comissionamento, ausentes nas composições de instalação dos dispositivos.',false,'Endereçamento e comissionamento do alarme de incêndio');
  const supply='Central endereçável, um ramal dedicado provisório com 15 m de percurso. Confirmar quadro de origem, tensão/fases, calibre, capacidade de interrupção e trajeto, e conciliar com a lista geral de cabos e eletrodutos.';
  add('fire',newId('alimentacao-eletroduto'),'13613',15,supply,true,'Eletroduto galvanizado do ramal de alimentação do alarme');
  add('fire',newId('alimentacao-disjuntor'),'93660',1,supply+' Referência de custo de disjuntor bipolar 10 A, a confirmar no unifilar.',true,'Proteção do ramal dedicado do alarme');
  custom('fire',newId('alimentacao-cabos'),'FABEJA-PCI-ALIMENTACAO','Cabos 2,5 mm² para alimentação da central do alarme','M',47.25,current('fabeja-r01-el-cabo-2-5').precoUnit,
    supply+' 15 m × 3 condutores × 1,05 = 47,25 m, preço de cabo instalado reutilizado de FABEJA-EL-CABO-2-5.','', '2026-07');

  const switches=sum(['z1znnjzkog6g','cp5konjvog6g','pua8x7asog6g','eycwdlxoog6g'].map(current),x=>x.quantidade);
  const sockets=sum(['fabeja-r01-el-tomada-10','fabeja-r01-el-tomada-20','fabeja-r01-el-tomada-dupla'].map(current), x=>x.quantidade);
  assert.equal(switches,40);
  assert.equal(sockets,398);
  const chase=rounded(switches*(3.15-1.2)+sockets*0.4);
  const chaseNote='EL-11/11: 40 conjuntos de interruptores e 398 conjuntos de tomadas de parede (378 simples 10 A, 18 simples 20 A, 2 duplas); excluídas 14 tomadas de piso. Cenário sem levantamento individual das rotas: interruptores com descida 3,15 − 1,20 = 1,95 m; tomadas com 0,40 m de subida a partir do piso (cota baixa adotada como referência do cenário). 40 × 1,95 + 398 × 0,40 = 237,20 m. Aplicável a eletroduto ≤40 mm em alvenaria. Conferir alturas média/alta, rotas, pontos compartilhados e trechos aparentes em planta.';
  add('chase',newId('rasgo'),'90447',chase,chaseNote,true,'Rasgo vertical em alvenaria para eletrodutos até 40 mm');
  add('chase',newId('chumbamento'),'104766',chase,chaseNote+' Chumbamento e recomposição linear com argamassa. Pintura de acabamento nas áreas de pintura, sem duplicar.',true,'Chumbamento e recomposição linear dos rasgos elétricos');

  for(const group of ['ground','upper']) {
    const isGround=group==='ground';
    const rooms=wetRooms[group];
    const area=rounded(sum(rooms,x=>x[1]),4);
    const roomNote=rooms.map(([name,m2,ref])=>name+' '+m2+' m² ('+ref+')').join(', ')+'. Área líquida de piso: '+area+' m².';
    add(group,isGround?'i24eoakqog6g':'hfdf89z3og6g','98558',drains[group].length,'H09/09 e Hidrossanitário.rvt anterior. IDs: '+drains[group].join(', ')+'. Adotado reforço de todos os pontos candidatos como provisão. A caixa física já consta na etapa sanitária; a linha paga só o tratamento localizado. Validar a sobreposição de cada ralo com a impermeabilização.',true,'Tratamento impermeável reforçado nos pontos de ralo');
    add(group,isGround?'fm1kenlnog6g':'f9zavcuyog6g','98555',area,roomNote+' Piso dos sanitários medido em geometria. Especificação da membrana, subidas e áreas de serviço dependem do mapa de impermeabilização.',true,'Impermeabilização dos pisos dos sanitários');
    add(group,newId('contrapiso-molhado-'+group),'87745',area,roomNote+' Provisão de regularização aderida sobre a laje, 3 cm como espessura de referência, com caimento aos ralos, abaixo da membrana. Não somar outra camada sem detalhe.',true,'Contrapiso de regularização com caimento nos sanitários');
    const total=isGround ? sum(['i0pz5zm6og6g','zj25k813uqey','p1fmhr42v24c'].map(current),x=>x.quantidade) : current('v8p34gc9og6g').quantidade;
    const dry=rounded(total-area,6);
    const others=isGround
      ? 'Salas 01–09: 630 m². Saldo agregado de 306,375375 m² das demais áreas de porcelanato, excluído o auditório em carpete. Conferir se a base industrializada já inclui regularização em algum ambiente.'
      : 'Salas 10–18: 630 m². Laboratórios: 46,90 + 49,00 m². Área identificada como auditório de 70,00 m² na planta superior: conferir local e acabamento na compatibilização do CFP27.rvt.';
    add(group,isGround?'2imx5ebnog6g':'wpelupseog6g','87640',dry,'CFP27.rvt e itens ativos 87261/87262/87263. Área de porcelanato '+rounded(total,6)+' m² menos '+area+' m² de sanitários = '+dry+' m². '+others+' Provisão para contrapiso aderido de 4 cm; não aplicável a acabamentos sem essa camada.',true,'Contrapiso nas áreas de porcelanato fora dos sanitários');
    const rodape=rate('88650')+0.1875*(prices.get('45190')-prices.get('1292'))+0.6392*(prices.get('37595')-prices.get('1381'));
    custom(group,isGround?'v052iwy5og6g':'oda6mrj9og6g','FABEJA-RODAPE-60','Rodapé de porcelanato 60 × 60 cm cortado a 7 cm','M',297.9,rodape,
      (isGround?'Salas 01 a 09':'Salas 10 a 18')+': 9 × [2 × (10,00 + 7,00) − 0,90] = 297,90 m. Planta com 70 m² por sala; dimensões 10 × 7 m e vão de 0,90 m adotados para orçamento. Adaptação SINAPI 88650, coeficiente 0,1875 m²/m trocando insumo 1292 por 45190 e 0,6392 kg/m trocando AC I 1381 por AC III 37595. Não inclui circulação, laboratórios ou administração.','', '2026-07');
    const wallQuantity=rounded(sum(rooms,([,m2])=>(4*Math.sqrt(m2)-0.9)*1.5));
    add('wall',newId('ceramica-wc-'+group),'87273',wallQuantity,roomNote+' Provisão paramétrica por ambiente: [4 × √área − 0,90] × 1,50 m de altura de faixa. Perímetro equivalente de recinto quadrado, descontado um vão de 0,90 m. A composição de altura inteira é referência de preço por m²; validar perímetro real, altura, vãos, divisórias e material do revestimento.',true,'Revestimento cerâmico de paredes dos sanitários – '+(isGround?'térreo':'1º pavimento'));
  }
  const plaster=current('7w3qplsdog6g').quantidade;
  add('wall','qybarv93og6g','87535',plaster,'CFP27.rvt, 24 faces com camada de chapisco e emboço, 67,824196 m² conforme linha de chapisco 87879. A composição de emboço de 17,5 mm é referência para a camada ainda sem preço. Confirmar solução e espessura do revestimento.',true,'Emboço nas faces internas de acabamento modeladas');
  add('paint','fjech6wgog6g','88485',current('vqsqho0xog6g').quantidade,'Mesmas faces da pintura de paredes CFP27.rvt já lançadas em SINAPI 88489. O selador não está nos componentes de 88489. Validar substrato e evitar aplicar selador sob revestimento cerâmico.',true,'Fundo selador nas paredes internas já orçadas para pintura');
  add('paint','ru7fnzusog6g','88484',current('8jrayv48og6g').quantidade,'Mesmas faces da pintura dos tetos CFP27.rvt já lançadas em SINAPI 88488. Selador ausente da composição 88488. Confirmar compatibilidade do produto com cada substrato.',true,'Fundo selador nos tetos já orçados para pintura');

  assert.equal(new Set(changes.map(x=>x.id)).size,changes.length);
  return changes;
}

function summary(budget, changes, baseline, formerZeros) {
  const now = calculateBudget(budget);
  const ids = new Set(changes.map(x=>x.id));
  const lines = now.items.filter(x=>ids.has(x.id)).map(x=>({
    group:stageFor.get(x.etapaId), codigo:x.codigo, descricao:x.descricao, quantidade:x.quantidade,
    unidade:x.unidade, preco:x.custoUnitario, diretoCentavos:x.custoDiretoCentavos,totalCentavos:x.totalCentavos,
  }));
  assert.equal(lines.length,changes.length);
  assert.ok(lines.every(x=>x.group&&x.quantidade>0&&x.preco>0&&x.totalCentavos>0));
  const impact = sum(lines,x=>x.totalCentavos);
  return {mode, baseline, total:now.total,bdi:budget.bdi, added:lines.length,
    direct:sum(lines,x=>x.diretoCentavos)/100, impact:impact/100,
    formerZeros, zeros:now.items.filter(x=>x.quantidade===0).length,groups,pending,wetRooms,drains,sources,lines};
}

async function run(sql) {
  const row=await read(sql,mode==='--apply');
  const data=decodeAppData(row.value);
  const budget=data.orcamentos.find(x=>x.id===budgetId);
  assert.equal(budget?.obraId,'da3v6mk9nhy5');
  assert.equal(budget?.status,'rascunho');
  assert.ok(!budgetIsImmutable(budget));
  assertBudgetHierarchy(budget);
  for (const stage of Object.values(stages)) assert.ok(budget.etapas.some(x=>x.id===stage),stage);
  const prior=budget.memoriaCalculo?.[memoryKey];
  if(prior) {
    for(const line of prior.changes) assert.deepEqual(budget.itens.find(x=>x.id===line.id),line);
    for(const note of prior.notes) assert.deepEqual(budget.itens.find(x=>x.id===note.id),note);
    return summary(budget,prior.changes,prior.baseline,prior.formerZeros);
  }
  assert.notEqual(mode,'--verify');
  const changes=await build(sql,budget);
  const noteStages={reservoir:stages.reservoir,fire:stages.fire,chase:stages.chase,wet:stages.ground};
  const notes=Object.entries(pending).map(([scope,composicao])=>({
    id:prefix+'pendente-'+scope,etapaId:noteStages[scope],tipo:'titulo',descricao:'Pendências de projeto da auditoria – '+({reservoir:groups.reservoir,fire:groups.fire,chase:groups.chase,wet:'Áreas molhadas e acabamentos'}[scope]),composicao,
  }));
  const edits=new Map(changes.map(x=>[x.id,x]));
  const before=calculateBudget(budget);
  const newItems=changes.filter(x=>x.id.startsWith(prefix));
  const formerZeros=before.items.filter(x=>x.quantidade===0).length;
  const amended={...budget,updatedAt:new Date().toISOString(),
    itens:[...budget.itens.map(x=>edits.get(x.id)??x),...newItems,...notes],
    memoriaCalculo:{...budget.memoriaCalculo,[memoryKey]:{
      date:'2026-11-24',baseline:before.total,formerZeros,changes,notes,pending,wetRooms,drains,sources,
    }},
  };
  assertBudgetHierarchy(amended);
  assert.equal(amended.bdi,budget.bdi);
  const out=summary(amended,changes,before.total,formerZeros);
  assert.equal(out.zeros,formerZeros-(changes.length-newItems.length));
  assert.equal(calculateBudget(amended).totalCentavos-before.totalCentavos,Math.round(out.impact*100));
  if(mode==='--apply'){
    await writeFile(path,JSON.stringify({company,key,before:budget,rowTimestamp:row.updated_at}),{flag:'wx',mode:0o600});
    const payload={...data,orcamentos:data.orcamentos.map(x=>x.id===budgetId?amended:x)};
    const written=await sql`update public.company_app_data set value=${sql.json(encodeAppData(payload))},
      updated_at=greatest(clock_timestamp(),updated_at+interval '1 millisecond')
      where company_id=${company} and key=${key} returning key`;
    assert.equal(written.length,1);
    assert.deepEqual(decodeAppData((await read(sql,false)).value),payload);
  }
  return out;
}

try {
  const result=mode==='--apply'?await db.begin(run):await run(db);
  console.log(JSON.stringify(result,null,2));
} catch(error) {
  console.error(error.stack.replace(/postgres(?:ql)?:\S+/g,'[conexão omitida]'));
  process.exitCode=1;
} finally { await db.end(); }
