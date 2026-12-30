import {afterEach,beforeEach,expect,it,vi} from 'vitest';
import {act} from 'react';
import {createRoot} from 'react-dom/client';
import {registrarConfirmacao} from '../../design-system/confirmacao.js';
import {Ponto,PontoGeral} from './Ponto.jsx';
import {OPERATIONAL_COMMAND} from '../../domains/sync/operational-commands';
import {withoutLinkAdmittedScenario,withoutLinkScenario} from '../../fixtures/employee-without-link.js';

globalThis.IS_REACT_ACT_ENVIRONMENT=true;
let container,root;
beforeEach(()=>{container=document.createElement('div');document.body.append(container);root=createRoot(container);});
afterEach(()=>{act(()=>root.unmount());container.remove();vi.restoreAllMocks();});

const data=()=>({
  obras:[{id:'o1',name:'Obra Aurora',status:'andamento'}],
  employees:[{id:'e1',name:'Joana Pedreira',role:'Pedreira',obraId:'o1',active:true,admissionDate:'2020-01-01',dailyRate:200}],
  attendance:{},config:{},
});
const admin={id:'a',nome:'Admin',role:'admin'};

it('o ponto da obra lista a equipe lotada nela sem gravar nada ao abrir',async()=>{
  const dispatchAttendanceCommand=vi.fn(async()=>({ok:true}));
  await act(async()=>root.render(<Ponto data={data()} update={vi.fn()} showToast={vi.fn()} obraIdFixo="o1" currentUser={admin} dispatchAttendanceCommand={dispatchAttendanceCommand} dispatchCommand={vi.fn()}/>));
  expect(container.textContent).toContain('Joana Pedreira');
  expect(dispatchAttendanceCommand).not.toHaveBeenCalled();
});

it('o ponto geral abre para o administrador sem gravar nada',async()=>{
  const dispatchAttendanceCommand=vi.fn(async()=>({ok:true}));
  await act(async()=>root.render(<PontoGeral data={data()} update={vi.fn()} showToast={vi.fn()} currentUser={admin} onTab={vi.fn()} dispatchAttendanceCommand={dispatchAttendanceCommand} dispatchCommand={vi.fn()}/>));
  expect(container.textContent).toContain('Obra Aurora');
  expect(dispatchAttendanceCommand).not.toHaveBeenCalled();
});

it('no ponto da obra, Todos com falta fica no ⋯ do lote e só grava depois da confirmação; Desligar sai do cartão',async()=>{
  const dispatchAttendanceCommand=vi.fn(async()=>({ok:true}));
  const confirm=vi.spyOn(window,'confirm').mockReturnValueOnce(false).mockReturnValueOnce(true);
  await act(async()=>root.render(<Ponto data={data()} update={vi.fn()} showToast={vi.fn()} obraIdFixo="o1" currentUser={admin} dispatchAttendanceCommand={dispatchAttendanceCommand} dispatchCommand={vi.fn()}/>));
  expect(container.querySelector('h1').textContent).toBe('Ponto por obra');
  const bulk=container.querySelector('.obra-attendance__bulk');
  expect([...bulk.querySelectorAll(':scope > button')].map(b=>b.textContent.trim())).toEqual(['Todos presentes']);
  const menu=bulk.querySelector('details.record-more');
  const falta=[...menu.querySelectorAll('button')].find(b=>b.textContent.includes('Todos com falta'));
  await act(async()=>falta.click());
  expect(confirm.mock.calls[0][0]).toContain('Marcar Falta para todos?');
  expect(confirm.mock.calls[0][0]).toContain('1 funcionário de Obra Aurora');
  expect(dispatchAttendanceCommand).not.toHaveBeenCalled();
  await act(async()=>falta.click());
  expect(dispatchAttendanceCommand).toHaveBeenCalledOnce();
  expect(dispatchAttendanceCommand.mock.calls[0][0].patches[0].record.status).toBe('F');
  const card=container.querySelector('.obra-attendance-card');
  expect(card.querySelectorAll('details.record-more')).toHaveLength(1);
  for(const nome of ['Transferir','Desligar','Jornada'])expect(naTela(nome).closest('details.record-more')).toBeTruthy();
});

const comPresenca=()=>{const base=data();base.employees[0].obra='o1';base.attendance={e1:{'2026-11-23':{status:'P',obraId:'o1'}}};return base;};
const naTela=nome=>[...document.querySelectorAll('button')].find(b=>(b.getAttribute('aria-label')||b.textContent).trim()===nome);

const equipeMista=(situacoes)=>{
  const base=data();
  base.employees=Object.keys(situacoes).map((nome,i)=>({...base.employees[0],id:`e${i}`,name:nome,obra:'o1'}));
  base.attendance=Object.fromEntries(Object.values(situacoes).map((status,i)=>[`e${i}`,status?{'2026-11-23':{status,obraId:'o1'}}:{}]));
  return base;
};
const abrirObra=(base,props={})=>act(async()=>root.render(<Ponto data={base} update={vi.fn()} showToast={vi.fn()} obraIdFixo="o1" currentUser={admin} dispatchAttendanceCommand={vi.fn(async()=>({ok:true}))} dispatchCommand={vi.fn()} {...props}/>));

it('Todos presentes só pergunta quando troca situação já lançada, com quantidade e nomes; recusar não grava',()=>noDia(async()=>{
  const confirm=vi.spyOn(window,'confirm').mockReturnValueOnce(false).mockReturnValueOnce(true);
  const dispatchAttendanceCommand=vi.fn(async()=>({ok:true}));
  await abrirObra(equipeMista({Ana:'P',Bia:'F',Caio:'FE',Davi:'AT',Edu:null}),{dispatchAttendanceCommand});
  await act(async()=>naTela('Todos presentes').click());
  const texto=confirm.mock.calls[0][0];
  expect(texto).toContain('3 já têm outra situação');
  expect(texto).toContain('Bia (Falta), Caio (Férias), Davi (Atestado)');
  expect(texto).not.toContain('Ana');expect(texto).not.toContain('Edu');
  expect(dispatchAttendanceCommand).not.toHaveBeenCalled();
  await act(async()=>naTela('Todos presentes').click());
  expect(dispatchAttendanceCommand).toHaveBeenCalledOnce();
  expect(dispatchAttendanceCommand.mock.calls[0][0].patches.map(p=>p.record.status)).toEqual(['P','P','P','P','P']);
}));

