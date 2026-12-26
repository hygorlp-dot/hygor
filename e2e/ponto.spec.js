import { expect, test } from "@playwright/test";

const PROFILE = {
  id: "qa-eng",
  nome: "Engenheiro QA",
  email: "qa@arcd.test",
  role: "engenheiro",
  obraId: "obra-qa",
  active: true,
  accessTabs: ["home", "ponto", "equipe"],
};

const initialState = () => ({
  usuarios: [PROFILE],
  obras: [{ id: "obra-qa", name: "TESTE QA — Obra Ponto", status: "active" }],
  employees: [{
    id: "emp-qa",
    name: "TESTE QA — Funcionário Ponto",
    role: "Pedreiro",
    obra: "obra-qa",
    active: true,
    startDate: "2000-01-01",
    dailyRate: 100,
    vtDaily: 10,
    vrDaily: 15,
  }],
  attendance: {},
  attendanceLocks: {},
  unlockRequests: [],
  dailyCheckDate: "",
  changeLog: [],
  config: { paymentHolidays: [] },
});

const installIsolatedBackend = async (page, stateOverride = {}, options = {}) => {
  let state = { ...initialState(), ...stateOverride };
  const profile=options.profile||PROFILE;
  const saves = [];
  const loads = [];

  await page.route("**/api/data", async route => {
    const body = route.request().postDataJSON?.() || {};

    if (body.action === "profiles") {
      return route.fulfill({ json: { precisaSetup: false } });
    }
    if (body.action === "auth-login") {
      return route.fulfill({
        json: {
          accessToken: "qa-access-token",
          refreshToken: "qa-refresh-token",
          usuario: profile,
          data: state,
          updatedAt: "2026-07-27T00:00:00.000Z",
        },
      });
    }
    if (body.action === "auth-refresh") {
      return route.fulfill({
        json: { accessToken: "qa-access-token", refreshToken: "qa-refresh-token" },
      });
    }
    if (body.action === "load") {
      loads.push(structuredClone(body));
      return route.fulfill({
        json: {
          usuario: profile,
          data: state,
          updatedAt: "2026-07-27T00:00:00.000Z",
        },
      });
    }
    if(String(body.action||"").startsWith("attendance-")){
      saves.push(structuredClone(body));
      let result={};
      if(body.action==="attendance-upsert"){
        const attendance={...(state.attendance||{})};
        const days={...(attendance[body.employeeId]||{})};
        if(body.record?.status)days[body.date]=structuredClone(body.record);
        else delete days[body.date];
        attendance[body.employeeId]=days;
        state={...state,attendance};
        if(body.confirmDailyCheck)state.dailyCheckDate=body.date;
        result={attendance:[{
          employeeId:body.employeeId,date:body.date,
          obraId:body.selectedObraId||body.record?.obraId||"",
          record:body.record?.status?structuredClone(body.record):null,
        }],dailyCheckDate:state.dailyCheckDate||""};
      }
      if(body.action==="attendance-batch-upsert"){
        const attendance={...(state.attendance||{})};
        const confirmed=[];
        for(const patch of body.patches||[]){
          const days={...(attendance[patch.employeeId]||{})};
          if(patch.record?.status)days[patch.date]=structuredClone(patch.record);
          else delete days[patch.date];
          attendance[patch.employeeId]=days;
          confirmed.push({
            employeeId:patch.employeeId,date:patch.date,
            obraId:patch.selectedObraId||patch.record?.obraId||"",
            record:patch.record?.status?structuredClone(patch.record):null,
          });
        }
        state={...state,attendance};
        if(body.confirmDailyCheck)state.dailyCheckDate=body.patches?.[0]?.date||state.dailyCheckDate;
        result={attendance:confirmed,dailyCheckDate:state.dailyCheckDate||""};
      }
      if(body.action==="attendance-daily-check"){
        state={...state,dailyCheckDate:body.date};
        result={dailyCheckDate:body.date};
      }
      if(body.action==="attendance-lock"){
        const id=`${body.date}__${body.obraId}`;
        const lock={id,obraId:body.obraId,date:body.date,locked:true};
        state={...state,attendanceLocks:{...(state.attendanceLocks||{}),[id]:lock}};
        result={lock};
      }
      if(options.saveDelayMs)await new Promise(resolve=>setTimeout(resolve,options.saveDelayMs));
      return route.fulfill({json:{ok:true,result,updatedAt:new Date().toISOString()}});
    }
    if (body.action === "save-sections") {
      saves.push(structuredClone(body.sections || {}));
      state = { ...state, ...(body.sections || {}) };
      if(options.saveDelayMs)await new Promise(resolve=>setTimeout(resolve,options.saveDelayMs));
      return route.fulfill({
        json: {
          ok: true,
          updatedAt: new Date().toISOString(),
          savedSections: Object.keys(body.sections || {}),
        },
      });
    }
    if(body.action === "save"){
      saves.push(structuredClone(body.payload||{}));
      state=structuredClone(body.payload||state);
      if(options.saveDelayMs)await new Promise(resolve=>setTimeout(resolve,options.saveDelayMs));
      return route.fulfill({json:{
        ok:true,updatedAt:new Date().toISOString(),data:state,
      }});
    }

    return route.fulfill({ json: { ok: true, usuario: profile, data: state } });
  });
  await page.route("**/api/presence", route =>
    route.fulfill({ json: { ok: true, presencas: [] } }));

  return {
    getState: () => state,
    getSaves: () => saves,
    getLoads: () => loads,
  };
};

