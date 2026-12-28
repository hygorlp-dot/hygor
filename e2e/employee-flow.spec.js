import {test,expect} from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import {data as fixture,profile} from '../scripts/fixtures/workflow-priorities-data.mjs';
import {applyOperationalCommand} from '../src/domains/sync/operational-commands.js';

async function enter(page,{terminated=false,screen,role=profile.role,scheduled=false,failDismissal=false,imported=false,theme='marcell',loseAdmissionReply=false}={}){
 const actor={...profile,role};
 let data=structuredClone(fixture);data.usuarios=[actor];data.employees=[{...data.employees[0],id:'person',name:'Pessoa do ponto QA',role:'Pedreiro',obra:data.obras[0].id,active:!terminated,status:terminated?'desligado':'ativo',startDate:'2026-01-01',endDate:terminated?'2026-10-28':'',terminationReason:terminated?'Pedido de demissão':'',terminationNotes:terminated?'Saída registrada pelo RH.':'',dailyRate:150,version:1}];
 if(scheduled)Object.assign(data.employees[0],{status:'desligamento_agendado',active:true,endDate:'2026-11-03',terminationType:'pedido_demissao',terminationReason:'Pedido de demissão',terminationNotes:'Prazo conferido'});
 if(imported) {
  const {name,id,role:job,version}=data.employees[0];
  data.employees=[{id,name,role:job,version,workArea:'campo',obra:'',lastObra:'',active:false,status:'desligado',startDate:'',endDate:'',terminationReason:'Cadastro copiado da ARCD, sem vínculo na MRC',createdById:'system',createdBy:'Cópia do cadastro da ARCD (17/12/2026)'}];
 }
 let admissionReceipt;
 data.attendance={person:{'2026-10-23':{status:'P',obraId:data.obras[0].id}}};data.advances=[];
 const originalAttendance=JSON.stringify(data.attendance),originalPayments=JSON.stringify(data.payments),commands=[],errors=[];
 page.on('pageerror',e=>errors.push(e.message));await page.clock.setFixedTime(new Date('2026-11-01T12:00:00-03:00'));
 await page.addInitScript(({id,terminated,screen,theme})=>{sessionStorage.setItem(`arcd-section:${id}`,screen||(terminated?'equipe':'ponto_geral'));if(terminated&&!screen)sessionStorage.setItem('arcd_editar_funcionario','person');localStorage.setItem('arcd-theme',theme);},{id:profile.id,terminated,screen,theme});
 await page.route('https://**/*',r=>r.abort());await page.route('**/api/**',r=>r.fulfill({json:{ok:true,items:[],presencas:[],connected:false}}));
 await page.route('**/api/data',route=>{const body=route.request().postDataJSON()||{};if(body.action==='profiles')return route.fulfill({json:{usuarios:[actor],precisaSetup:false}});
 if(body.action==='operational-command'){commands.push(body.command);if(failDismissal)return route.fulfill({status:409,json:{ok:false,reason:'Falha simulada no desligamento.'}});if(admissionReceipt && body.command.idempotencyKey===admissionReceipt.key) return route.fulfill({json:admissionReceipt.response});
 const result=applyOperationalCommand(data,{...body.command,actorId:profile.id,actorName:profile.nome,actorRole:actor.role},"2026-11-01T15:00:00Z");if(result.ok)data=result.data;
 const response={...result,data,updatedAt:'2026-11-01T15:01:00Z'};
 if(loseAdmissionReply&&result.ok&&!admissionReceipt){
  admissionReceipt={key:body.command.idempotencyKey,response};
  return route.abort('failed');
 }
 return route.fulfill({status:result.ok?200:409,json:response});}
 return route.fulfill({json:{ok:true,usuarios:[actor],precisaSetup:false,usuario:actor,data,accessToken:'local',refreshToken:'local',updatedAt:'2026-11-01T15:00:00Z'}});});
 await page.goto('/');await page.locator('#login-email').fill(profile.email);await page.locator('#login-senha').fill('local');await page.getByRole('button',{name:'Acessar central MARCELL'}).click();
 return {commands,errors,employee:()=>data.employees[0],checkHistory:()=>{expect(JSON.stringify(data.attendance)).toBe(originalAttendance);expect(JSON.stringify(data.payments)).toBe(originalPayments);expect(errors).toEqual([]);}};
}