it('Todos presentes grava direto quando ninguém perde situação',()=>noDia(async()=>{
  const confirm=vi.spyOn(window,'confirm').mockReturnValue(false);
  const dispatchAttendanceCommand=vi.fn(async()=>({ok:true}));
  await abrirObra(equipeMista({Ana:'P',Edu:null}),{dispatchAttendanceCommand});
  await act(async()=>naTela('Todos presentes').click());
  expect(confirm).not.toHaveBeenCalled();expect(dispatchAttendanceCommand).toHaveBeenCalledOnce();
}));

it('situação que chega durante a pergunta entra numa nova pergunta antes de gravar',()=>noDia(async()=>{
  const dispatchAttendanceCommand=vi.fn(async()=>({ok:true}));
  const respostas=[],abertas=[];
  const encerrar=registrarConfirmacao(pedido=>{abertas.push(pedido.description);respostas.push(pedido.resolver);});
  try{
    await abrirObra(equipeMista({Ana:'F',Edu:null}),{dispatchAttendanceCommand});
    await act(async()=>naTela('Todos presentes').click());
    await abrirObra(equipeMista({Ana:'F',Edu:'AT'}),{dispatchAttendanceCommand});
    await act(async()=>respostas[0](true));
    expect(dispatchAttendanceCommand).not.toHaveBeenCalled();
    expect(abertas[1]).toContain('Edu (Atestado)');
    await act(async()=>respostas[1](null));
    expect(dispatchAttendanceCommand).not.toHaveBeenCalled();
  }finally{encerrar();}
}));

it('sem Presente ou Meio dia, jornada e hora extra ficam bloqueadas com o motivo',()=>noDia(async()=>{
  await abrirObra({...equipeMista({Ana:'F'}),dailyCheckDate:'2026-11-23'});
  for(const nome of ['Jornada','Hora extra']){
    expect(naTela(nome).disabled).toBe(true);
    expect(document.getElementById(naTela(nome).getAttribute('aria-describedby')).textContent).toContain('Marque Presente ou Meio dia');
  }
  expect(naTela('Observação').disabled).toBe(false);
}));

it('na Gestão do ponto o toque abre o menu e só a situação escolhida é gravada',async()=>{
  vi.useFakeTimers({toFake:['Date']});vi.setSystemTime(new Date('2026-11-23T12:00:00-03:00'));
  try{
    const dispatchAttendanceCommand=vi.fn(async()=>({ok:true}));
    await act(async()=>root.render(<PontoGeral data={comPresenca()} update={vi.fn()} showToast={vi.fn()} currentUser={admin} onTab={vi.fn()} dispatchAttendanceCommand={dispatchAttendanceCommand} dispatchCommand={vi.fn()}/>));
    const celula=container.querySelector('.ponto-dia-cell button[title="Presente"]');
    await act(async()=>celula.click());
    const menu=()=>document.querySelector('[role="dialog"][aria-label^="Situação de Joana Pedreira"]');
    expect(menu().getAttribute('aria-label')).toBe('Situação de Joana Pedreira em 23/11/2026');
    expect(dispatchAttendanceCommand).not.toHaveBeenCalled();
    const opcao=texto=>[...menu().querySelectorAll('button')].find(b=>b.textContent.includes(texto));
    expect(opcao('Presente').getAttribute('aria-pressed')).toBe('true');
    await act(async()=>opcao('Presente').click());
    expect(menu()).toBeNull();expect(document.activeElement).toBe(celula);
    expect(dispatchAttendanceCommand).not.toHaveBeenCalled();
    await act(async()=>celula.click());
    await act(async()=>document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true})));
    expect(menu()).toBeNull();expect(document.activeElement).toBe(celula);
    await act(async()=>celula.click());
    await act(async()=>opcao('Falta').click());
    expect(dispatchAttendanceCommand).toHaveBeenCalledOnce();
    expect(JSON.stringify(dispatchAttendanceCommand.mock.calls[0][0])).toContain('"status":"F"');
  }finally{vi.useRealTimers();}
});

it('no ponto da obra a busca fica fora da grade e o segundo toque espera a gravação',async()=>{
  let concluir;const dispatchAttendanceCommand=vi.fn(()=>new Promise(resolve=>{concluir=resolve;}));
  await act(async()=>root.render(<Ponto data={data()} update={vi.fn()} showToast={vi.fn()} obraIdFixo="o1" currentUser={admin} dispatchAttendanceCommand={dispatchAttendanceCommand} dispatchCommand={vi.fn()}/>));
  expect(container.querySelector('.obra-attendance__employees input')).toBeNull();
  const falta=()=>[...container.querySelectorAll('.obra-attendance-card__status')][2];
  await act(async()=>falta().click());
  expect(falta().disabled).toBe(true);expect(container.querySelector('.obra-attendance-card').textContent).toContain('Salvando');
  await act(async()=>falta().click());
  expect(dispatchAttendanceCommand).toHaveBeenCalledOnce();
  await act(async()=>concluir({ok:true}));
  expect(falta().disabled).toBe(false);
});