test("Gestão do ponto usa a geometria comum e troca a obra sem alterar a situação do dia", async ({page},info)=>{
  const date="2026-11-23",profile={...PROFILE,role:"admin",obraId:"",accessTabs:["home","ponto_geral"]};
  await page.clock.setFixedTime(new Date("2026-11-23T12:00:00-03:00"));
  await page.addInitScript(({id,theme})=>{
    sessionStorage.setItem(`arcd-section:${id}`,"ponto_geral");
    localStorage.setItem("arcd-theme",theme);
  },{id:profile.id,theme:info.project.metadata.theme||"marcell"});
  await page.route("https://**/*",route=>route.abort());
  const backend=await installIsolatedBackend(page,{
    usuarios:[profile],
    obras:[...initialState().obras,{id:"outra-obra",name:"Outra obra de teste",status:"active"}],
    attendance:{"emp-qa":{
      [date]:{status:"P",obraId:"obra-qa",note:"Observação mantida"},
      "2026-11-24":{status:"M",obraId:"obra-qa"},
      "2026-11-25":{status:"F",obraId:"obra-qa"},
      "2026-11-26":{status:"AT",obraId:"obra-qa"},
    }},
  },{profile});
  await page.goto("/");
  await page.locator("#login-email").fill(profile.email);
  await page.locator("#login-senha").fill("senha-isolada");
  await page.getByRole("button",{name:"Acessar central MARCELL"}).click();
  const table=page.locator(".ponto-geral-table");
  await expect(page.locator("html")).toHaveAttribute("data-theme",info.project.metadata.theme||"marcell");
  const present=table.getByRole("button",{name:"P",exact:true});
  await expect(present).toBeVisible();
  for(const [label,tone] of Object.entries({Presente:"success","Meio dia":"warning",Falta:"danger",Atestado:"info"})){
    const cell=table.getByTitle(label,{exact:true});
    await expect(cell).toBeVisible();
    const colors=await cell.evaluate((button,tone)=>{
      const styles=getComputedStyle(button);
      const probe=document.createElement("span");
      button.append(probe);
      probe.style.color=`var(--arcd-${tone}-text)`;
      probe.style.backgroundColor="var(--arcd-text-inverse)";
      const expected=getComputedStyle(probe);
      const colors={
        fill:styles.backgroundColor, border:styles.borderTopColor, text:styles.color,
        tone:expected.color, inverse:expected.backgroundColor,
      };
      probe.remove();
      return colors;
    },tone);
    expect(colors.fill,`fundo da marcação ${label}`).toBe(colors.tone);
    expect(colors.border,`borda da marcação ${label}`).toBe(colors.tone);
    expect(colors.text,`texto da marcação ${label}`).toBe(colors.inverse);
    if(label!=="Atestado"){
      const marker=page.locator(".ponto-geral-legend").getByText(label,{exact:true}).locator('[aria-hidden="true"]');
      await expect(marker).toHaveCSS("background-color",colors.tone);
    }
  }
  const tokens=await page.addStyleTag({content:`
    :root { --arcd-radius-control:11px !important; --arcd-touch-target:56px !important; }
    [data-density] .arcd-app-shell { --arcd-control-height:56px !important; }
  `});
  await present.press("Enter");
  const situacoes=page.getByRole("dialog",{name:/^Situação de .* em 23\/11\/2026$/});
  await expect(situacoes).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(situacoes).toHaveCount(0);
  await expect(present).toBeFocused();
  await present.press("Enter");
  await situacoes.getByRole("button",{name:"Trocar obra",exact:true}).press("Enter");
  const selector=table.getByRole("combobox",{name:"Obra do dia",exact:true});
  await expect(selector).toBeFocused();
  await selector.selectOption("outra-obra");
  const outraObra=table.getByRole("button",{name:"Outra obra de teste",exact:true});
  await expect(outraObra).toHaveAttribute("data-cell-tone","warning");
  for(const control of [present,outraObra]){
    await expect(control).toHaveCSS("min-height","56px");
    await expect(control).toHaveCSS("border-radius","11px");
  }
  await tokens.evaluate(tag=>tag.remove());
  await expect(present).toBeVisible();
  const positions=await present.evaluate(button=>[...button.closest("tr").querySelectorAll('.ponto-dia-cell > [data-record-layout="cell"]:first-child')].map(control=>control.getBoundingClientRect().top));
  expect(positions.length).toBeGreaterThan(1);
  expect(Math.max(...positions)-Math.min(...positions)).toBeLessThanOrEqual(1);
  expect(backend.getSaves().filter(save=>save.action==="attendance-upsert")).toHaveLength(1);
  expect(backend.getState().attendance["emp-qa"][date]).toMatchObject({status:"P",obraId:"outra-obra",note:"Observação mantida"});
  await page.screenshot({path:info.outputPath("grade-ponto.png"),animations:"disabled"});
});

