import {confirmReportIdentity} from './report-identity-helper.js';
import {expect,test} from "@playwright/test";
import {selectWorkspaceArea} from './helpers/workspace-navigation.js';
import {samplePdf} from './helpers/sample-pdf.js';
import {applyOperationalCommand} from "../src/domains/sync/operational-commands.js";
import {cltPayrollExpected,cltPayrollTitleScenario} from '../src/fixtures/clt-payroll-title.js';
const profile={id:"qa-rh",nome:"RH QA",email:"rh@qa.test",role:"rh",active:true};
async function openCltPayslip(page,employeeId){
  const areas=page.getByRole('region',{name:'Áreas da folha'}),busca=page.getByRole('button',{name:'Buscar no sistema',exact:true}).filter({visible:true}).first();
  // Depois de recarregar, o app ainda pode estar carregando: espera a folha ou a busca aparecer antes de decidir.
  await expect(areas.or(busca).first()).toBeVisible();
  if(!await areas.isVisible()){
    await busca.click();
    const search=page.getByPlaceholder("Buscar obra, lead, pedido, funcionário, tela...");
    await search.fill("Folha");
    await search.locator("xpath=../..").getByRole("button").filter({hasText:"Folha"}).click();
  }
  await selectWorkspaceArea(page,'Áreas da folha','Holerites CLT');
  await page.getByRole("combobox",{name:"Funcionário do holerite",exact:true}).selectOption(employeeId);
}
async function enter(page,{point=false,complete=false,legacy=false,profileOnly=false,titleFixture=false}={}){
  await page.context().addInitScript(()=>{window.print=()=>{};});
  await page.clock.setFixedTime(new Date(titleFixture?"2026-07-31T12:00:00-03:00":"2026-09-25T12:00:00-03:00"));
  let state={usuarios:[profile],obras:[{id:"obra",name:"Obra QA",status:"active"}],employees:[{id:"emp",name:"Operário QA",cpf:"000.000.000-00",role:"Pedreiro",obra:"obra",dailyRate:120,monthlySalary:2406.8,remunerationMode:"clt",startDate:"2026-05-01",active:true,version:1}],advances:[{id:"adv",empId:"emp",date:"2026-09-20",amount:600,description:"Adiantamento 1ª quinzena",status:"ativo",version:1,installments:[{id:"i",dueDate:"2026-09-30",amount:600,status:"programada"}]}],attendance:{},attendanceLocks:{},unlockRequests:[],changeLog:[],config:{companyName:"Empresa QA",cnpj:"00.000.000/0001-00",paymentHolidays:[]},financialSettlements:[{id:"preservar",amount:600}]};
  if(legacy)Object.assign(state.employees[0],{remunerationMode:"daily",monthlySalary:0,vtDaily:0,vrDaily:0,startDate:"2026-03-20",phone:"81977772299",cltPayroll:profileOnly?{profile:{salary:2600,registration:"007",cbo:"715210",category:"helper"}}:null});
  if(complete)Object.assign(state.employees[0],{cpf:"529.982.247-25",phone:"81999999999",workArea:"campo",workdayHours:8,workStart:"07:00",pixType:"CPF",pixKey:"52998224725",pixHolder:"Operário QA",examExpiresAt:"2027-05-01",remunerationMode:"daily",cltPayroll:{profile:{registration:"001",cbo:"715210",category:"professional"}}});
  if(point){
    for(let day=1;day<=30;day++){
      const date=`2026-09-${String(day).padStart(2,"0")}`,weekday=new Date(date+"T12:00:00Z").getUTCDay();
      if(weekday>0&&weekday<6&&day!==7){state.attendance.emp??={};state.attendance.emp[date]={status:day===2?"F":"P",obraId:"obra",ot:0};state.attendanceLocks[`${date}__obra`]={locked:true};}
    }
  }
  if(titleFixture)state={...cltPayrollTitleScenario(),usuarios:[profile]};
  const commands=[];
  await page.route("**/api/**",r=>r.fulfill({json:{ok:true,presencas:[],items:[]}}));
  await page.route("**/api/data",async r=>{
    const body=r.request().postDataJSON()||{};
    if(body.action==="profiles")return r.fulfill({json:{usuarios:[profile],precisaSetup:false}});
    if(body.action==="operational-command"){
      commands.push(body.command);
      // The real handler stamps the authenticated actor before applying.
      const result=applyOperationalCommand(state,{...body.command,actorId:profile.id,actorName:profile.nome,actorRole:profile.role},"2026-09-25T15:00:00Z");
      if(result.ok)state=result.data;
      return r.fulfill({json:{...result,updatedAt:"2026-09-25T15:00:00Z"}});
    }
    return r.fulfill({json:{ok:true,accessToken:"qa",refreshToken:"qa",usuario:profile,data:state,updatedAt:"2026-09-24T15:00:00Z"}});
  });
  await page.goto("/");await page.locator("#login-email").fill(profile.email);await page.locator("#login-senha").fill("teste");
  await page.getByRole("button",{name:"Acessar central MARCELL"}).click();
  await expect(page.locator("#login-email")).toHaveCount(0);
  await openCltPayslip(page,titleFixture?'employee-qa':'emp');
  return {commands,getState:()=>state};
}

