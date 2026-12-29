import {act} from 'react';
import {createRoot} from 'react-dom/client';
import {it,expect,afterEach} from 'vitest';
import {ClientDashboard} from '../pages/ClientDashboard.jsx';
import {ClientFinancialPage} from '../pages/ClientFinancialPage.jsx';
import {ClientCostsPage} from '../pages/ClientCostsPage.jsx';
import {ClientBudgetPage} from '../pages/ClientBudgetPage.jsx';
import {ClientProgressPage} from '../pages/ClientProgressPage.jsx';
import {ClientPortalLogin} from '../auth/ClientPortalLogin.jsx';
import {ClientPortalRouter} from '../app/ClientPortalRouter.jsx';
import {HelpProvider} from '../../features/help/HelpContext.jsx';

const mounted=[];
function render(ui){const host=document.createElement('div');document.body.append(host);const root=createRoot(host);act(()=>root.render(ui));mounted.push([root,host]);return host;}
afterEach(()=>{for(const [root,host]of mounted.splice(0)){act(()=>root.unmount());host.remove();}window.history.replaceState({},'','/');});
const flat=host=>host.textContent.replace(/\s/g,' ');
const CONTATO='Financeiro · financeiro@marcelleng.com.br · (81) 98975-1300';
const position={frequency:'quinzenal',asOf:'2026-12-26',contractCurrent:110000,accumulatedPercentage:50,accumulatedAmount:55000,measurementKind:'percentual',openInstallments:[{id:'m2',description:'Medição da quinzena',dueDate:'2026-11-20',amount:10000,paid:3400,balance:6600,periodPercentage:10,accumulatedPercentage:50}]};
const everything={viewFinancial:true,viewCosts:true,viewProjectCash:true,downloadDocuments:true,viewMedia:true};
const home=(project={},permissions=everything)=>render(<ClientDashboard permissions={permissions} data={{project:{id:'obra',progress:78,estimatedCompletion:'2026-12-23',lastUpdate:'2026-12-26T10:00:00.000Z',...project},contractPositions:[position],weeklyUpdates:[{id:'w',summary:'Relato da semana'}],
  costSummaries:[{available:true,asOf:'2026-12-26',recognized:5890,paid:2400,laborToDate:1500,laborBenefitsToDate:90}],financialSummary:[{paid:48400}],projectCashSummary:[{balance:14600}]}}/>);

it('no Início, o que o cliente deve vem logo depois do avanço da obra e antes do relato e dos custos',()=>{
  const text=flat(home());
  const order=['Avanço físico','Você tem um pagamento vencido','Prestação de contas em PDF','Última atualização da equipe','Custo da obra'].map(item=>text.indexOf(item));
  expect(order.every(index=>index>-1)).toBe(true);
  expect([...order].sort((a,b)=>a-b)).toEqual(order);
});

it('no Início, cada número principal tem um nome só e uma frase curta',()=>{
  const text=flat(home());
  expect(text).toContain('Custo da obraR$ 5.890,00O que a obra já consumiu até 26 de dez. de 2026, pago ou não. Inclui mão de obra: R$ 1.500,00 e benefícios: R$ 90,00.');
  expect(text).toContain('Você pagou à construtoraR$ 48.400,00Parcelas do contrato já pagas.');
  expect(text).toContain('Saldo do caixa da obraR$ 14.600,00Entradas menos saídas do caixa da obra.');
  for(const antigo of ['Custo registrado','Custo reconhecido'])expect(text).not.toContain(antigo);
  // Sem a permissão, o número não aparece.
  const restrito=flat(home({}, {viewCosts:true}));
  expect(restrito).toContain('Custo da obra');expect(restrito).not.toContain('Você pagou à construtora');expect(restrito).not.toContain('Saldo do caixa da obra');
});

it('Gastos e Previsto e realizado usam o mesmo nome do Início para o custo',()=>{
  const costs=flat(render(<ClientCostsPage data={{costSummaries:[{available:true,asOf:'2026-12-26',recognized:5000,paid:2000,laborToDate:1000,laborBenefitsToDate:0,categories:[{category:'material',recognized:5000,paid:2000}]}]}}/>));
  expect(costs).toContain('Custo da obraR$ 5.000,00');expect(costs).not.toContain('reconhecido');
});

it('a medição mostra o percentual dela e o acumulado com o mesmo rótulo no Início e no Financeiro',()=>{
  const rotulo='Esta medição: 10% do contrato · Acumulado até ela: 50%';
  expect(flat(home())).toContain(rotulo);
  const financial=render(<ClientFinancialPage data={{contractPositions:[position],measurements:[
    {id:'m2',period:'2026-11',status:'Recebida parcialmente',number:'Medição da quinzena',amount:10000,dueDate:'2026-11-20',percentage:50},
    {id:'m1',period:'2026-11',status:'Recebida',number:'Medição anterior',amount:45000,dueDate:'2026-11-06',percentage:40},
  ],payments:[{id:'p',description:'PIX da medição',amount:3400,dueDate:'2026-11-18',status:'Recebido'}]}}/>);
  const records=[...financial.querySelectorAll('.arcd-client-record')].map(item=>item.textContent);
  expect(records[0]).toContain(`Vencimento: 20 de nov. de 2026 · ${rotulo}`);expect(records[0]).toContain('Paga em parte');
  // Medição já paga não está nas cobranças em aberto: o portal só recebe o acumulado dela.
  expect(records[1]).toContain('Vencimento: 6 de nov. de 2026 · Acumulado até ela: 40%');expect(records[1]).not.toContain('Esta medição');expect(records[1]).toContain('· Paga');
  expect(financial.textContent).not.toContain('Percentual contratual informado');
  expect(records[2]).toContain('Data do pagamento: 18 de nov. de 2026');
  for(const antigo of ['Recebimentos publicados','Data do recebimento','Recebida'])expect(financial.textContent).not.toContain(antigo);
});