test("Gestão do ponto corrige AT diretamente, sem lançar folga nem reenviar atestado", async ({page},info)=>{
  const date="2026-11-12",profile={...PROFILE,role:"admin",obraId:"",accessTabs:["home","ponto_geral"]};
  await page.clock.setFixedTime(new Date("2026-11-12T12:00:00-03:00"));
  await page.addInitScript(({id,theme})=>{
    sessionStorage.setItem(`arcd-section:${id}`,"ponto_geral");
    localStorage.setItem("arcd-theme",theme);
  },{id:profile.id,theme:page.viewportSize().width<768?"noite":"marcell"});
  await page.route("https://**/*",route=>route.abort());
  const backend=await installIsolatedBackend(page,{
    usuarios:[profile],attendance:{"emp-qa":{[date]:{status:"FE",obraId:"obra-qa",note:"Observação mantida"}}},
  },{profile});
  await page.goto("/");
  await page.locator("#login-email").fill(profile.email);
  await page.locator("#login-senha").fill("senha-isolada");
  await page.getByRole("button",{name:"Acessar central MARCELL"}).click();
  const table=page.locator(".ponto-geral-table");
  const ferias=table.getByRole("button",{name:"FE",exact:true});
  if(page.viewportSize().width<768){
    await ferias.evaluate(cell=>{
      cell.scrollIntoView({block:"center",inline:"nearest"});
      const wrap=cell.closest(".ponto-geral-table-wrap");
      const box=cell.getBoundingClientRect();
      wrap.scrollLeft+=box.left+box.width/2-(wrap.getBoundingClientRect().right-22);
    });
  }
  await ferias.click();
  await page.getByRole("dialog",{name:/^Situação de /}).getByRole("button",{name:"Atestado",exact:true}).click();
  const upload=page.getByRole("dialog",{name:"Confirmar atestado"});
  await upload.locator('input[type="file"]').setInputFiles({
    name:"atestado-teste.png",mimeType:"image/png",
    buffer:Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+c3c0AAAAASUVORK5CYII=","base64"),
  });
  await upload.getByRole("button",{name:"Confirmar e anexar"}).click();
  const atestado=table.getByRole("button",{name:"AT",exact:true});
  await expect(atestado).toBeVisible();
  await atestado.click();
  const dialog=page.getByRole("dialog",{name:"Corrigir situação do ponto"});
  await expect(dialog).toBeVisible();
  await dialog.getByRole("button",{name:"Cancelar",exact:true}).click();
  await expect(atestado).toBeVisible();
  await atestado.click();
  await dialog.getByLabel("Nova situação").selectOption("P");
  await dialog.screenshot({path:info.outputPath("corrigir-atestado.png")});
  await dialog.getByRole("button",{name:"Salvar correção"}).click();
  await expect(dialog).toHaveCount(0);
  await expect(table.getByRole("button",{name:"P",exact:true})).toBeVisible();
  expect(backend.getSaves().filter(save=>save.action==="attendance-upsert").map(save=>save.record.status)).toEqual(["AT","P"]);
  expect(backend.getSaves().filter(save=>save.action==="attendance-certificate")).toHaveLength(1);
  expect(backend.getState().attendance["emp-qa"][date]).toMatchObject({status:"P",obraId:"obra-qa",note:"Observação mantida"});
});