test('CLT gera título pelo líquido e reabre a folha com o mesmo saldo',async({page},info)=>{
  const {commands,getState}=await enter(page,{titleFixture:true});
  const create=page.getByRole('button',{name:'Gerar título a pagar',exact:true});
  await expect(create).toBeEnabled();
  await create.focus();
  await page.keyboard.press('Enter');
  const position=page.getByRole('group',{name:'Título a pagar'});
  await expect(position).toContainText(/saldo a pagar R\$\s*5\.500,00/);
  expect(getState().titulosFolha).toMatchObject([{origem:'holerite_clt',liquido:cltPayrollExpected.net,saldo:cltPayrollExpected.net,liquidacoes:[]}]);
  const id=getState().titulosFolha[0].id;
  await page.reload({waitUntil:'domcontentloaded'});
  await expect(page.getByRole('button',{name:'Ajuda',exact:true})).toBeVisible();
  await openCltPayslip(page,'employee-qa');
  await expect(position).toContainText(/saldo a pagar R\$\s*5\.500,00/);
  await expect(create).toHaveCount(0);
  expect(getState().titulosFolha.map(item=>item.id)).toEqual([id]);
  expect(commands.map(item=>item.type)).toEqual(['TITULO_FOLHA_CLT_CRIADO']);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);
  await position.screenshot({path:info.outputPath('titulo-clt.png')});
});
test("RH: mensal CLT, vínculo de adiantamento, persistência, recibos e PDF sem baixa financeira",async({page})=>{
  const errors=[];page.on("pageerror",e=>errors.push(e.message));
  const {commands,getState}=await enter(page);
  await expect(page.getByRole("region",{name:"Competência e escopo da folha"})).toHaveCount(0);
  await expect(page.getByLabel("Salário contratual mensal (R$)",{exact:true})).toHaveValue("2406.8");
  await page.getByLabel("Matrícula",{exact:true}).fill("001");await page.getByLabel(/^Cbo$/i).fill("715210");
  await page.getByLabel("Dias efetivamente trabalhados",{exact:true}).fill("22");
  await page.getByLabel(/2026-09-20.*parcela/).check();
  await expect(page.locator(".clt-issues")).toContainText("regime de caixa");
  await page.getByRole("combobox",{name:"Apuração de INSS e IRRF",exact:true}).selectOption("manual");
  await page.getByLabel("INSS apurado (R$)",{exact:true}).fill("192.30");await page.getByLabel("IRRF apurado (R$)",{exact:true}).fill("0");
  await page.getByLabel("Base do IRRF apurada (R$)",{exact:true}).fill("1799.60");
  await page.getByLabel("Responsável e referência da apuração contábil",{exact:true}).fill("Contabilidade — 09/2026");
  await page.getByLabel(/^Confirmo contrato/).check();
  await expect(page.getByRole("button",{name:"Exportar holerite PDF"})).toBeDisabled();
  await page.getByRole("button",{name:"Salvar demonstrativo",exact:true}).click();
  await expect(page.getByRole("button",{name:"Exportar holerite PDF"})).toBeEnabled();
  expect(commands).toHaveLength(1);expect(commands[0].type).toBe("FUNCIONARIO_SALVO");
  expect(getState().financialSettlements).toEqual([{id:"preservar",amount:600}]);
  expect(getState().advances[0].amount).toBe(600);
  await page.getByLabel("Competência mensal",{exact:true}).fill("2026-10");
  await expect(page.getByLabel("Salário contratual mensal (R$)",{exact:true})).toHaveValue("2406.8");
  await page.getByLabel("Competência mensal",{exact:true}).fill("2026-09");
  await expect(page.getByLabel("Matrícula",{exact:true})).toHaveValue("001");
  const opened=page.waitForEvent("popup");await page.getByRole("button",{name:"Exportar holerite PDF"}).click();await confirmReportIdentity(page);const report=await opened;
  await report.evaluate(()=>window.__marcellReportReady);
  await expect(report.locator("body")).toContainText("1.614,50");
  await expect(report.locator(".mrc-report-logo")).toHaveCount(1);
  await report.pdf({path:test.info().outputPath("holerite-clt.pdf"),preferCSSPageSize:true,printBackground:true});await report.close();
  await page.getByText("Recibos dos adiantamentos quinzenais registrados",{exact:true}).click();
  const receiptOpened=page.waitForEvent("popup");await page.getByRole("button",{name:"Recibo 2026-09-20",exact:true}).click();await confirmReportIdentity(page);const receipt=await receiptOpened;
  await expect(receipt.locator("body")).toContainText("600,00");await receipt.close();
  expect(commands).toHaveLength(1);expect(errors).toEqual([]);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);
  await page.locator(".clt-payslips").screenshot({path:test.info().outputPath("holerite-tela.png")});
});

