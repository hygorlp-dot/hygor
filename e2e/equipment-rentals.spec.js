import { expect, test } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { buildRentalData } from "../src/domains/equipamentos/rental-operations.fixture.js";
import { applyOperationalCommand } from "../src/domains/sync/operational-commands.js";
import { selectWorkspaceArea } from "./helpers/workspace-navigation.js";

// Central operacional de locações (aba "Locações"): integração com a tela
// real - filtros, menu, detalhe e os modais/confirmações que já existiam - e
// verificação de layout em três larguras. O relógio do navegador é fixado em
// 15/09/2026 para o mês, as contagens e o "vence em N dias" não dependerem do
// dia em que o teste roda. Com RENTALS_SHOTS=<pasta> grava capturas de tela.

const PROFILE = { id:"qa-admin", nome:"Administrador QA", email:"qa-admin@arcd.test", role:"admin", active:true };
const SHOTS = process.env.RENTALS_SHOTS || "";

const estado = () => {
  const data = buildRentalData();
  data.obras.push({ id:"ob-long", name:"Residencial Terras Alpha Etapa II · Condomínio Fechado Bloco C", code:"K9-12", status:"active" });
  data.equipamentos.push({
    id:"eq-long", nome:"PLATAFORMA ELEVATÓRIA TESOURA 12 M DIESEL COM ESTABILIZADORES E KIT DE SEGURANÇA NR-18",
    patrimonio:"EQ-0999", categoria:"Acesso", proprietarioId:"own-1", quantidadeTotal:30, tarifas:{ dia:12500, semana:60000, quinzena:110000, mes:200000 }, ativo:true,
  });
  // Massa para densidade/paginação: 40 locações curtas em agosto/setembro.
  for (let i = 0; i < 40; i += 1) {
    const equip = ["eq-bet", "eq-and", "eq-ger"][i % 3];
    data.locacoesEquip.push({
      id:`X${i}`, equipamentoId:equip, obraId:["ob-a", "ob-b"][i % 2], quantidade:equip === "eq-and" ? 2 : 1,
      inicio:`2026-08-${String(1 + (i % 25)).padStart(2, "0")}`, fim:i % 4 === 0 ? "" : `2026-09-${String(1 + (i % 14)).padStart(2, "0")}`, status:"ativa", version:1,
    });
  }
  data.locacoesEquip.push({ id:"LONG", equipamentoId:"eq-long", obraId:"ob-long", quantidade:20, inicio:"2026-09-01", fim:"", plannedEndDate:"2026-09-17", status:"ativa", lifecycleState:"active", version:1 });
  return { usuarios:[PROFILE], attendance:{}, attendanceLocks:{}, unlockRequests:[], dailyCheckDate:"", changeLog:[], config:{ paymentHolidays:[] }, ...data };
};