test("Gestão do ponto registra AT sem imagem e volta a Sem marcação",async({page},info)=>{
  const date="2026-11-23",profile={...PROFILE,role:"admin",obraId:"",accessTabs:["home","ponto_geral"]};
  await page.clock.setFixedTime(new Date("2026-11-23T12:00:00-03:00"));
  await page.addInitScript(({id,theme})=>{
    sessionStorage.setItem(`arcd-section:${id}`,"ponto_geral");
    localStorage.setItem("arcd-theme",theme);
  },{id:profile.id,theme:page.viewportSize().width<768?"noite":"marcell"});
  await page.route("https://**/*",route=>route.abort());
  const backend=await installIsolatedBackend(page,{
    usuarios:[profile],attendance:{"emp-qa":{[date]:{status:"FE",obraId:"obra-qa"}}},
  },{profile});
  await page.goto("/");
  await page.locator("#login-email").fill(profile.email);
  await page.locator("#login-senha").fill("senha-isolada");
  await page.getByRole("button",{name:"Acessar central MARCELL"}).click();
  const table=page.locator(".ponto-geral-table");
  const ferias=table.getByRole("button",{name:"FE",exact:true});
  if(page.viewportSize().width<768){
    await ferias.evaluate(cell=>{
      cell.scrollIntoView({block:"center",inline:"nearest"});
      const wrap=cell.closest(".ponto-geral-table-wrap");
      const box=cell.getBoundingClientRect();
      wrap.scrollLeft+=box.left+box.width/2-(wrap.getBoundingClientRect().right-22);
    });
  }
  await ferias.click();
  await page.getByRole("dialog",{name:/^Situação de /}).getByRole("button",{name:"Atestado",exact:true}).click();
  const upload=page.getByRole("dialog",{name:"Confirmar atestado"});
  await expect(upload.getByRole("button",{name:"Registrar AT e anexar depois"})).toBeEnabled();
  const column=await ferias.evaluate(button=>button.closest("td").cellIndex);
  await upload.screenshot({path:info.outputPath("atestado-anexar-depois.png")});
  await upload.getByRole("button",{name:"Registrar AT e anexar depois"}).click();
  const atestado=table.getByRole("button",{name:"AT",exact:true});
  await expect(atestado).toBeVisible();
  const cell=table.locator("tbody tr").first().locator("td").nth(column);
  await expect(cell.getByRole("button",{name:"Anexar atestado"})).toBeVisible();
  await atestado.click();
  const correction=page.getByRole("dialog",{name:"Corrigir situação do ponto"});
  await correction.getByLabel("Nova situação").selectOption({label:"Sem marcação"});
  await correction.getByRole("button",{name:"Salvar correção"}).click();
  await expect(cell.getByTitle("Sem registro",{exact:true})).toBeVisible();
  expect(backend.getSaves().filter(save=>save.action==="attendance-upsert").map(save=>save.record.status)).toEqual(["AT",null]);
  expect(backend.getSaves().filter(save=>save.action==="attendance-certificate")).toHaveLength(0);
  expect(backend.getState().attendance["emp-qa"][date]).toBeUndefined();
});