it('recusar a confirmação não finaliza o ponto da obra',async()=>{
  vi.spyOn(window,'confirm').mockReturnValue(false);
  const update=vi.fn(),dispatchAttendanceCommand=vi.fn(),dispatchCommand=vi.fn();
  const base=data();base.employees[0].obra='o1';
  await act(async()=>root.render(<Ponto data={base} update={update} showToast={vi.fn()} obraIdFixo="o1" currentUser={admin} dispatchAttendanceCommand={dispatchAttendanceCommand} dispatchCommand={dispatchCommand}/>));
  await act(async()=>naTela('Finalizar ponto').click());
  expect(window.confirm.mock.calls[0][0]).toContain('Obra Aurora');expect(window.confirm.mock.calls[0][0]).toContain('Joana Pedreira');
  expect(update).not.toHaveBeenCalled();expect(dispatchCommand).not.toHaveBeenCalled();expect(dispatchAttendanceCommand).not.toHaveBeenCalled();
});

it('Sem marcação só apaga um dia com anotação ou hora extra depois da confirmação',async()=>{
  vi.useFakeTimers({toFake:['Date']});vi.setSystemTime(new Date('2026-11-23T12:00:00-03:00'));
  try{
    const confirm=vi.spyOn(window,'confirm').mockReturnValueOnce(false).mockReturnValueOnce(true);
    const dispatchAttendanceCommand=vi.fn(async()=>({ok:true}));
    const base=comPresenca();base.attendance.e1['2026-11-23'].note='Chegou mais cedo';
    await act(async()=>root.render(<PontoGeral data={base} update={vi.fn()} showToast={vi.fn()} currentUser={admin} onTab={vi.fn()} dispatchAttendanceCommand={dispatchAttendanceCommand} dispatchCommand={vi.fn()}/>));
    const limpar=async()=>{
      await act(async()=>container.querySelector('.ponto-dia-cell button[title="Presente"]').click());
      await act(async()=>[...document.querySelectorAll('[role="dialog"] button')].find(b=>b.textContent.includes('Sem marcação')).click());
    };
    await limpar();
    expect(confirm.mock.calls[0][0]).toContain('Joana Pedreira');expect(dispatchAttendanceCommand).not.toHaveBeenCalled();
    await limpar();
    expect(dispatchAttendanceCommand).toHaveBeenCalledOnce();
  }finally{vi.useRealTimers();}
});

const dia=new Date('2026-11-23T12:00:00-03:00');
const noDia=async teste=>{vi.useFakeTimers({toFake:['Date']});vi.setSystemTime(dia);try{await teste();}finally{vi.useRealTimers();}};
const abrirGeral=(props={},base=comPresenca())=>act(async()=>root.render(<PontoGeral data={base} update={vi.fn()} showToast={vi.fn()} currentUser={admin} onTab={vi.fn()} dispatchAttendanceCommand={vi.fn(async()=>({ok:true}))} dispatchCommand={vi.fn()} {...props}/>));
const tecla=(alvo,key,extra={})=>act(async()=>{alvo.dispatchEvent(new KeyboardEvent('keydown',{key,bubbles:true,cancelable:true,...extra}));});

it('na célula em foco, P, M e F marcam e as setas mudam de célula sem gravar',()=>noDia(async()=>{
  const dispatchAttendanceCommand=vi.fn(async()=>({ok:true}));
  await abrirGeral({dispatchAttendanceCommand});
  const celula=container.querySelector('.ponto-dia-cell button[title="Presente"]');
  celula.focus();
  await tecla(celula,'ArrowRight');
  const vizinha=celula.closest('td').nextElementSibling.querySelector('button');
  expect(document.activeElement).toBe(vizinha);
  await tecla(vizinha,'ArrowUp');expect(document.activeElement).toBe(vizinha);
  await tecla(vizinha,'ArrowLeft');expect(document.activeElement).toBe(celula);
  // A mesma situação, um atalho do navegador e a tecla repetida não gravam.
  await tecla(celula,'p');await tecla(celula,'f',{ctrlKey:true});await tecla(celula,'f',{repeat:true});
  expect(dispatchAttendanceCommand).not.toHaveBeenCalled();
  await tecla(celula,'f');
  expect(dispatchAttendanceCommand).toHaveBeenCalledOnce();
  expect(dispatchAttendanceCommand.mock.calls[0][0]).toMatchObject({employeeId:'e1',date:'2026-11-23',record:{status:'F'}});
  expect(document.querySelector('[role="dialog"]')).toBeNull();
}));

it('com o dia em atestado, o atalho abre a correção em vez de gravar por cima',()=>noDia(async()=>{
  const dispatchAttendanceCommand=vi.fn(async()=>({ok:true})),base=comPresenca();
  base.attendance.e1['2026-11-23'].status='AT';
  await abrirGeral({dispatchAttendanceCommand},base);
  await tecla(container.querySelector('.ponto-dia-cell button[title="Atestado"]'),'p');
  expect(dispatchAttendanceCommand).not.toHaveBeenCalled();
  expect(document.querySelector('[role="dialog"]').textContent).toContain('Corrigir situação do ponto');
}));

it('gravação que falhou pode ser repetida com o mesmo comando, e não se o dia mudou',()=>noDia(async()=>{
  const dispatchAttendanceCommand=vi.fn(async()=>({ok:false,reason:'Sem conexão.'})),showToast=vi.fn(),base=comPresenca();
  await abrirGeral({dispatchAttendanceCommand,showToast},base);
  const repetir=()=>naTela('Tentar de novo o ponto de Joana Pedreira em 23/11/2026');
  await tecla(container.querySelector('.ponto-dia-cell button[title="Presente"]'),'f');
  expect(container.textContent).toContain('não foi salvo. Sem conexão.');
  await act(async()=>repetir().click());
  expect(dispatchAttendanceCommand).toHaveBeenCalledTimes(2);
  expect(dispatchAttendanceCommand.mock.calls[1][0]).toEqual(dispatchAttendanceCommand.mock.calls[0][0]);
  const mudou=comPresenca();mudou.attendance.e1['2026-11-23'].status='M';
  await abrirGeral({dispatchAttendanceCommand,showToast},mudou);
  await act(async()=>repetir().click());
  expect(dispatchAttendanceCommand).toHaveBeenCalledTimes(2);
  expect(repetir()).toBeUndefined();
  expect(showToast.mock.calls.at(-1)[0]).toContain('mudou depois da falha');
}));

