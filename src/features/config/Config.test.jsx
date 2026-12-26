import {afterEach,beforeEach,expect,it,vi} from 'vitest';
import {act} from 'react';
import {createRoot} from 'react-dom/client';
import {Config} from './Config.jsx';
import {OPERATIONAL_COMMAND} from '../../domains/sync/operational-commands';
import {applyCompanyConfigCommand} from '../../domains/config/company-config-commands.js';
import {formatAliquotaInput,parseAliquotaInput} from '../../domains/config/aliquota-input.js';
import {WorkflowContext} from '../workflow/WorkflowNavigation.jsx';

vi.mock('../../design-system/theme/ThemeSettings',()=>({ThemeSettings:()=><p>Aparência</p>}));

globalThis.IS_REACT_ACT_ENVIRONMENT=true;
let container,root;
beforeEach(()=>{container=document.createElement('div');document.body.append(container);root=createRoot(container);});
afterEach(()=>{act(()=>root.unmount());container.remove();});

const admin={id:'a',nome:'Admin',role:'admin'};
const base=config=>({config,usuarios:[],obras:[],feriados:[],unlockRequests:[],funcionarios:[]});
const button=label=>[...container.querySelectorAll('button')].find(b=>b.textContent.trim().startsWith(label));
const input=label=>{const l=[...container.querySelectorAll('label')].find(x=>x.textContent.trim()===label);return document.getElementById(l.htmlFor);};
const type=(el,value)=>{const setter=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set;setter.call(el,value);el.dispatchEvent(new Event('input',{bubbles:true}));};
const render=async(data,props={})=>act(async()=>root.render(<WorkflowContext.Provider value={{navigate:props.navigate||null,views:null}}>
  <Config data={data} update={vi.fn()} showToast={props.showToast||vi.fn()} currentUser={admin} dispatchAttendanceCommand={vi.fn()} dispatchCommand={props.dispatchCommand||vi.fn()} onTab={props.onTab}/>
</WorkflowContext.Provider>));
const open=async label=>act(async()=>button(label).click());

it('o campo de alíquota converte vírgula decimal em número',()=>{
  expect(parseAliquotaInput('0,65')).toBe(0.65);
  expect(parseAliquotaInput('3')).toBe(3);
  expect(parseAliquotaInput('1.08')).toBe(1.08);
  expect(parseAliquotaInput('')).toBe(0);
  expect(Number.isNaN(parseAliquotaInput('abc'))).toBe(true);
  expect(formatAliquotaInput(0.65)).toBe('0,65');
  expect(formatAliquotaInput(0)).toBe('');
});

it('alíquota digitada com vírgula é gravada como número e aceita pelo comando',async()=>{
  const data=base({companyName:'MRC',aliquotaISS:3});
  const dispatchCommand=vi.fn(async()=>({ok:true}));
  await render(data,{dispatchCommand});
  await open('Tributação');
  expect(input('ISS (%)').value).toBe('3');
  await act(async()=>type(input('PIS (%)'),'0,65'));
  expect(container.textContent).toContain('Carga sobre faturamento: 3,65%');
  await act(async()=>button('Salvar alíquotas').click());
  expect(dispatchCommand).toHaveBeenCalledTimes(1);
  const comando=dispatchCommand.mock.calls[0][0](data);
  expect(comando.type).toBe(OPERATIONAL_COMMAND.COMPANY_CONFIG_SAVED);
  expect(comando.payload.config.aliquotaPIS).toBe(0.65);
  const aplicado=applyCompanyConfigCommand(data,{...comando,actorId:'a'});
  expect(aplicado.ok).toBe(true);
  expect(aplicado.data.config.aliquotaPIS).toBe(0.65);
});

it('alíquota inválida não é enviada e mostra o erro no campo',async()=>{
  const dispatchCommand=vi.fn(),showToast=vi.fn();
  await render(base({companyName:'MRC'}),{dispatchCommand,showToast});
  await open('Tributação');
  await act(async()=>type(input('COFINS (%)'),'3%a'));
  expect(container.textContent).toContain('Use só números, com vírgula para decimais');
  await act(async()=>button('Salvar alíquotas').click());
  expect(dispatchCommand).not.toHaveBeenCalled();
  expect(showToast).toHaveBeenCalledWith(expect.stringContaining('Confira as alíquotas'),'error');
});