test("RH escolhe diária ou CLT no cadastro, com salário mensal e vigência",async({page})=>{
  const {commands,getState}=await enter(page);
  await expect(page.locator(".arcd-app-shell")).toBeVisible();await page.keyboard.press("Control+k");
  const search=page.getByPlaceholder("Buscar obra, lead, pedido, funcionário, tela...");
  await search.fill("Equipes");await search.locator("xpath=../..").getByRole("button").filter({hasText:"Equipes"}).click();
  await page.getByRole("button",{name:/^Abrir ficha de /}).first().click();
  const dialog=page.getByRole("dialog");
  await dialog.getByRole("combobox",{name:"Modalidade de remuneração",exact:true}).selectOption("daily");
  await dialog.getByLabel("Modalidade válida a partir de",{exact:true}).fill("2026-09-25");
  await dialog.getByRole("button",{name:"Salvar",exact:true}).click();await expect(dialog).toHaveCount(0);
  expect(getState().employees[0].remunerationMode).toBe("daily");
  await page.getByRole("button",{name:/^Abrir ficha de /}).first().click();
  await dialog.getByRole("combobox",{name:"Modalidade de remuneração",exact:true}).selectOption("clt");
  await dialog.getByLabel("Modalidade válida a partir de",{exact:true}).fill("2026-10-01");
  await dialog.getByLabel("Salário contratual mensal *",{exact:true}).fill("2600");
  await dialog.getByRole("button",{name:"Salvar",exact:true}).click();await expect(dialog).toHaveCount(0);
  expect(getState().employees[0]).toMatchObject({remunerationMode:"clt",monthlySalary:2600,dailyRate:120});
  expect(getState().employees[0].remunerationHistory.at(-1)).toMatchObject({date:"2026-10-01",mode:"clt"});
  expect(commands).toHaveLength(2);expect(getState().financialSettlements).toEqual([{id:"preservar",amount:600}]);
});

test("RH cadastra MEI com valor fixo e a folha da quinzena paga metade, sem ponto",async({page})=>{
  const errors=[];page.on("pageerror",e=>errors.push(e.message));
  const {commands,getState}=await enter(page);
  await expect(page.locator(".arcd-app-shell")).toBeVisible();await page.keyboard.press("Control+k");
  const search=page.getByPlaceholder("Buscar obra, lead, pedido, funcionário, tela...");
  await search.fill("Equipes");await search.locator("xpath=../..").getByRole("button").filter({hasText:"Equipes"}).click();
  await page.getByRole("button",{name:/^Abrir ficha de /}).first().click();
  const dialog=page.getByRole("dialog");
  await dialog.getByRole("combobox",{name:"Modalidade de remuneração",exact:true}).selectOption("mei");
  // MEI não usa diária, VT, VR nem os campos do holerite CLT.
  await expect(dialog.getByLabel("Diária *",{exact:true})).toHaveCount(0);
  await expect(dialog.getByLabel("VT diário",{exact:true})).toHaveCount(0);
  await dialog.getByLabel("Modalidade válida a partir de",{exact:true}).fill("2026-09-21");
  await dialog.getByRole("button",{name:"Salvar",exact:true}).click();
  await expect(dialog.getByText("Informe o valor mensal do contrato MEI.").first()).toBeVisible();
  await dialog.getByRole("spinbutton",{name:/^Valor mensal do contrato MEI \*/}).fill("3000");
  await expect(dialog.getByRole("spinbutton",{name:/^Valor mensal do contrato MEI \*/})).toHaveValue("3000");
  await dialog.getByLabel("CNPJ do MEI",{exact:true}).fill("12.345.678/0001-95");
  await expect(dialog.getByRole("spinbutton",{name:/^Valor mensal do contrato MEI \*/})).toHaveValue("3000");
  await dialog.getByRole("button",{name:"Salvar",exact:true}).click();await expect(dialog).toHaveCount(0);
  expect(getState().employees[0]).toMatchObject({remunerationMode:"mei",meiMonthlyValue:3000,meiCnpj:"12345678000195"});
  expect(getState().employees[0].remunerationHistory.at(-1)).toMatchObject({date:"2026-09-21",mode:"mei"});
  await expect(page.locator(".arcd-app-shell")).toBeVisible();await page.keyboard.press("Control+k");
  await search.fill("Folha");await search.locator("xpath=../..").getByRole("button").filter({hasText:"Folha"}).click();
  await selectWorkspaceArea(page,'Áreas da folha','Folha da quinzena');
  const person=page.locator(".payroll-person").filter({hasText:"Operário QA"});
  await expect(person).toContainText("MEI · valor fixo");
  // Quinzena 21/09–05/10 inteira em MEI: 3.000 ÷ 2 = 1.500, menos o adiantamento de 600.
  await person.getByRole("button").first().click();
  await expect(person).toContainText("1.500,00");
  await expect(person).toContainText("900,00");
  await expect(person).not.toContainText("sem registro");
  expect(commands).toHaveLength(1);expect(errors).toEqual([]);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);
});