it('arquivar fica em Mais ações, com o motivo do bloqueio escrito',()=>noDia(async()=>{
  await abrirGeral();
  const arquivar=naTela('Finalizar e arquivar quinzena');
  expect(arquivar.disabled).toBe(true);expect(arquivar.closest('details.record-more')).toBeTruthy();
  expect(document.getElementById(arquivar.getAttribute('aria-describedby')).textContent).toContain('depois do último dia da quinzena');
  expect([...container.querySelectorAll('.ponto-geral-controls button')]).toHaveLength(0);
}));

it('sem a equipe conferida, jornada e hora extra ficam bloqueadas com o motivo no menu',()=>noDia(async()=>{
  const base=comPresenca();
  await act(async()=>root.render(<Ponto data={base} update={vi.fn()} showToast={vi.fn()} obraIdFixo="o1" currentUser={admin} dispatchAttendanceCommand={vi.fn()} dispatchCommand={vi.fn()}/>));
  expect(container.textContent).toContain('Tudo lançado. Falta confirmar a equipe.');
  expect(naTela('Jornada').disabled).toBe(true);
  expect(document.getElementById(naTela('Jornada').getAttribute('aria-describedby')).textContent).toContain('Confirme a equipe de hoje');
  await act(async()=>naTela('Ir para a conferência').click());
  expect(document.activeElement).toBe(container.querySelector('.obra-attendance__daily-check'));
  await act(async()=>root.render(<Ponto data={{...base,dailyCheckDate:'2026-11-23'}} update={vi.fn()} showToast={vi.fn()} obraIdFixo="o1" currentUser={admin} dispatchAttendanceCommand={vi.fn()} dispatchCommand={vi.fn()}/>));
  expect(naTela('Jornada').disabled).toBe(false);
}));

it('com a equipe conferida e presença, Jornada e Hora extra ficam à vista; sem presença, no menu',()=>noDia(async()=>{
  await abrirObra({...equipeMista({Ana:'P'}),dailyCheckDate:'2026-11-23'});
  for(const nome of ['Jornada','Hora extra'])expect(naTela(nome).closest('details.record-more')).toBeNull();
  await abrirObra({...equipeMista({Ana:'F'}),dailyCheckDate:'2026-11-23'});
  for(const nome of ['Jornada','Hora extra']){expect(naTela(nome).closest('details.record-more')).toBeTruthy();expect(naTela(nome).disabled).toBe(true);}
}));

it('Sem registro mostra só quem falta lançar e volta a mostrar todos; com zero não é botão',()=>noDia(async()=>{
  const cartoes=()=>container.querySelectorAll('.obra-attendance-card').length;
  const filtro=()=>[...container.querySelectorAll('[aria-label="Resumo do ponto"] button')];
  await abrirObra(equipeMista({Ana:'P',Bia:null,Caio:'F'}));
  expect(cartoes()).toBe(3);expect(filtro()).toHaveLength(1);
  await act(async()=>filtro()[0].click());
  expect(cartoes()).toBe(1);expect(container.querySelector('.obra-attendance-card').textContent).toContain('Bia');
  expect(filtro()[0].getAttribute('aria-pressed')).toBe('true');
  await act(async()=>filtro()[0].click());
  expect(cartoes()).toBe(3);
  await act(async()=>filtro()[0].click());
  await abrirObra(equipeMista({Ana:'P',Bia:'P',Caio:'F'}));
  expect(cartoes()).toBe(3);expect(filtro()).toHaveLength(0);
}));

it('no cartão, P, M e F marcam; a mesma situação e Atestado não gravam pela tecla',()=>noDia(async()=>{
  const dispatchAttendanceCommand=vi.fn(async()=>({ok:true}));
  const teclar=key=>act(async()=>container.querySelector('[aria-label="Ponto de Ana"] button').dispatchEvent(new KeyboardEvent('keydown',{key,bubbles:true,cancelable:true})));
  await abrirObra(equipeMista({Ana:'P'}),{dispatchAttendanceCommand});
  await teclar('p');expect(dispatchAttendanceCommand).not.toHaveBeenCalled();
  await teclar('m');expect(dispatchAttendanceCommand).toHaveBeenCalledOnce();
  expect(JSON.stringify(dispatchAttendanceCommand.mock.calls[0][0])).toContain('"status":"M"');
  dispatchAttendanceCommand.mockClear();
  await abrirObra(equipeMista({Ana:'AT'}),{dispatchAttendanceCommand});
  await teclar('f');expect(dispatchAttendanceCommand).not.toHaveBeenCalled();
}));

it('em Todas as obras, a obra completa abre direto para finalizar',()=>noDia(async()=>{
  await act(async()=>root.render(<Ponto data={comPresenca()} update={vi.fn()} showToast={vi.fn()} currentUser={admin} dispatchAttendanceCommand={vi.fn()} dispatchCommand={vi.fn()}/>));
  expect(naTela('Finalizar ponto')).toBeUndefined();
  await act(async()=>naTela('Abrir Obra Aurora para finalizar').click());
  expect(naTela('Finalizar ponto')).toBeTruthy();
}));

const espera=()=>{let concluir;const comando=vi.fn(()=>new Promise(resolve=>{concluir=resolve;}));return {comando,concluir:r=>act(async()=>concluir(r))};};
const digitar=(campo,valor)=>act(async()=>{Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(campo,valor);campo.dispatchEvent(new Event('input',{bubbles:true}));});
const quadro=()=>act(async()=>new Promise(resolve=>requestAnimationFrame(resolve)));