async function abrirCentral(page, {desconto=false,revisao=false,checklist=false,comandos=false,direto=false} = {}) {
  await page.clock.setFixedTime(new Date("2026-09-15T12:00:00-03:00"));
  let state = estado();
  const profile = revisao ? {...PROFILE,role:"financeiro",nome:"Financeiro QA"} : PROFILE;
  if (checklist) {
    state.obras.find(obra => obra.id === "ob-a").name = "Obra de exemplo";
    state.equipamentos.push({id:"eq-furo",nome:"Perfuratriz hidráulica",patrimonio:"EQ-FURO",quantidadeTotal:1,ativo:true});
    state.locacoesEquip.push({id:"FURO",equipamentoId:"eq-furo",obraId:"ob-a",inicio:"2026-09-01",status:"ativa",quantidade:1});
  }
  if (revisao) Object.assign(state.rentalInvoices.find(invoice => invoice.id === "inv-L7"), {
    competence:"2026-09",grossAmountCents:28000,discountAmountCents:7700,netAmountCents:20300,openAmountCents:20300,version:1,
  });
  if (desconto) state.locacoesEquip.find(row => row.id === "L7").commercialSnapshot = {descontoValor:77,descontoPct:0};
  if (desconto || direto) await page.addInitScript(id => sessionStorage.setItem(`arcd-section:${id}`, "equip_fin"), PROFILE.id);
  await page.route("**/api/**", route => route.fulfill({ json:{ ok:true, status:200, presencas:[], reply:"" } }));
  await page.route("**/api/data", async route => {
    const body = route.request().postDataJSON?.() || {};
    if (body.action === "profiles") return route.fulfill({ json:{ usuarios:[profile], precisaSetup:false } });
    if (body.action === "auth-refresh") return route.fulfill({ json:{ accessToken:"qa-access", refreshToken:"qa-refresh" } });
    if ((revisao || comandos) && body.action === "operational-command") {
      const result = applyOperationalCommand(state, {...body.command,actorId:profile.id,actorName:profile.nome,now:"2026-09-15T15:00:00Z"});
      if (!result.ok) return route.fulfill({ status:409, json:result });
      state = result.data;
      return route.fulfill({ json:{ok:true, sections:revisao?{rentalInvoices:state.rentalInvoices}:{rentalExternalClients:state.rentalExternalClients}, updatedAt:"2026-09-15T15:00:00.000Z"} });
    }
    return route.fulfill({ json:{ ok:true, accessToken:"qa-access", refreshToken:"qa-refresh", usuario:profile, data:state, updatedAt:"2026-09-01T00:00:00.000Z" } });
  });
  await page.goto("/");
  await page.locator("#login-email").fill(PROFILE.email);
  await page.locator("#login-senha").fill("senha-isolada");
  await page.getByRole("button", { name:"Acessar central MARCELL" }).click();
  if (!desconto && !direto) {
    await expect(page.getByText("Administrador QA").first()).toBeVisible();
    const sidebar = page.locator(".arcd-sidebar");
    const group = sidebar.locator(".nav-grp-hd").filter({ hasText:/^Equipamentos e locações/ });
    const body = group.locator("xpath=following-sibling::*[contains(@class,'nav-body')][1]");
    if (!await body.isVisible()) await group.click();
    await body.locator(".nav-item").filter({ hasText:/^Locação de equipamentos$/ }).click();
  }
  if (page.viewportSize().width < 700) {
    await selectWorkspaceArea(page,"Fluxo de equipamentos e locações","Locações");
  } else {
    await page.getByRole("button", { name:/^Locações/ }).click();
  }
  await expect(page.getByRole("region", { name:"Contexto da consulta" })).toBeVisible();
}

test("imprime checklist de uma obra com medidas e campos manuais", async ({page}, info) => {
  const theme = info.project.name.endsWith("noite") ? "noite" : "marcell";
  await page.addInitScript(value => localStorage.setItem("arcd-theme",value), theme);
  await abrirCentral(page,{desconto:true,checklist:true});
  await expect(page.locator("html")).toHaveAttribute("data-theme",theme);
  const action=page.getByRole("button",{name:"Imprimir checklist de equipamentos"});
  await page.getByRole("searchbox",{name:"Buscar"}).fill("Busca que não encontra equipamentos");
  await action.click();
  const works=page.getByRole("dialog",{name:"Obras do checklist"});
  const prepare=works.getByRole("button",{name:"Preparar checklist"});
  await expect(prepare).toBeDisabled();
  await works.getByRole("checkbox",{name:/Obra de exemplo/}).check();
  await works.getByRole("checkbox",{name:/Oásis Home Park/}).check();
  if (SHOTS) await works.screenshot({path:info.outputPath("obras-checklist.png")});
  await prepare.click();
  const identity=page.getByRole("dialog",{name:"Identidade do relatório"});
  await expect(identity).toBeVisible();
  const generate=identity.getByRole("button",{name:"Gerar relatório"});
  await expect(generate).toBeEnabled();
  const opened=page.context().waitForEvent("page");
  await generate.click();
  const report=await opened;
  await expect(report.getByRole("heading",{name:"Checklist de equipamentos em obra"})).toBeVisible();
  const table=report.getByRole("table",{name:"Controle manual de equipamentos"});
  await expect(table.getByRole("columnheader",{name:/Obra de exemplo/})).toBeVisible();
  await expect(table.getByRole("columnheader",{name:/Oásis Home Park/})).toBeVisible();
  await expect(table.getByRole("columnheader",{name:"Total na frota"})).toBeVisible();
  await expect(table.getByRole("columnheader",{name:"Outra obra"})).toBeVisible();
  await expect(table.getByRole("columnheader")).toHaveCount(5);
  await expect(table.getByText("Furos executados",{exact:false})).toBeVisible();
  await expect(table.getByText("Quantidade de andaimes",{exact:false}).first()).toBeVisible();
  await expect(table.getByText("Dias trabalhados",{exact:false}).first()).toBeVisible();
  await expect(table.getByRole("row",{name:/PLATAFORMA ELEVATÓRIA/})).toBeVisible();
  await expect(table.getByRole("row",{name:/Perfuratriz/}).locator("td:not(.fleet-total)").first()).toHaveCSS("background-color","rgb(255, 255, 255)");
  expect((await table.locator("tbody td:not(.fleet-total)").allTextContents()).every(value => value === "")).toBe(true);
  await report.evaluate(() => window.__marcellReportReady);
  await report.pdf({path:info.outputPath("checklist-equipamentos.pdf"),preferCSSPageSize:true});
});

