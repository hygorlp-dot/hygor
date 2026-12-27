import {act} from 'react';
import {createRoot} from 'react-dom/client';
import {afterEach,beforeEach,expect,it,vi} from 'vitest';
import Rescisao from './RescisaoView.jsx';

globalThis.IS_REACT_ACT_ENVIRONMENT=true;
let container,root;
beforeEach(()=>{container=document.createElement('div');document.body.append(container);root=createRoot(container);});
afterEach(()=>{act(()=>root.unmount());container.remove();vi.restoreAllMocks();});

const data=()=>({obras:[{id:'o1',name:'Obra Aurora'}],config:{},rescisoes:[],advances:[],
  employees:[{id:'e1',name:'Ana Souza',role:'Pedreira',obra:'o1',active:true,startDate:'2025-01-10',endDate:'2026-11-20',dailyRate:100,remunerationMode:'daily'}]});
const montar=props=>act(async()=>root.render(<Rescisao data={data()} showToast={vi.fn()} currentUser={{id:'a',role:'admin'}} dispatchCommand={vi.fn(async()=>({ok:true}))} {...props}/>));
const botao=texto=>[...container.querySelectorAll('button')].find(b=>b.textContent.trim()===texto);
const campo=texto=>document.getElementById([...container.querySelectorAll('label')].find(l=>l.textContent.replace('✓','').trim().startsWith(texto)).htmlFor);
const escrever=(el,valor)=>act(async()=>{
  Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el),'value').set.call(el,valor);
  el.dispatchEvent(new Event(el.tagName==='SELECT'?'change':'input',{bubbles:true}));
});
const escolher=async nome=>{
  await act(async()=>campo('Funcionário').click());
  await act(async()=>[...document.querySelectorAll('[role="option"]')].find(o=>o.textContent.includes(nome)).click());
};
const escolherAna=()=>escolher('Ana Souza');

it('avisa a data cadastrada sem preencher sozinho e só usa quando pedem',async()=>{
  await montar();await escolherAna();
  const antes=campo('Data de rescisão').value;
  expect(antes).not.toBe('2026-11-20');
  expect(container.textContent).toContain('Último dia cadastrado em Equipes: 20/11/2026');
  await act(async()=>botao('Usar esta data').click());
  expect(campo('Data de rescisão').value).toBe('2026-11-20');
  expect(botao('Usar esta data')).toBeUndefined();
});

it('mostra o erro no campo de data e não deixa salvar',async()=>{
  const dispatchCommand=vi.fn();await montar({dispatchCommand});await escolherAna();
  await escrever(campo('Data de rescisão'),'2024-12-01');
  expect(campo('Data de rescisão').getAttribute('aria-invalid')).toBe('true');
  expect(container.textContent).toContain('A rescisão não pode ser anterior à admissão.');
  await act(async()=>botao('Salvar no histórico').click());
  expect(dispatchCommand).not.toHaveBeenCalled();
});

it('as verbas são caixas de seleção operáveis e o saldo exige os dias do mês',async()=>{
  await montar();await escolherAna();
  expect(container.querySelectorAll('input[type="checkbox"]')).toHaveLength(4);
  expect(container.textContent).toContain('Informe os dias trabalhados no mês ou desmarque Saldo de salário.');
  const saldo=campo('Saldo de salário');expect(saldo.checked).toBe(true);
  await act(async()=>saldo.click());
  expect(saldo.checked).toBe(false);
  expect(container.textContent).not.toContain('Informe os dias trabalhados no mês ou desmarque');
  await act(async()=>saldo.click());await escrever(campo('Dias trabalhados no mês'),'0');
  expect(container.textContent).not.toContain('Informe os dias trabalhados no mês ou desmarque');
});

it('lista tudo o que falta e cada item leva ao campo',async()=>{
  await montar();
  expect(botao('Informe a data de admissão.')).toBeUndefined();
  await act(async()=>botao('Escolha o funcionário ou informe o nome.').click());
  expect(document.activeElement).toBe(campo('Funcionário'));
  await escrever(campo('Nome completo'),'João');
  for(const texto of ['Informe a data de admissão.','Informe o valor mensal.'])expect(botao(texto)).toBeTruthy();
  await act(async()=>botao('Informe a data de admissão.').click());
  expect(document.activeElement).toBe(campo('Data de admissão'));
});