it('Todos presentes, Finalizar ponto e Confirmar equipe sem mudanças mostram Salvando… e gravam uma vez só',()=>noDia(async()=>{
  vi.spyOn(window,'confirm').mockReturnValue(true);
  for(const [nome,acao] of [['Todos presentes','attendance-batch-upsert'],['Finalizar ponto','attendance-lock'],['Confirmar equipe sem mudanças','attendance-daily-check']]){
    const {comando,concluir}=espera();
    await abrirObra(equipeMista({Ana:null}),{dispatchAttendanceCommand:comando});
    const botao=naTela(nome);
    await act(async()=>{botao.click();botao.click();});
    expect(botao.textContent).toContain('Salvando…');
    await act(async()=>botao.click());
    expect(comando).toHaveBeenCalledOnce();expect(comando.mock.calls[0][0].action).toBe(acao);
    await concluir({ok:false,reason:'Sem conexão.'});
    expect(botao.textContent).toContain(nome);
  }
}));

it('durante o lote, a situação de cada pessoa espera',()=>noDia(async()=>{
  const {comando,concluir}=espera();
  await abrirObra(equipeMista({Ana:null}),{dispatchAttendanceCommand:comando});
  await act(async()=>naTela('Todos presentes').click());
  const presente=container.querySelector('.obra-attendance-card__status');
  expect(presente.disabled).toBe(true);
  await concluir({ok:true});
  expect(presente.disabled).toBe(false);
}));

it('hora extra valida no campo, mostra Salvando… e não fecha antes da resposta',()=>noDia(async()=>{
  const {comando,concluir}=espera();
  await abrirObra({...equipeMista({Ana:'P'}),dailyCheckDate:'2026-11-23'},{dispatchAttendanceCommand:comando});
  await act(async()=>naTela('Hora extra').click());
  const campo=()=>document.querySelector('[role="dialog"] input');
  await digitar(campo(),'30');
  await act(async()=>naTela('Registrar').click());await quadro();
  expect(campo().getAttribute('aria-invalid')).toBe('true');expect(document.activeElement).toBe(campo());
  expect(comando).not.toHaveBeenCalled();
  await digitar(campo(),'2');
  const registrar=naTela('Registrar');
  await act(async()=>{registrar.click();registrar.click();});
  expect(registrar.textContent).toContain('Salvando…');expect(naTela('Cancelar').disabled).toBe(true);
  await act(async()=>naTela('Fechar').click());
  expect(campo()).toBeTruthy();expect(comando).toHaveBeenCalledOnce();
  expect(comando.mock.calls[0][0].record.ot).toBe(2);
  await concluir({ok:true});
  expect(campo()).toBeNull();
}));

it('transferir sem escolher a obra aponta o campo e não grava',()=>noDia(async()=>{
  const dispatchCommand=vi.fn();
  await abrirObra(equipeMista({Ana:'P'}),{dispatchCommand});
  await act(async()=>naTela('Transferir').click());
  await act(async()=>naTela('Confirmar transferência').click());await quadro();
  const campo=document.querySelector('[role="dialog"] select');
  expect(campo.getAttribute('aria-invalid')).toBe('true');expect(document.activeElement).toBe(campo);
  expect(dispatchCommand).not.toHaveBeenCalled();
}));

it('presença que falhou fica no cartão e repete o mesmo comando, mas não se o dia mudou',()=>noDia(async()=>{
  const comando=vi.fn(async()=>({ok:false,reason:'Sem conexão.'}));
  await abrirObra(equipeMista({Ana:null}),{dispatchAttendanceCommand:comando});
  await act(async()=>container.querySelector('.obra-attendance-card__status').click());
  expect(container.querySelector('.obra-attendance-card').textContent).toContain('O ponto não foi salvo. Sem conexão.');
  const repetir=()=>naTela('Tentar de novo o ponto de Ana');
  await act(async()=>repetir().click());
  expect(comando).toHaveBeenCalledTimes(2);expect(comando.mock.calls[1][0]).toEqual(comando.mock.calls[0][0]);
  await abrirObra(equipeMista({Ana:'F'}),{dispatchAttendanceCommand:comando});
  await act(async()=>repetir().click());
  expect(comando).toHaveBeenCalledTimes(2);expect(repetir()).toBeUndefined();
}));

it('Dia anterior e Próximo dia mudam a data e não passam de hoje',()=>noDia(async()=>{
  await abrirObra(equipeMista({Ana:null}));
  const data=()=>container.querySelector('input[type="date"]').value;
  expect(naTela('Próximo dia').disabled).toBe(true);
  await act(async()=>naTela('Dia anterior').click());
  expect(data()).toBe('2026-11-22');
  await act(async()=>naTela('Próximo dia').click());
  expect(data()).toBe('2026-11-23');
}));

it('no celular o resumo é uma linha, a busca espera uma lista longa e o menu fica na linha do nome',()=>noDia(async()=>{
  const largura=window.innerWidth;window.innerWidth=390;
  try{
    await abrirObra(equipeMista({Ana:'P',Bia:null}));
    expect(container.querySelector('.mrc-kpi-strip')).toBeNull();
    expect(container.querySelector('[aria-label="Resumo do ponto"]').textContent).toBe('Presentes 1 · Sem registro 1 · Meio dia 0 · Faltas 0');
    expect(container.querySelector('input[placeholder="Nome ou função"]')).toBeNull();
    expect(container.querySelector('.obra-attendance-card__header details.record-more')).toBeTruthy();
    await abrirObra(equipeMista(Object.fromEntries(Array.from({length:7},(_,i)=>[`Pessoa ${i}`,null]))));
    expect(container.querySelector('input[placeholder="Nome ou função"]')).toBeTruthy();
  }finally{window.innerWidth=largura;}
}));

it('na Gestão do ponto a troca gravada é dita acima da grade',()=>noDia(async()=>{
  const base=comPresenca();Object.assign(base.attendance.e1['2026-11-23'],{entrada:'07:00',saida:'16:00',ot:1});
  const comando=vi.fn(async()=>({ok:true}));
  await abrirGeral({dispatchAttendanceCommand:comando},base);
  await tecla(container.querySelector('.ponto-dia-cell button[title="Presente"]'),'f');
  expect(container.textContent).toContain('Salvo: Joana Pedreira, 23/11, de Presente para Falta.');
}));