it('o atalho da prestação de contas aparece no Início só para quem pode baixar e ver custos',()=>{
  const button=host=>[...host.querySelectorAll('button')].filter(item=>item.textContent==='Baixar prestação de contas');
  const full=home();
  expect(button(full)).toHaveLength(1);
  // No Início fica só a ação principal; compartilhar e e-mail ficam no Financeiro.
  expect(full.textContent).not.toContain('Compartilhar PDF');
  expect(button(home({}, {viewFinancial:true,viewCosts:true}))).toHaveLength(0);
  expect(button(home({}, {viewFinancial:true,downloadDocuments:true}))).toHaveLength(0);
});

it('previsão de término anterior à data dos dados avisa o prazo vencido com palavra',()=>{
  expect(home().textContent).toContain('Prazo previsto vencido há 3 dias');
  expect(home({estimatedCompletion:'2026-12-25'}).textContent).toContain('Prazo previsto vencido há 1 dia');
  // No dia ou antes da previsão, obra concluída ou previsão sem data válida: sem aviso.
  for(const project of [{estimatedCompletion:'2026-12-26'},{estimatedCompletion:'2027-01-10'},{progress:100},{estimatedCompletion:''},{lastUpdate:''}])expect(home(project).textContent).not.toContain('Prazo previsto vencido');
});

it('Previsto e realizado diz acima ou abaixo do previsto junto do valor',()=>{
  const host=render(<ClientBudgetPage data={{stageBudgets:[{available:true,hasBudget:true,asOf:'2026-12-26',rows:[
    {id:'a',name:'Fundação',budget:3300,recognized:4890,paid:1000},{id:'b',name:'Estrutura',budget:5000,recognized:3000,paid:0},
    {id:'c',name:'Cobertura',budget:2000,recognized:2000,paid:0},{id:'unassigned',name:'',budget:0,recognized:700,paid:0}]}]}}/>);
  const rows=[...host.querySelectorAll('tbody tr')].map(row=>row.textContent.replace(/\s/g,' '));
  expect(rows[0]).toContain('Acima do previsto · R$ 1.590,00');expect(rows[0]).not.toContain('-R$');
  expect(rows[1]).toContain('Abaixo do previsto · R$ 2.000,00');
  expect(rows[2]).not.toContain('do previsto');expect(rows[2]).toContain('R$ 0,00');
  expect(rows[3]).toContain('A classificar');expect(rows[3]).not.toContain('do previsto');
  expect(host.textContent).toContain('Diferença para o previsto');expect(host.textContent).not.toContain('Previsto menos realizado');
});

it('Avanço físico mostra os três relatos mais recentes e leva ao Diário quem pode abri-lo',()=>{
  const weeklyUpdates=Array.from({length:13},(_,index)=>({id:`u${index}`,period:`2026-11-${String(28-index).padStart(2,'0')}`,summary:`Relato ${index+1}`}));
  let opened=0;
  const host=render(<ClientProgressPage data={{weeklyUpdates}} onOpenDiary={()=>{opened++;}}/>);
  expect([...host.querySelectorAll('.arcd-client-record h3')].map(item=>item.textContent)).toEqual(['Relato 1','Relato 2','Relato 3']);
  act(()=>[...host.querySelectorAll('button')].find(item=>item.textContent==='Ver diário da obra').click());
  expect(opened).toBe(1);
  // Sem acesso ao Diário não há atalho, então nenhum relato é escondido.
  const semDiario=render(<ClientProgressPage data={{weeklyUpdates}}/>);
  expect(semDiario.querySelectorAll('.arcd-client-record')).toHaveLength(13);expect(semDiario.textContent).not.toContain('Ver diário da obra');
});

it('Administração e equipe some do menu enquanto não liberada, e o endereço direto continua explicando',()=>{
  const open=(path,data)=>{window.history.replaceState({},'',`/cliente/obra/a/${path}`);return render(<HelpProvider><ClientPortalRouter portalData={{project:{id:'a',name:'Obra A'},...data}} permissions={{viewAdministrationTeam:true,viewCosts:true}} selectedProject="a"/></HelpProvider>);};
  // As páginas são abas (botões) em qualquer largura: não há caixa de seleção no celular.
  const menu=host=>{expect(host.querySelector('.workspace-navigation select')).toBeNull();return [...host.querySelectorAll('nav[aria-label="Páginas do portal"] button')].map(item=>item.textContent);};
  expect(menu(open('gastos',{administrationTeam:[]}))).not.toContain('Administração e equipe');
  expect(menu(open('gastos',{administrationTeam:[{id:'administracao-a-2026-11',month:'2026-11',available:false}]}))).toContain('Administração e equipe');
  const direto=open('administracao-equipe',{administrationTeam:[]});
  expect(direto.textContent).toContain('Administração e equipe ainda não liberados');expect(menu(direto)).toContain('Administração e equipe');
  // A faixa de abas tem um nome que o cliente entende, e a página aberta fica marcada.
  expect(direto.querySelector('nav[aria-label="Páginas do portal"] [aria-current="page"]').textContent).toBe('Administração e equipe');expect(direto.textContent).not.toContain('Abas do portal do cliente');
});

it('o login mostra com quem falar, o mesmo contato das cobranças',()=>{
  const login=render(<HelpProvider><ClientPortalLogin onAuthenticated={()=>{}}/></HelpProvider>);
  expect(login.textContent).toContain(`fale com a MARCELL: ${CONTATO}.`);
  expect(home().textContent).toContain(CONTATO);
});