test("provisões: total mensal, por funcionário, saldo informado e exportação sem lançamentos",async({page})=>{
  const {commands,getState}=await enter(page);
  await selectWorkspaceArea(page,'Áreas da folha','Provisões trabalhistas');
  const region=page.getByRole("region",{name:"Provisões trabalhistas",exact:true});
  await expect(region).toContainText("Não apurado");
  await region.getByRole("button",{name:"Ajustar Operário QA",exact:true}).click();
  await page.getByLabel("Base mensal para provisões (R$)",{exact:true}).fill("3000");
  await page.getByLabel("Reserva existente antes desse mês (R$)",{exact:true}).fill("1000");
  await page.getByLabel("Reserva já utilizada no período (R$)",{exact:true}).fill("500");
  await page.getByLabel("Base FGTS para fins rescisórios — extrato (R$)",{exact:true}).fill("10000");
  await page.getByRole("button",{name:"Salvar provisões",exact:true}).click();
  await expect(page.getByRole("button",{name:"Exportar provisões PDF",exact:true})).toBeEnabled();
  await expect(region.locator(".clt-totals")).toContainText("744,67");
  await expect(region).toContainText("4.000,00");
  expect(getState().employees[0].laborProvisions["2026-09"]).toMatchObject({base:"3000",openingBalance:"1000",usedReserve:"500"});
  await page.getByLabel("Competência das provisões",{exact:true}).fill("2026-10");await page.getByLabel("Competência das provisões",{exact:true}).fill("2026-09");
  await region.getByRole("button",{name:"Ajustar Operário QA",exact:true}).click();
  await expect(page.getByLabel("Base mensal para provisões (R$)",{exact:true})).toHaveValue("3000");
  const opened=page.waitForEvent("popup");await page.getByRole("button",{name:"Exportar provisões PDF",exact:true}).click();await confirmReportIdentity(page);const report=await opened;
  await report.evaluate(()=>window.__marcellReportReady);await expect(report.locator("body")).toContainText("744,67");await expect(report.locator("body")).toContainText("1.244,67");
  await report.pdf({path:test.info().outputPath("provisoes.pdf"),preferCSSPageSize:true,printBackground:true});await report.close();
  expect(commands).toHaveLength(1);expect(getState().financialSettlements).toEqual([{id:"preservar",amount:600}]);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);
  await region.screenshot({path:test.info().outputPath("provisoes-tela.png")});
});

test("simulação: RH escolhe CLT ou diária no mês sem alterar cadastro, folha ou DRE",async({page})=>{
  const errors=[];page.on("pageerror",e=>errors.push(e.message));
  const {commands,getState}=await enter(page);
  await selectWorkspaceArea(page,'Áreas da folha','Simulação CLT × diária');
  const region=page.getByRole("region",{name:"Simulação CLT ou diária",exact:true});
  await expect(region.getByRole("radio",{name:"CLT"})).toBeChecked();
  await region.getByRole("button",{name:"Ajustar Operário QA",exact:true}).click();
  await page.getByLabel("Dias trabalhados no mês",{exact:true}).fill("22");
  // Simples Nacional Anexo IV (construção) é o padrão: CPP 20% + RAT 3% × FAP 1.
  await expect(region.locator(".pay-mode-regime")).toContainText("23%");
  await page.getByRole("combobox",{name:"Regime tributário",exact:true}).selectOption("normal");
  await expect(region.locator(".pay-mode-regime")).toContainText("28,8%");
  await page.getByRole("combobox",{name:"Regime tributário",exact:true}).selectOption("simples_iv");
  await page.getByLabel("FAP da empresa",{exact:true}).fill("1.5");
  await expect(region.locator(".pay-mode-regime")).toContainText("24,5%");
  // Diária 120 × 22 = 2.640,00 líquido; custo soma VT/VR do cadastro (zero aqui).
  await expect(region.locator("tbody")).toContainText("2.640,00");
  await region.getByRole("radio",{name:"Diária"}).check();
  await expect(region.locator(".clt-totals")).toContainText("2.640,00");
  await page.getByLabel("Incluir custos de admissão nesta competência",{exact:true}).check();
  for(const label of ["ASO / exame admissional (R$)","Exames complementares (R$)","EPIs e uniformes iniciais (R$)","Treinamentos e integração inicial (R$)","Registro e serviços de admissão (R$)","Outros custos de admissão (R$)"]){await page.getByLabel(label,{exact:true}).fill(label.startsWith("ASO")?"100":"0");}
  await expect(region.locator(".clt-totals")).toContainText("2.740,00");
  await region.getByRole("button",{name:/^Salvar simulação/}).click();
  await expect(region.getByRole("status").first()).toContainText("Simulação salva");
  const employee=getState().employees[0];
  expect(employee.payModeSimulations["2026-09"]).toMatchObject({choice:"daily",workedDays:"22",regime:"simples_iv",rat:3,fap:"1.5"});
  expect(employee.payModeSimulations["2026-09"]).toMatchObject({includeAdmissionCosts:true,admissionCosts:{admissionExam:"100"}});
  expect(employee).toMatchObject({remunerationMode:"clt",monthlySalary:2406.8});
  expect(employee.cltPayroll??null).toBeNull();
  expect(commands).toHaveLength(1);expect(getState().financialSettlements).toEqual([{id:"preservar",amount:600}]);
  await page.getByLabel("Competência da simulação",{exact:true}).fill("2026-10");await page.getByLabel("Competência da simulação",{exact:true}).fill("2026-09");
  await expect(region.getByRole("radio",{name:"Diária"})).toBeChecked();
  await expect(region.locator(".clt-totals")).toContainText("2.740,00");
  await expect(page.getByLabel("FAP da empresa",{exact:true})).toHaveValue("1.5");
  expect(errors).toEqual([]);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);
  await region.screenshot({path:test.info().outputPath("simulacao-tela.png")});
});