it('desmarcar ou trocar para Falta só apaga jornada e hora extra depois da confirmação',()=>noDia(async()=>{
  const confirm=vi.spyOn(window,'confirm').mockReturnValueOnce(false).mockReturnValueOnce(false).mockReturnValueOnce(true);
  const dispatchAttendanceCommand=vi.fn(async()=>({ok:true}));
  const base=equipeMista({Ana:'P'});Object.assign(base.attendance.e0['2026-11-23'],{entrada:'07:00',saida:'17:00',ot:1});
  await abrirObra(base,{dispatchAttendanceCommand});
  const situacao=nome=>[...container.querySelectorAll('button')].find(b=>b.textContent.trim()===nome&&b.hasAttribute('aria-pressed'));
  await act(async()=>situacao('Presente').click());
  await act(async()=>situacao('Falta').click());
  expect(confirm).toHaveBeenCalledTimes(2);
  expect(confirm.mock.calls[0][0]).toContain('Apagar a jornada de Ana');
  expect(dispatchAttendanceCommand).not.toHaveBeenCalled();
  await act(async()=>situacao('Falta').click());
  expect(dispatchAttendanceCommand.mock.calls[0][0].record).toMatchObject({status:'F',ot:0,entrada:''});
}));

it('se o dia mudou em outro aparelho enquanto a pergunta estava aberta, avisa e não grava',()=>noDia(async()=>{
  const dispatchAttendanceCommand=vi.fn(async()=>({ok:true}));
  const base=equipeMista({Ana:'P'});Object.assign(base.attendance.e0['2026-11-23'],{entrada:'07:00',saida:'17:00',ot:1});
  await abrirObra(base,{dispatchAttendanceCommand});
  const outra=structuredClone(base);Object.assign(outra.attendance.e0['2026-11-23'],{ot:3});
  let pergunta;const soltar=registrarConfirmacao(pedido=>{pergunta=pedido;});
  await act(async()=>[...container.querySelectorAll('button')].find(b=>b.textContent.trim()==='Falta'&&b.hasAttribute('aria-pressed')).click());
  expect(pergunta.title).toContain('Apagar a jornada de Ana');
  await abrirObra(outra,{dispatchAttendanceCommand});
  await act(async()=>pergunta.resolver(''));soltar();
  expect(dispatchAttendanceCommand).not.toHaveBeenCalled();
}));

it('transferência salva com a conferência falha: tentar de novo repete só a conferência, com o mesmo comando',()=>noDia(async()=>{
  const dispatchCommand=vi.fn(async()=>({ok:true})),showToast=vi.fn();
  const conferencia=vi.fn().mockResolvedValueOnce({ok:false,reason:'Sem conexão.'}).mockResolvedValueOnce({ok:true});
  const base=equipeMista({Ana:'P'});base.obras.push({id:'o2',name:'Obra Boreal',status:'andamento'});
  base.employees[0].obra='o1';
  await abrirObra(base,{dispatchCommand,dispatchAttendanceCommand:conferencia,showToast});
  await act(async()=>naTela('Transferir').click());
  const destino=document.querySelector('[role="dialog"] select');
  await act(async()=>{destino.value='o2';destino.dispatchEvent(new Event('change',{bubbles:true}));});
  await act(async()=>naTela('Confirmar transferência').click());
  const janela=document.querySelector('[role="dialog"]');
  expect(janela.textContent).toContain('transferido para Obra Boreal. Falta a conferência da equipe de hoje. Sem conexão.');
  expect(janela.querySelector('select')).toBeNull();
  await act(async()=>[...janela.querySelectorAll('button')].find(b=>b.textContent.trim()==='Tentar de novo').click());
  expect(dispatchCommand).toHaveBeenCalledOnce();
  expect(dispatchCommand.mock.calls[0][0](base)).toMatchObject({type:OPERATIONAL_COMMAND.EMPLOYEE_SAVED,
    payload:{employee:{obra:'o2',lastObra:'o1',active:true,obraHistory:[{date:'2026-11-23',fromObraId:'o1',toObraId:'o2'}]}}});
  expect(conferencia).toHaveBeenCalledTimes(2);
  expect(conferencia.mock.calls[1]).toEqual(conferencia.mock.calls[0]);
  expect(showToast).toHaveBeenCalledWith(expect.stringContaining('transferido para Obra Boreal'));
  expect(document.querySelector('[role="dialog"]')).toBeNull();
}));

it('na Gestão do ponto Desfazer regrava o dia como estava e some se o dia mudou depois',()=>noDia(async()=>{
  const base=comPresenca();Object.assign(base.attendance.e1['2026-11-23'],{entrada:'07:00',saida:'16:00',ot:1});
  const comando=vi.fn(async()=>({ok:true}));
  await abrirGeral({dispatchAttendanceCommand:comando},base);
  await tecla(container.querySelector('.ponto-dia-cell button[title="Presente"]'),'f');
  const comStatus=status=>{const novo=structuredClone(base);novo.attendance.e1['2026-11-23']={status,ot:0,obraId:'o1'};return novo;};
  const desfazer=()=>[...container.querySelectorAll('button')].find(b=>b.textContent.trim()==='Desfazer');
  await abrirGeral({dispatchAttendanceCommand:comando},comStatus('M'));
  expect(desfazer()).toBeUndefined();
  // Outra pessoa manteve a falta, mas anotou algo ou trocou a obra: desfazer apagaria isso.
  for(const mudanca of [{note:'Avisou antes'},{obraId:'o2'}]){
    const novo=comStatus('F');Object.assign(novo.attendance.e1['2026-11-23'],mudanca);
    await abrirGeral({dispatchAttendanceCommand:comando},novo);
    expect(desfazer()).toBeUndefined();
  }
  await abrirGeral({dispatchAttendanceCommand:comando},comStatus('F'));
  await act(async()=>desfazer().click());
  expect(comando.mock.calls[1][0]).toMatchObject({action:'attendance-upsert',date:'2026-11-23',record:{status:'P',entrada:'07:00',saida:'16:00',ot:1}});
}));