const login = async page => {
  await page.goto("/");
  await page.locator("#login-email").fill(PROFILE.email);
  await page.locator("#login-senha").fill("senha-isolada");
  await page.getByRole("button", { name: "Acessar central MARCELL" }).click();
  await expect(page.getByText(/Bo[ma] (dia|tarde|noite), Engenheiro\./)).toBeVisible();
};
const openAttendance = page => page.getByRole('banner').getByRole('button',{name:'Abrir Ponto',exact:true});

test("PIN incorreto informa o erro sem iniciar sessão", async ({ page }) => {
  let tentativa;
  await page.route("**/api/data", async route => {
    const body = route.request().postDataJSON?.() || {};
    if (body.action === "profiles") {
      return route.fulfill({ json: { precisaSetup: false } });
    }
    if (body.action === "load") {
      tentativa=body;
      return route.fulfill({ status: 401, json: { error: "PIN incorreto." } });
    }
    return route.fulfill({ json: {} });
  });

  await page.goto("/");
  await page.getByRole("tab", { name: "PIN de acesso" }).click();
  await expect(page.getByText(PROFILE.nome,{exact:true})).toHaveCount(0);
  await page.getByLabel("E-mail ou nome completo").fill(PROFILE.nome);
  await page.getByRole("button", { name: "Continuar com PIN" }).click();
  for (const digit of ["1", "2", "3", "4"]) {
    await page.getByRole("button", { name: digit, exact: true }).click();
  }
  await page.getByRole("button", { name: "Confirmar acesso" }).click();

  await expect(page.getByText("Identificação ou PIN incorretos.")).toBeVisible();
  expect(tentativa).toEqual({action:"load",companyId:"arcd",identificador:PROFILE.nome,pin:"1234"});
  await expect(page.getByText(/Bo[ma] (dia|tarde|noite), Engenheiro\./)).toHaveCount(0);
});

test("PIN aceita a identificação digitada sem publicar a lista de operadores", async ({ page }) => {
  const backend=await installIsolatedBackend(page);
  await page.goto("/");
  await page.getByRole("tab", { name: "PIN de acesso" }).click();
  await expect(page.getByText(PROFILE.nome,{exact:true})).toHaveCount(0);
  await page.getByLabel("E-mail ou nome completo").fill(PROFILE.email);
  await page.getByRole("button", { name: "Continuar com PIN" }).click();
  for(const digit of ["1","2","3","4","5","6"]){
    await page.getByRole("button", { name: digit, exact: true }).click();
  }
  await expect(page.getByText(/Bo[ma] (dia|tarde|noite), Engenheiro\./)).toBeVisible();
  expect(backend.getLoads()[0]).toEqual({action:"load",companyId:"arcd",identificador:PROFILE.email,pin:"123456"});
  expect(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1)).toBe(false);
});

test("dataset legado com aprovação nula não derruba o app após o login", async ({ page }) => {
  await installIsolatedBackend(page, {
    instanciasAprovacao: [
      null,
      { id: "apr-valida", status: "aprovada", snapshotPolitica: null, resultadosEtapas: [] },
    ],
  });

  await login(page);

  await expect(page.getByText("Algo quebrou nesta tela")).toHaveCount(0);
  await expect(openAttendance(page)).toBeVisible();
});