test("ponto fechado: classificação, importação rastreável e campos protegidos",async({page})=>{
  const {getState}=await enter(page,{point:true});
  await page.getByText("Importar ponto aprovado do mês",{exact:true}).click();
  await page.getByRole("combobox",{name:"Tratamento do DSR das faltas",exact:true}).selectOption("weekly");
  await expect(page.getByRole("button",{name:"Aplicar ponto ao holerite",exact:true})).toBeDisabled();
  await page.getByRole("combobox",{name:"Ausência 2026-09-02",exact:true}).selectOption("unjustified");
  await page.getByLabel("Revisei justificativas, atrasos, compensações, jornada e adicionais da CCT.",{exact:true}).check();
  await page.getByRole("button",{name:"Aplicar ponto ao holerite",exact:true}).click();
  await expect(page.getByLabel("Faltas não justificadas (dias)",{exact:true})).toHaveValue("1");
  await expect(page.getByLabel("Faltas não justificadas (dias)",{exact:true})).toBeDisabled();
  await expect(page.getByLabel("DSR perdido (dias)",{exact:true})).toHaveValue("1");
  await page.getByLabel("Matrícula",{exact:true}).fill("001");await page.getByLabel(/^Cbo$/i).fill("715210");
  await page.getByLabel(/^Confirmo contrato/).check();
  await page.getByRole("button",{name:"Salvar demonstrativo",exact:true}).click();
  await expect(page.getByRole("button",{name:"Exportar holerite PDF",exact:true})).toBeEnabled();
  expect(getState().employees[0].cltPayroll.drafts["2026-09"].attendanceSource.importedBy).toBe("RH QA");
  expect(getState().employees[0].cltPayroll.profile.attendancePolicy.dsrPolicy).toBe("weekly");
  const opened=page.waitForEvent("popup");await page.getByRole("button",{name:"Exportar holerite PDF",exact:true}).click();await confirmReportIdentity(page);const report=await opened;
  await expect(report.locator("body")).toContainText("Eventos originados do ponto");await report.close();
  await page.getByText(/Fechamento do mês/).click();
  const batchOpened=page.waitForEvent("popup");await page.getByRole("button",{name:"Imprimir holerites aprovados em lote"}).click();await confirmReportIdentity(page);const batch=await batchOpened;await batch.evaluate(()=>window.__marcellReportReady);await expect(batch.locator("body")).toContainText("Operário QA");await batch.pdf({path:test.info().outputPath("holerites-lote.pdf"),preferCSSPageSize:true});await batch.close();
  expect(getState().financialSettlements).toEqual([{id:"preservar",amount:600}]);
  await page.locator(".clt-payslips").screenshot({path:test.info().outputPath("ponto-importado.png")});
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);
});

test("custos consolidados: fontes separadas e PDF sem inventar dados ausentes",async({page})=>{
  const {commands,getState}=await enter(page);
  await selectWorkspaceArea(page,'Áreas da folha','Custos por funcionário');
  await expect(page.getByRole("region",{name:"Custos por funcionário",exact:true})).toContainText("Não apurado");
  const opened=page.waitForEvent("popup");await page.getByRole("button",{name:"Exportar custos PDF"}).click();await confirmReportIdentity(page);const report=await opened;await report.evaluate(()=>window.__marcellReportReady);await expect(report.locator("body")).toContainText("Não apurado");await report.pdf({path:test.info().outputPath("custos-funcionario.pdf"),preferCSSPageSize:true});await report.close();
  expect(commands).toHaveLength(0);expect(getState().financialSettlements).toEqual([{id:"preservar",amount:600}]);
  await page.getByRole("region",{name:"Custos por funcionário",exact:true}).screenshot({path:test.info().outputPath("custos.png")});
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);
});