it('CPF errado avisa no campo sem impedir, e salvar só grava depois de confirmar nome, data e líquido',async()=>{
  const dispatchCommand=vi.fn(async()=>({ok:true})),confirm=vi.spyOn(window,'confirm').mockReturnValue(false);
  await montar({dispatchCommand});await escolherAna();await escrever(campo('Motivo da rescisão'),'sem_justa_causa');await escrever(campo('Dias trabalhados no mês'),'10');
  await escrever(campo('CPF'),'11111111111');
  expect(container.textContent).toContain('CPF incompleto ou com dígito errado');
  await act(async()=>botao('Salvar no histórico').click());
  expect(confirm.mock.calls[0][0]).toMatch(/Ana Souza[\s\S]*Rescisão em \d{2}\/\d{2}\/\d{4} · líquido de R\$/);
  expect(dispatchCommand).not.toHaveBeenCalled();
  confirm.mockReturnValue(true);await act(async()=>botao('Salvar no histórico').click());
  expect(dispatchCommand).toHaveBeenCalledOnce();
});

it('o histórico fica numa aba com busca, conserva o rascunho e marca só a cancelada',async()=>{
  const base=data();base.rescisoes=[{id:'r1',empName:'Bruno Lima',status:'cancelada',totalLiquido:10},{id:'r2',empName:'Carla Dias',totalLiquido:20}];
  await montar({data:base});await escrever(campo('Nome completo'),'Rascunho');
  const aba=t=>[...container.querySelectorAll('.tab-row__tab')].find(b=>b.textContent.trim().startsWith(t));
  await act(async()=>aba('Histórico').click());
  expect(container.textContent.match(/Cancelada(?!s)/g)).toHaveLength(1);
  await escrever(campo('Buscar no histórico'),'carla');
  expect(container.textContent).toContain('Carla Dias');expect(container.textContent).not.toContain('Bruno Lima');
  await act(async()=>aba('Cálculo').click());
  expect(campo('Nome completo').value).toBe('Rascunho');
});

it('sem motivo escolhido não salva, e o aviso prévio só libera quando se aplica',async()=>{
  const dispatchCommand=vi.fn();await montar({dispatchCommand});await escolherAna();
  expect(campo('Motivo da rescisão').value).toBe('');
  expect(campo('Aviso prévio').disabled).toBe(true);
  await act(async()=>botao('Escolha o motivo da rescisão.').click());
  expect(document.activeElement).toBe(campo('Motivo da rescisão'));
  await act(async()=>botao('Salvar no histórico').click());
  expect(dispatchCommand).not.toHaveBeenCalled();
  await escrever(campo('Motivo da rescisão'),'sem_justa_causa');
  expect(campo('Aviso prévio').disabled).toBe(false);
  await escrever(campo('Motivo da rescisão'),'pedido_demissao');
  expect(campo('Aviso prévio').disabled).toBe(true);
  expect(container.textContent).toContain('Não se aplica a este motivo.');
});

it('o motivo herdado de um funcionário não passa para o seguinte',async()=>{
  const base=data();base.employees[0].terminationType='justa_causa';
  base.employees.push({...base.employees[0],id:'e2',name:'Bia Reis',terminationType:''});
  await montar({data:base});await escolherAna();
  expect(campo('Motivo da rescisão').value).toBe('justa_causa');
  await escolher('Bia Reis');
  expect(campo('Motivo da rescisão').value).toBe('');
});

it('avisa quando os descontos passam dos vencimentos',async()=>{
  await montar();await escolherAna();await escrever(campo('Motivo da rescisão'),'pedido_demissao');
  await escrever(campo('Dias trabalhados no mês'),'10');
  expect(container.textContent).not.toContain('Os descontos passam dos vencimentos');
  await escrever(campo('Outros descontos'),'999999');
  expect(container.querySelector('[role="alert"]').textContent).toContain('Os descontos passam dos vencimentos');
});

it('depois de salvar abre o histórico com o foco no registro novo',async()=>{
  vi.spyOn(window,'confirm').mockReturnValue(true);
  const base=data(),showToast=vi.fn(),dispatchCommand=vi.fn(async criar=>{base.rescisoes.push({...criar().payload.rescission,totalLiquido:1});return {ok:true};});
  await montar({data:base,dispatchCommand,showToast});await escolherAna();
  await escrever(campo('Motivo da rescisão'),'pedido_demissao');await escrever(campo('Dias trabalhados no mês'),'10');
  await act(async()=>botao('Salvar no histórico').click());
  expect(showToast).toHaveBeenCalledWith('Rescisão de Ana Souza salva no histórico.');
  expect(botao('Gerar PDF')).toBeTruthy();
  expect(document.activeElement.textContent).toContain('Ana Souza');
});