test('nome abre cadastro compacto, cancelamento conserva rascunho e retorno conserva filtros',async({page},info)=>{
 const app=await enter(page);const name=page.getByRole('button',{name:'Pessoa do ponto QA',exact:true});await expect(name).toBeVisible();await expect(name).toHaveCSS('border-top-width','0px');
 await expect(page.locator('.ponto-row-actions')).toHaveCount(0);await expect(page.getByRole('button',{name:'Limpar',exact:true})).toHaveCount(0);await expect(page.getByRole('button',{name:'Ficha',exact:true})).toHaveCount(0);
 const width=await name.locator('xpath=..').evaluate(el=>el.getBoundingClientRect().width);expect(width).toBeLessThanOrEqual(260);
 await page.getByLabel('Buscar funcionário',{exact:true}).fill('Pessoa');await name.scrollIntoViewIfNeeded();await page.screenshot({animations:'disabled',path:info.outputPath('ponto-compacto.png')});
 await name.click();const edit=page.getByRole('dialog').first(),summary=edit.getByRole('region',{name:'Vínculo e desligamento'});await expect(summary).toBeInViewport();await expect(summary).toContainText('Sem desligamento registrado');
 await edit.getByLabel('Telefone',{exact:true}).fill('81988887777');await edit.getByRole('button',{name:'Registrar desligamento',exact:true}).click();
 const dismissal=page.getByRole('dialog').last();await expect(dismissal.getByText('O desligamento usa os dados salvos.',{exact:false})).toBeVisible();await dismissal.getByRole('button',{name:'Cancelar',exact:true}).click();
 await expect(edit.getByLabel('Telefone',{exact:true})).toHaveValue('(81) 98888-7777');await edit.getByRole('button',{name:'Cancelar',exact:true}).click();
 await page.getByRole('button',{name:'Voltar a Gestão do ponto',exact:true}).click();await expect(page.getByLabel('Buscar funcionário',{exact:true})).toHaveValue('Pessoa');expect(app.commands).toHaveLength(0);app.checkHistory();
});

test('cadastro apresenta data e motivo de desligamento no início',async({page},info)=>{
 const app=await enter(page,{terminated:true});const summary=page.getByRole('region',{name:'Vínculo e desligamento'});await expect(summary).toBeInViewport();await expect(summary).toContainText('Desligado');await expect(summary).toContainText('28/10/2026');await expect(summary).toContainText('Pedido de demissão');await expect(summary).toContainText('Saída registrada pelo RH.');await expect(summary.getByRole('button',{name:'Registrar desligamento',exact:true})).toHaveCount(0);await page.screenshot({animations:'disabled',path:info.outputPath('desligamento-visivel.png')});expect(app.commands).toHaveLength(0);app.checkHistory();
});

test('registrar desligamento mantém ponto e pagamentos e só grava na confirmação',async({page})=>{
 const app=await enter(page);await page.getByRole('button',{name:'Pessoa do ponto QA',exact:true}).click();await page.getByRole('button',{name:'Registrar desligamento',exact:true}).click();const dialog=page.getByRole('dialog').last();await dialog.getByLabel('Último dia trabalhado *',{exact:true}).fill('2026-11-03');await dialog.getByLabel('Tipo de desligamento *',{exact:true}).selectOption('pedido_demissao');expect(app.commands).toHaveLength(0);await dialog.getByRole('button',{name:'Confirmar desligamento',exact:true}).click();await expect(page.getByRole('dialog')).toHaveCount(0);expect(app.commands).toHaveLength(1);expect(app.employee()).toMatchObject({active:true,status:'desligamento_agendado',endDate:'2026-11-03',terminationReason:'Pedido de demissão'});app.checkHistory();
});

test('módulo lento após autenticação usa a marca atual sem sobreposição',async({page},info)=>{
 let release;const gate=new Promise(resolve=>release=resolve);await page.route(/\/assets\/LegacyApp-[^/]+\.js$/,async route=>{await gate;await route.continue();});await enter(page,{screen:'equipe'});
 const loading=page.getByRole('main',{name:'Carregamento do MARCELL'});await expect(loading).toBeVisible();const logo=loading.getByRole('img',{name:'MARCELL',exact:true});await expect(logo).toBeVisible();await expect(loading.getByRole('status',{name:'Carregando MARCELL',exact:true})).toBeVisible();
 const bounds=await loading.evaluate(el=>{const a=el.querySelector('img').getBoundingClientRect(),b=el.querySelector('p').getBoundingClientRect();return {bottom:a.bottom,textTop:b.top,width:document.documentElement.scrollWidth,viewport:innerWidth};});expect(bounds.bottom).toBeLessThan(bounds.textTop);expect(bounds.width).toBeLessThanOrEqual(bounds.viewport);await page.screenshot({animations:'disabled',path:info.outputPath('entrada.png')});release();await expect(page.getByRole('heading',{name:'Equipes',exact:true})).toBeVisible();await expect(loading).toHaveCount(0);
});

