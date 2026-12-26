import {test,expect} from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import {data as fixture,profile as adminProfile} from '../scripts/fixtures/workflow-priorities-data.mjs';
import {selectWorkspaceArea} from './helpers/workspace-navigation.js';
async function enter(page,tab,profile=adminProfile){
 const data=structuredClone(fixture),writes=[],errors=[];data.condominios=[];data.orcamentos=[];
 data.usuarios=[profile];
 const a=data.obras[0].id,b=data.obras[1].id;data.obras[0].name='Obra Alfa P2';data.obras[1].name='Obra Beta P2';
 const request=data.solicitacoesCompra[0];data.solicitacoesCompra=[{...request,id:'req-a',numero:'SC-A',obraId:a,status:'enviada',necessidade:'2026-10-30',itens:[{...request.itens[0],descricaoRef:'Cimento Alfa'}]},{...request,id:'req-b',numero:'SC-B',obraId:b,status:'enviada',necessidade:'2026-11-04',itens:[{...request.itens[0],descricaoRef:'Cimento Beta'}]}];data.cotacoes=[];data.pedidos=[{...data.pedidos[0],id:'order-a',numero:'PC-A',obraId:a,status:'enviado'}];
 const dates=['2026-10-31','2026-11-01','2026-11-02','2026-11-08','2026-11-09',''];
 data.notasFiscais=dates.map((vencimento,i)=>({id:`nf-p2-${i}`,obraId:a,numero:`NF-P2-${i}`,status:'aprovada',emissao:'2026-10-01',valorBruto:100,vencimento,pagamentos:i===0?[{id:'partial',data:'2026-10-20',valor:30}]:[]}));
 data.medicoes=dates.map((dataVencimento,i)=>({id:`med-p2-${i}`,obraId:a,descricao:`Cliente P2 ${i}`,dataEmissao:'2026-10-01',dataVencimento,valorPrevisto:200,recebimentos:[]}));
 for(const key of ['outrasDesp','despesasEmpresa','medicoesTerc','titulosFolha','payments','rescisoes','caixaObra'])data[key]=[];
 await page.clock.setFixedTime(new Date('2026-11-01T15:00:00Z'));await page.addInitScript(({id,tab})=>sessionStorage.setItem(`arcd-section:${id}`,tab),{id:profile.id,tab});
 page.on('pageerror',e=>errors.push(e.message));await page.route('https://**/*',r=>r.abort());await page.route('**/api/**',r=>r.fulfill({json:{ok:true,items:[],presencas:[],connected:false}}));await page.route('**/api/data',r=>{const body=r.request().postDataJSON()||{};if(body.action==='operational-command')writes.push(body.command);return r.fulfill({json:{ok:true,usuarios:[profile],usuario:profile,data,precisaSetup:false,accessToken:'local',refreshToken:'local',updatedAt:'2026-11-01T15:00:00Z'}});});
 await page.goto('/');await page.locator('#login-email').fill(profile.email);await page.locator('#login-senha').fill('local');await page.getByRole('button',{name:'Acessar central MARCELL',exact:true}).click();
 return {a,b,check:()=>{expect(writes).toEqual([]);expect(errors).toEqual([]);}};
}
const ids=locator=>locator.evaluateAll(nodes=>nodes.map(n=>n.dataset.record).sort());
test('período de vencimento acompanha Movimentação e Obra na consulta de Suprimentos',async({page})=>{
 const app=await enter(page,'fin',{...adminProfile,role:'compras',accessTabs:['fin']});
 const queue=page.locator('.finance-today');
 const period=queue.getByLabel('Período de vencimento',{exact:true});
 const rows=queue.locator('tbody tr[data-record]');
 const direction=queue.getByLabel('Movimentação',{exact:true});
 await expect(direction).toBeVisible();
 await direction.selectOption('A receber');
 await period.selectOption('day');
 await expect(rows).toHaveCount(1);
 await expect(rows).toContainText('200,00');
 const topo=page.getByRole('combobox',{name:'Obra em foco',exact:true});
 await topo.selectOption(app.b);
 await expect(page.locator('#fin-escopo')).toContainText('segue a Obra em foco');
 await expect(rows).toHaveCount(0);
 await expect(queue.getByText('Nenhum título para os filtros selecionados.')).toBeVisible();
 await topo.selectOption(app.a);
 await direction.selectOption('A pagar');
 await expect(period).toHaveValue('day');
 await expect(rows).toHaveCount(1);
 await expect(rows).toContainText('100,00');
 app.check();
});
test('período de vencimento filtra as duas carteiras pelo saldo em aberto',async({page},info)=>{
 const app=await enter(page,'fin');
 const queue=page.locator('.finance-today');
 await queue.getByRole('button',{name:/^Filtros/}).click();
 const period=queue.getByRole('combobox',{name:'Período de vencimento'});
 const rows=queue.locator('tbody tr[data-record]');
 const total=queue.locator('.finance-today__total');
 const cases=[
  ['day',1,100,200],['week',2,170,400],['month',4,400,800],
  ['quarter',5,470,1000],['semester',5,470,1000],['year',5,470,1000],['all',6,570,1200],
 ];
 for(const direction of ['A pagar','A receber']){
  await selectWorkspaceArea(page,'Planejamento de pagamentos e recebimentos',direction);
  for(const [value,count,pay,receive] of cases){
   await period.selectOption(value);
   await expect(rows).toHaveCount(count);
   await expect(total).toHaveText((direction==='A pagar'?pay:receive).toLocaleString('pt-BR',{style:'currency',currency:'BRL'}));
  }
 }
 await period.focus();
 await page.keyboard.press('Home');
 await page.keyboard.press('ArrowDown');
 await expect(period).toHaveValue('day');
 await expect(rows).toHaveCount(1);
 await period.selectOption('week');
 await expect(queue.locator('.finance-today__results')).toContainText('26/10/2026 a 01/11/2026');
 for(const theme of ['marcell','noite']){
  await page.getByRole('button',{name:'Alterar aparência',exact:true}).click();
  await page.locator('.theme-menu').getByLabel('Tema',{exact:true}).selectOption(theme);
  await page.keyboard.press('Escape');
  await expect(period).toBeVisible();
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);
  const a11y=await new AxeBuilder({page}).include('.finance-today .workspace-filters__fields').analyze();
  expect(a11y.violations.map(issue=>issue.id)).toEqual([]);
  await page.screenshot({path:info.outputPath('vencimentos-'+theme+'.png')});
 }
 app.check();
});
test('Compras: tabela e quadro preservam obras, busca, etapa e registros ao navegar e lembram a visão após recarga',async({page},info)=>{
 const app=await enter(page,'cmp'),view=page.getByLabel('Visualização',{exact:true});await expect(page.locator('.purchase-queue-table')).toBeVisible();const original=await ids(page.locator('.purchase-queue-table tbody tr[data-record]'));expect(original).toHaveLength(3);
 await page.getByRole('button',{name:/^Filtros/}).click();await view.selectOption('kanban');const board=page.getByRole('region',{name:'Fila de compras por etapa',exact:true});await expect(board).toBeVisible();expect(await ids(board.locator('li[data-record]'))).toEqual(original);
 const topo=page.getByRole('combobox',{name:'Obra em foco',exact:true});await topo.selectOption(app.b);await expect(board.locator('li[data-record]')).toHaveCount(1);await expect(page.locator('#cmp-escopo')).not.toContainText('Todas as obras');await topo.selectOption('');await expect(page.locator('#cmp-escopo')).toContainText('Todas as obras');
 await page.getByLabel('Buscar na fila',{exact:true}).fill('Beta');await expect(board.locator('li[data-record]')).toHaveCount(1);await view.selectOption('table');expect(await ids(page.locator('.purchase-queue-table tbody tr[data-record]'))).toEqual(['request:req-b']);
 await page.getByLabel('Buscar na fila',{exact:true}).fill('');await page.getByLabel('Etapa do fluxo',{exact:true}).selectOption('solicitacoes');const filtered=await ids(page.locator('.purchase-queue-table tbody tr[data-record]'));expect(filtered).toHaveLength(2);await view.selectOption('kanban');expect(await ids(board.locator('li[data-record]'))).toEqual(filtered);
 if(page.viewportSize().width>=1100)await page.getByRole('button',{name:/^Cotar(?: \d+)?$/}).click();else await page.getByRole('combobox',{name:'Fluxo de compras',exact:true}).selectOption('cotacoes');await page.getByRole('button',{name:'Voltar à fila',exact:true}).click();await expect(view).toHaveValue('kanban');await expect(board.locator('li[data-record]')).toHaveCount(2);await page.reload();await expect(view).toHaveValue('kanban');await expect(board.locator('li[data-record]')).toHaveCount(3);expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);await board.scrollIntoViewIfNeeded();expect(await board.locator('li[data-record]').evaluateAll(nodes=>nodes.every(n=>n.scrollWidth<=n.clientWidth+1))).toBe(true);await page.screenshot({path:info.outputPath('compras-quadro.png')});app.check();
});
test('Compras: movimentação abre revisão e cancelamento não confirma operação',async({page},info)=>{
 const app=await enter(page,'cmp');await page.getByRole('button',{name:/^Filtros/}).click();await page.getByLabel('Visualização',{exact:true}).selectOption('kanban');const board=page.getByRole('region',{name:'Fila de compras por etapa',exact:true});
 if(page.viewportSize().width>=1100){await board.locator('[data-record="request:req-a"]').dragTo(board.getByRole('region',{name:'Cotação',exact:true}));await expect(page.getByRole('dialog')).toBeVisible();}
 else {await board.getByRole('button',{name:'Receber materiais · PC-A',exact:true}).click();await expect(page.getByRole('dialog')).toBeVisible();}
 await page.getByRole('dialog').getByRole('button',{name:'Cancelar',exact:true}).click();await expect(page.getByRole('dialog')).toHaveCount(0);await expect(board.locator('li[data-record]')).toHaveCount(3);if(page.viewportSize().width>=1100){await board.locator('[data-record="request:req-a"]').dragTo(board.getByRole('region',{name:'Recebimento',exact:true}));await expect(page.getByRole('dialog')).toHaveCount(0);await expect(page.getByText('Avance uma etapa por vez para preservar a rastreabilidade.',{exact:true})).toBeVisible();}app.check();await page.screenshot({path:info.outputPath('acao-cancelada.png')});
});
test('Financeiro: direção, prazos e saldos permanecem iguais nas duas visões',async({page},info)=>{
 const app=await enter(page,'fin');
 const queue=page.locator('.finance-today');
 const filters=queue.getByRole('button',{name:'Filtros',exact:true});
 const view=queue.getByLabel('Visualização',{exact:true});
 const table=queue.getByRole('table');
 const rows=table.locator('tbody tr[data-record]');
 const board=queue.getByRole('region',{name:'Compromissos por vencimento',exact:true});
 const cards=board.locator('li[data-record]');
 const selectToday=async direction=>{
  if(page.viewportSize().width<768)await queue.getByLabel('Fila de vencimentos',{exact:true}).selectOption(direction);
  else await queue.getByRole('button',{name:/^Hoje ·/}).click();
 };
 await expect(table).toHaveAccessibleName(/^A pagar · Todos os prazos/);
 await expect(rows).toHaveCount(6);
 const original=await ids(rows);
 await filters.click();
 await view.selectOption('kanban');
 await expect(cards).toHaveCount(6);
 expect(await ids(cards)).toEqual(original);
 await expect(board.locator('[draggable=true]')).toHaveCount(0);
 await expect(board.getByRole('region',{name:'Depois',exact:true}).locator('li')).toHaveCount(1);
 await expect(board.getByRole('region',{name:'Próximos 7 dias',exact:true}).locator('li')).toHaveCount(2);
 await expect(board.getByRole('region',{name:'Sem vencimento',exact:true}).locator('li')).toHaveCount(1);
 await expect(board).toContainText('R$ 70,00');
 await selectToday('payToday');
 await expect(cards).toHaveCount(1);
 await expect(board).toContainText('NF-P2-1');
 await selectWorkspaceArea(page,'Planejamento de pagamentos e recebimentos','A receber');
 await expect(cards).toHaveCount(6);
 await selectToday('receiveToday');
 await expect(cards).toHaveCount(1);
 await expect(board).toContainText('Cliente P2 1');
 if(!(await view.isVisible()))await filters.click();
 await view.selectOption('table');
 await expect(table).toHaveAccessibleName(/^A receber · Hoje/);
 await expect(rows).toHaveCount(1);
 await expect(rows.first()).toContainText('R$ 200,00');
 await page.reload();
 await expect(table).toHaveAccessibleName(/^A receber · Todos os prazos/);
 await expect(rows).toHaveCount(6);
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);
 await page.screenshot({path:info.outputPath('financeiro-tabela.png')});
 if(!(await view.isVisible()))await filters.click();
 await view.selectOption('kanban');
 await expect(cards).toHaveCount(6);
 await board.scrollIntoViewIfNeeded();
 expect(await cards.evaluateAll(nodes=>nodes.every(node=>node.scrollWidth<=node.clientWidth+1))).toBe(true);
 await page.screenshot({path:info.outputPath('financeiro-quadro.png')});
 app.check();
});