test("filtro de desconto identifica a locação e o valor aplicado", async ({page}, info) => {
  await page.addInitScript(theme => localStorage.setItem("arcd-theme",theme), info.project.name.endsWith("noite")?"noite":"marcell");
  await abrirCentral(page,{desconto:true});
  await page.getByRole("button",{name:/^Mais filtros/}).click();
  const filter=page.getByRole("combobox",{name:"Desconto do contrato",exact:true});
  await filter.selectOption("com");
  await expect(page.locator("tr[data-row-id]")).toHaveCount(1);
  await expect(page.locator('[data-row-id="L7"]')).toContainText("Desconto R$ 77,00");
  await page.locator(".ro").screenshot({path:info.outputPath("locacoes-com-desconto.png")});
  await filter.selectOption("sem");
  await expect(page.locator('[data-row-id="L7"]')).toHaveCount(0);
  await page.getByRole("button",{name:"Remover filtro Sem desconto"}).click();
  await expect(page.locator('[data-row-id="L7"]')).toBeVisible();
});

test("Financeiro registra revisão de desconto e confere a fatura original", async ({page}, info) => {
  await page.addInitScript(theme => localStorage.setItem("arcd-theme",theme), info.project.name.endsWith("noite")?"noite":"marcell");
  await abrirCentral(page,{desconto:true,revisao:true});
  const row = page.locator('[data-row-id="L7"]');
  await row.getByRole("button",{name:/Mais ações/}).click();
  await page.getByRole("menuitem",{name:"Revisar desconto · FAT-202609-003"}).click();
  const dialog = page.getByRole("dialog",{name:"Revisar desconto da fatura"});
  await expect(dialog.getByRole("region",{name:"Resumo da fatura"}).getByText("R$ 203,00",{exact:true})).toBeVisible();
  await dialog.getByLabel("Novo desconto (R$)").fill("0");
  await dialog.getByLabel("Motivo da revisão").fill("Desconto lançado indevidamente.");
  await expect(dialog.getByText("R$ 280,00",{exact:true})).toHaveCount(2);
  expect(await dialog.evaluate(element => element.scrollWidth <= element.clientWidth)).toBe(true);
  await dialog.screenshot({path:info.outputPath("revisar-desconto.png")});
  await dialog.getByRole("button",{name:"Registrar revisão"}).click();
  await expect(dialog).toBeHidden();
  await row.getByRole("button",{name:/Abrir detalhes/}).click();
  const history = page.getByRole("region",{name:"Faturas",exact:true});
  await expect(history.getByText("Revisões de desconto · FAT-202609-003")).toBeVisible();
  await expect(history.getByText("Financeiro QA · R$ 77,00 → R$ 0,00")).toBeVisible();
  await expect(history.getByText("Desconto lançado indevidamente.")).toBeVisible();
  await expect(history.getByText(/15\/09\/2026/)).toBeVisible();
  await history.screenshot({path:info.outputPath("historico-revisao.png")});
});