it('desligar pelo ponto grava o cadastro sobre os dados atuais e depois confere a equipe',()=>noDia(async()=>{
  const dispatchCommand=vi.fn(async()=>({ok:true})),conferencia=vi.fn(async()=>({ok:true}));
  const base=equipeMista({Ana:'P'});
  await abrirObra(base,{dispatchCommand,dispatchAttendanceCommand:conferencia});
  await act(async()=>naTela('Desligar').click());
  await act(async()=>naTela('Confirmar desligamento').click());
  const [criar,opcoes]=dispatchCommand.mock.calls[0];
  expect(criar(base).payload.employee).toMatchObject({id:'e0',active:false,status:'desligado',endDate:'2026-11-23',terminationReason:'Demitido',lastObra:'o1'});
  expect(opcoes).toEqual({isolateEquipmentFailure:true});
  expect(conferencia.mock.calls[0][0]).toMatchObject({action:'attendance-daily-check',date:'2026-11-23'});
  expect(document.querySelector('[role="dialog"]')).toBeNull();
}));

// Crítica de 26/12/2026: no celular, Presente/Meio dia/Falta ficavam abaixo da conferência da equipe.
it('no celular a conferência da equipe fica recolhida antes da lista e abre pelo menu do cartão',()=>noDia(async()=>{
  const largura=window.innerWidth;window.innerWidth=390;
  try{
    await abrirObra(comPresenca());
    const conferencia=container.querySelector('.obra-attendance__daily-check');
    const recolhida=conferencia.closest('details.mrc-task-disclosure');
    expect(recolhida).toBeTruthy();expect(recolhida.open).toBe(false);
    expect(recolhida.querySelector('summary').textContent).toBe('Conferência da equipe pendente');
    expect(recolhida.compareDocumentPosition(container.querySelector('.obra-attendance-card__status'))&Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    await act(async()=>naTela('Ir para a conferência').click());
    expect(recolhida.open).toBe(true);
    expect(document.activeElement).toBe(conferencia);
  }finally{window.innerWidth=largura;}
  act(()=>root.unmount());root=createRoot(container);
  await abrirObra(comPresenca());
  expect(container.querySelector('.obra-attendance__daily-check').closest('details.mrc-task-disclosure')).toBeNull();
}));

// Falta justificada (27/12/2026): marcação da própria falta, com motivo obrigatório.
const comFalta=(extra={})=>{const base=comPresenca();base.attendance.e1['2026-11-23']={status:'F',obraId:'o1',...extra};return base;};
const digitarTexto=(campo,valor)=>act(async()=>{Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype,'value').set.call(campo,valor);campo.dispatchEvent(new Event('input',{bubbles:true}));});
const motivo=()=>document.querySelector('[role="dialog"] textarea');

it('na Gestão do ponto, Justificar falta só aparece na falta, exige o motivo e grava a marcação no mesmo registro',()=>noDia(async()=>{
  const comando=vi.fn(async()=>({ok:true}));
  await abrirGeral({dispatchAttendanceCommand:comando});
  await act(async()=>container.querySelector('.ponto-dia-cell button[title="Presente"]').click());
  expect(naTela('Justificar falta')).toBeUndefined();
  await act(async()=>document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true})));

  await abrirGeral({dispatchAttendanceCommand:comando},comFalta());
  const celula=container.querySelector('.ponto-dia-cell button[title="Falta"]');
  await act(async()=>celula.click());
  await act(async()=>naTela('Justificar falta').click());
  expect(document.querySelector('[role="dialog"] h2').textContent).toBe('Justificar falta');
  expect(naTela('Remover justificativa')).toBeUndefined();
  await act(async()=>naTela('Salvar justificativa').click());await quadro();
  expect(motivo().getAttribute('aria-invalid')).toBe('true');expect(comando).not.toHaveBeenCalled();
  await digitarTexto(motivo(),'Consulta médica do filho');
  await act(async()=>naTela('Salvar justificativa').click());
  expect(comando).toHaveBeenCalledOnce();
  expect(comando.mock.calls[0][0]).toMatchObject({action:'attendance-upsert',employeeId:'e1',date:'2026-11-23',
    record:{status:'F',faltaJustificada:true,faltaMotivo:'Consulta médica do filho'}});
  expect(motivo()).toBeNull();expect(document.activeElement).toBe(celula);
  expect(container.textContent).toContain('Salvo: Joana Pedreira, 23/11, falta justificada.');
}));

it('na Gestão do ponto, a falta justificada aparece na célula e pode ter a justificativa removida',()=>noDia(async()=>{
  const comando=vi.fn(async()=>({ok:true}));
  await abrirGeral({dispatchAttendanceCommand:comando},comFalta({faltaJustificada:true,faltaMotivo:'Consulta'}));
  const celula=container.querySelector('.ponto-dia-cell button[title="Falta justificada: Consulta"]');
  // A palavra leva um hífen opcional (U+00AD) para quebrar na coluna estreita do celular.
  expect(celula.closest('td').textContent.replace('\u00AD','')).toContain('Justificada');
  expect(celula.closest('td').textContent).toContain('Justifi\u00ADcada');
  await act(async()=>celula.click());
  await act(async()=>naTela('Rever justificativa').click());
  expect(motivo().value).toBe('Consulta');
  // O diálogo leva o nome do item que o abriu, e desfazer a marcação não divide a faixa com Cancelar e Salvar.
  expect(document.querySelector('[role="dialog"] h2').textContent).toBe('Rever justificativa');
  expect(naTela('Remover justificativa').parentElement.contains(naTela('Salvar justificativa'))).toBe(false);
  await act(async()=>naTela('Remover justificativa').click());
  expect(comando.mock.calls[0][0].record).toMatchObject({status:'F',faltaJustificada:false});
}));