it('repetir depois de uma falha reenvia o mesmo registro; corrigir mantém o id e troca só a chave; outra pessoa tem id novo',async()=>{
  vi.spyOn(window,'confirm').mockReturnValue(true);
  const envios=[],dispatchCommand=vi.fn(async criar=>{const c=criar();envios.push([c.idempotencyKey,c.payload.rescission.id]);return {ok:false,reason:'Sem resposta'};});
  const base=data();base.employees.push({...base.employees[0],id:'e2',name:'Bia Reis'});
  await montar({data:base,dispatchCommand});await escolherAna();
  await escrever(campo('Motivo da rescisão'),'pedido_demissao');await escrever(campo('Dias trabalhados no mês'),'10');
  const salvar=()=>act(async()=>botao('Salvar no histórico').click());
  await salvar();await salvar();
  await escrever(campo('Dias trabalhados no mês'),'11');await salvar();
  expect(envios[1]).toEqual(envios[0]);
  expect(envios[2][0]).not.toBe(envios[0][0]);expect(envios[2][1]).toBe(envios[0][1]);
  await escolher('Bia Reis');await escrever(campo('Motivo da rescisão'),'pedido_demissao');await escrever(campo('Dias trabalhados no mês'),'11');await salvar();
  expect(envios[3][1]).not.toBe(envios[0][1]);
});

it('dias do mês fora de 0 a 31 são apontados no campo e não deixam salvar',async()=>{
  const dispatchCommand=vi.fn();await montar({dispatchCommand});await escolherAna();
  await escrever(campo('Motivo da rescisão'),'sem_justa_causa');await escrever(campo('Dias trabalhados no mês'),'45');
  expect(campo('Dias trabalhados no mês').getAttribute('aria-invalid')).toBe('true');
  await act(async()=>botao('Salvar no histórico').click());
  expect(dispatchCommand).not.toHaveBeenCalled();
});

// Decisão do responsável em 26/12/2026: CLT usa o salário do cadastro; o valor continua editável.
it('CLT com salário no cadastro já vem com o salário e a tela diz de onde veio; sem salário, mantém a diária × 26',async()=>{
  const base=data();Object.assign(base.employees[0],{remunerationMode:'clt',monthlySalary:3100});
  base.employees.push({...base.employees[0],id:'e2',name:'Bia Reis',monthlySalary:0},{...base.employees[0],id:'e3',name:'Caio Luz',remunerationMode:'daily'});
  await montar({data:base});await escolherAna();
  expect(campo('Valor mensal').value).toBe('3100');
  expect(container.textContent).toContain('Salário CLT do cadastro:');expect(botao('Usar este salário')).toBeUndefined();
  await escrever(campo('Valor mensal'),'3500');
  expect(campo('Valor mensal').value).toBe('3500');expect(container.textContent).toContain('Valor alterado à mão.');
  await escolher('Bia Reis');
  expect(campo('Valor mensal').value).toBe('2600');expect(container.textContent).toContain('CLT sem salário no cadastro: diária × 26:');
  await escolher('Caio Luz');
  expect(campo('Valor mensal').value).toBe('2600');expect(container.textContent).toContain('Diária × 26:');
});

it('o histórico filtra pela situação',async()=>{
  const base=data();base.rescisoes=[{id:'r1',empName:'Bruno Lima',status:'cancelada',totalLiquido:10},{id:'r2',empName:'Carla Dias',totalLiquido:20}];
  await montar({data:base});
  await act(async()=>[...container.querySelectorAll('.tab-row__tab')].find(b=>b.textContent.trim().startsWith('Histórico')).click());
  await escrever(campo('Situação'),'canceladas');
  expect(container.textContent).toContain('Bruno Lima');expect(container.textContent).not.toContain('Carla Dias');
});

it('trocar de funcionário não leva dias e descontos de uma pessoa para a outra',async()=>{
  const base=data();base.employees.push({id:'e2',name:'Bia Reis',role:'Pintora',obra:'o1',active:true,startDate:'2025-03-10',dailyRate:120,remunerationMode:'daily'});
  await montar({data:base});await escolherAna();
  await escrever(campo('Dias trabalhados no mês'),'17');
  await escolher('Bia Reis');
  expect(campo('Nome completo').value).toBe('Bia Reis');
  expect(campo('Dias trabalhados no mês').value).toBe('');
});