test("central operacional: contexto, indicadores, situação e tabela", async ({ page }) => {
  const pageErrors = [];
  page.on("pageerror", error => pageErrors.push(error.message));
  await abrirCentral(page);

  // Contexto padrão: mês atual, todas as obras, em andamento.
  await expect(page.getByLabel("Período", { exact:true })).toHaveValue("mes");
  await expect(page.getByLabel("Obra", { exact:true })).toHaveValue("all");
  await expect(page.getByRole("button", { name:/^Em andamento/ })).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator(".arcd-summary-card").filter({ hasText:"Receita contratual no período" })).toContainText("Setembro 2026 · todas as obras e clientes · todas as situações");
  await expect(page.getByText("Cobrança por ciclo ainda não está integrada ao DRE.")).toBeVisible();
  await expect(page.locator("tr[data-row-id]").first()).toBeVisible();

  // Receita contratual (tarifa x dias) e faturas a receber são grandezas diferentes - os nomes dizem isso.
  const card = label => page.locator(".arcd-summary-card").filter({ hasText:label });
  await expect(card("Receita contratual no período")).toContainText("Conforme tarifas das locações");
  await expect(card("Faturas a receber")).toContainText("Controle interno, ainda fora do DRE");

  // Período: ‹ › troca o mês e os indicadores seguem.
  await page.getByRole("button", { name:"Mês anterior" }).click();
  await expect(card("Receita contratual no período")).toContainText("Agosto 2026");
  await page.getByRole("button", { name:"Próximo mês" }).click();
  await expect(card("Receita contratual no período")).toContainText("Setembro 2026");

  // Situação: a lista muda, os indicadores do recorte não; "Em andamento" é o padrão ao limpar.
  const receita = await card("Receita contratual no período").innerText();
  await page.getByRole("button", { name:/^Encerradas/ }).click();
  await expect(page.locator("tr[data-row-id]").first()).toHaveAttribute("data-situation", "encerrada");
  expect(await card("Receita contratual no período").innerText()).toBe(receita);
  await page.getByRole("button", { name:"Remover filtro Encerradas" }).click();
  await expect(page.getByRole("button", { name:/^Em andamento/ })).toHaveAttribute("aria-pressed", "true");

  // Medir competência (ação principal da linha em andamento) abre o modal existente.
  await page.locator("tr[data-row-id=\"L1\"]").getByRole("button", { name:"Medir competência" }).click();
  const medir = page.getByRole("dialog", { name:/Medir competência/ });
  await expect(medir).toBeVisible();
  await medir.getByRole("button", { name:"Cancelar" }).click();

  // Obra com código e nome, e o filtro vira chip removível.
  await page.getByLabel("Obra", { exact:true }).selectOption("ob-long");
  await expect(page.getByRole("button", { name:/Remover filtro K9-12 — Residencial Terras Alpha/ })).toBeVisible();
  await expect(page.locator("tr[data-row-id]")).toHaveCount(1);
  await expect(page.locator("tr[data-row-id=\"LONG\"]")).toContainText("PLATAFORMA ELEVATÓRIA TESOURA 12 M");
  await page.getByRole("button", { name:"Limpar filtros" }).click();
  await expect(page.getByLabel("Obra", { exact:true })).toHaveValue("all");

  // Busca por patrimônio + limpar pelo X do campo.
  await page.getByRole("button", { name:/^Todas/ }).click();
  await page.getByLabel("Buscar", { exact:true }).fill("eq-051");
  await expect(page.locator("tr[data-row-id]").first()).toContainText("Gerador 5 kVA");
  await page.getByRole("button", { name:"Limpar busca" }).click();
  await expect(page.getByLabel("Buscar", { exact:true })).toHaveValue("");

  // Agrupar por obra: cabeçalhos com contagem e total.
  await page.getByLabel("Agrupar por", { exact:true }).selectOption("obra");
  await expect(page.locator(".ro-group-row").first()).toContainText("locações");
  await page.getByLabel("Agrupar por", { exact:true }).selectOption("none");

  // Sem resultado x sem locação: mensagens distintas.
  await page.getByLabel("Buscar", { exact:true }).fill("nada disso existe");
  await expect(page.getByText("Nenhuma locação encontrada para estes filtros.")).toBeVisible();
  await page.locator(".arcd-feedback-state").getByRole("button", { name:"Limpar filtros" }).click();
  await expect(page.locator("tr[data-row-id]").first()).toBeVisible();

  // Menu ⋯ + exclusão com a confirmação que já existia (nada é excluído aqui).
  const row = page.locator("tr[data-row-id=\"L1\"]");
  await row.getByRole("button", { name:/Mais ações de/ }).click();
  await expect(page.getByRole("menu")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("menu")).toHaveCount(0);
  await row.getByRole("button", { name:/Mais ações de/ }).click();
  await page.getByRole("menuitem", { name:"Excluir locação…" }).click();
  const confirm = page.getByRole("dialog", { name:/Excluir a locação de/ });
  await expect(confirm).toBeVisible();
  await confirm.getByRole("button", { name:/Cancelar|Fechar/ }).first().click();

  // Detalhe lateral.
  await row.getByRole("button", { name:/Abrir detalhes de/ }).click();
  const drawer = page.getByRole("dialog", { name:/BETONEIRA 400 L/ });
  await expect(drawer.getByRole("banner")).toHaveCount(0);
  await expect(drawer.getByRole("heading", { name:"Histórico" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(drawer).toHaveCount(0);
  expect(pageErrors).toEqual([]);
});

test("ações da locação retornam ao menu após fechar o formulário", async ({page}) => {
  await abrirCentral(page, {desconto:true});
  const rentalActions = page.locator('tr[data-row-id="L1"]').getByRole("button", {name:/Mais ações/});
  await rentalActions.scrollIntoViewIfNeeded();
  await rentalActions.focus();
  await rentalActions.press("Enter");
  await page.getByRole("menuitem", {name:"Emitir fatura", exact:true}).press("Enter");
  const invoice = page.getByRole("dialog", {name:/^Emitir fatura/});
  await expect(invoice).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(invoice).toBeHidden();
  await expect(rentalActions).toBeFocused();
});

test("avisos de faturamento e da nova locação preservam contraste", async ({page}) => {
  await abrirCentral(page, {desconto:true});
  const rentalActions = page.locator('tr[data-row-id="L1"]').getByRole("button", {name:/Mais ações/});
  await rentalActions.click();
  await page.getByRole("menuitem", {name:"Emitir fatura", exact:true}).click();
  const invoice = page.getByRole("dialog", {name:/^Emitir fatura/});
  await expect(invoice).toBeVisible();
  const contrast = () => new AxeBuilder({page}).include(".arcd-dialog").withRules(["color-contrast"]).analyze();
  expect((await contrast()).violations).toEqual([]);
  await page.keyboard.press("Escape");
  await expect(invoice).toBeHidden();
  await page.getByRole("button", {name:"Nova locação", exact:true}).click();
  const rental = page.getByRole("dialog", {name:"Nova locação", exact:true});
  await expect(rental.getByText("Sem tarifa cadastrada para este equipamento.")).toBeVisible();
  expect((await contrast()).violations).toEqual([]);
});

test("cabeçalho de locações fica rente ao topo da área de rolagem", async ({ page }, info) => {
  await abrirCentral(page);
  await page.getByRole("button", { name:"Alterar aparência", exact:true }).click();
  await page.locator(".theme-menu").getByLabel("Tema", { exact:true }).selectOption("noite");
  await page.keyboard.press("Escape");
  await expect(page.locator("html")).toHaveAttribute("data-theme", "noite");
  await page.getByRole("button", { name:/^Todas/ }).click();
  await page.getByLabel("Período", { exact:true }).selectOption("tudo");

  const area = page.getByRole("region", { name:"Tabela de locações de equipamentos" });
  await area.evaluate(element => { element.scrollTop = element.scrollHeight / 2; });
  const metrics = await area.evaluate(element => ({
    scroll: element.scrollTop,
    gap: element.querySelector("thead th").getBoundingClientRect().top
      - element.getBoundingClientRect().top - element.clientTop,
  }));
  expect(metrics.scroll).toBeGreaterThan(100);
  expect(Math.abs(metrics.gap)).toBeLessThan(1);
  await area.screenshot({ path:info.outputPath("locacoes-cabecalho-fixo.png") });
});

for (const [width, height] of [[1440, 900], [1280, 800], [1024, 768]]) {
  test(`layout da central em ${width}px: sem rolagem horizontal e colunas coerentes`, async ({ page }) => {
    // A navegação lateral muda abaixo de 1100px: abre a central em desktop
    // largo e só então estreita a janela (o estado da tela é preservado).
    await abrirCentral(page);
    await page.setViewportSize({ width, height });
    await page.getByRole("button", { name:/^Todas/ }).click();
    await page.getByLabel("Período", { exact:true }).selectOption("tudo");
    await expect(page.locator("tr[data-row-id]").first()).toBeVisible();

    // Robustez a fontes: o CI (Linux) e máquinas sem IBM Plex usam fontes de
    // fallback de métrica diferente. Mede primeiro com as fontes reais e
    // depois com fallbacks LARGOS de propósito - a tabela não pode rolar em nenhum dos dois.
    const measureWithWideFonts = async () => {
      const style = await page.addStyleTag({ content: ".ro, .ro *{font-family:Verdana,'DejaVu Sans',sans-serif!important}.ro .ro-mono{font-family:'Courier New','DejaVu Sans Mono',monospace!important}" });
      const overflow = await page.evaluate(() => { const wrap = document.querySelector(".ro-table-wrap"); return { table: wrap.scrollWidth - wrap.clientWidth, page: document.documentElement.scrollWidth - window.innerWidth }; });
      await style.evaluate(node => node.remove());
      return overflow;
    };
    const wide = await measureWithWideFonts();
    expect(wide.page, "página com fontes de fallback largas").toBeLessThanOrEqual(0);
    expect(wide.table, "tabela com fontes de fallback largas").toBeLessThanOrEqual(0);

    const metrics = await page.evaluate(() => {
      const wrap = document.querySelector(".ro-table-wrap");
      const visible = selector => [...document.querySelectorAll(selector)].some(node => node.offsetParent !== null);
      return {
        pageOverflow: document.documentElement.scrollWidth - window.innerWidth,
        tableOverflow: wrap.scrollWidth - wrap.clientWidth,
        owner: visible("th.ro-col--owner"), periodo: visible("th.ro-col--periodo"), panel: document.querySelector(".ro").getBoundingClientRect().width,
      };
    });
    expect(metrics.pageOverflow).toBeLessThanOrEqual(0);
    expect(metrics.tableOverflow).toBeLessThanOrEqual(0);
    if (metrics.panel > 1200) expect(metrics.owner).toBe(true); else expect(metrics.owner).toBe(false);
    if (metrics.panel > 1060) expect(metrics.periodo).toBe(true); else expect(metrics.periodo).toBe(false);

    if (SHOTS) {
      await page.evaluate(() => document.querySelector("main")?.scrollTo?.(0, 0));
      await page.evaluate(() => window.scrollTo(0, 0));
      await page.screenshot({ path:`${SHOTS}/topo-${width}.png` });
      await page.locator(".ro").screenshot({ path:`${SHOTS}/central-${width}.png` });
      await page.locator("tr[data-row-id=\"LONG\"]").getByRole("button", { name:/Mais ações de/ }).click();
      await page.screenshot({ path:`${SHOTS}/menu-${width}.png` });
      await page.keyboard.press("Escape");
      await page.getByRole("button", { name:/Abrir detalhes de PLATAFORMA/ }).click();
      await page.waitForTimeout(500); // animação de entrada do painel
      await page.screenshot({ path:`${SHOTS}/detalhe-${width}.png` });
    }
  });
}

for (const [width,height,theme] of [[1440,900,"marcell"],[1440,900,"noite"],[390,844,"marcell"],[390,844,"noite"]]) {
  test(`cadastra cliente externo e ele aparece em Obra ou cliente (${width} px, ${theme})`, async ({page}, info) => {
    await page.setViewportSize({width,height});
    await page.addInitScript(value => localStorage.setItem("arcd-theme",value), theme);
    await abrirCentral(page,{comandos:true,direto:width<700});
    // Novo cliente da locadora fica no menu Cadastros (uma ação principal no cabeçalho).
    const open=page.locator("details.equipment-registry-menu > summary");
    await open.click();
    await page.getByRole("button",{name:"Novo cliente da locadora"}).click();
    const dialog=page.getByRole("dialog",{name:"Novo cliente da locadora"});
    await expect(dialog).toBeVisible();
    await dialog.getByRole("button",{name:"Salvar cliente"}).click();
    await expect(page.getByText("Informe o nome do cliente.").first()).toBeVisible();
    await dialog.getByLabel("Nome do cliente *").fill("Construtora Alfa Empreendimentos e Participações Ltda");
    await dialog.getByLabel("Endereço da obra").fill("Rua das Palmeiras, 120");
    expect((await new AxeBuilder({page}).include('[role="dialog"]').analyze()).violations.map(v=>v.id)).toEqual([]);
    await dialog.screenshot({path:info.outputPath(`novo-cliente-${width}-${theme}.png`)});
    await dialog.getByRole("button",{name:"Salvar cliente"}).click();
    await expect(dialog).toBeHidden();
    await expect(open).toBeFocused();
    await page.getByRole("button",{name:/^Nova locação/}).first().click();
    const rental=page.getByRole("dialog").last();
    await expect(rental.getByRole("combobox",{name:/Obra ou cliente/}).locator("option",{hasText:"Cliente · Construtora Alfa Empreendimentos e Participações Ltda"})).toHaveCount(1);
  });
}

// Mapa de ocupação: o filtro de obra recorta receita e eventos (inclusive
// locação em obra de cliente, gravada com obraId vazio e o local em
// rentalSiteReferences) e a grade anda com as setas; Enter abre o registro e o
// foco volta à célula ao fechar.
for (const theme of ["marcell", "noite"]) for (const width of [1440, 390]) {
  test(`mapa de ocupação filtra por obra de cliente e anda com as setas (${theme}, ${width})`, async ({page}) => {
    await page.setViewportSize({ width, height: width > 700 ? 900 : 844 });
    await page.addInitScript(value => localStorage.setItem("arcd-theme", value), theme);
    await abrirCentral(page, { direto: width < 700 });
    if (width < 700) await selectWorkspaceArea(page,"Fluxo de equipamentos e locações","Mapa de ocupação");
    else await page.getByRole("button", { name:/^Mapa de ocupação/ }).click();
    const grade = page.getByRole("region", { name:/^Mapa de ocupação de / });
    await expect(grade).toBeVisible();

    if (width < 700) await page.locator("summary").filter({ hasText:/^Filtros:/ }).click();
    await page.getByRole("combobox", { name:"Obra" }).selectOption("ob-a");
    await expect(grade.getByRole("button", { name:/^Abrir equipamento BETONEIRA 400 L/ })).toBeVisible();

    const primeira = grade.getByRole("button", { name:/^Abrir equipamento / }).first();
    await primeira.focus();
    await page.keyboard.press("ArrowRight");
    const focada = page.locator(":focus");
    await expect(focada).toHaveAttribute("data-calendar-day", /^\d+$/);
    const dia = await focada.getAttribute("data-calendar-day");
    await page.keyboard.press("ArrowDown");
    await expect(page.locator(":focus")).toHaveAttribute("data-calendar-row", "1");
    await page.keyboard.press("ArrowUp");
    await expect(page.locator(":focus")).toHaveAttribute("data-calendar-row", "0");
    await page.keyboard.press("ArrowLeft");
    await page.keyboard.press("ArrowRight");
    await expect(page.locator(":focus")).toHaveAttribute("data-calendar-day", dia);
    await page.keyboard.press("Enter");
    const dialogo = page.getByRole("dialog").first();
    await expect(dialogo).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(dialogo).toBeHidden();
    await expect(page.locator(":focus")).toHaveAttribute("data-calendar-day", dia);
    if (SHOTS) await page.screenshot({ path:`${SHOTS}/mapa-${theme}-${width}.png`, fullPage:false });
  });
}
