import {test,expect} from '@playwright/test';
import {data as fixture,profile} from '../scripts/fixtures/workflow-priorities-data.mjs';
async function enter(page,tab,{rentalRevision=false}={}){
 const data=structuredClone(fixture),writes=[],errors=[];data.condominios=[];data.orcamentos=[];
 const a=data.obras[0].id,b=data.obras[1].id;data.obras[0].name='Obra Alfa P2';data.obras[1].name='Obra Beta P2';
 const request=data.solicitacoesCompra[0];data.solicitacoesCompra=[{...request,id:'req-a',numero:'SC-A',obraId:a,status:'enviada',necessidade:'2026-10-30',itens:[{...request.itens[0],descricaoRef:'Cimento Alfa'}]},{...request,id:'req-b',numero:'SC-B',obraId:b,status:'enviada',necessidade:'2026-11-04',itens:[{...request.itens[0],descricaoRef:'Cimento Beta'}]}];data.cotacoes=[];data.pedidos=[{...data.pedidos[0],id:'order-a',numero:'PC-A',obraId:a,status:'enviado'}];
 const dates=['2026-10-31','2026-11-01','2026-11-02','2026-11-08','2026-11-09',''];
 data.notasFiscais=dates.map((vencimento,i)=>({id:`nf-p2-${i}`,obraId:a,numero:`NF-P2-${i}`,status:'aprovada',emissao:'2026-10-01',valorBruto:100,vencimento,pagamentos:i===0?[{id:'partial',data:'2026-10-20',valor:30}]:[]}));
 data.medicoes=dates.map((dataVencimento,i)=>({id:`med-p2-${i}`,obraId:a,descricao:`Cliente P2 ${i}`,dataEmissao:'2026-10-01',dataVencimento,valorPrevisto:200,recebimentos:[]}));
 if(rentalRevision){data.transacoes=[];data.rentalInvoices=[{id:'rental-test',workId:a,number:'LOC-H02-TESTE',monthlyClose:true,status:'issued',
  issueDate:'2026-11-01',dueDate:'2026-11-06',netAmountCents:20300,discountAmountCents:7700,openAmountCents:20300,
  discountRevisions:[{at:'2026-11-01T12:00:00Z',discountCents:0}]}];}
 for(const key of ['outrasDesp','despesasEmpresa','medicoesTerc','titulosFolha','payments','rescisoes','caixaObra'])data[key]=[];
 await page.clock.setFixedTime(new Date('2026-11-01T15:00:00Z'));await page.addInitScript(({id,tab})=>sessionStorage.setItem(`arcd-section:${id}`,tab),{id:profile.id,tab});
 page.on('pageerror',e=>errors.push(e.message));await page.route('https://**/*',r=>r.abort());await page.route('**/api/**',r=>r.fulfill({json:{ok:true,items:[],presencas:[],connected:false}}));await page.route('**/api/data',r=>{const body=r.request().postDataJSON()||{};if(['operational-command','reconciliation-command'].includes(body.action))writes.push(body.command);return r.fulfill({json:{ok:true,usuarios:[profile],usuario:profile,data,precisaSetup:false,accessToken:'local',refreshToken:'local',updatedAt:'2026-11-01T15:00:00Z'}});});
 await page.goto('/');await page.locator('#login-email').fill(profile.email);await page.locator('#login-senha').fill('local');await page.getByRole('button',{name:'Acessar central MARCELL',exact:true}).click();
 return {a,b,check:()=>{expect(writes).toEqual([]);expect(errors).toEqual([]);}};
}
const ids=locator=>locator.evaluateAll(nodes=>nodes.map(n=>n.dataset.record).sort());
test('Financeiro mostra o saldo revisado da locação em Contas a receber',async({page},info)=>{
 await page.addInitScript(theme=>localStorage.setItem('arcd-theme',theme),info.project.name.endsWith('noite')?'noite':'marcell');
 const app=await enter(page,'fin',{rentalRevision:true});
 await page.getByLabel('Movimentação',{exact:true}).selectOption('A receber');
 const row=page.getByRole('row',{name:/LOC-H02-TESTE/});
 await expect(row.getByText('R$ 280,00',{exact:true})).toBeVisible();
 await row.getByRole('button',{name:/Consultar Locação/}).click();
 const detail=page.getByRole('dialog',{name:'Ficha financeira'});
 await expect(detail.getByText('R$ 203,00',{exact:true})).toBeVisible();
 await expect(detail.getByText('R$ 280,00',{exact:true})).toBeVisible();
 await detail.screenshot({path:info.outputPath('saldo-revisado.png')});
 await detail.getByRole('button',{name:'Abrir conciliação',exact:true}).click();
 const notice=page.getByRole('status').filter({hasText:'LOC-H02-TESTE'});
 await expect(notice).toContainText('Saldo R$ 280,00');
 await notice.screenshot({path:info.outputPath('saldo-revisado-conciliacao.png')});
 app.check();
});
test('Compras: tabela e quadro preservam obras, busca, etapa e registros ao navegar e lembram a visão após recarga',async({page},info)=>{
 const app=await enter(page,'cmp'),view=page.getByLabel('Visualização',{exact:true});await expect(page.locator('.purchase-queue-table')).toBeVisible();const original=await ids(page.locator('.purchase-queue-table tbody tr[data-record]'));expect(original).toHaveLength(3);
 await view.selectOption('kanban');const board=page.getByRole('region',{name:'Fila de compras por etapa',exact:true});await expect(board).toBeVisible();expect(await ids(board.locator('li[data-record]'))).toEqual(original);
 await page.getByLabel('Obra',{exact:true}).selectOption(app.b);await expect(board.locator('li[data-record]')).toHaveCount(1);await page.getByLabel('Obra',{exact:true}).selectOption('all');
 await page.getByLabel('Buscar na fila',{exact:true}).fill('Beta');await expect(board.locator('li[data-record]')).toHaveCount(1);await view.selectOption('table');expect(await ids(page.locator('.purchase-queue-table tbody tr[data-record]'))).toEqual(['request:req-b']);
 await page.getByLabel('Buscar na fila',{exact:true}).fill('');await page.getByRole('button',{name:/^Filtros/}).click();await page.getByLabel('Etapa do fluxo',{exact:true}).selectOption('solicitacoes');const filtered=await ids(page.locator('.purchase-queue-table tbody tr[data-record]'));expect(filtered).toHaveLength(2);await view.selectOption('kanban');expect(await ids(board.locator('li[data-record]'))).toEqual(filtered);
 if(page.viewportSize().width>=1100)await page.getByRole('button',{name:/^Cotar(?: \d+)?$/}).click();else await page.getByRole('combobox',{name:'Fluxo de compras',exact:true}).selectOption('cotacoes');await page.getByRole('button',{name:'Voltar à fila',exact:true}).click();await expect(view).toHaveValue('kanban');await expect(board.locator('li[data-record]')).toHaveCount(2);await page.reload();await expect(view).toHaveValue('kanban');await expect(board.locator('li[data-record]')).toHaveCount(3);expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);await board.scrollIntoViewIfNeeded();expect(await board.locator('li[data-record]').evaluateAll(nodes=>nodes.every(n=>n.scrollWidth<=n.clientWidth+1))).toBe(true);await page.screenshot({path:info.outputPath('compras-quadro.png')});app.check();
});
test('Compras: movimentação abre revisão e cancelamento não confirma operação',async({page},info)=>{
 const app=await enter(page,'cmp');await page.getByLabel('Visualização',{exact:true}).selectOption('kanban');const board=page.getByRole('region',{name:'Fila de compras por etapa',exact:true});
 if(page.viewportSize().width>=1100){await board.locator('[data-record="request:req-a"]').dragTo(board.getByRole('region',{name:'Cotação',exact:true}));await expect(page.getByRole('dialog')).toBeVisible();}
 else {await board.getByRole('button',{name:'Receber materiais · PC-A',exact:true}).click();await expect(page.getByRole('dialog')).toBeVisible();}
 await page.getByRole('dialog').getByRole('button',{name:'Cancelar',exact:true}).click();await expect(page.getByRole('dialog')).toHaveCount(0);await expect(board.locator('li[data-record]')).toHaveCount(3);if(page.viewportSize().width>=1100){await board.locator('[data-record="request:req-a"]').dragTo(board.getByRole('region',{name:'Recebimento',exact:true}));await expect(page.getByRole('dialog')).toHaveCount(0);await expect(page.getByText('Avance uma etapa por vez para preservar a rastreabilidade.',{exact:true})).toBeVisible();}app.check();await page.screenshot({path:info.outputPath('acao-cancelada.png')});
});
test('Financeiro: direção, prazos e saldos permanecem iguais nas duas visões',async({page},info)=>{
 const app=await enter(page,'fin'),view=page.getByLabel('Visualização',{exact:true}),direction=page.getByLabel('Movimentação',{exact:true});await expect(page.locator('.finance-today')).toBeVisible();await expect(direction).toHaveValue('A pagar');await expect(page.locator('.finance-today__table tbody tr')).toHaveCount(6);const original=await ids(page.locator('.finance-today__table tbody tr'));
 await view.selectOption('kanban');const board=page.getByRole('region',{name:'Compromissos por vencimento',exact:true});expect(await ids(board.locator('li[data-record]'))).toEqual(original);await expect(board.locator('[draggable=true]')).toHaveCount(0);await expect(board.getByRole('region',{name:'Depois',exact:true}).locator('li')).toHaveCount(1);await expect(board.getByRole('region',{name:'Próximos 7 dias',exact:true}).locator('li')).toHaveCount(2);await expect(board.getByRole('region',{name:'Sem vencimento',exact:true}).locator('li')).toHaveCount(1);
 if(page.viewportSize().width<768)await page.getByLabel('Fila de vencimentos',{exact:true}).selectOption('payToday');else await page.getByRole('button',{name:/^Hoje ·/}).click();await expect(board.locator('li[data-record]')).toHaveCount(1);await direction.selectOption('A receber');await expect(board.locator('li[data-record]')).toHaveCount(1);await expect(board).toContainText('Cliente P2 1');await view.selectOption('table');await expect(page.locator('.finance-today__table tbody tr')).toHaveCount(1);
 await page.reload();await expect(direction).toHaveValue('A receber');await expect(view).toHaveValue('table');await expect(page.locator('.finance-today__table tbody tr')).toHaveCount(6);expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);await page.screenshot({path:info.outputPath('financeiro-tabela.png')});await view.selectOption('kanban');await board.scrollIntoViewIfNeeded();expect(await board.locator('li[data-record]').evaluateAll(nodes=>nodes.every(n=>n.scrollWidth<=n.clientWidth+1))).toBe(true);await page.screenshot({path:info.outputPath('financeiro-quadro.png')});app.check();
});