// Decisão do responsável em 26/12/2026: o desconto sugerido é o saldo, sem as parcelas de folhas fechadas.
it('Adiantamentos sugere o saldo depois das folhas fechadas e mostra a conta; sem adiantamento não há aviso',async()=>{
  const base=data();await montar({data:base});await escolherAna();
  expect(container.textContent).not.toContain('folhas fechadas');
  const parcela=(n,dueDate)=>({id:`a1:parcela:${n}`,number:n,dueDate,amount:100,status:'programada'});
  base.advances=[{id:'a1',empId:'e1',date:'2026-07-28',amount:300,status:'ativo',installments:[parcela(1,'2026-08-05'),parcela(2,'2026-08-20'),parcela(3,'2026-09-05')]}];
  base.titulosFolha=[{id:'t1',employeeId:'e1',periodoInicio:'2026-07-21',periodoFim:'2026-08-05',status:'em_aberto'}];
  base.employees.push({...base.employees[0],id:'e2',name:'Bia Reis'});
  await montar({data:base});await escolher('Bia Reis');
  expect(campo('Adiantamentos').value).toBe('');
  await escolherAna();
  expect(campo('Adiantamentos').value).toBe('200');
  expect(container.textContent.replace(/\s/g,' ')).toContain('Saldo de R$ 200,00: R$ 300,00 menos R$ 100,00 de parcelas em folhas fechadas.');
  await escrever(campo('Adiantamentos'),'150');
  expect(campo('Adiantamentos').value).toBe('150');
});

// Decisão do responsável em 26/12/2026: 30 dias + 3 por ano completo (Lei 12.506/2011), editável.
it('o aviso prévio sugere 30 dias + 3 por ano completo, mostra a conta e aceita outro número de dias',async()=>{
  const dispatchCommand=vi.fn(async()=>({ok:true}));vi.spyOn(window,'confirm').mockReturnValue(true);
  await montar({dispatchCommand});await escolherAna();
  await escrever(campo('Data de rescisão'),'2028-02-01');await escrever(campo('Motivo da rescisão'),'sem_justa_causa');
  await escrever(campo('Dias trabalhados no mês'),'0');
  expect(container.textContent).not.toContain('Dias de aviso prévio');
  await act(async()=>campo('Aviso prévio').click());
  const texto=()=>container.textContent.replace(/\s/g,' ');
  expect(texto()).toContain('Aviso prévio: 39 dias (30 + 3 por ano, 3 anos completos; limite de 90)');
  expect(texto()).toContain('39 dias x');expect(texto()).toContain('= R$ 3.380,00');
  expect(campo('Dias de aviso prévio').value).toBe('');
  await escrever(campo('Dias de aviso prévio'),'45');
  expect(texto()).toContain('45 dias x');expect(texto()).toContain('= R$ 3.900,00');
  await escrever(campo('Motivo da rescisão'),'acordo_mutuo');
  expect(texto()).toContain('45 dias x');expect(texto()).toContain('x 1/2 = R$ 1.950,00');
  await escrever(campo('Motivo da rescisão'),'pedido_demissao');
  expect(container.textContent).not.toContain('Dias de aviso prévio');
});

it('cancelada no histórico a rescisão que ficou sem resposta, salvar o rascunho cria outra',async()=>{
  vi.spyOn(window,'confirm').mockReturnValue(true);
  const ids=[],dispatchCommand=vi.fn(async criar=>{const c=criar({rescisoes:[]});if(c.payload.rescission){ids.push(c.payload.rescission.id);return {ok:false,reason:'Sem resposta'};}return {ok:true};});
  await montar({dispatchCommand});await escolherAna();
  await escrever(campo('Motivo da rescisão'),'pedido_demissao');await escrever(campo('Dias trabalhados no mês'),'10');
  await act(async()=>botao('Salvar no histórico').click());
  const base=data();base.rescisoes=[{id:ids[0],empName:'Ana Souza',totalLiquido:10}];
  await montar({data:base,dispatchCommand});
  const aba=t=>[...container.querySelectorAll('.tab-row__tab')].find(b=>b.textContent.trim().startsWith(t));
  const noDoc=t=>[...document.querySelectorAll('button')].find(b=>b.textContent.trim()===t);
  await act(async()=>aba('Histórico').click());
  await act(async()=>noDoc('Cancelar rescisão').click());
  await escrever(document.querySelector('[role="dialog"] textarea'),'Lançada em dobro');
  await act(async()=>noDoc('Confirmar cancelamento').click());
  await act(async()=>aba('Cálculo').click());
  await act(async()=>botao('Salvar no histórico').click());
  expect(ids).toHaveLength(2);expect(ids[1]).not.toBe(ids[0]);
});