test('Equipes oferece Desligar no menu ⋯ da linha, sem abrir detalhes, e cancelar não grava',async({page},info)=>{
 const app=await enter(page,{screen:'equipe'});const row=page.locator('.employee-directory__row').first();const more=row.getByLabel('Mais ações de Pessoa do ponto QA',{exact:true});const action=row.getByRole('button',{name:'Desligar',exact:true});await more.scrollIntoViewIfNeeded();await expect(more).toBeInViewport();await expect(action).toBeHidden();await expect(row.locator('.team-row__detail')).toHaveCount(0);await expect(row.getByRole('button',{name:'Ficha',exact:true})).toHaveCount(0);const details=row.getByRole('button',{name:'Consultar Pessoa do ponto QA',exact:true});await details.click();await expect(details).toHaveAttribute('aria-expanded','true');await expect(page.getByRole('dialog')).toBeVisible();await page.getByRole('button',{name:'Voltar à equipe',exact:true}).click();await expect(details).toHaveAttribute('aria-expanded','false');await expect(details).toBeFocused();await page.screenshot({path:info.outputPath('desligar-na-lista.png'),animations:'disabled'});
 await more.click();await action.click();await expect(page.getByRole('dialog')).toHaveCount(1);const dialog=page.getByRole('dialog');await expect(dialog.getByRole('heading',{name:'Registrar desligamento',exact:true})).toBeVisible();await expect(dialog.getByLabel('Último dia trabalhado *',{exact:true})).toBeVisible();await expect(dialog.getByLabel('Tipo de desligamento *',{exact:true})).toBeVisible();await dialog.getByRole('button',{name:'Cancelar',exact:true}).click();expect(app.commands).toHaveLength(0);app.checkHistory();
 await row.getByRole('button',{name:'Abrir ficha de Pessoa do ponto QA',exact:true}).click();await expect(page.getByRole('region',{name:'Vínculo e desligamento'})).toBeInViewport();
});
test('Desligar diretamente da lista agenda a saída após a confirmação',async({page})=>{
 const app=await enter(page,{screen:'equipe'});await page.getByLabel(/^Mais ações de /).first().click();await page.getByRole('button',{name:'Desligar',exact:true}).click();const dialog=page.getByRole('dialog');await dialog.getByLabel('Último dia trabalhado *',{exact:true}).fill('2026-11-03');await dialog.getByLabel('Tipo de desligamento *',{exact:true}).selectOption('pedido_demissao');expect(app.commands).toHaveLength(0);await dialog.getByRole('button',{name:'Confirmar desligamento',exact:true}).click();await expect(page.getByRole('dialog')).toHaveCount(0);expect(app.employee()).toMatchObject({active:true,status:'desligamento_agendado',endDate:'2026-11-03'});await expect(page.getByRole('button',{name:'Rever saída',exact:true})).toBeVisible();expect(app.commands).toHaveLength(1);app.checkHistory();
});
test('Rever saída preenche o agendamento e falha preserva a confirmação',async({page})=>{
 const app=await enter(page,{screen:'equipe',scheduled:true,failDismissal:true});if(page.viewportSize().width<768)await page.getByRole('button',{name:'Filtros',exact:true}).click();await page.getByLabel('Situação da equipe',{exact:true}).selectOption('desligamento_agendado');await page.getByRole('button',{name:'Rever saída',exact:true}).click();const dialog=page.getByRole('dialog');await expect(dialog.getByLabel('Último dia trabalhado *',{exact:true})).toHaveValue('2026-11-03');await expect(dialog.getByLabel('Tipo de desligamento *',{exact:true})).toHaveValue('pedido_demissao');await dialog.getByRole('button',{name:'Confirmar desligamento',exact:true}).click();await expect(page.getByText('Falha simulada no desligamento.',{exact:true})).toBeVisible();await expect(dialog.getByLabel('Último dia trabalhado *',{exact:true})).toHaveValue('2026-11-03');expect(app.commands).toHaveLength(1);app.checkHistory();
});
test('Ponto por obra abre a ficha pelo nome e preserva a data no retorno',async({page})=>{
 const app=await enter(page,{screen:'ponto'});await page.getByLabel('Data',{exact:true}).fill('2026-10-23');await page.getByRole('button',{name:'Pessoa do ponto QA',exact:true}).click();await expect(page.getByRole('region',{name:'Vínculo e desligamento'})).toBeVisible();await page.getByRole('dialog').getByRole('button',{name:'Cancelar',exact:true}).click();await page.getByRole('button',{name:'Voltar a Ponto por obra',exact:true}).click();await expect(page.getByLabel('Data',{exact:true})).toHaveValue('2026-10-23');expect(app.commands).toHaveLength(0);app.checkHistory();
});
test('perfil de engenharia não recebe ação de desligamento',async({page})=>{
 const app=await enter(page,{screen:'equipe',role:'engenheiro'});await expect(page.locator('.employee-directory__row')).toHaveCount(1);await expect(page.getByRole('button',{name:'Desligar',exact:true})).toHaveCount(0);await expect(page.getByRole('button',{name:'Rever saída',exact:true})).toHaveCount(0);expect(app.commands).toHaveLength(0);app.checkHistory();
});