test("não deixa atualizar a página enquanto o salvamento ainda está em trânsito", async ({ page }) => {
  const backend=await installIsolatedBackend(page,{}, {saveDelayMs:3000});
  await login(page);
  await openAttendance(page).click();

  await page.getByRole("button", { name: "Presente", exact:true }).click();
  await expect.poll(()=>backend.getSaves().length).toBeGreaterThan(0);
  await expect(page.getByTestId("save-status")).toHaveAttribute("data-state","saving");
  await expect(page.getByTestId("save-status")).toHaveAttribute("title","Salvando alterações...");
  const protectedRefresh=await page.evaluate(()=>{
    const event=new Event("beforeunload",{cancelable:true});
    window.dispatchEvent(event);
    return event.defaultPrevented;
  });
  expect(protectedRefresh).toBe(true);
  await expect.poll(() =>
    backend.getState().attendance?.["emp-qa"]?.[new Date().toLocaleDateString("sv-SE")]?.status
  ).toBe("P");

  // Depois da confirmação da fila, atualizar não exibe bloqueio e o servidor
  // devolve exatamente o fato salvo.
  await expect(page.getByTestId("save-status")).toHaveAttribute("data-state","idle", { timeout: 10000 });
  await expect(page.getByTestId("save-status")).toHaveAttribute("title",/Salvo às \d{2}:\d{2}/);
  await page.reload();
  // A navegação restaura a última aba; a recarga deve ler o ponto salvo
  // diretamente, sem depender de uma passagem pelo Dashboard.
  await expect(page.locator(".arcd-app-shell")).toHaveAttribute("data-tab", "ponto");
  await expect(page.getByText("1 de 1 lançados")).toBeVisible();
});