// Crítica de 26/12/2026: 13º e férias apareciam marcados antes do motivo e entravam no total.
it('13º e férias ficam desmarcados e bloqueados até o motivo, sem entrar no total; com o motivo voltam marcados',async()=>{
  await montar();await escolherAna();
  await escrever(campo('Data de admissão'),'2026-01-10');await escrever(campo('Data de rescisão'),'2026-07-15');
  await escrever(campo('Valor mensal'),'3000');await escrever(campo('Dias trabalhados no mês'),'0');
  for(const nome of ['13º salário proporcional','Férias proporcionais + 1/3']){
    const caixa=campo(nome);
    expect(caixa.checked).toBe(false);expect(caixa.disabled).toBe(true);
    expect(document.getElementById(caixa.getAttribute('aria-describedby')).textContent).toBe('Escolha o motivo da rescisão para liberar.');
  }
  const total=()=>container.querySelector('aside [aria-live="polite"]').textContent;
  expect(total()).toMatch(/R\$\s*0,00/);
  await escrever(campo('Motivo da rescisão'),'pedido_demissao');
  expect(campo('13º salário proporcional').checked).toBe(true);expect(campo('13º salário proporcional').disabled).toBe(false);
  expect(campo('Férias proporcionais + 1/3').checked).toBe(true);
  expect(total()).not.toMatch(/R\$\s*0,00/);
});

it('os valores em reais começam vazios, sem um 0,00 que pareça digitado',async()=>{
  await montar();
  for(const nome of ['Valor mensal','Adiantamentos','Outros descontos'])expect(campo(nome).getAttribute('placeholder')||'').toBe('');
});

it('Limpar cálculo fica longe de Gerar PDF e só limpa um rascunho com dados depois de confirmar',async()=>{
  const confirm=vi.spyOn(window,'confirm').mockReturnValue(false);
  await montar();
  const limpar=botao('Limpar cálculo');
  expect(limpar.closest('.mrc-dialog-actions')).toBeNull();
  expect(botao('Gerar PDF').closest('.mrc-dialog-actions')).toBeTruthy();
  await act(async()=>limpar.click());
  expect(confirm).not.toHaveBeenCalled();
  await escolherAna();
  await act(async()=>botao('Limpar cálculo').click());
  expect(confirm.mock.calls[0][0]).toContain('Limpar cálculo?');
  expect(campo('Nome completo').value).toBe('Ana Souza');
  confirm.mockReturnValue(true);
  await act(async()=>botao('Limpar cálculo').click());
  expect(campo('Nome completo').value).toBe('');
});

it('um motivo legado fora da lista, vindo de um registro reaberto, mantém 13º e férias bloqueados e pede o motivo',async()=>{
  const base=data();
  base.rescisoes=[{id:'r1',empId:'e1',empName:'Ana Souza',admissao:'2026-01-10',demissao:'2026-07-15',valorMensal:'3000',diasNoMes:'0',
    tipo:'motivo_legado',incluirSaldo:true,incluir13:true,incluirFerias:true,incluirAviso:false,status:'cancelada',totalLiquido:0,createdAt:'2026-07-15T12:00:00Z'}];
  await montar({data:base});
  await act(async()=>[...container.querySelectorAll('button')].find(b=>b.textContent.trim().startsWith('Histórico')).click());
  await act(async()=>botao('Reabrir').click());
  for(const nome of ['13º salário proporcional','Férias proporcionais + 1/3']){
    expect(campo(nome).checked).toBe(false);expect(campo(nome).disabled).toBe(true);
    expect(document.getElementById(campo(nome).getAttribute('aria-describedby')).textContent).toBe('Escolha o motivo da rescisão para liberar.');
  }
  expect(botao('Escolha o motivo da rescisão.')).toBeTruthy();
});