test('perfil RH encontra Desligar no menu ⋯ da lista',async({page})=>{
 const app=await enter(page,{screen:'equipe',role:'rh'});await page.getByLabel(/^Mais ações de /).first().click();await page.getByRole('button',{name:'Desligar',exact:true}).click();await expect(page.getByRole('dialog').getByRole('heading',{name:'Registrar desligamento',exact:true})).toBeVisible();await page.getByRole('dialog').getByRole('button',{name:'Cancelar',exact:true}).click();expect(app.commands).toHaveLength(0);app.checkHistory();
});


for (const theme of ['marcell','noite']) {
 test(`admissão inicial na MRC preserva o cadastro importado (${theme})`,async({page},info)=>{
  const loseAdmissionReply=theme==='noite';
  const app=await enter(page,{screen:'equipe',role:'rh',imported:true,theme,loseAdmissionReply});
  if(page.viewportSize().width<768) await page.getByRole('button',{name:'Filtros',exact:true}).click();
  await page.getByLabel('Situação da equipe',{exact:true}).selectOption('desligado');
  const row=page.locator('.employee-directory__row').filter({hasText:'Pessoa do ponto QA'});
  const consult=row.getByRole('button',{name:'Consultar Pessoa do ponto QA',exact:true});
  await consult.click();
  const admission=page.getByRole('dialog').getByRole('button',{name:'Registrar admissão',exact:true});
  await expect(admission).toBeVisible();
  await admission.focus();
  await page.keyboard.press('Enter');
  const confirm=page.getByRole('button',{name:'Confirmar admissão',exact:true});
  const form=page.getByRole('dialog').filter({has:confirm});
  await expect(form).toBeVisible();
  await form.getByRole('button',{name:'Cancelar',exact:true}).click();
  expect(app.commands).toHaveLength(0);
  const back=page.getByRole('button',{name:'Voltar à equipe',exact:true});
  if(await back.isVisible()) await back.click();
  await row.getByRole('button',{name:'Registrar admissão',exact:true}).click();
  await expect(form).toBeVisible();
  await confirm.click();
  await expect(form.getByText('Informe a admissão.',{exact:false})).toBeVisible();
  expect(app.commands).toHaveLength(0);
  const workId=fixture.obras[0].id;
  await form.getByLabel('Admissão *',{exact:true}).fill('2026-10-21');
  await form.getByLabel('Obra',{exact:true}).selectOption(workId);
  await form.getByLabel('Diária *',{exact:true}).fill('150');
  await confirm.scrollIntoViewIfNeeded();
  if(page.viewportSize().width===390) {
   const bounds=await confirm.boundingBox();
   expect(bounds.height).toBeGreaterThanOrEqual(44);
   expect(bounds.width).toBeGreaterThanOrEqual(44);
  }
  await page.screenshot({path:info.outputPath('admissao-preenchida.png'),animations:'disabled'});
  const {violations}=await new AxeBuilder({page}).include('.employee-edit-modal').withTags(['wcag2a','wcag2aa','wcag21a','wcag21aa']).analyze();
  expect(violations.map(({id,nodes})=>({id,targets:nodes.map(node=>node.target)}))).toEqual([]);
  await confirm.click();
  if(loseAdmissionReply) {
   const retry=page.getByRole('button',{name:'Tentar novamente',exact:true});
   await expect(retry).toBeVisible();
   await retry.click();
  }
  await expect(form).toHaveCount(0);
  await expect(row.getByText('Ativo',{exact:true})).toBeVisible();
  expect(app.commands).toHaveLength(loseAdmissionReply?2:1);
  if(loseAdmissionReply) expect(app.commands[1]).toEqual(app.commands[0]);
  expect(app.employee()).toMatchObject({id:'person',active:true,status:'ativo',startDate:'2026-10-21',endDate:'',obra:workId,dailyRate:150,version:2});
  if(await back.isVisible()) await back.click();
  await consult.click();
  await expect(page.getByRole('dialog').getByText('21/10/2026',{exact:true})).toBeVisible();
  app.checkHistory();
 });
}
