import {act} from 'react';
import {createRoot} from 'react-dom/client';
import {afterEach,it,expect,vi} from 'vitest';
const confirmar=vi.fn(async()=>true);
vi.mock('../../../design-system/confirmacao.js',async original=>({...await original(),confirmar:opcoes=>confirmar(opcoes)}));
import AprovacoesPendentes from './AprovacoesPendentesView.jsx';
let root,container;
afterEach(()=>{confirmar.mockReset().mockResolvedValue(true);act(()=>root?.unmount());container?.remove();root=null;container=null;});
function render(props){container=document.createElement('div');document.body.append(container);root=createRoot(container);act(()=>root.render(<AprovacoesPendentes {...props}/>));}
function fill(input,value){act(()=>{Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype,'value').set.call(input,value);input.dispatchEvent(new Event('input',{bubbles:true}));});}
it('mantém justificativas independentes quando duas solicitações usam a mesma etapa da política',async()=>{
 const user={id:'admin',role:'admin',active:true},sent=[];
 const instance=(id,entityId)=>({id,entidadeTipo:'solicitacaoCompra',entidadeId:entityId,status:'em_andamento',snapshotPolitica:{etapas:[{id:'admin',nome:'Administrador'}]},resultadosEtapas:[{status:'em_andamento',aprovadoresElegiveis:[user]}]});
 const data={obras:[{id:'a',name:'Obra A'}],solicitacoesCompra:[{id:'one',numero:'SC-1',obraId:'a',status:'em_analise',aprovacaoInstanciaId:'i1'},{id:'two',numero:'SC-2',obraId:'a',status:'em_analise',aprovacaoInstanciaId:'i2'}],instanciasAprovacao:[instance('i1','one'),instance('i2','two')]};
 render({data,currentUser:user,showToast:vi.fn(),dispatchCommand:async factory=>{sent.push(factory());return {ok:true};}});
 const fields=container.querySelectorAll('textarea');fill(fields[0],'Corrigir primeiro documento');expect(fields[1].value).toBe('');fill(fields[1],'Conferir segundo documento');
 await act(async()=>[...container.querySelectorAll('button')].find(b=>b.textContent.trim()==='Reprovar').click());
 expect(sent).toHaveLength(1);expect(sent[0].payload).toMatchObject({instanciaId:'i1',etapaId:'admin',decisao:'reprovado',justificativa:'Corrigir primeiro documento'});expect(fields[1].value).toBe('Conferir segundo documento');
});
it('não oferece decisão para diagnóstico sem fluxo de aprovação',()=>{
 render({data:{solicitacoesCompra:[{id:'legacy',numero:'SC-0005',status:'enviada',obraId:'a'}]},currentUser:{id:'admin',role:'admin'},showToast:vi.fn()});
 expect(container.textContent).toContain('Solicitações sem regra de aprovação');expect(container.textContent).not.toMatch(/Confira abaixo|fluxo compatível/);expect([...container.querySelectorAll('button')].some(b=>['Aprovar','Reprovar'].includes(b.textContent.trim()))).toBe(false);
});

const usuario={id:'admin',nome:'Ana',role:'admin',active:true};
const umPedido=()=>({obras:[{id:'a',name:'Obra A'}],solicitacoesCompra:[{id:'one',numero:'SC-1',obraId:'a',status:'em_analise',aprovacaoInstanciaId:'i1',solicitanteNome:'Beto',necessidade:'2026-12-30',itens:[{descricao:'Cimento',qtd:2,precoRef:50}]}],
 instanciasAprovacao:[{id:'i1',entidadeTipo:'solicitacaoCompra',entidadeId:'one',status:'em_andamento',snapshotPolitica:{etapas:[{id:'diretoria',nome:'Diretoria'}]},resultadosEtapas:[{status:'em_andamento',aprovadoresElegiveis:[usuario]}]}]});
const botao=texto=>[...container.querySelectorAll('button')].find(b=>b.textContent.trim()===texto);
const clicar=texto=>act(async()=>botao(texto).click());
it('só grava depois da confirmação, que mostra número, obra e valor',async()=>{
 const dispatchCommand=vi.fn(async()=>({ok:true}));confirmar.mockResolvedValue(false);
 render({data:umPedido(),currentUser:usuario,showToast:vi.fn(),dispatchCommand});
 await clicar('Aprovar');
 expect(dispatchCommand).not.toHaveBeenCalled();
 const {title,description}=confirmar.mock.calls[0][0];
 expect(title).toBe('Aprovar solicitação SC-1?');expect(description).toMatch(/SC-1 · Obra A · R\$/);
 expect(container.textContent).toContain('1 item · Solicitante: Beto · Necessário em: 30/12/2026');
});
it('repete a mesma chave na mesma decisão, inclusive com a tela reaberta, e muda na decisão contrária',async()=>{
 const chaves=[];const props={data:umPedido(),currentUser:usuario,showToast:vi.fn(),dispatchCommand:vi.fn(async f=>{chaves.push(f().idempotencyKey);return {ok:false,status:0,reason:'Sem resposta'};})};
 render(props);await clicar('Aprovar');await clicar('Aprovar');
 act(()=>root.unmount());container.remove();render(props);await clicar('Aprovar');
 expect(new Set(chaves).size).toBe(1);expect(chaves).toHaveLength(3);expect(chaves[0]).toMatch(/^[a-zA-Z0-9_-]{16,200}$/);
 fill(container.querySelector('textarea'),'Sem verba');await clicar('Reprovar');
 expect(chaves[3]).not.toBe(chaves[0]);
});
it('trava o segundo clique durante o envio e mostra que está registrando',async()=>{
 let liberar;const dispatchCommand=vi.fn(()=>new Promise(resolve=>{liberar=resolve;}));
 render({data:umPedido(),currentUser:usuario,showToast:vi.fn(),dispatchCommand});
 await clicar('Aprovar');const ocupado=botao('Registrando…');expect(ocupado).toBeTruthy();
 await act(async()=>ocupado.click());expect(dispatchCommand).toHaveBeenCalledTimes(1);
 await act(async()=>liberar({ok:true}));expect(botao('Aprovar')).toBeTruthy();
});
it('reprovar sem justificativa mostra o erro no campo, com foco, sem perguntar nem gravar',async()=>{
 const dispatchCommand=vi.fn();render({data:umPedido(),currentUser:usuario,showToast:vi.fn(),dispatchCommand});
 await clicar('Reprovar');
 expect(confirmar).not.toHaveBeenCalled();expect(dispatchCommand).not.toHaveBeenCalled();
 expect(container.textContent).toContain('Informe o motivo para reprovar.');expect(document.activeElement).toBe(container.querySelector('textarea'));
});

