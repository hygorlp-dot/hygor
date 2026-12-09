import {test,expect} from '@playwright/test';
import {data as fixture,profile} from '../scripts/fixtures/workflow-priorities-data.mjs';
import {projectDataForUser} from '../server/data-projection.js';

const movement=(id,valor,data='2026-11-17',contaBancariaId='a')=>({id,descricao:id,valor,data,contaBancariaId,status:'conciliado'});

test('mostra no quadro o saldo reconstruído de novembro com três OFXs',async({page})=>{
  const user={...profile,role:'financeiro'};
  const account={id:'a',nome:'Conta de teste',banco:'Banco QA',conta:'TEST',ativa:true};
  const data={...structuredClone(fixture),usuarios:[user],contasBancarias:[account],extratos:[],transacoes:[],fechamentosBancarios:[]};
  const addStatement=(id,start,end,balanceDate,balance,rows)=>{
    const body=rows.map(([key,day,value])=>`<STMTTRN><DTPOSTED>${day.replaceAll('-','')}<TRNAMT>${value}<FITID>${key}</STMTTRN>`).join('');
    const original=Buffer.from(`<OFX><STMTRS><CURDEF>BRL<BANKACCTFROM><BANKID>777<ACCTID>TEST</BANKACCTFROM><BANKTRANLIST><DTSTART>${start}<DTEND>${end}${body}</BANKTRANLIST><LEDGERBAL><BALAMT>${balance}<DTASOF>${balanceDate}</LEDGERBAL></STMTRS></OFX>`);
    data.extratos.push({id,arquivo:`${id}.ofx`,conta:account.conta,banco:account.banco,contaBancariaId:account.id,status:'ativo',
      originalFile:{size:original.length,dataUrl:`data:application/octet-stream;base64,${original.toString('base64')}`}});
    data.transacoes.push(...rows.map(([key,day,value,status])=>({...movement(key,value,day),extratoId:id,fitid:key,chave:`fit:${key}`,status})));
  };
  addStatement('ofx-inicial','20261101','20261119','20261119',490.19,[['a1','2026-11-17',4999.19,'conciliado'],['a2','2026-11-19',-4509,'conciliado']]);
  addStatement('ofx-meio','20261123','20261123','20261124',1476.88,[['b1','2026-11-23',1100,'pendente'],['b2','2026-11-23',-113.31,'conciliado']]);
  addStatement('ofx-final','20261127','20261201','20261201',3644.88,[['c1','2026-11-30',4268,'pendente'],['c2','2026-11-30',-2300,'conciliado'],['c3','2026-12-01',200,'pendente']]);
  const writes=[];
  await page.clock.setFixedTime(new Date('2026-11-30T12:00:00-03:00'));
  await page.addInitScript(id=>sessionStorage.setItem(`arcd-section:${id}`,'dre_emp'),user.id);
  await page.route('https://**/*',route=>route.abort());
  await page.route('**/api/**',route=>route.fulfill({json:{ok:true,items:[],bases:[],obras:{}}}));
  await page.route('**/api/data',route=>{
    const {action}=route.request().postDataJSON()||{};
    if(action==='financial-inter-bank-balance')return route.fulfill({json:{position:null}});
    if(action==='financial-company-dre-report')return route.fulfill({json:{ok:true,source:'canonical_ledger',current:{faturamentoTotal:0,receitaLiquida:0,ebitda:-6922.31,lucroLiquido:-6922.31}}});
    if(!['auth-login','auth-refresh','profiles','load','obras-custo-acumulado'].includes(action)){
      writes.push(action);
      return route.fulfill({status:403,json:{error:'Gravação bloqueada no teste local.'}});
    }
    return route.fulfill({json:{ok:true,usuario:user,usuarios:[user],data:projectDataForUser(data,user),precisaSetup:false,accessToken:'local-test',refreshToken:'local-test',updatedAt:'2026-11-30T15:00:00Z'}});
  });
  await page.goto('/');
  await page.locator('#login-email').fill(user.email);
  await page.locator('#login-senha').fill('somente-local');
  await page.getByRole('button',{name:'Acessar central MARCELL',exact:true}).click();
  const bank=page.getByRole('region',{name:'Saldo em conta'});
  await expect(bank).toContainText('01/11/2026 a 30/11/2026');
  await expect(bank.locator('dd')).toHaveText([/0,00/,/10\.367,19/,/0,00/,/6\.922,31/,/3\.444,88/]);
  await expect(bank).toContainText('2 movimentos pendentes de conciliação');
  expect(writes).toEqual([]);
});

