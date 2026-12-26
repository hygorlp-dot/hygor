import {afterEach,beforeEach,expect,it,vi} from 'vitest';
import {act} from 'react';
import {createRoot} from 'react-dom/client';

vi.mock('../../api',async importOriginal=>({...await importOriginal(),
  consultarDreCanonico:vi.fn(async()=>({ok:true,rows:[]})),
  consultarDreEmpresaCanonico:vi.fn(async()=>({ok:true,rows:[]})),
}));
const previewHtml=[];
vi.mock('../../reports/report-preview.js',async importOriginal=>({...await importOriginal(),openReportPreview:vi.fn(html=>{previewHtml.push(html);})}));
const {DRE}=await import('./DreObra.jsx');
const {printPaletteCss}=await import('../../design-system/themes/print-palette.js');
const {DREEmpresa}=await import('./DreEmpresa.jsx');

globalThis.IS_REACT_ACT_ENVIRONMENT=true;
let container,root;
beforeEach(()=>{container=document.createElement('div');document.body.append(container);root=createRoot(container);});
afterEach(()=>{act(()=>root.unmount());container.remove();});

const data={obras:[],employees:[],funcionarios:[],notasFiscais:[],pedidos:[],medicoes:[],payments:[],outrasDesp:[],despesasEmpresa:[],fechamentosFinanceiros:[],config:{}};
const user={id:'a',nome:'Admin',role:'admin'};

it('as DREs extraídas abrem sem disparar comando',async()=>{
  const dispatchCommand=vi.fn();
  await act(async()=>root.render(<DRE data={data} update={vi.fn()} showToast={vi.fn()} currentUser={user} dispatchCommand={dispatchCommand}/>));
  expect(container.textContent.length).toBeGreaterThan(0);
  await act(async()=>root.render(<DREEmpresa data={data} showToast={vi.fn()} currentUser={user} dispatchCommand={dispatchCommand}/>));
  expect(container.textContent.length).toBeGreaterThan(0);
  expect(dispatchCommand).not.toHaveBeenCalled();
});