it('mostra os itens do pedido no cartão, para decidir sem sair da tela',()=>{
 render({data:umPedido(),currentUser:usuario,showToast:vi.fn(),dispatchCommand:vi.fn()});
 const itens=[...container.querySelectorAll('details')].find(d=>d.querySelector('summary').textContent.includes('Ver itens'));
 expect(itens.textContent).toMatch(/Cimento · 2.* · R\$\s100,00/);
});

it('avisa há quantos dias a data necessária venceu e filtra por obra quando há mais de uma',()=>{
 vi.useFakeTimers({now:new Date('2027-01-02T12:00:00'),toFake:['Date']});
 try{
  const data=umPedido();data.obras.push({id:'b',name:'Obra B'});
  data.solicitacoesCompra.push({...data.solicitacoesCompra[0],id:'two',numero:'SC-2',obraId:'b',aprovacaoInstanciaId:'i2',necessidade:'2027-01-10'});
  data.instanciasAprovacao.push({...data.instanciasAprovacao[0],id:'i2',entidadeId:'two'});
  render({data,currentUser:usuario,showToast:vi.fn(),dispatchCommand:vi.fn()});
  expect(container.textContent).toContain('30/12/2026 · vencido há 3 dias');
  expect(container.textContent.match(/vencido há/g)).toHaveLength(1);
  const obra=container.querySelector('select');
  act(()=>{Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype,'value').set.call(obra,'b');obra.dispatchEvent(new Event('change',{bubbles:true}));});
  expect([...container.querySelectorAll('h2')].map(h=>h.textContent).join()).toMatch(/^Solicitação SC-2/);
 }finally{vi.useRealTimers();}
});
it('a solicitação sem regra mostra a quantidade de itens e o total',()=>{
 render({data:{obras:[{id:'a',name:'Obra A'}],solicitacoesCompra:[{id:'s',numero:'SC-5',status:'enviada',obraId:'a',itens:[{descricao:'Cimento',qtd:2,precoRef:50}]}]},currentUser:usuario,showToast:vi.fn()});
 expect(container.textContent).toMatch(/1 item · R\$\s100,00 · Solicitante/);
});
it('a recusa do servidor fica no cartão até a nova tentativa dar certo',async()=>{
 const dispatchCommand=vi.fn(async()=>({ok:true})).mockResolvedValueOnce({ok:false,reason:'Sem resposta do servidor.'}),showToast=vi.fn();
 render({data:umPedido(),currentUser:usuario,showToast,dispatchCommand});
 await clicar('Aprovar');
 expect(container.querySelector('.mrc-box [role="alert"]').textContent).toBe('Sem resposta do servidor.');
 expect(showToast).not.toHaveBeenCalled();
 await clicar('Aprovar');
 expect(container.querySelector('.mrc-box [role="alert"]')).toBeNull();
 expect(showToast).toHaveBeenCalledWith('Aprovação registrada.');
});
it('sem preço diz isso no lugar de R$ 0,00 e lista só as decisões de hoje da própria pessoa',()=>{
 const data=umPedido();data.solicitacoesCompra[0].itens[0].precoRef=0;
 const d=(id,extra)=>({id,instanciaId:'i1',aprovadorId:'admin',decisao:'reprovado',justificativa:id,data:new Date().toISOString(),...extra});
 data.decisoesAprovacao=[d('Sem verba'),d('De outra pessoa',{aprovadorId:'x'}),d('Antiga',{data:'2020-01-01T12:00:00Z'})];
 render({data,currentUser:usuario,showToast:vi.fn(),dispatchCommand:vi.fn()});
 expect(container.querySelector('h2').textContent).toContain('Sem preço informado');
 expect(container.textContent).not.toMatch(/R\$\s0,00/);
 const bloco=[...container.querySelectorAll('details')].find(el=>el.querySelector('summary').textContent.includes('Decididos por você hoje'));
 expect([...bloco.querySelectorAll('li')].map(li=>li.textContent)).toEqual(['Reprovado · Solicitação SC-1 · Obra A · Sem preço informado · Sem verba']);
});
it('sem preço, o cartão diz o que fazer antes de aprovar; com preço, não diz nada',()=>{
 const data=umPedido();render({data,currentUser:usuario,showToast:vi.fn(),dispatchCommand:vi.fn()});
 expect(container.textContent).not.toContain('peça a cotação');
 act(()=>root.unmount());container.remove();
 data.solicitacoesCompra[0].itens[0].precoRef=0;
 render({data,currentUser:usuario,showToast:vi.fn(),dispatchCommand:vi.fn()});
 expect(container.textContent).toContain('Sem preço: peça a cotação em Compras antes de aprovar.');
});