it('no ponto da obra, Justificar falta fica no menu da pessoa com falta e o cartão mostra o motivo',()=>noDia(async()=>{
  const comando=vi.fn(async()=>({ok:true}));
  await abrirObra({...comFalta(),dailyCheckDate:'2026-11-23'},{dispatchAttendanceCommand:comando});
  await act(async()=>naTela('Justificar falta').click());
  await act(async()=>naTela('Salvar justificativa').click());await quadro();
  expect(comando).not.toHaveBeenCalled();
  await digitarTexto(motivo(),'Audiência no fórum');
  await act(async()=>naTela('Salvar justificativa').click());
  expect(comando).toHaveBeenCalledOnce();
  expect(comando.mock.calls[0][0]).toMatchObject({action:'attendance-upsert',employeeId:'e1',date:'2026-11-23',selectedObraId:'o1',
    record:{status:'F',faltaJustificada:true,faltaMotivo:'Audiência no fórum'}});

  await abrirObra({...comFalta({faltaJustificada:true,faltaMotivo:'Audiência no fórum'}),dailyCheckDate:'2026-11-23'});
  expect(container.querySelector('.obra-attendance-card').textContent).toContain('Falta justificada');
  expect(container.querySelector('.obra-attendance-card').textContent).toContain('Motivo da falta: Audiência no fórum');
  await abrirObra({...comPresenca(),dailyCheckDate:'2026-11-23'});
  expect(naTela('Justificar falta')).toBeUndefined();
}));

it('engenheiro vê a falta justificada, mas não tem Justificar falta nem Rever justificativa nas duas telas',()=>noDia(async()=>{
  const engenheiro={id:'eng',nome:'Engenheira',role:'engenheiro'};
  await abrirObra({...comFalta(),dailyCheckDate:'2026-11-23'},{currentUser:engenheiro});
  expect(naTela('Justificar falta')).toBeUndefined();
  await abrirObra({...comFalta({faltaJustificada:true,faltaMotivo:'Consulta'}),dailyCheckDate:'2026-11-23'},{currentUser:engenheiro});
  expect(naTela('Rever justificativa')).toBeUndefined();
  expect(container.querySelector('.obra-attendance-card').textContent).toContain('Motivo da falta: Consulta');
  await abrirGeral({currentUser:engenheiro},comFalta());
  await act(async()=>container.querySelector('.ponto-dia-cell button[title="Falta"]').click());
  expect(naTela('Presente')).toBeTruthy();expect(naTela('Justificar falta')).toBeUndefined();
}));

// Cadastro sem vínculo registrado (29/12/2026): mesma fixture da Folha, do motor e do DRE do servidor.
const naQuinzenaDeDezembro=async teste=>{vi.useFakeTimers({toFake:['Date']});vi.setSystemTime(new Date('2026-12-28T12:00:00-03:00'));try{await teste();}finally{vi.useRealTimers();}};
const nomesDaGrade=()=>[...container.querySelectorAll('.ponto-employee-name')].map(item=>item.textContent);
const cargoDe=nome=>[...container.querySelectorAll('.ponto-col-funcionario')].find(item=>item.textContent.includes(nome))?.querySelector('.ponto-employee-role').textContent;
it('na Gestão do ponto, cadastro copiado sem vínculo não aparece; quem saiu no meio da quinzena continua como Desligado',()=>naQuinzenaDeDezembro(async()=>{
  await abrirGeral({},withoutLinkScenario());
  expect(nomesDaGrade()).toEqual(['Ana Ativa','Dora Desligada']);
  expect(cargoDe('Dora Desligada')).toContain('Desligado · PEDREIRO');
  expect(cargoDe('Ana Ativa')).not.toContain('Desligado');
  expect(container.textContent).not.toContain('Caio Copiado');
}));
it('na Gestão do ponto, depois de Registrar admissão a pessoa volta para a grade sem o rótulo Desligado',()=>naQuinzenaDeDezembro(async()=>{
  await abrirGeral({},withoutLinkAdmittedScenario());
  expect(nomesDaGrade()).toEqual(['Ana Ativa','Caio Copiado','Dora Desligada']);
  expect(cargoDe('Caio Copiado')).not.toContain('Desligado');
}));
it('todo dia marcado mostra a obra do dia como botão visível, que abre a troca de obra',()=>noDia(async()=>{
  await abrirGeral();
  const marcada=container.querySelector('.ponto-dia-cell button[title="Presente"]').closest('td');
  const obra=marcada.querySelector('button[aria-label^="Trocar a obra de"]');
  expect(obra).not.toBeNull();
  expect(obra.textContent.trim()).not.toBe('');
  await act(async()=>obra.click());
  expect(container.querySelector('select[aria-label="Obra do dia"]')).not.toBeNull();
}));
it('regra canônica: desligado com lançamento na quinzena não aparece na Gestão do ponto; quem saiu nela aparece',()=>naQuinzenaDeDezembro(async()=>{
  const data=withoutLinkScenario();
  data.employees.push({...data.employees[2],id:'saiu-antes',name:'Sara Saiu Antes',active:false,status:'desligado',endDate:'2026-12-10'});
  data.attendance={...data.attendance,'saiu-antes':{'2026-12-22':{status:'P'}},[data.employees[0].id]:{'2026-12-23':{note:'observação'}}};
  await abrirGeral({},data);
  expect(nomesDaGrade()).toEqual(['Ana Ativa','Dora Desligada']);
}));
it('no Ponto por obra, o cadastro copiado sem vínculo não entra na lista do dia, nem em Todas as obras',()=>naQuinzenaDeDezembro(async()=>{
  await abrirObra(withoutLinkScenario());
  expect(container.textContent).toContain('Ana Ativa');
  expect(container.textContent).toContain('Dora Desligada');
  expect(container.textContent).not.toContain('Caio Copiado');
  await abrirObra(withoutLinkScenario(),{obraIdFixo:''});
  expect(container.textContent).toContain('Ana Ativa');
  expect(container.textContent).not.toContain('Caio Copiado');
}));