it('mostra a carga tributária somada com vírgula decimal',async()=>{
  await render(base({aliquotaISS:3,aliquotaPIS:0.65,aliquotaCOFINS:3,aliquotaIR:1.2,aliquotaCSLL:1.08}));
  await open('Tributação');
  expect(container.textContent).toContain('Carga sobre faturamento: 6,65%');
  expect(container.textContent).toContain('Provisão IR+CSLL: 2,3%');
});

it('dados da empresa: um botão principal, sem placeholder que pareça valor, e gravação por comando',async()=>{
  const update=vi.fn(),dispatchCommand=vi.fn(async()=>({ok:true}));
  const data=base({companyName:'MRC'});
  await act(async()=>root.render(<WorkflowContext.Provider value={{navigate:null,views:null}}><Config data={data} update={update} showToast={vi.fn()} currentUser={admin} dispatchAttendanceCommand={vi.fn()} dispatchCommand={dispatchCommand}/></WorkflowContext.Provider>));
  await open('Dados da empresa');
  const placeholders=[...container.querySelectorAll('input')].map(i=>i.placeholder).filter(Boolean);
  expect(placeholders).toEqual([]);
  expect(container.textContent).toContain('Com DDI 55 e DDD');
  await act(async()=>button('Salvar dados da empresa').click());
  expect(dispatchCommand.mock.calls[0][0](data).type).toBe(OPERATIONAL_COMMAND.COMPANY_CONFIG_SAVED);
  expect(update).not.toHaveBeenCalled();
  expect(button('Salvar alíquotas')).toBeUndefined();
});

it('usuários e IA não são duplicados: viram atalhos para a tela dona, e não há Sair',async()=>{
  const navigate=vi.fn();
  await render(base({companyName:'MRC'}),{navigate});
  expect(container.querySelector('h1').textContent).toBe('Ajustes');
  expect(container.textContent).not.toContain('Minha equipe');
  expect(container.textContent).not.toContain('Chave da API');
  expect(button('Sair')).toBeUndefined();
  await act(async()=>button('Usuários e permissões').click());
  expect(navigate).toHaveBeenCalledWith('admin_central',{},{action:'open-users'});
  await act(async()=>button('Integração de IA').click());
  expect(navigate).toHaveBeenCalledWith('ia_config',{});
});

it('alíquota com muitas casas não perde precisão ao exibir nem ao salvar sem editar',async()=>{
  expect(formatAliquotaInput(0.123456)).toBe('0,123456');
  const data=base({companyName:'MRC',aliquotaISS:2.0123456789,aliquotaPIS:0.123456});
  const dispatchCommand=vi.fn(async()=>({ok:true}));
  await render(data,{dispatchCommand});
  await open('Tributação');
  expect(input('PIS (%)').value).toBe('0,123456');
  expect(input('ISS (%)').value).toBe('2,0123456789');
  await act(async()=>type(input('COFINS (%)'),'3'));
  await act(async()=>button('Salvar alíquotas').click());
  const config=dispatchCommand.mock.calls[0][0](data).payload.config;
  expect(config.aliquotaPIS).toBe(0.123456);
  expect(config.aliquotaISS).toBe(2.0123456789);
  expect(config.aliquotaCOFINS).toBe(3);
});

it('salvar Dados da empresa não descarta alíquotas digitadas e ainda não salvas',async()=>{
  const data=base({companyName:'MRC',aliquotaPIS:0.65,version:1});
  const dispatchCommand=vi.fn(async()=>({ok:true,data:{config:{...data.config,companyName:'MRC Nova',version:2}}}));
  await render(data,{dispatchCommand});
  await open('Tributação');
  await act(async()=>type(input('PIS (%)'),'1,2'));
  await open('Dados da empresa');
  await act(async()=>button('Salvar dados da empresa').click());
  expect(dispatchCommand.mock.calls[0][0](data).payload.config.aliquotaPIS).toBe(0.65);
  await open('Tributação');
  expect(input('PIS (%)').value).toBe('1,2');
});