it('Limpar cálculo depois de um envio sem resposta começa outra rescisão, com outro id',async()=>{
  vi.spyOn(window,'confirm').mockReturnValue(true);
  const ids=[],dispatchCommand=vi.fn(async criar=>{ids.push(criar({rescisoes:[]}).payload.rescission.id);return {ok:false,reason:'Sem resposta'};});
  const preencher=async()=>{await escolherAna();await escrever(campo('Motivo da rescisão'),'pedido_demissao');await escrever(campo('Dias trabalhados no mês'),'10');};
  await montar({dispatchCommand});await preencher();
  await act(async()=>botao('Salvar no histórico').click());
  await act(async()=>botao('Limpar cálculo').click());
  expect(window.confirm.mock.calls.at(-1)[0]).toContain('confira o Histórico antes de lançar de novo');
  await preencher();
  await act(async()=>botao('Salvar no histórico').click());
  expect(ids).toHaveLength(2);expect(ids[1]).not.toBe(ids[0]);
});

it('na justa causa, 13º e férias vêm desmarcados mas podem ser marcados; ao trocar de motivo voltam marcados',async()=>{
  await montar();await escolherAna();
  await escrever(campo('Motivo da rescisão'),'justa_causa');
  for(const nome of ['13º salário proporcional','Férias proporcionais + 1/3']){
    expect(campo(nome).checked).toBe(false);expect(campo(nome).disabled).toBe(false);
  }
  await act(async()=>campo('13º salário proporcional').click());
  expect(campo('13º salário proporcional').checked).toBe(true);
  await escrever(campo('Motivo da rescisão'),'pedido_demissao');
  expect(campo('13º salário proporcional').checked).toBe(true);
  expect(campo('Férias proporcionais + 1/3').checked).toBe(true);
});

it('motivo justa causa herdado do cadastro já vem com 13º e férias desmarcados',async()=>{
  const d=data();d.employees[0].terminationType='justa_causa';
  await montar({data:d});await escolherAna();
  expect(campo('Motivo da rescisão').value).toBe('justa_causa');
  expect(campo('13º salário proporcional').checked).toBe(false);
  expect(campo('Férias proporcionais + 1/3').checked).toBe(false);
});

// L25 (27/12/2026): a avulsa não tem trava por pessoa no servidor; o id do envio sem resposta fica até aparecer no Histórico.
it('rescisão avulsa: limpar depois de um envio sem resposta e digitar de novo reenvia o mesmo registro; no Histórico, a próxima é outra',async()=>{
  vi.spyOn(window,'confirm').mockReturnValue(true);
  const envios=[],dispatchCommand=vi.fn(async criar=>{const c=criar();envios.push([c.idempotencyKey,c.payload.rescission.id]);return {ok:false,reason:'Sem resposta'};});
  const preencher=async()=>{await escrever(campo('Nome completo'),'Caio Lima');await escrever(campo('Data de admissão'),'2026-01-05');await escrever(campo('Data de rescisão'),'2026-12-20');
    await escrever(campo('Valor mensal'),'3000');await escrever(campo('Motivo da rescisão'),'pedido_demissao');await escrever(campo('Dias trabalhados no mês'),'10');};
  const salvar=()=>act(async()=>botao('Salvar no histórico').click());
  await montar({dispatchCommand});await preencher();await salvar();
  await act(async()=>botao('Limpar cálculo').click());
  await preencher();await salvar();
  expect(envios).toHaveLength(2);
  expect(envios[1]).toEqual(envios[0]);
  // O servidor tinha gravado: quando o registro aparece no Histórico, o próximo cálculo é outra rescisão.
  const base=data();base.rescisoes=[{id:envios[0][1],empName:'Caio Lima',status:'ativa'}];
  await montar({data:base,dispatchCommand});await salvar();
  expect(envios[2][1]).not.toBe(envios[0][1]);
});

it('campos em reais mostram R$ dentro do campo, sem "(R$)" no rótulo, e o valor digitado segue igual',async()=>{
  await montar();
  for(const nome of ['Valor mensal','Adiantamentos','Outros descontos']){
    const el=campo(nome);
    expect(el.labels[0].textContent).not.toContain('R$');
    expect(el.closest('.arcd-affix').querySelector('[aria-hidden="true"]').textContent).toBe('R$');
  }
  await escrever(campo('Valor mensal'),'3200');
  expect(campo('Valor mensal').value).toBe('3200');
  await escrever(campo('Motivo da rescisão'),'acordo_interno');
  expect(campo('Valor fixo mensal do acordo').labels[0].textContent).toBe('Valor fixo mensal do acordo *');
  expect(campo('Valor fixo mensal do acordo').getAttribute('placeholder')).toBe('Sugerido: 3.200');
});