// F19: os PDFs da DRE usam a paleta de impressão do registro (dourado da marca), sem o
// dourado antigo #D4AF37, cinzas soltos nem fontes mortas (Arial/Georgia).
const estiloDoDocumento=html=>[...html.matchAll(/<style>([\s\S]*?)<\/style>/g)].map(m=>m[1]).join('\n');
const conferirDocumento=html=>{
  const estilo=estiloDoDocumento(html);
  expect(estilo).toContain(printPaletteCss());
  expect(estilo.replace(printPaletteCss(),'')).not.toMatch(/#[0-9a-f]{3,8}\b/i);
  expect(html).not.toMatch(/d4af37|b38c1b|8a6b13|f6d833/i);
  expect(estilo).not.toMatch(/Arial|Georgia/);
};
const botaoComTexto=texto=>[...container.querySelectorAll('button')].find(b=>b.textContent.includes(texto)&&!b.disabled);

it('o PDF da DRE da empresa usa a paleta de impressão do registro',async()=>{
  previewHtml.length=0;
  const api=await import('../../api');
  api.consultarDreEmpresaCanonico.mockResolvedValue({status:200,source:'canonical_ledger',current:{faturamentoTotal:1000,receitaLiquida:900,ebitda:100,lucroLiquido:-50}});
  await act(async()=>root.render(<DREEmpresa data={data} showToast={vi.fn()} currentUser={user} dispatchCommand={vi.fn()}/>));
  const botao=botaoComTexto('PDF');
  expect(botao).toBeTruthy();
  await act(async()=>botao.click());
  expect(previewHtml).toHaveLength(1);
  conferirDocumento(previewHtml[0]);
  expect(previewHtml[0]).toContain('var(--mrc-gold)');
  // Caixa de frase uniforme no PDF (revisão de 25/12/2026).
  for(const rotulo of ['Faturamento bruto','Lucro bruto','Lucro líquido','= Lucro ou prejuízo líquido'])expect(previewHtml[0]).toContain(rotulo);
  expect(previewHtml[0]).not.toMatch(/Faturamento Bruto|Lucro Líquido|LUCRO|RECEITA BRUTA/);
  api.consultarDreEmpresaCanonico.mockResolvedValue({ok:true,rows:[]});
});

it('o PDF da DRE consolidada das obras usa a paleta de impressão do registro',async()=>{
  previewHtml.length=0;
  await act(async()=>root.render(<DRE data={data} update={vi.fn()} showToast={vi.fn()} currentUser={user} dispatchCommand={vi.fn()}/>));
  const botao=botaoComTexto('DRE PDF');
  expect(botao).toBeTruthy();
  await act(async()=>botao.click());
  expect(previewHtml).toHaveLength(1);
  conferirDocumento(previewHtml[0]);
  expect(previewHtml[0]).toContain('var(--arcd-print-success-text)');
});

const comObra={...data,obras:[{id:'o1',name:'Residencial Alameda',status:'active'}],outrasDesp:[]};

it('cancelar despesa da obra pede o motivo num diálogo que nomeia a despesa, a obra e o valor',async()=>{
  const {registrarConfirmacao}=await import('../../design-system/confirmacao.js');
  const pedidos=[],desligar=registrarConfirmacao(p=>pedidos.push(p));
  const agora=new Date(),competencia=`${agora.getFullYear()}-${String(agora.getMonth()+1).padStart(2,'0')}`;
  const dados={...comObra,outrasDesp:[{id:'d1',obraId:'o1',competencia,categoria:'material',descricao:'Andaime',valor:350,version:2}]};
  const dispatchCommand=vi.fn(async montar=>{dispatchCommand.comando=montar(dados);return {ok:true};});
  await act(async()=>root.render(<DRE data={dados} update={vi.fn()} showToast={vi.fn()} currentUser={user} dispatchCommand={dispatchCommand}/>));
  expect(container.querySelector('summary[aria-label="Mais ações da despesa Andaime"]')).toBeTruthy();
  await act(async()=>botaoComTexto('Cancelar despesa').click());
  expect(pedidos[0].description).toMatch(/Andaime · R\$\s350,00 · Residencial Alameda/);
  await act(async()=>pedidos[0].resolver(null));
  expect(dispatchCommand).not.toHaveBeenCalled();
  await act(async()=>botaoComTexto('Cancelar despesa').click());
  await act(async()=>pedidos[1].resolver('Lançada em dobro'));
  expect(dispatchCommand.comando).toMatchObject({expectedVersion:2,payload:{expenseId:'d1',reason:'Lançada em dobro'}});
  desligar();
});

it('o consolidado mostra uma linha por obra, os custos com nome e percentual, e o gráfico sem dado vira frase',async()=>{
  await act(async()=>root.render(<DRE data={comObra} update={vi.fn()} showToast={vi.fn()} currentUser={user} dispatchCommand={vi.fn()}/>));
  expect(container.textContent).toContain('Nenhum faturamento, recebimento ou custo nos últimos seis meses.');
  expect(container.textContent).toContain('Nenhum custo lançado no período.');
  const linha=botaoComTexto('Residencial Alameda');
  expect(linha.textContent).toContain('Margem —');
  await act(async()=>linha.click());
  expect(container.textContent).toContain('Obra Residencial Alameda');
});

it('lançar despesa sem descrição nem valor avisa no campo e não envia nada',async()=>{
  const dispatchCommand=vi.fn(async()=>({ok:true}));
  await act(async()=>root.render(<DRE data={comObra} update={vi.fn()} showToast={vi.fn()} currentUser={user} dispatchCommand={dispatchCommand}/>));
  await act(async()=>botaoComTexto('Lançar despesa').click());
  const dialogo=document.querySelector('[role="dialog"]');
  const campo=nome=>[...dialogo.querySelectorAll('input')].find(i=>i.labels[0]?.textContent.includes(nome));
  const lancar=async()=>{await act(async()=>[...dialogo.querySelectorAll('button')].find(b=>b.textContent.trim()==='Lançar').click());await act(()=>new Promise(r=>setTimeout(r,40)));};
  await lancar();
  expect(dispatchCommand).not.toHaveBeenCalled();
  expect(campo('Valor').getAttribute('aria-invalid')).toBe('true');
  expect(document.activeElement).toBe(campo('Descrição'));
  const preencher=(el,valor)=>act(async()=>{Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(el,valor);el.dispatchEvent(new Event('input',{bubbles:true}));});
  await preencher(campo('Descrição'),'Andaime');await preencher(campo('Valor'),'480,50');
  await lancar();
  expect(dispatchCommand).toHaveBeenCalledTimes(1);
  expect(dispatchCommand.mock.calls[0][0]().payload.expense).toMatchObject({obraId:'o1',descricao:'Andaime',valor:'480,50'});
});

it('o caixa fica em seção própria, fora do faturamento, e a busca só aparece com muitas obras',async()=>{
  await act(async()=>root.render(<DRE data={comObra} update={vi.fn()} showToast={vi.fn()} currentUser={user} dispatchCommand={vi.fn()}/>));
  const texto=container.textContent;
  expect(texto.indexOf('Caixa do período')).toBeGreaterThan(texto.indexOf('Total de custos'));
  expect(texto.indexOf('Recebido em caixa')).toBeGreaterThan(texto.indexOf('Caixa do período'));
  const busca=()=>[...container.querySelectorAll('label')].some(l=>l.textContent.includes('Pesquisar obra no resumo'));
  expect(busca()).toBe(false);
  const muitas=Array.from({length:9},(_,i)=>({id:`m${i}`,name:`Obra ${i}`,status:'active'}));
  await act(async()=>root.render(<DRE key="muitas" data={{...comObra,obras:muitas}} update={vi.fn()} showToast={vi.fn()} currentUser={user} dispatchCommand={vi.fn()}/>));
  expect(busca()).toBe(true);
});

const digitar=(el,valor)=>act(async()=>{Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(el,valor);el.dispatchEvent(new Event('input',{bubbles:true}));});
const dreEmpresa=async(props={})=>{
  const api=await import('../../api');
  api.consultarDreEmpresaCanonico.mockResolvedValue({status:200,source:'canonical_ledger',current:{faturamentoTotal:1000,receitaLiquida:900,ebitda:100,lucroLiquido:50,
    totalDespOp:350,despEmp:[{id:'e1',descricao:'Internet do escritório',categoria:'aluguel',centroCusto:'escritorio',valor:350}]}});
  await act(async()=>root.render(<DREEmpresa data={data} showToast={vi.fn()} currentUser={user} dispatchCommand={vi.fn()} {...props}/>));
};

it('a despesa da empresa sem descrição nem valor avisa no campo, põe o foco nele e não envia nada',async()=>{
  const dispatchCommand=vi.fn(async()=>({ok:true}));
  await dreEmpresa({dispatchCommand});
  await act(async()=>botaoComTexto('Nova despesa').click());
  const dialogo=document.querySelector('[role="dialog"]');
  const campo=nome=>[...dialogo.querySelectorAll('input')].find(i=>i.labels[0]?.textContent.includes(nome));
  const salvar=async()=>{await act(async()=>[...dialogo.querySelectorAll('button')].find(b=>b.textContent.trim()==='Salvar').click());await act(()=>new Promise(r=>setTimeout(r,40)));};
  await salvar();
  expect(dispatchCommand).not.toHaveBeenCalled();
  expect(campo('Valor').getAttribute('aria-invalid')).toBe('true');
  expect(document.activeElement).toBe(campo('Descrição'));
  await digitar(campo('Descrição'),'Internet');await digitar(campo('Valor'),'480,50');
  await salvar();
  expect(dispatchCommand).toHaveBeenCalledTimes(1);
  expect(dispatchCommand.mock.calls[0][0]({despesasEmpresa:[]}).payload.expense).toMatchObject({descricao:'Internet',valor:'480,50'});
});

it('despesa que não aparece por causa do filtro volta com Limpar filtros',async()=>{
  await dreEmpresa();
  expect(container.textContent).toContain('Internet do escritório');
  await digitar(container.querySelector('input[type="search"]'),'inexistente');
  expect(container.textContent).not.toContain('Internet do escritório');
  await act(async()=>botaoComTexto('Limpar filtros').click());
  expect(container.textContent).toContain('Internet do escritório');
});

it('o resultado financeiro diz que não é apurado, em vez de mostrar R$ 0,00',async()=>{
  await dreEmpresa();
  expect(container.textContent).toContain('Tarifas, juros e taxas já estão nas despesas operacionais. Receitas financeiras não são apuradas aqui.');
});

it('o DRE obras anda de mês pelos botões e o detalhe filtrado oferece Limpar filtros',async()=>{
  await act(async()=>root.render(<DRE data={comObra} update={vi.fn()} showToast={vi.fn()} currentUser={user} dispatchCommand={vi.fn()}/>));
  const seletor=nome=>[...container.querySelectorAll('select')].find(s=>s.getAttribute('aria-label')===nome||s.labels?.[0]?.textContent===nome);
  const hoje=new Date(),anterior=new Date(hoje.getFullYear(),hoje.getMonth()-1,1);
  await act(async()=>botaoComTexto('Mês anterior').click());
  expect(seletor('Mês').value).toBe(String(anterior.getMonth()));
  await act(async()=>[...container.querySelectorAll('.dre-kpi-card')].find(b=>b.textContent.includes('Total de custos')).click());
  const dialogo=document.querySelector('[role="dialog"]');
  expect(dialogo.textContent).toContain('Nenhum movimento neste período.');
  await digitar(dialogo.querySelector('input'),'concreto');
  expect(dialogo.textContent).toContain('Nenhum movimento encontrado com estes filtros.');
  await act(async()=>[...dialogo.querySelectorAll('button')].find(b=>b.textContent.includes('Limpar filtros')).click());
  expect(dialogo.querySelector('input').value).toBe('');
});

// Resposta perdida: repetir Salvar sem mudar nada reenvia o mesmo comando; campo mudado é outra chave, mesmo id.
const comandosAoRepetir=async({abrir,salvar,render})=>{
  const comandos=[];
  const dispatchCommand=vi.fn(async montar=>{comandos.push(montar({despesasEmpresa:[]}));return comandos.length<4?{ok:false,reason:'Sem resposta do servidor.'}:{ok:true};});
  await render(dispatchCommand);
  const dialogo=()=>document.querySelector('[role="dialog"]');
  const campo=nome=>[...dialogo().querySelectorAll('input')].find(i=>i.labels[0]?.textContent.includes(nome));
  const enviar=()=>act(async()=>[...dialogo().querySelectorAll('button')].find(b=>b.textContent.trim()===salvar).click());
  const preencher=async()=>{await act(async()=>botaoComTexto(abrir).click());await digitar(campo('Descrição'),'Andaime');await digitar(campo('Valor'),'480,50');};
  await preencher();
  await enviar();await enviar();
  await digitar(campo('Valor'),'500,00');
  await enviar();await enviar();
  expect(dialogo()).toBeNull();
  await preencher();await enviar();
  const [a,b,c,d,nova]=comandos;
  expect(b).toEqual(a);
  expect(c.idempotencyKey).not.toBe(a.idempotencyKey);
  expect(c.payload.expense.id).toBe(a.payload.expense.id);
  expect(d).toEqual(c);
  expect(nova.payload.expense.id).not.toBe(a.payload.expense.id);
  expect(nova.idempotencyKey).not.toBe(a.idempotencyKey);
  for(const comando of comandos){expect(comando.idempotencyKey).toMatch(/^[a-zA-Z0-9_-]{16,200}$/);expect(comando.payload.expense.id).toBeTruthy();}
};

it('repetir Salvar na despesa da empresa reenvia o mesmo id e a mesma chave',()=>comandosAoRepetir({abrir:'Nova despesa',salvar:'Salvar',render:dispatchCommand=>dreEmpresa({dispatchCommand})}));

it('repetir Lançar no DRE obras reenvia o mesmo id e a mesma chave',()=>comandosAoRepetir({abrir:'Lançar despesa',salvar:'Lançar',
  render:dispatchCommand=>act(async()=>root.render(<DRE data={comObra} update={vi.fn()} showToast={vi.fn()} currentUser={user} dispatchCommand={dispatchCommand}/>))}));

it('repetir Salvar no financeiro da obra reenvia o mesmo id e a mesma chave',()=>comandosAoRepetir({abrir:'Nova despesa',salvar:'Salvar despesa',
  render:dispatchCommand=>act(async()=>root.render(<DRE obraIdFixo="o1" data={comObra} update={vi.fn()} showToast={vi.fn()} currentUser={user} dispatchCommand={dispatchCommand}/>))}));

it('cancelar a despesa da empresa fica no menu da linha',async()=>{
  await dreEmpresa();
  const menu=container.querySelector('summary[aria-label="Mais ações da despesa Internet do escritório"]').closest('details');
  expect([...menu.querySelectorAll('button')].map(b=>b.textContent.trim())).toEqual(['Cancelar despesa']);
});

it('o consolidado sem resposta do servidor avisa que o cálculo é local; com o razão, não avisa',async()=>{
  const api=await import('../../api');
  await act(async()=>root.render(<DRE key="sem" data={comObra} update={vi.fn()} showToast={vi.fn()} currentUser={user} dispatchCommand={vi.fn()}/>));
  expect(container.textContent).toContain('Cálculo local do consolidado');
  expect(botaoComTexto('Tentar de novo')).toBeTruthy();
  // Acesso de uma só obra: o servidor sempre recusa o consolidado; tentar de novo não resolveria.
  await act(async()=>root.render(<DRE key="uma" data={comObra} update={vi.fn()} showToast={vi.fn()} currentUser={{...user,role:'compras',obraId:'o1'}} dispatchCommand={vi.fn()}/>));
  expect(botaoComTexto('Tentar de novo')).toBeFalsy();
  await act(async()=>botaoComTexto('Ver por obra').click());
  expect(container.textContent).not.toContain('Cálculo local do consolidado');
  api.consultarDreCanonico.mockResolvedValue({status:200,source:'canonical_ledger',current:{faturamento:1000,recebido:0,totalCustos:0,lucroBruto:1000},history:[]});
  await act(async()=>root.render(<DRE key="com" data={comObra} update={vi.fn()} showToast={vi.fn()} currentUser={user} dispatchCommand={vi.fn()}/>));
  expect(container.textContent).not.toContain('Cálculo local do consolidado');
  api.consultarDreCanonico.mockResolvedValue({ok:true,rows:[]});
});

it('no consolidado com várias obras, Lançar despesa não escolhe obra por conta própria',async()=>{
  const duas={...comObra,obras:[...comObra.obras,{id:'o2',name:'Residencial Horizonte',status:'active'}]},dispatchCommand=vi.fn();
  await act(async()=>root.render(<DRE data={duas} update={vi.fn()} showToast={vi.fn()} currentUser={user} dispatchCommand={dispatchCommand}/>));
  await act(async()=>botaoComTexto('Lançar despesa').click());
  const dialogo=document.querySelector('[role="dialog"]');
  expect([...dialogo.querySelectorAll('select')][0].value).toBe('');
  await act(async()=>[...dialogo.querySelectorAll('button')].find(b=>b.textContent.trim()==='Lançar').click());
  expect(dialogo.textContent).toContain('Escolha a obra.');expect(dispatchCommand).not.toHaveBeenCalled();
});