it('liberar ou recusar o ponto pergunta antes e só age se confirmado',async()=>{
  const pergunta=vi.spyOn(window,'confirm').mockReturnValueOnce(false).mockReturnValue(true);
  const dispatchAttendanceCommand=vi.fn(async()=>({ok:true}));
  const data={...base({companyName:'MRC'}),unlockRequests:[{id:'r1',status:'pending',obraName:'Obra Sol',employeeName:'Ana',date:'2026-12-20',reason:'Erro'}]};
  await act(async()=>root.render(<WorkflowContext.Provider value={{navigate:null,views:null}}><Config data={data} showToast={vi.fn()} currentUser={admin} dispatchAttendanceCommand={dispatchAttendanceCommand} dispatchCommand={vi.fn()}/></WorkflowContext.Provider>));
  await open('Liberações do ponto');
  await act(async()=>button('Liberar por 30 min').click());
  expect(pergunta.mock.calls[0][0]).toContain('Ana · Obra Sol');
  expect(dispatchAttendanceCommand).not.toHaveBeenCalled();
  await act(async()=>button('Recusar').click());
  expect(dispatchAttendanceCommand).toHaveBeenCalledTimes(1);
  expect(dispatchAttendanceCommand.mock.calls[0][0]).toMatchObject({action:'attendance-unlock-reject',requestId:'r1'});
  pergunta.mockRestore();
});

it('e-mail inválido mostra erro no campo e não grava; dois cliques gravam uma vez; aviso de não salvo some ao salvar',async()=>{
  let concluir;
  const dispatchCommand=vi.fn(()=>new Promise(r=>{concluir=r;}));
  await render(base({companyName:'MRC'}),{dispatchCommand});
  await open('Dados da empresa');
  expect(container.textContent).not.toContain('Há alterações não salvas');
  await act(async()=>type(input('E-mail RH'),'rh'));
  expect(container.textContent).toContain('Há alterações não salvas');
  await act(async()=>button('Salvar dados da empresa').click());
  expect(input('E-mail RH').getAttribute('aria-invalid')).toBe('true');
  expect(dispatchCommand).not.toHaveBeenCalled();
  await act(async()=>type(input('E-mail RH'),'rh@mrc.test'));
  const salvar=button('Salvar dados da empresa');
  await act(async()=>salvar.click());
  await act(async()=>salvar.click());
  expect(dispatchCommand).toHaveBeenCalledTimes(1);
  await act(async()=>concluir({ok:true}));
  expect(container.textContent).not.toContain('Há alterações não salvas');
});

it('WhatsApp fora do formato fica marcado, recebe o foco e não é enviado; com DDI e DDD é aceito',async()=>{
  const dispatchCommand=vi.fn(async()=>({ok:true}));
  await render(base({companyName:'MRC'}),{dispatchCommand});
  await open('Dados da empresa');
  const campo=()=>[...container.querySelectorAll('input')].find(i=>i.closest('[data-slot="field"],label,div')?.textContent.includes('Compras'));
  const alvo=campo();
  await act(async()=>type(alvo,'81 99999-0000'));
  await act(async()=>button('Salvar dados da empresa').click());
  expect(dispatchCommand).not.toHaveBeenCalled();
  expect(alvo.getAttribute('aria-invalid')).toBe('true');
  expect(document.activeElement).toBe(alvo);
  await act(async()=>type(alvo,'+55 (81) 99999-0000'));
  expect(alvo.getAttribute('aria-invalid')).not.toBe('true');
  await act(async()=>button('Salvar dados da empresa').click());
  expect(dispatchCommand).toHaveBeenCalledTimes(1);
});

it('Descartar alterações volta ao que está salvo, inclusive as alíquotas',async()=>{
  await render(base({companyName:'MRC',hrEmail:'rh@mrc.test',aliquotaPIS:0.65}),{dispatchCommand:vi.fn()});
  await open('Tributação');
  await act(async()=>type(input('PIS (%)'),'9'));
  await open('Dados da empresa');
  await act(async()=>type(input('E-mail RH'),'outro@mrc.test'));
  await act(async()=>button('Descartar alterações').click());
  expect(input('E-mail RH').value).toBe('rh@mrc.test');
  expect(container.textContent).not.toContain('Há alterações não salvas');
  await open('Tributação');
  expect(input('PIS (%)').value).toBe('0,65');
});