test("engenheiro salva, recarrega e finaliza o ponto da própria obra no mobile", async ({ page }) => {
  const backend = await installIsolatedBackend(page);
  await login(page);

  await openAttendance(page).click();
  await expect(page.getByText("TESTE QA — Funcionário Ponto")).toBeVisible();
  await expect(page.getByRole("button", { name: "Transferir" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Desligar" })).toHaveCount(0);

  // O primeiro clique deve bastar: a conferência diária é registrada junto
  // com a presença, sem obrigar o engenheiro a executar uma etapa anterior.
  // No celular (< 768 px) a conferência fica recolhida, para a lista subir; abrir mostra o botão.
  const confirmarEquipe = page.getByRole("button", { name: "Confirmar equipe sem mudanças" });
  if (page.viewportSize().width < 768) {
    const resumo = page.locator("summary", { hasText: "Conferência da equipe de hoje" });
    await expect(resumo).toBeVisible();
    await expect(confirmarEquipe).toBeHidden();
    await resumo.click();
  }
  await expect(confirmarEquipe).toBeVisible();
  await page.getByRole("button", { name: "Presente", exact: true }).click();
  await expect(page.getByText("1 de 1 lançados")).toBeVisible();
  await expect(confirmarEquipe).toHaveCount(0);

  await page.getByLabel(/^Férias e mais ações de /).click();
  await page.getByRole("button", { name: "Jornada" }).click();
  await page.getByLabel("Entrada").fill("07:15");
  await page.getByLabel("Saída para intervalo").fill("12:00");
  await page.getByLabel("Retorno do intervalo").fill("13:00");
  await page.getByLabel("Saída", { exact:true }).fill("17:00");
  await expect(page.getByText(/Total: 8h45 · atraso de 15 min/)).toBeVisible();
  await page.getByRole("button", { name: "Salvar jornada" }).click();
  await expect.poll(() =>
    backend.getState().attendance?.["emp-qa"]?.[new Date().toLocaleDateString("sv-SE")]?.workedMinutes
  ).toBe(525);
  await expect(page.getByText("8h45")).toBeVisible();
  await expect(page.getByText("15 min atraso")).toBeVisible();

  await page.getByLabel(/^Férias e mais ações de /).click();
  await page.getByRole("button", { name: "Hora extra" }).click();
  await page.getByLabel("Quantidade de horas").fill("2");
  await page.getByRole("button", { name: "Registrar" }).click();
  await expect(page.getByText("2h extra")).toBeVisible();

  await expect.poll(() =>
    backend.getState().attendance?.["emp-qa"]?.[new Date().toLocaleDateString("sv-SE")]?.status
  ).toBe("P");
  expect(backend.getState().attendance["emp-qa"][new Date().toLocaleDateString("sv-SE")].obraId)
    .toBe("obra-qa");
  expect(backend.getState().attendance["emp-qa"][new Date().toLocaleDateString("sv-SE")].ot)
    .toBe(2);
  expect(backend.getState().attendance["emp-qa"][new Date().toLocaleDateString("sv-SE")])
    .toMatchObject({workedMinutes:525,atrasoMin:15});

  await page.getByRole("button", { name: "Meio dia", exact: true }).click();
  await expect.poll(() =>
    backend.getState().attendance["emp-qa"][new Date().toLocaleDateString("sv-SE")].status
  ).toBe("M");
  expect(backend.getState().attendance["emp-qa"][new Date().toLocaleDateString("sv-SE")].ot)
    .toBe(2);

  await page.getByRole("button", { name: "Falta", exact: true }).click();
  await expect.poll(() =>
    backend.getState().attendance["emp-qa"][new Date().toLocaleDateString("sv-SE")].status
  ).toBe("F");
  expect(backend.getState().attendance["emp-qa"][new Date().toLocaleDateString("sv-SE")].ot)
    .toBe(0);
  expect(backend.getState().attendance["emp-qa"][new Date().toLocaleDateString("sv-SE")].workedMinutes)
    .toBe(0);
  await expect(page.getByText("2h extra")).toHaveCount(0);
  await expect(page.getByText("8h45")).toHaveCount(0);

  await page.getByRole("button", { name: "Presente", exact: true }).click();
  await page.getByLabel(/^Férias e mais ações de /).click();
  await page.getByRole("button", { name: "Jornada" }).click();
  await page.getByLabel("Entrada").fill("07:15");
  await page.getByLabel("Saída para intervalo").fill("12:00");
  await page.getByLabel("Retorno do intervalo").fill("13:00");
  await page.getByLabel("Saída", { exact:true }).fill("17:00");
  await page.getByRole("button", { name: "Salvar jornada" }).click();

  await expect.poll(() =>
    backend.getState().attendance["emp-qa"][new Date().toLocaleDateString("sv-SE")].workedMinutes
  ).toBe(525);
  await expect(page.getByTestId("save-status")).toHaveAttribute("data-state", "idle");
  await page.reload();
  await expect(page.locator(".arcd-app-shell")).toHaveAttribute("data-tab", "ponto");
  await expect(page.getByText("1 de 1 lançados")).toBeVisible();
  await expect(page.getByText("8h45")).toBeVisible();
  await expect(page.getByText("15 min atraso")).toBeVisible();
  const present=page.getByRole('button',{name:'Presente',exact:true});
  await expect(present).toHaveAttribute('aria-pressed','true');
  expect(await present.evaluate(button=>{
    const style=getComputedStyle(button),color=document.createElement('canvas').getContext('2d');
    color.fillStyle=style.getPropertyValue('--arcd-success-text').trim();
    const expected=color.fillStyle;
    color.fillStyle=style.color;
    return color.fillStyle===expected;
  })).toBe(true);

  await page.getByRole("button", { name: "Finalizar ponto" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Finalizar ponto", exact: true }).click();
  await expect(page.getByText("Ponto finalizado e bloqueado")).toBeVisible();
  await expect.poll(() => Object.values(backend.getState().attendanceLocks || {}).length)
    .toBe(1);

  const lockSave = backend.getSaves().find(save => save.action==="attendance-lock");
  expect(lockSave).toBeTruthy();
  expect(lockSave.changeLog).toBeUndefined();
  expect(await page.evaluate(() =>
    document.documentElement.scrollWidth <= document.documentElement.clientWidth
  )).toBe(true);
});