for(const width of [390,1440])for(const theme of ['marcell','noite'])test.describe(`${width} px · ${theme}`,()=>{
  test.use({viewport:{width,height:width===390?844:1000},hasTouch:width===390,isMobile:width===390});
  test('confere saldo, troca de recorte e abre a conciliação sem gravar',async({page},info)=>{
    const user={...profile,role:theme==='noite'?'financeiro':'admin'};
    const ofx=Buffer.from('<OFX><STMTRS><CURDEF>BRL<BANKACCTFROM><BANKID>777<ACCTID>TERCEIRA</BANKACCTFROM><BANKTRANLIST><DTSTART>20261101<DTEND>20261118<STMTTRN><DTPOSTED>20261117<TRNAMT>100.00<FITID>verified<MEMO>Crédito</STMTTRN></BANKTRANLIST><LEDGERBAL><BALAMT>350.00<DTASOF>20261118</LEDGERBAL></STMTRS></OFX>');
    const data={...structuredClone(fixture),usuarios:[user],contasBancarias:[{id:'a',nome:'Conta corrente'},{id:'b',nome:'Conta reserva',ativa:false},{id:'c',nome:'Conta com OFX',banco:'Banco QA',conta:'TERCEIRA',ativa:true}],
      transacoes:[movement('Aporte exemplo',4999.19),movement('PIX de cliente',300),movement('Pagamento exemplo',-200),movement('Movimento fora do mês',900,'2026-10-31'),movement('Entrada em outra conta',50,'2026-11-17','b')],
      caixaObra:[{id:'aporte',tipo:'aporte',transacaoId:'Aporte exemplo',naturezaEntrada:'aporte_socio',valor:4999.19,efeitoDRE:'sem_efeito'}],
      fechamentosBancarios:[{id:'close',status:'fechado',contaBancariaId:'a',dataInicio:'2026-11-01',dataFim:'2026-11-19',saldoInicialCentavos:100000,
        creditosCentavos:529919,debitosCentavos:20000,saldoCalculadoCentavos:609919,saldoBancoCentavos:609919}]};
    data.extratos=[{id:'verified-ofx',arquivo:'teste.ofx',conta:'TERCEIRA',banco:'Banco QA',contaBancariaId:'c',status:'ativo',
      originalFile:{size:ofx.length,dataUrl:`data:application/octet-stream;base64,${ofx.toString('base64')}`}}];
    data.transacoes.push({...movement('Movimento confirmado',100,'2026-11-17','c'),fitid:'verified',chave:'fit:verified',extratoId:'verified-ofx'},
      movement('Movimento fora do extrato',45,'2026-11-19','c'));
    const reads=['auth-login','auth-refresh','profiles','load','obras-custo-acumulado'];
    const writes=[],errors=[];
    let serveInter=false;
    page.on('pageerror',error=>errors.push(error.message));
    await page.clock.setFixedTime(new Date('2026-11-19T12:00:00-03:00'));
    await page.addInitScript(({id,theme})=>{
      sessionStorage.setItem(`arcd-section:${id}`,'dre_emp');
      localStorage.setItem('arcd-theme',theme);
    },{id:user.id,theme});
    await page.route('https://**/*',route=>route.abort());
    await page.route('**/api/**',route=>route.fulfill({json:{ok:true,items:[],presencas:[],bases:[],obras:{}}}));
    await page.route('**/api/data',route=>{
      const request=route.request().postDataJSON()||{};
      if(request.action==='financial-inter-bank-balance')return route.fulfill({json:{position:serveInter&&request.accountId==='c'?{
        source:'inter',balanceKind:'available',accountId:'c',start:'2026-11-01',end:'2026-11-19',opening:24000,ending:38500,
      }:null}});
      if(request.action==='financial-company-dre-report')return route.fulfill({json:{ok:true,source:'canonical_ledger',current:{faturamentoTotal:3100,receitaLiquida:3000,ebitda:800,lucroLiquido:700}}});
      if(!reads.includes(request.action)){writes.push(request.action);return route.fulfill({status:403,json:{error:'Gravação bloqueada no teste local.'}});}
      return route.fulfill({json:{ok:true,usuario:user,usuarios:[user],data:projectDataForUser(data,user),precisaSetup:false,accessToken:'local-test',refreshToken:'local-test',updatedAt:'2026-11-19T15:00:00Z'}});
    });
    await page.goto('/');
    await page.locator('#login-email').fill(user.email);
    await page.locator('#login-senha').fill('somente-local');
    await page.getByRole('button',{name:'Acessar central MARCELL',exact:true}).click();

    const bank=page.getByRole('region',{name:'Saldo em conta'});
    const account=bank.getByRole('combobox',{name:'Conta bancária'});
    const month=page.getByRole('combobox',{name:'Mês',exact:true});
    const figures=bank.locator('dd');
    const kpis=page.locator('.dre-company-kpis');
    await expect(bank).toContainText('01/11/2026 a 19/11/2026');
    await expect(figures).toHaveText([/1\.000,00/,/5\.299,19/,/4\.999,19/,/200,00/,/6\.099,19/]);
    await expect(bank).toContainText('Saldo final conferido');
    await expect(kpis).toContainText('700,00');
    await bank.evaluate(section=>section.scrollIntoView({block:'center',behavior:'instant'}));
    await bank.screenshot({path:info.outputPath('saldo-em-conta.png'),animations:'disabled'});
    await account.selectOption('b');
    await expect(figures).toHaveText(['Indisponível',/50,00/,/0,00/,/0,00/,'Indisponível']);
    await expect(kpis).toContainText('700,00');
    await account.selectOption('c');
    await expect(figures).toHaveText([/250,00/,/100,00/,/0,00/,/0,00/,/350,00/]);
    await expect(bank).toContainText('01/11/2026 a 18/11/2026');
    await expect(bank).toContainText('1 movimento ficou fora deste saldo');
    await bank.screenshot({path:info.outputPath('saldo-confirmado-com-movimento-fora-do-extrato.png'),animations:'disabled'});
    serveInter=true;
    await account.selectOption('b');
    await account.selectOption('c');
    await expect(figures).toHaveText([/240,00/,/145,00/,/0,00/,/0,00/,/385,00/]);
    await expect(bank).toContainText('Saldos disponíveis confirmados pelo Banco Inter');
    await bank.screenshot({path:info.outputPath('saldo-confirmado-inter.png'),animations:'disabled'});
    await account.selectOption('a');
    await month.selectOption('9');
    await expect(bank).toContainText('01/10/2026 a 31/10/2026');
    await expect(figures).toHaveText(['Indisponível',/900,00/,/0,00/,/0,00/,'Indisponível']);
    await month.selectOption('11');
    await expect(bank).toContainText('Ainda não há movimentação bancária para este mês.');
    await expect(figures).toHaveCount(0);
    await month.selectOption('10');
    expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);

    await bank.getByRole('button',{name:'Abrir Conciliação'}).click();
    await expect(page.getByRole('heading',{name:'Conciliação Bancária'})).toBeVisible();
    await expect(page.getByRole('combobox',{name:'Conta da fila'})).toHaveValue('a');
    await expect(page.getByText('Origem: Conta corrente · 01/11/2026 a 19/11/2026 · Automação pausada')).toBeVisible();
    await expect(page.getByText('Aporte exemplo',{exact:true})).toBeVisible();
    await expect(page.getByText('Movimento fora do mês',{exact:true})).toHaveCount(0);
    await expect(page.getByText('Entrada em outra conta',{exact:true})).toHaveCount(0);
    await page.getByRole('navigation',{name:'Retornar ao contexto anterior'}).getByRole('button').click();
    await expect(account).toHaveValue('a');
    await expect(month).toHaveValue('10');
    expect(writes).toEqual([]);
    expect(errors).toEqual([]);
  });
});