test('preparação em lote cria rascunhos sem aprovar, pagar ou sobrescrever',async({page})=>{
  const {commands,getState}=await enter(page);
  await page.getByText(/Fechamento do mês/).click();
  await page.getByRole('button',{name:'Preparar rascunhos da equipe',exact:true}).click();
  await expect(page.getByRole('button',{name:'Preparar rascunhos da equipe',exact:true})).toBeDisabled();
  const saved=getState().employees[0].cltPayroll.drafts['2026-09'];
  expect(saved.confirmed).toBe(false);expect(saved.salary).toBe(2406.8);expect(saved.advanceIds).toEqual(['adv']);
  expect(commands).toHaveLength(1);expect(getState().financialSettlements).toEqual([{id:'preservar',amount:600}]);
  await expect(page.getByRole('button',{name:'Imprimir holerites aprovados em lote',exact:true})).toBeDisabled();
});

test('prontuário privado: prévia de imagem e PDF no funcionário selecionado',async({page},info)=>{
  const theme=info.project.name.includes('mobile')?'noite':'marcell';
  await page.addInitScript(value=>localStorage.setItem('arcd-theme',value),theme);
  const {commands}=await enter(page);
  const documents=[{id:'image',name:'Atestado QA.png',category:'leave',attendanceDate:'2026-09-24'},
    {id:'pdf',name:'Atestado QA.pdf',category:'leave',attendanceDate:'2026-09-25'}];
  const image=await page.evaluate(()=>{
    const canvas=document.createElement('canvas');canvas.width=500;canvas.height=350;
    const context=canvas.getContext('2d');context.fillStyle='white';context.fillRect(0,0,500,350);
    context.fillStyle='black';context.font='24px sans-serif';context.fillText('Documento de teste',32,70);
    return canvas.toDataURL('image/png').split(',')[1];
  });
  await page.route('https://private.test/*',route=>{
    const pdf=route.request().url().endsWith('.pdf');
    return route.fulfill({headers:{'access-control-allow-origin':'*'},contentType:pdf?'application/pdf':'image/png',body:pdf?samplePdf('ATESTADO QA'):Buffer.from(image,'base64')});
  });
  const readActions=[];
  let allowImage=false;
  await page.route('**/api/upload',route=>{
    const body=route.request().postDataJSON();
    expect(body.employeeId).toBe('emp');
    expect(body.folder).toBe('rh');
    readActions.push([body.documentAction,body.documentId]);
    if(body.documentAction==='list')return route.fulfill({json:{ok:true,documents}});
    expect(body.documentAction).toBe('preview');
    if(body.documentId==='image'&&!allowImage)return route.fulfill({status:503,json:{ok:false,error:'Prévia temporariamente indisponível.'}});
    const pdf=body.documentId==='pdf';
    return route.fulfill({json:{ok:true,url:`https://private.test/atestado.${pdf?'pdf':'png'}`,mime:pdf?'application/pdf':'image/png'}});
  });
  await selectWorkspaceArea(page,'Áreas da folha','Prontuário documental');
  const employee=page.getByRole('combobox',{name:'Funcionário do prontuário',exact:true});
  await employee.selectOption('emp');
  const showImage=page.getByRole('button',{name:'Visualizar Atestado QA.png',exact:true});
  await showImage.focus();await page.keyboard.press('Enter');
  const imagePreview=page.getByRole('region',{name:'Prévia de Atestado QA.png'});
  await expect(imagePreview.getByRole('status')).toHaveText('Prévia temporariamente indisponível.');
  allowImage=true;
  await imagePreview.getByRole('button',{name:'Tentar novamente'}).click();
  await expect(imagePreview.getByRole('img',{name:'Atestado QA.png'})).toHaveJSProperty('naturalWidth',500);
  await imagePreview.screenshot({path:info.outputPath('previa-imagem.png')});
  await imagePreview.getByRole('button',{name:'Fechar prévia'}).click();
  await expect(showImage).toBeFocused();
  await expect(imagePreview).toHaveCount(0);

  await page.getByRole('button',{name:'Visualizar Atestado QA.pdf',exact:true}).click();
  const pdfPreview=page.getByRole('region',{name:'Prévia de Atestado QA.pdf'});
  await expect(pdfPreview.getByText('Página 1 de 1')).toBeVisible();
  await expect(pdfPreview.getByRole('img',{name:'Atestado QA.pdf, página 1'})).toHaveJSProperty('width',520);
  if(process.env.MARCELL_TEST_AXE_FILE){
    await page.addScriptTag({path:process.env.MARCELL_TEST_AXE_FILE});
    const violations=await pdfPreview.evaluate(async element=>(await globalThis.axe.run(element,{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21aa']}})).violations.map(({id})=>id));
    expect(violations).toEqual([]);
  }
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);
  await pdfPreview.screenshot({path:info.outputPath('previa-pdf.png')});
  await employee.selectOption('');
  await expect(pdfPreview).toHaveCount(0);
  // O StrictMode do servidor de desenvolvimento monta cada prévia duas vezes;
  // conferimos o comportamento (só lista e prévias, nova tentativa da imagem,
  // PDF depois), não a contagem exata de pedidos.
  expect(readActions[0]).toEqual(['list',undefined]);
  const previews=readActions.slice(1);
  expect(previews.every(([action,id])=>action==='preview'&&['image','pdf'].includes(id))).toBe(true);
  expect(previews.filter(([,id])=>id==='image').length).toBeGreaterThanOrEqual(2);
  expect(previews.findIndex(([,id])=>id==='pdf')).toBeGreaterThan(previews.findLastIndex(([,id])=>id==='image'));
  expect(commands).toEqual([]);
});

test("prontuário privado: envia, lista e arquiva preservando o histórico",async({page})=>{
  const {commands,getState}=await enter(page);let documents=[];
  await page.route("**/api/upload",async route=>{
    const body=route.request().postDataJSON();expect(body.folder).toBe("rh");expect(body.accessToken).toBe("qa");
    if(body.documentAction==="list")return route.fulfill({json:{ok:true,documents}});
    if(body.documentAction==="upload"){documents.push({id:body.documentId,name:body.fileName,category:body.category,employeeId:body.employeeId,createdByName:"RH QA",createdAt:"2026-09-25T15:00:00Z"});return route.fulfill({json:{ok:true,document:documents[0]}});}
    if(body.documentAction==="archive"){documents[0]={...documents[0],archivedAt:"2026-09-25T15:00:00Z",archiveReason:body.reason};return route.fulfill({json:{ok:true,document:documents[0]}});}
    return route.fulfill({status:400,json:{ok:false}});
  });
  await selectWorkspaceArea(page,'Áreas da folha','Prontuário documental');
  await page.getByRole("combobox",{name:"Funcionário do prontuário",exact:true}).selectOption("emp");
  await expect(page.getByRole("button",{name:"Salvar documento",exact:true})).toBeDisabled();
  await page.getByLabel("Arquivo do prontuário",{exact:true}).setInputFiles({name:"contrato-qa.pdf",mimeType:"application/pdf",buffer:Buffer.from("%PDF-1.4\nQA")});
  await page.getByRole("button",{name:"Salvar documento",exact:true}).click();
  await expect(page.getByRole("button",{name:"Abrir contrato-qa.pdf",exact:true})).toBeVisible();
  await page.getByRole("button",{name:"Arquivar contrato-qa.pdf",exact:true}).click();await page.getByLabel("Motivo do arquivamento",{exact:true}).fill("Substituído pelo contrato atualizado");await page.getByRole("button",{name:"Confirmar arquivamento",exact:true}).click();
  await expect(page.getByRole("button",{name:"Abrir contrato-qa.pdf",exact:true})).toHaveCount(0);
  await page.getByLabel("Mostrar documentos arquivados",{exact:true}).check();await expect(page.getByRole("button",{name:"Abrir contrato-qa.pdf",exact:true})).toBeVisible();
  expect(documents).toHaveLength(1);expect(commands).toHaveLength(0);expect(getState().financialSettlements).toEqual([{id:"preservar",amount:600}]);
  await page.getByRole("region",{name:"Prontuário do funcionário",exact:true}).screenshot({path:test.info().outputPath("prontuario.png")});expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);
});


async function openAttendancePayMode(page){
  await expect(page.locator(".arcd-app-shell")).toBeVisible();await page.keyboard.press("Control+k");const search=page.getByPlaceholder("Buscar obra, lead, pedido, funcionário, tela...");await search.fill("ponto");await search.locator("xpath=../..").getByRole("button").filter({hasText:"Gestão do ponto"}).click();
  await page.getByLabel("Mais ações da gestão do ponto",{exact:true}).click();
  await page.getByRole("button",{name:"Definir diária ou CLT pelo ponto",exact:true}).click();
  await page.getByRole("combobox",{name:"Funcionário para definir pagamento",exact:true}).selectOption("emp");
}

test("pelo ponto: cadastro incompleto bloqueia e abre a edição do funcionário",async({page})=>{
  const {commands}=await enter(page);await openAttendancePayMode(page);
  await page.getByRole("combobox",{name:"Pagar por",exact:true}).selectOption("daily");
  const dialog=page.getByRole("dialog");await expect(dialog).toContainText("CPF válido");
  await expect(page.getByRole("button",{name:"Salvar modalidade pelo ponto",exact:true})).toBeDisabled();
  await page.getByRole("button",{name:"Completar cadastro de Operário QA",exact:true}).click();
  await expect(page.getByRole("dialog")).toContainText("Editar funcionário");await expect(page.getByLabel("CBO do funcionário",{exact:true})).toBeVisible();expect(commands).toHaveLength(0);
});

test("pelo ponto: escolhe CLT com cadastro completo e abre o holerite correto",async({page})=>{
  const {commands,getState}=await enter(page,{complete:true});await openAttendancePayMode(page);
  await page.getByRole("combobox",{name:"Pagar por",exact:true}).selectOption("clt");
  await page.getByLabel("Vigência da modalidade pelo ponto",{exact:true}).fill("2026-09-26");await page.getByLabel("Justificativa da modalidade pelo ponto",{exact:true}).fill("Contrato mensal formalizado pelo RH");await page.getByLabel(/^Conferi cadastro, documentação e condições contratuais/).check();
  await page.getByRole("button",{name:"Salvar modalidade pelo ponto",exact:true}).click();
  await expect(page.getByRole("dialog")).toContainText("Modalidade salva. Folhas anteriores e pagamentos preservados.");
  expect(commands).toHaveLength(1);expect(getState().employees[0].remunerationMode).toBe("clt");expect(getState().employees[0].payModeDecisions[0]).toMatchObject({source:"attendance",effectiveFrom:"2026-09-26"});expect(getState().financialSettlements).toEqual([{id:"preservar",amount:600}]);
  await page.getByRole("dialog").screenshot({path:test.info().outputPath("pagamento-pelo-ponto.png")});
  await page.getByRole("button",{name:"Abrir holerite CLT deste funcionário",exact:true}).click();
  await expect(page.getByRole("combobox",{name:"Funcionário do holerite",exact:true})).toHaveValue("emp");await expect(page.getByLabel("Competência mensal",{exact:true})).toHaveValue("2026-09");await expect(page.getByLabel("Salário contratual mensal (R$)",{exact:true})).toHaveValue("2406.8");
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);
});


async function openEmployeeEditor(page){
  await expect(page.locator(".arcd-app-shell")).toBeVisible();await page.keyboard.press("Control+k");const search=page.getByPlaceholder("Buscar obra, lead, pedido, funcionário, tela...");await search.fill("Equipes");await search.locator("xpath=../..").getByRole("button").filter({hasText:"Equipes"}).click();await page.getByRole("button",{name:/^Abrir ficha de /}).first().click();return page.getByRole("dialog");
}

test("editar legado: Salvar sempre visível, zeros mantidos e cadastro sem exigir CLT",async({page})=>{
  await page.setViewportSize(test.info().project.name.includes("mobile")?{width:390,height:640}:{width:900,height:550});
  const {getState}=await enter(page,{legacy:true}),dialog=await openEmployeeEditor(page);
  const save=dialog.getByRole("button",{name:"Salvar",exact:true});
  await expect.poll(async()=>{const b=await save.boundingBox();return !!b&&b.y>=0&&b.y+b.height<=page.viewportSize().height;}).toBe(true);
  await expect(dialog.getByLabel("VT diário",{exact:true})).toHaveValue("0");await expect(dialog.getByLabel("VR diário",{exact:true})).toHaveValue("0");await expect(dialog.getByLabel("Salário mensal para opção CLT",{exact:true})).toHaveValue("");
  await dialog.getByLabel("Telefone",{exact:true}).fill("81988887777");
  await save.click();await expect(dialog).toHaveCount(0);
  expect(getState().employees[0]).toMatchObject({dailyRate:120,vtDaily:0,vrDaily:0,monthlySalary:0});expect(getState().employees[0].phone.replace(/\D/g,"")).toBe("81988887777");expect(getState().financialSettlements).toEqual([{id:"preservar",amount:600}]);
  await page.getByRole("button",{name:/^Abrir ficha de /}).first().click();await page.getByRole("dialog").screenshot({path:test.info().outputPath("editar-legado-footer.png")});
});

test("editar funcionário reaproveita o perfil salvo e mantém o formulário após falha",async({page})=>{
  const {getState}=await enter(page,{legacy:true,profileOnly:true}),dialog=await openEmployeeEditor(page);
  await expect(dialog.getByLabel("Salário mensal para opção CLT",{exact:true})).toHaveValue("2600");await expect(dialog.getByLabel("Matrícula do funcionário",{exact:true})).toHaveValue("007");await expect(dialog.getByLabel("CBO do funcionário",{exact:true})).toHaveValue("715210");
  await page.route("**/api/data",async route=>{if(route.request().postDataJSON()?.action==="operational-command")return route.fulfill({status:503,json:{ok:false,error:"Falha simulada para conferir preservação"}});return route.fallback();});
  await dialog.getByLabel("Telefone",{exact:true}).fill("81988887777");await dialog.getByRole("button",{name:"Salvar",exact:true}).click();
  await expect(dialog.locator('.employee-edit-feedback[role="alert"]')).toContainText("Falha");await expect(dialog.getByLabel("Salário mensal para opção CLT",{exact:true})).toHaveValue("2600");await expect(dialog.getByRole("button",{name:"Salvar",exact:true})).toBeEnabled();expect(getState().employees[0].monthlySalary).toBe(0);
});
