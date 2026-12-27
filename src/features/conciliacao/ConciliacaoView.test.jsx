import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { applyBankTransactionCommand, BANK_TRANSACTION_COMMAND } from "../../domains/conciliacao/transaction-commands.js";

const mocks = vi.hoisted(() => ({
  command: vi.fn(), bank: vi.fn(), candidates: vi.fn(), point: vi.fn(), index: vi.fn(),
}));
vi.mock("../../api", () => ({ executarComandoConciliacao: mocks.command }));
vi.mock("../../hooks/useBreakpoint", () => ({ useBreakpoint: () => ({ formGrid: () => "1fr 1fr" }) }));
vi.mock("../../domains/conciliacao/index.js", async importOriginal => {
  const actual = await importOriginal();
  return { ...actual, criarIndicesFinanceiros: mocks.index, gerarCandidatosConciliacao: mocks.candidates,
    analisarMovimentoConciliacao: (tr, data, { indices }) => ({
      transacaoId: tr.id, acaoRecomendada: tr.acaoRecomendada,
      classificacaoOperacional: "revisar", elegivelLote: tr.elegivelLote === true,
      melhorCandidata: mocks.candidates(tr, data, indices)[0] || null,
      alternativas: mocks.candidates(tr, data, indices).slice(1),
    }),
  };
});
vi.mock("../../legacy/ui.jsx", async () => {
  const React = await import("react");
  const calculations = await import("../../domains/conciliacao/calculations.js");
  return {
    Badge: ({ children }) => <span>{children}</span>,
    // Como o Btn real: ocupado (loading) é aria-disabled + aria-busy e bloqueia o clique; disabled é nativo.
    Btn: ({ children, onClick, disabled, loading, ariaLabel }) => <button type="button" aria-label={ariaLabel} onClick={loading ? undefined : onClick} disabled={disabled} aria-disabled={loading ? true : undefined} aria-busy={loading ? true : undefined}>{children}</button>,
    C: new Proxy({}, { get: () => "#336699" }), Ic: () => null,
    Inp: ({ label, value, onChange, type = "text", disabled, placeholder, error }) => <label>{label}{error && <em>{error}</em>}<input aria-invalid={error ? true : undefined} type={type} value={value} disabled={disabled} placeholder={placeholder} onChange={event => onChange?.(event.target.value)}/></label>,
    Sel: ({ label, value, onChange, options, description, error }) => <label>{label}{error && <em>{error}</em>}<select aria-invalid={error ? true : undefined} value={value} onChange={event => onChange(event.target.value)}>{options.map(option => <option key={option.v} value={option.v}>{option.l}</option>)}</select>{description && <span>{description}</span>}</label>,
    Modal: ({ title, children }) => <section role="dialog" aria-label={title}><h2>{title}</h2>{children}</section>,
    PageHero: ({ title, actions }) => <><h1>{title}</h1>{actions}</>,
    TabRow: ({ tabs, onChange }) => <nav>{tabs.map(([id, label]) => <button key={id} onClick={() => onChange(id)}>{label}</button>)}</nav>,
    XLSX: {}, carregarXLSX: vi.fn(), fmt: value => `R$ ${Number(value).toFixed(2)}`, fmtDate: value => value,
    today: () => "2026-10-28", uid: () => "new-id", semAcentoConc: calculations.semAcento,
    parseBRConc: Number, chaveTransacao: vi.fn(), somaRateios: rows => rows.reduce((sum, row) => sum + row.valor, 0),
    sugerirRateio: () => null, diasEntre: () => 0, sugerirMedicoes: () => [],
    sugerirPagamentoMaoObra: mocks.point, periodoPontoDaTransacao: () => ({ days: ["2026-10-15"], periodoPonto: "2026-10-1" }),
  };
});

vi.mock('../../domains/conciliacao/legacy-suggestions.js',async importOriginal=>({
  ...await importOriginal(),sugerirPagamentoMaoObra:mocks.point,
}));

import Conciliacao from "./ConciliacaoView.jsx";
import {WorkflowContext} from '../workflow/WorkflowNavigation.jsx';

let root, container, update, toast;
const base = () => ({ obras: [{ id: "obra", name: "Obra Oásis" }], transacoes: [], employees: [],
  titulosFolha: [], pagamentosFolha: [], notasFiscais: [], pedidos: [], medicoes: [], medicoesTerc: [],
  terceirizados: [], attendance: {}, fornecedores: [], pagamentos: [], payments: [], extratos: [],
  contasBancarias: [], categoriasDesp: [{ v: "concreto_especial", l: "Concreto estrutural especial" }],
});
const transaction = (overrides = {}) => ({ id: "bank", valor: -300, data: "2026-10-15", descricao: "MOVIMENTO TESTE", status: "pendente", ...overrides });
const candidate = (overrides = {}) => ({ tipo: "outrasDesp", entidadeId: "expense", titulo: "Conta já cadastrada", contraparte: "Fornecedor", categoria: "energia", score: 80, motivos: [], bloqueios: [], alertas: [], saldoCentavos: 30000, podeVincular: true, ...overrides });
const mount = (data, role = "admin", workflow = null) => {
  if (!root) { container = document.createElement("div"); document.body.append(container); root = createRoot(container); }
  const screen=<Conciliacao data={data} update={update} dispatchCommand={mocks.bank} showToast={toast} currentUser={{ id: "operator", role }}/>;
  act(() => root.render(workflow?<WorkflowContext.Provider value={workflow}>{screen}</WorkflowContext.Provider>:screen));
};
const button = (text, scope = container) => [...scope.querySelectorAll("button")].find(item => item.textContent.trim() === text);
const field = (text, scope = container) => {
  const label = [...scope.querySelectorAll("label")].find(item => item.textContent.trim().startsWith(text));
  return label?.htmlFor ? document.getElementById(label.htmlFor) : label?.querySelector("input, select");
};
// Sem comparação aberta, "Comparar e buscar" fica nas outras ações da linha.
const comparar = row => { act(() => row.querySelector('button[aria-label^="Mostrar outras ações"]').click()); act(() => button("Comparar e buscar",row).click()); };
const change = (element, value) => act(() => {
  const prototype = element.tagName === "SELECT" ? HTMLSelectElement.prototype : HTMLInputElement.prototype;
  Object.getOwnPropertyDescriptor(prototype, "value").set.call(element, value);
  element.dispatchEvent(new Event(element.tagName === "SELECT" ? "change" : "input", { bubbles: true }));
});
const chooseCategory = (input, query, optionText) => {
  act(() => input.focus()); change(input, query);
  const option = [...container.querySelectorAll('[role="option"]')].find(item => item.querySelector("strong").textContent === optionText);
  expect(option).toBeTruthy(); act(() => option.click());
};
beforeEach(() => {
  mocks.command.mockReset().mockResolvedValue({ ok: true, data: {} });
  mocks.bank.mockReset().mockResolvedValue({ ok: true, summary: { imported: 2, duplicates: 0 } });
  mocks.point.mockReset().mockReturnValue([]);
  mocks.index.mockReset().mockImplementation(data => ({ titles: data.titulosFolha }));
  mocks.candidates.mockReset().mockImplementation(tr => tr.candidates || []);
  update = vi.fn().mockResolvedValue({ ok: true }); toast = vi.fn();
});
afterEach(() => { if (root) act(() => root.unmount()); container?.remove(); root = null; });

it.each(['admin','rh'])('atalho de origem para %s isola o movimento conciliado sem gravar',role=>{
 const bank={...transaction({id:'exact',descricao:'Pagamento confirmado da pessoa'}),status:'conciliado'};
 const data={...base(),transacoes:[bank,{...bank,id:'other',descricao:'Outro pagamento'}]};
 mount(data,role,{views:new Map(),intent:{tabId:'conc',action:'review-financial-origin',sequence:1,record:{transactionIds:['exact'],label:'Pagamento da equipe'}}});
 const rows=container.querySelectorAll('.reconciliation-table tbody tr');
 expect(rows).toHaveLength(1);expect(rows[0].textContent).toContain('Pagamento confirmado da pessoa');
 expect(container.querySelector('[aria-label="Origem da revisão bancária"]').textContent).toContain('Automação pausada');
 expect(mocks.command).not.toHaveBeenCalled();expect(update).not.toHaveBeenCalled();
});
it('origem indisponível mantém o recorte vazio e oferece recuperação explícita',()=>{
 mount({...base(),transacoes:[transaction({id:'other'})]},'rh',{views:new Map(),intent:{tabId:'conc',action:'review-financial-origin',sequence:2,record:{transactionIds:['removed']}}});
 const notice=container.querySelector('[aria-label="Origem da revisão bancária"]>[role="status"]');
 expect(notice?.textContent).toContain('Movimento de origem indisponível');
 expect(container.querySelectorAll('.reconciliation-table tbody tr')).toHaveLength(0);
 expect(mocks.command).not.toHaveBeenCalled();expect(update).not.toHaveBeenCalled();
});

it("mantém a fila ao trocar a comparação, limpa a seleção anterior e fecha ao filtrar o movimento",()=>{
  mount({...base(),transacoes:[transaction({id:"first",descricao:"Primeiro PIX"}),transaction({id:"second",descricao:"Segundo PIX"})]});
  const queue=container.querySelector(".reconciliation-queue");
  const rows=[...queue.querySelectorAll("tbody tr")];
  comparar(rows[0]);
  let panel=container.querySelector('[aria-label="Comparar e resolver movimento"]');
  expect(panel).toBeTruthy();expect(panel.getAttribute("role")).not.toBe("dialog");
  expect(panel.textContent).toContain("Primeiro PIX");
  change(panel.querySelector('input[aria-label="Buscar lançamentos existentes"]'),"busca anterior");
  queue.scrollTop=35;
  act(()=>button("Comparar e buscar",rows[1]).click());
  panel=container.querySelector('[aria-label="Comparar e resolver movimento"]');
  expect(panel.textContent).toContain("Segundo PIX");
  expect(panel.textContent).not.toContain("Primeiro PIX");
  expect(panel.querySelector('input[aria-label="Buscar lançamentos existentes"]').value).toBe("");
  expect(container.querySelector(".reconciliation-queue")).toBe(queue);expect(queue.scrollTop).toBe(35);
  change(container.querySelector('.reconciliation-search input'),"Primeiro PIX");
  expect(container.querySelector('[aria-label="Comparar e resolver movimento"]')).toBeNull();
  expect(mocks.command).not.toHaveBeenCalled();
});

it.each(["conciliado","parcial","falha"])("só avança para a próxima revisão após confirmação integral: %s",async status=>{
  const original={...base(),transacoes:[transaction({id:"first",descricao:"Primeiro para conferir",valor:100}),transaction({id:"second",descricao:"Segundo para conferir",valor:100})],caixaObra:[{id:"cash",tipo:"aporte",valor:100,data:"2026-10-15"}]};
  mocks.command.mockResolvedValue(status==="falha"?{ok:false,error:"Não confirmado"}:{ok:true,sections:{transacoes:original.transacoes.map(t=>t.id==="first"?{...t,status,saldoNaoVinculado:status==="parcial"?40:0}:t)}});
  update.mockImplementation(async patch=>{if(patch.__adotarServidorPatch)mount({...original,...patch.sections});return {ok:true};});
  mount(original);
  const first=[...container.querySelectorAll("tbody tr")].find(row=>row.textContent.includes("Primeiro para conferir"));
  comparar(first);
  const panel=container.querySelector('[aria-label="Comparar e resolver movimento"]');
  act(()=>panel.querySelector('input[type="checkbox"]').click());
  await act(async()=>button("Confirmar vínculos selecionados",panel).click());
  const current=container.querySelector('[aria-label="Comparar e resolver movimento"]');
  expect(current.textContent).toContain(status==="conciliado"?"Segundo para conferir":"Primeiro para conferir");
  expect(mocks.command).toHaveBeenCalledTimes(1);
});

it("expõe o saldo integral da parcela selecionada na descrição do seletor", () => {
  mount({ ...base(), medicoes: [{ id: "med", obraId: "obra", descricao: "Parcela de faturamento com descrição muito longa", valorPrevisto: 1000, recebimentos: [{ id: "r", valor: 400 }] }],
    transacoes: [transaction({ valor: 600 })],
  });
  act(() => button("Classificar entrada").click());
  const dialog = container.querySelector('[role="dialog"]');
  change(field("Origem da entrada", dialog), "medicao");
  change(field("Obra", dialog), "obra");
  const select = field("Parcela ou medição", dialog);
  change(select, "med");
  expect(select.selectedOptions[0].textContent).toBe("Parcela de faturamento com descrição muito longa");
  expect(select.parentElement.querySelector("span").textContent).toMatch(/^Saldo da parcela: R\$\s*600,00$/);
  change(select, "");
  expect(select.parentElement.querySelector("span")).toBeNull();
});

it("mostra a medição como recebida e preserva a categoria da entrada ainda sem vínculo de origem", () => {
  mount({ ...base(), medicoes: [{ id: "med", obraId: "obra", valorPrevisto: 1000 }],
    transacoes: [
      transaction({ id: "linked", descricao: "CRÉDITO DA MEDIÇÃO", valor: 600, status: "conciliado", vinculo: { tipo: "medicao", id: "med" } }),
      transaction({ id: "unallocated", descricao: "CRÉDITO SEM ORIGEM", valor: 400, status: "conciliado", rateios: [{ destino: "obra", obraId: "obra", categoria: "receita", valor: 400 }] }),
    ],
  });
  act(() => [...container.querySelectorAll("nav button")].find(item => item.textContent.startsWith("Conciliados")).click());
  const classification = name => [...container.querySelectorAll("tr.reconciliation-row")].find(row => row.textContent.includes(name)).querySelector(".reconciliation-cell--classification");
  expect(classification("CRÉDITO DA MEDIÇÃO").textContent).toContain("Recebimento de medição");
  expect(classification("CRÉDITO DA MEDIÇÃO").textContent).not.toContain("a vincular");
  expect(classification("CRÉDITO SEM ORIGEM").textContent).toContain("Recebimento de cliente a vincular");
});

it("classifica receita com busca de entrada e envia competência independente da data do extrato", async () => {
  mount({ ...base(), transacoes: [transaction({ valor: 300 })] });
  act(() => button("Classificar entrada").click());
  act(() => button("Dividir ou criar lançamento").click());
  const dialog = container.querySelector('[role="dialog"]');
  change(field("Vai para", dialog), "empresa");
  const input = field("Categoria de entrada", dialog);
  act(() => input.focus());
  expect(dialog.querySelector('[role="listbox"]').textContent).not.toContain("Salários administrativos");
  chooseCategory(input, "servicos", "Receita de serviços");
  expect(dialog.textContent).toContain("Nova receita no DRE por competência");
  change(field("Competência do novo", dialog), "2026-09");
  await act(async () => button("Confirmar conciliação").click());
  expect(mocks.command).toHaveBeenCalledWith(expect.objectContaining({
    type: "CONFIRM_ALLOCATION", payload: expect.objectContaining({ competence: "2026-09", allocations: [{ destination: "empresa", obraId: "", category: "receita_servicos", value: 300 }] }),
  }));
});

it("busca categoria personalizada da obra e limpa a seleção ao mudar para a empresa", () => {
  mount({ ...base(), transacoes: [transaction()] });
  act(() => button("Classificar saída").click());
  const dialog = container.querySelector('[role="dialog"]');
  change(field("Vai para", dialog), "obra"); change(field("Obra", dialog), "obra");
  chooseCategory(field("Categoria de saída", dialog), "ESTRUTURAL", "Concreto estrutural especial");
  expect(dialog.textContent).toContain("Compras, equipamentos e outras despesas das obras · Concreto estrutural especial");
  change(field("Vai para", dialog), "empresa");
  expect(field("Categoria de saída", dialog).value).toBe("");
  expect(button("Confirmar conciliação").disabled).toBe(true);
  act(() => field("Categoria de saída", dialog).click());
  expect(dialog.querySelector('[role="listbox"]').textContent).not.toContain("Concreto estrutural especial");
});

it("prioriza o pagamento da folha existente em vez de abrir apropriação para PIX de funcionário", async () => {
  const employee = { id: "emp", name: "José Silva", pixKey: "jose@pix.example", obra: "obra" };
  const payroll = candidate({ tipo: "tituloFolha", entidadeId: "title", pagamentoId: "paid", categoria: "mao_obra", titulo: "Folha de José Silva", score: 80 });
  mocks.point.mockReturnValue([{ emp: employee, esperado: 300, divergencia: 0, diasTrabalhados: 3, motivos: ["Nome identificado"] }]);
  mount({ ...base(), employees: [employee], titulosFolha: [{ id: "title", employeeId: "emp", status: "pago" }], transacoes: [transaction({ descricao: "PIX JOSE SILVA jose@pix.example", candidates: [payroll] })] });
  expect(button("Confirmar PIX")).toBeUndefined();
  act(() => button("Vincular existente").click());
  expect(container.querySelector('[role="dialog"]').getAttribute("aria-label")).toBe("Revisar sugestão de conciliação");
  await act(async () => button("Confirmar vínculo").click());
  expect(mocks.command).toHaveBeenCalledWith(expect.objectContaining({ type: "LINK_EXISTING_PAYMENT", payload: { transactionId: "bank", targetType: "tituloFolha", targetId: "title", paymentId: "paid" } }));
  expect(mocks.command.mock.calls.some(([command]) => command.type === "CONFIRM_ALLOCATION")).toBe(false);
});

it("filtra a fila por categoria sugerida e pesquisa nome da categoria sem acentos", () => {
  mount({ ...base(), transacoes: [
    transaction({ id: "salary", descricao: "PIX DA EQUIPE", candidates: [candidate({ categoria: "pessoal_admin", titulo: "Folha administrativa" })] }),
    transaction({ id: "energy", descricao: "DEBITO DA CONTA", candidates: [candidate({ categoria: "energia" })] }),
  ] });
  chooseCategory(field("Filtrar categoria"), "salarios", "Salários administrativos");
  expect(container.querySelectorAll("tr.reconciliation-row")).toHaveLength(1);
  expect(container.querySelector("tr.reconciliation-row").textContent).toContain("PIX DA EQUIPE");
  act(() => container.querySelector('button[aria-label="Limpar filtrar categoria"]').click());
  change(container.querySelector(".reconciliation-search input"), "eletrica");
  expect(container.querySelectorAll("tr.reconciliation-row")).toHaveLength(1);
  expect(container.querySelector("tr.reconciliation-row").textContent).toContain("DEBITO DA CONTA");
});

it("atualiza sugestões quando os títulos de folha mudam sem alterar o extrato", () => {
  const data = { ...base(), transacoes: [transaction()] };
  mocks.candidates.mockImplementation((tr, value, indices) => indices.titles?.length ? [candidate({ titulo: "Folha recém-fechada" })] : []);
  mount(data);
  expect(container.textContent).not.toContain("Folha recém-fechada");
  mount({ ...data, titulosFolha: [{ id: "new-title" }] });
  expect(container.textContent).toContain("Folha recém-fechada");
});

it("filtra conciliadas pela categoria do vínculo confirmado e ignora novas candidatas", () => {
  mount({ ...base(), despesasEmpresa: [{ id: "software-expense", categoria: "software", descricao: "Licença de projeto", valor: 300, pago: true }],
    transacoes: [transaction({ status: "conciliado", vinculo: { tipo: "despesasEmpresa", id: "software-expense", pagamentoId: "software-expense" }, candidates: [candidate({ categoria: "energia" })] })],
  });
  act(() => [...container.querySelectorAll("nav button")].find(item => item.textContent.startsWith("Conciliados")).click());
  chooseCategory(field("Filtrar categoria"), "softwares", "Softwares e assinaturas");
  expect(container.querySelectorAll("tr.reconciliation-row")).toHaveLength(1);
  act(() => container.querySelector('button[aria-label="Limpar filtrar categoria"]').click());
  chooseCategory(field("Filtrar categoria"), "energia", "Energia elétrica");
  expect(container.querySelectorAll("tr.reconciliation-row")).toHaveLength(0);
  expect(container.textContent).toContain("Nenhuma transação neste filtro");
});

it("o RH vincula pagamento legado do funcionário sem abrir o cartão de nova apropriação", async () => {
  const employee = { id: "emp", name: "José Silva", pixKey: "jose@pix.example", obra: "obra" };
  mocks.point.mockReturnValue([{ emp: employee, esperado: 300, divergencia: 0, diasTrabalhados: 3, motivos: [] }]);
  mount({ ...base(), employees: [employee], transacoes: [transaction({ descricao: "PIX JOSE SILVA jose@pix.example", candidates: [candidate({ tipo: "funcionario", entidadeId: "emp", pagamentoId: "legacy-paid", categoria: "mao_obra" })] })] }, "rh");
  act(() => button("Vincular existente").click());
  await act(async () => button("Confirmar vínculo").click());
  expect(mocks.command).toHaveBeenCalledWith(expect.objectContaining({ type: "LINK_EXISTING_PAYMENT", payload: expect.objectContaining({ targetType: "funcionario", paymentId: "legacy-paid" }) }));
});

it("filtra uma duplicidade histórica e pede conferência e motivo antes da correção", async () => {
  const paid = { categoria:"pessoal_admin", valor:980, pago:true, competencia:"2026-11", dataPagamento:"2026-11-17" };
  mount({ ...base(), despesasEmpresa:[
    { ...paid, id:"salary", descricao:"Salário de teste", fornecedor:"Pessoa Sintética" },
    { ...paid, id:"bank-expense", descricao:"Despesa gerada pelo extrato", transacaoId:"bank" },
  ], transacoes:[
    transaction({ status:"conciliado", valor:-980, data:"2026-11-17", descricao:"Pix para Pessoa Sintética",
      gerados:[{tipo:"despesasEmpresa",id:"bank-expense"}] }),
    transaction({ id:"another-payment", status:"conciliado", valor:-500, data:"2026-11-27" }),
  ]});
  act(() => [...container.querySelectorAll("nav button")].find(item => item.textContent.startsWith("Conciliados")).click());
  change(field("Motivo da revisão"),"duplicate");
  expect(container.querySelectorAll("tr.reconciliation-row")).toHaveLength(1);
  act(() => button("Revisar duplicidade").click());
  const dialog = document.querySelector('[role="dialog"][aria-modal="true"]');
  expect(dialog.textContent).toContain("Impacto da correção");
  expect(dialog.textContent).toContain("Salário de teste");
  expect(button("Corrigir duplicidade",dialog).disabled).toBe(true);
  act(() => dialog.querySelector('input[type="checkbox"]').click());
  expect(button("Corrigir duplicidade",dialog).disabled).toBe(true);
  change(field("Motivo da correção",dialog),"Comprovante conferido");
  await act(async () => button("Corrigir duplicidade",dialog).click());
  expect(mocks.command).toHaveBeenCalledWith(expect.objectContaining({
    type:"REPAIR_COMPANY_EXPENSE_DUPLICATE", payload:{transactionId:"bank",targetId:"salary",generatedId:"bank-expense",reason:"Comprovante conferido"},
  }));
});

it("exige revisão explícita de valor e data coincidentes antes de classificar outra despesa", async () => {
  mount({ ...base(),
    despesasEmpresa:[{id:"salary", descricao:"Salário de teste", categoria:"pessoal_admin", valor:300, pago:true, competencia:"2026-10", dataPagamento:"2026-10-15"}],
    transacoes:[transaction()],
  });
  expect(button("Conferir pagamentos existentes")).toBeTruthy();
  act(() => container.querySelector('button[aria-label="Mostrar outras ações de MOVIMENTO TESTE"]').click());
  act(() => button("Dividir entre obras").click());
  const allocationDialog = () => container.querySelector('[role="dialog"][aria-label="Classificar movimento"]');
  let dialog = allocationDialog();
  expect(button("Confirmar conciliação",dialog).disabled).toBe(true);
  expect(dialog.querySelector('input[type="checkbox"]').disabled).toBe(true);
  act(() => button("Conferir pagamentos existentes",dialog).click());
  const comparison = document.querySelector('[role="dialog"][aria-modal="true"]');
  expect(comparison.textContent).toContain("Salário de teste");
  act(() => button("Cancelar",comparison).click());
  dialog = allocationDialog();
  act(() => dialog.querySelector('input[type="checkbox"]').click());
  expect(button("Confirmar conciliação",dialog).disabled).toBe(false);
  await act(async () => button("Confirmar conciliação",dialog).click());
  expect(mocks.command).toHaveBeenCalledWith(expect.objectContaining({
    type:"CONFIRM_ALLOCATION", payload:expect.objectContaining({transactionId:"bank",duplicateReviewIds:["salary"]}),
  }));
});

it("prioriza a ação do movimento e reúne consultas auxiliares sem gravar",()=>{
 mount({...base(),transacoes:[transaction()]});
 const commands=container.querySelector('[aria-label="Comandos da conciliação"]');
 expect(commands.querySelector('button[aria-controls]')?.textContent).toContain('Filtros');
 const tools=[...container.querySelectorAll('details')].find(node=>node.querySelector('summary')?.textContent.startsWith('Extratos, regras e histórico'));
 expect(tools.open).toBe(false);
 expect(tools.textContent).toContain('Abrir piloto de conferência');
 const actions=container.querySelector('.reconciliation-actions__primary');
 expect(actions.firstElementChild.textContent).toContain('Classificar saída');
 expect(actions.children).toHaveLength(2);
 act(()=>actions.children[1].click());
 expect([...container.querySelectorAll('.reconciliation-actions__secondary button')][0].textContent).toBe('Comparar e buscar');
 expect(button('Selecionar todas')).toBeUndefined();
 expect(mocks.command).not.toHaveBeenCalled();expect(update).not.toHaveBeenCalled();
});

const importFile=async(name,content)=>{
 const input=container.querySelector('input[type="file"]');
 Object.defineProperty(input,"files",{configurable:true,value:[new File([content],name)]});
 await act(async()=>{input.dispatchEvent(new Event("change",{bubbles:true}));});
};
const importPreview=()=>vi.waitFor(async()=>{
 await act(async()=>{});
 const preview=document.querySelector(".financial-preview");
 expect(preview).toBeTruthy();
 return preview;
},{timeout:15000});
const csv="Data;Histórico;Valor\n01/12/2026;PIX fornecedor;-1.234,56\n02/12/2026;PIX cliente;2.000,00\n03/12/2026;Saldo do dia;765,44\n";

it("importa CSV pela prévia, envia os valores conferidos e reconhece a reimportação do mesmo arquivo",async()=>{
 mount(base());
 await importFile("extrato.csv",csv);
 let preview=await importPreview();
 expect(preview.textContent).toContain("PIX fornecedor");
 expect(preview.textContent).toContain("Linha de saldo ou total");
 await act(async()=>button("Importar 2 novos movimentos",preview).click());
 expect(mocks.bank).toHaveBeenCalledTimes(1);
 const command=mocks.bank.mock.calls[0][0]();
 expect(command.type).toBe(BANK_TRANSACTION_COMMAND.BANK_TRANSACTIONS_IMPORTED);
 expect(command.payload.transactions.map(row=>[row.data,row.valor,row.direcao,row.metadadosImportacao.linha])).toEqual([
  ["2026-12-01",-1234.56,"saida",2],["2026-12-02",2000,"entrada",3]]);

 const stored=applyBankTransactionCommand(base(),{...command,actorId:"fin"});
 expect(stored.ok).toBe(true);
 mount(stored.data);
 await importFile("renomeado.csv",csv);
 preview=await vi.waitFor(async()=>{await act(async()=>{});const node=document.querySelector(".financial-preview");expect(node?.textContent).toContain("2 duplicados");return node;});
 expect(button("Importar 0 novos movimentos",preview).disabled).toBe(true);
});

it("bloqueia o CSV com valor ilegível e mostra o texto do arquivo",async()=>{
 mount(base());
 await importFile("extrato.csv","Data;Histórico;Valor\n01/12/2026;PIX;1,234\n");
 const preview=await importPreview();
 expect(preview.textContent).toContain("1,234");
 expect(preview.textContent).toContain("Inválida — corrija o arquivo");
 expect(preview.textContent).not.toContain("NaN");
});

it("não oferece .xls antigo e explica como converter quando ele é escolhido",async()=>{
 mount(base());
 expect(container.querySelector('input[type="file"]').accept.split(",")).toEqual([".ofx",".qfx",".csv",".xlsx"]);
 await importFile("extrato.xls",new Uint8Array([0xD0,0xCF,0x11,0xE0]));
 await vi.waitFor(()=>expect(toast).toHaveBeenCalledWith(expect.stringMatching(/\.xls antigo.*\.csv/),"error"));
 expect(document.querySelector(".financial-preview")).toBeNull();
});

it("continua lendo XLSX, inclusive quando o arquivo vem com a extensão .xls",async()=>{
 const {workbookFromTables}=await import("../../lib/spreadsheet.js");
 const bytes=await workbookFromTables([{nome:"Extrato",colunas:[{titulo:"Data"},{titulo:"Histórico"},{titulo:"Valor"}],linhas:[["01/12/2026","PIX planilha","-1.234,56"]]}]).xlsx.writeBuffer();
 for(const name of ["extrato.xlsx","extrato.xls"]){
  if(root)act(()=>root.unmount());container?.remove();root=null;
  mount(base());
  await importFile(name,bytes);
  const preview=await importPreview();
  expect(preview.textContent).toContain("PIX planilha");
  expect(preview.textContent).toContain("1.234,56");
 }
},60000);

// FI-5..FI-8: ação em massa fora da barra, data com ano, saída com sinal e indicadores neutros na faixa única.
it("leva Ignorar fila ao menu da fila e mostra data com ano e saída com sinal",()=>{
 mount({...base(),transacoes:[transaction()]});
 const commands=container.querySelector('[aria-label="Comandos da conciliação"]');
 const ignoreAll=[...commands.querySelectorAll("button")].find(item=>item.textContent.startsWith("Ignorar fila de revisão"));
 expect(ignoreAll.closest("details.record-more")).toBeTruthy();
 expect(ignoreAll.closest("details").querySelector("summary").getAttribute("aria-label")).toBe("Mais ações da fila");
 act(()=>ignoreAll.click());
 expect(document.querySelector('[role="dialog"]')?.textContent).toContain("Ignorar fila de revisão");
 act(()=>button("Cancelar",document.querySelector('[role="dialog"]')).click());
 expect(mocks.bank).not.toHaveBeenCalled();
 const row=container.querySelector(".reconciliation-table tbody tr");
 expect(row.querySelector(".reconciliation-cell--date").textContent).toBe("15/10/2026");
 expect(row.querySelector(".reconciliation-cell--value").textContent).toMatch(/^-R\$\s?300,00$/);
 const primary=row.querySelector(".reconciliation-actions__primary");
 expect([...primary.querySelectorAll("button")].map(b=>b.textContent)).not.toContain("Documentos do movimento");
});
it("resume a fila na faixa única sem pintar zero e sem chamar ignorados de conciliados",()=>{
 mount({...base(),transacoes:[transaction(),transaction({id:"ign",status:"ignorado"})]});
 const strip=container.querySelector('dl.mrc-kpi-strip[aria-label="Resumo da conciliação"]');
 const items=[...strip.querySelectorAll(".mrc-kpi-strip__item")];
 expect(items.map(item=>item.querySelector("dt").textContent)).toEqual(["A revisar","Revisado"]);
 expect(items[0].getAttribute("data-tone")).toBe("warning");
 expect(items[1].hasAttribute("data-tone")).toBe(false);
 expect(items[1].textContent).toContain("50%");
 expect(items[1].textContent).toContain("1 conciliado ou ignorado de 2");
 expect(items[0].textContent).toMatch(/1 movimento · Entradas R\$\s[\d.,]+ · Saídas R\$\s[\d.,]+/);
});

// FI-R1: o botão do menu some quando o "⋯" fecha; Esc e Cancelar devolvem o foco ao resumo do menu.
it.each(["Escape","Cancelar"])("ao fechar Ignorar fila com %s, o foco volta ao ⋯ da fila",async modo=>{
 mount({...base(),transacoes:[transaction()]});
 const menu=container.querySelector('details.reconciliation-queue-more');
 const summary=menu.querySelector("summary");
 act(()=>{menu.open=true;});
 const ignoreAll=[...menu.querySelectorAll("button")].find(item=>item.textContent.startsWith("Ignorar fila de revisão"));
 act(()=>{ignoreAll.focus();ignoreAll.click();});
 expect(menu.open).toBe(false);
 const dialog=document.querySelector('[role="dialog"]');
 expect(dialog.textContent).toContain("Ignorar fila de revisão");
 if(modo==="Escape")act(()=>{window.dispatchEvent(new KeyboardEvent("keydown",{key:"Escape",bubbles:true}));});
 else act(()=>button("Cancelar",dialog).click());
 expect(document.querySelector('[role="dialog"]')).toBeNull();
 expect(document.activeElement).toBe(summary);
});

// A pergunta não para a página: desistir não grava e, ao confirmar, a gravação parte dos dados atuais.
const abrirDados=()=>{const tab=[...container.querySelectorAll("nav button")].find(item=>item.textContent.startsWith("Fechamento"));expect(tab).toBeTruthy();act(()=>tab.click());};
it("reabrir fechamento exige motivo e grava sobre os dados atuais", async () => {
  const fechamento={id:"f",contaBancariaId:"c",dataInicio:"2026-10-01",dataFim:"2026-10-15",status:"fechado",pendencias:[]};
  const data={...base(),contasBancarias:[{id:"c",nome:"Conta principal",ativa:true}],fechamentosBancarios:[fechamento]};
  const prompt=vi.spyOn(window,"prompt").mockReturnValueOnce(null).mockReturnValueOnce("  Extrato corrigido  ");
  mount(data); abrirDados();
  await act(async()=>button("Reabrir").click());
  expect(prompt.mock.calls[0][0]).toContain("Conta principal");
  expect(update).not.toHaveBeenCalled();
  await act(async()=>button("Reabrir").click());
  const next=update.mock.calls[0][0]({...data,obras:[{id:"nova"}]});
  expect(next.obras).toEqual([{id:"nova"}]);
  expect(next.fechamentosBancarios[0]).toMatchObject({status:"reaberto",motivoReabertura:"Extrato corrigido",reabertoPorId:"operator"});
  prompt.mockRestore();
});

it("fechar o período não esconde pendências que chegaram durante a pergunta", async () => {
  const data={...base(),contasBancarias:[{id:"c",nome:"Conta principal",ativa:true,criadoEm:"2020-01-01"}],transacoes:[transaction({contaBancariaId:"c",data:"2020-01-02"})]};
  const confirm=vi.spyOn(window,"confirm").mockReturnValue(true);
  const chegou={...data,transacoes:[...data.transacoes,transaction({id:"novo",contaBancariaId:"c",data:"2020-01-02"})]};
  let gravado; update.mockImplementation(next=>{gravado=next(chegou);return Promise.resolve({ok:true});});
  mount(data); abrirDados();
  act(()=>button("Fechar período · Conta principal").click());
  await act(async()=>[...container.querySelectorAll("button")].filter(b=>b.textContent.trim()==="Fechar período").at(-1).click());
  expect(confirm.mock.calls[0][0]).toContain("1 transação pendente");
  expect(gravado).toBe(chegou);
  expect(toast).toHaveBeenLastCalledWith(expect.stringContaining("Chegaram novas pendências"),"warn");
  update.mockImplementation(next=>{gravado=next(data);return Promise.resolve({ok:true});});
  await act(async()=>[...container.querySelectorAll("button")].filter(b=>b.textContent.trim()==="Fechar período").at(-1).click());
  expect(gravado.fechamentosBancarios).toHaveLength(1);
  expect(gravado.fechamentosBancarios[0]).toMatchObject({status:"fechado",pendencias:["bank"],debitosCentavos:30000});
  confirm.mockRestore();
});

it("sem extrato importado, o vazio leva à importação", () => {
  mount(base());
  expect(container.textContent).toContain("Nenhum extrato importado");
  const importar=()=>[...container.querySelectorAll("button")].filter(b=>b.textContent.trim()==="Importar extrato");
  expect(importar()).toHaveLength(2);
  mount({...base(),transacoes:[transaction({status:"conciliado"})]});
  expect(container.textContent).not.toContain("Nenhum extrato importado");
  expect(importar()).toHaveLength(1);
});
it("pergunta antes de apropriar quando a obra já tem documento em aberto do mesmo valor", async () => {
  const confirm=vi.spyOn(window,"confirm").mockReturnValueOnce(false).mockReturnValueOnce(true);
  mount({...base(),transacoes:[transaction()],fornecedores:[{id:"f1",nome:"Cimentos Silva"}],
    notasFiscais:[{id:"n1",numero:"10",obraId:"obra",fornecedorId:"f1",status:"recebida",valorBruto:300,valorLiquido:300,pagamentos:[]}]});
  act(()=>button("Classificar saída").click());
  const dialog=container.querySelector('[role="dialog"]');
  if(field("Vai para",dialog).value!=="obra")change(field("Vai para",dialog),"obra");
  const obra=field("Obra",dialog);if(obra)change(obra,"obra");
  chooseCategory(field("Categoria de saída",dialog),"concreto","Concreto estrutural especial");
  await act(async()=>button("Confirmar conciliação").click());
  expect(confirm.mock.calls[0][0]).toContain("NF 10");
  expect(mocks.command).not.toHaveBeenCalled();
  await act(async()=>button("Confirmar conciliação").click());
  expect(mocks.command).toHaveBeenCalledWith(expect.objectContaining({type:"CONFIRM_ALLOCATION"}));
  confirm.mockRestore();
});

it("ordena a fila por valor e por data e volta à ordem de prioridade",()=>{
 mount({...base(),transacoes:[transaction({id:"a",descricao:"MEDIO",valor:-200,data:"2026-10-15"}),transaction({id:"b",descricao:"MAIOR",valor:900,data:"2026-10-10"}),transaction({id:"c",descricao:"MENOR",valor:-50,data:"2026-10-20"})]});
 const nomes=()=>[...container.querySelectorAll(".reconciliation-movement__name")].map(node=>node.textContent);
 const ordenar=nome=>act(()=>[...container.querySelectorAll("th button")].find(b=>b.textContent.startsWith(nome)).click());
 const inicial=nomes();
 ordenar("Valor");expect(nomes()).toEqual(["MAIOR","MEDIO","MENOR"]);
 expect(container.querySelector('th[aria-sort="descending"]').textContent).toContain("Valor");
 ordenar("Valor");expect(nomes()).toEqual(["MENOR","MEDIO","MAIOR"]);
 ordenar("Valor");expect(nomes()).toEqual(inicial);
 ordenar("Data");expect(nomes()).toEqual(["MENOR","MEDIO","MAIOR"]);
 expect(mocks.command).not.toHaveBeenCalled();
});

it("o vazio do filtro oferece Limpar filtros e devolve a fila",()=>{
 mount({...base(),transacoes:[transaction()]});
 const busca=field("Buscar na conciliação");
 act(()=>{Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,"value").set.call(busca,"inexistente");busca.dispatchEvent(new Event("input",{bubbles:true}));});
 expect(container.querySelectorAll("tr.reconciliation-row")).toHaveLength(0);
 expect(container.textContent).toContain("Nenhuma transação neste filtro");
 act(()=>button("Limpar filtros").click());
 expect(container.querySelectorAll("tr.reconciliation-row")).toHaveLength(1);
 expect(field("Buscar na conciliação").value).toBe("");
});

const outrasAcoes=rotulo=>{
 const linha=[...container.querySelectorAll("tr.reconciliation-row")].find(row=>row.textContent.includes("MOVIMENTO TESTE"));
 act(()=>linha.querySelector('button[aria-label^="Mostrar outras ações"]').click());
 act(()=>button(rotulo,linha).click());
 return [...document.querySelectorAll('[role="dialog"]')].at(-1);
};
const opcao=(dialog,texto)=>[...dialog.querySelectorAll("label")].find(item=>item.textContent.includes(texto)).querySelector("input");
const par=()=>({...base(),transacoes:[transaction(),transaction({id:"par",valor:300,descricao:"OUTRA PONTA"})]});

it("transferência: escolher não grava; só Confirmar envia as duas pontas",async()=>{
 mocks.command.mockResolvedValue({ok:true,data:par()});
 mount(par());
 const dialog=outrasAcoes("Transferência");
 expect(button("Confirmar transferência",dialog).disabled).toBe(true);
 await act(async()=>opcao(dialog,"OUTRA PONTA").click());
 expect(mocks.command).not.toHaveBeenCalled();
 expect(dialog.textContent).toMatch(/Saída de R\$\s300,00/);
 expect(dialog.textContent).toMatch(/Entrada de R\$\s300,00/);
 await act(async()=>button("Confirmar transferência",dialog).click());
 expect(mocks.command).toHaveBeenCalledWith(expect.objectContaining({type:"CONFIRM_TRANSFER",payload:expect.objectContaining({transactionId:"bank",counterpartyTransactionId:"par"})}));
});

it("estorno sem origem é escolhido, confirmado e avisado como tal",async()=>{
 mocks.command.mockResolvedValue({ok:true,data:par()});
 mount(par());
 const dialog=outrasAcoes("Estorno");
 await act(async()=>opcao(dialog,"Sem origem localizada").click());
 expect(mocks.command).not.toHaveBeenCalled();
 await act(async()=>button("Confirmar estorno",dialog).click());
 expect(mocks.command).toHaveBeenCalledWith(expect.objectContaining({type:"CONFIRM_REVERSAL",payload:expect.objectContaining({transactionId:"bank",originalTransactionId:""})}));
 expect(toast).toHaveBeenLastCalledWith("Estorno registrado sem movimento de origem.");
});

it("a sugestão para as próximas vezes é uma caixa de seleção de verdade",()=>{
 mount({...base(),transacoes:[transaction()]});
 act(()=>button("Classificar saída").click());
 const caixa=field("Sugerir esta classificação") || [...container.querySelectorAll('input[type="checkbox"]')].find(item=>item.closest("label")?.textContent.includes("Sugerir esta classificação"));
 expect(caixa.type).toBe("checkbox");
 act(()=>caixa.click());
 expect(field("Quando a descrição contiver")).toBeTruthy();
});

it("conta sem nome e regra incompleta marcam o campo e não gravam",()=>{
 mount(base());
 act(()=>button("Extratos · 0").click());
 act(()=>button("Nova conta").click());
 act(()=>button("Salvar").click());
 expect(field("Nome / apelido").getAttribute("aria-invalid")).toBe("true");
 change(field("Nome / apelido"),"Inter");
 expect(field("Nome / apelido").getAttribute("aria-invalid")).toBeNull();
 act(()=>button("Regras").click());
 act(()=>button("Nova regra").click());
 act(()=>button("Salvar regra").click());
 expect(field("Quando a descrição contiver").getAttribute("aria-invalid")).toBe("true");
 expect(update).not.toHaveBeenCalled();
});

it("nova parcela: valida no campo e repete a mesma chave quando o servidor não responde",async()=>{
 mocks.bank.mockResolvedValue({ok:false,reason:"Sem resposta"});
 mount({...base(),transacoes:[transaction({valor:300})]});
 act(()=>button("Classificar entrada").click());
 act(()=>button("Confirmar entrada").click());
 expect(field("Obra",container.querySelector('[role="dialog"]')).getAttribute("aria-invalid")).toBe("true");
 change(field("Obra",container.querySelector('[role="dialog"]')),"obra");
 act(()=>button("Cadastrar parcela desta obra").click());
 await act(async()=>button("Cadastrar e selecionar").click());
 expect(mocks.bank).not.toHaveBeenCalled();
 expect(field("Identificação da parcela").getAttribute("aria-invalid")).toBe("true");
 change(field("Identificação da parcela"),"H-02");
 await act(async()=>button("Cadastrar e selecionar").click());
 await act(async()=>button("Cadastrar e selecionar").click());
 change(field("Identificação da parcela"),"H-03");
 await act(async()=>button("Cadastrar e selecionar").click());
 const enviados=mocks.bank.mock.calls.map(([fazer])=>fazer({}));
 expect(enviados[1]).toEqual(enviados[0]);
 expect(enviados[2].idempotencyKey).not.toBe(enviados[0].idempotencyKey);
});

it("a conta escolhida vale para indicadores, contagens das abas e fila; a nota diz a conta e a Obra em foco não filtra",()=>{
  const data={...base(),contasBancarias:[{id:"inter",nome:"Inter",ativa:true},{id:"caixa",nome:"Caixa",ativa:true}],
    transacoes:[transaction({id:"i1",contaBancariaId:"inter",valor:-100,descricao:"PIX INTER"}),transaction({id:"c1",contaBancariaId:"caixa",valor:-300,descricao:"PIX CAIXA"}),transaction({id:"c2",contaBancariaId:"caixa",valor:-50,descricao:"TARIFA CAIXA",status:"conciliado"})]};
  mount(data);
  const kpis=()=>container.querySelector(".reconciliation-kpis");
  const note=()=>container.querySelector("#conc-escopo");
  expect(kpis().getAttribute("aria-describedby")).toBe("conc-escopo");
  expect(note().textContent).toBe("Escopo: Todas as contas · A Obra em foco não filtra esta tela");
  expect(kpis().textContent).toMatch(/A revisarR\$\s400,00/);
  expect(kpis().textContent).toContain("1 conciliado ou ignorado de 3");
  change(field("Conta"),"inter");
  expect(note().textContent).toBe("Escopo: Conta Inter · A Obra em foco não filtra esta tela");
  expect(kpis().textContent).toMatch(/A revisarR\$\s100,00/);
  expect(kpis().textContent).toContain("0 conciliados ou ignorados de 1");
  expect(button("Revisar · 1")).toBeTruthy();
  expect(button("Conciliados · 0")).toBeTruthy();
  const rows=[...container.querySelectorAll(".reconciliation-table tbody tr")];
  expect(rows.map(row=>row.textContent.includes("PIX INTER"))).toEqual([true]);
  // A conta não fica escondida no painel de filtros da fila: sai de lá.
  expect([...container.querySelectorAll('[role="group"][aria-label="Comandos da conciliação"] label')].some(label=>label.textContent.startsWith("Conta"))).toBe(false);
  change(field("Conta"),"");
  expect(kpis().textContent).toMatch(/A revisarR\$\s400,00/);
  expect(update).not.toHaveBeenCalled();expect(mocks.command).not.toHaveBeenCalled();
});

it("o topo diz que a conciliação é da empresa, sem escolha de obra",async()=>{
  const {WorkContextStamp}=await import("../workflow/WorkContextStamp.jsx");
  const topo=document.createElement("div");document.body.append(topo);const raiz=createRoot(topo);
  mount(base());
  act(()=>raiz.render(<WorkContextStamp obras={base().obras}/>));
  expect(topo.textContent).toBe("EscopoEmpresa · todas as obras");
  expect(topo.querySelector("select")).toBeNull();
  act(()=>raiz.unmount());topo.remove();
});

const dadosLote=()=>({...base(),contasBancarias:[{id:"inter",nome:"Inter",ativa:true},{id:"caixa",nome:"Caixa",ativa:true}],
  transacoes:["i1","c1"].map(id=>transaction({id,contaBancariaId:id==="i1"?"inter":"caixa",descricao:id==="i1"?"PIX INTER":"PIX CAIXA",elegivelLote:true,
    acaoRecomendada:"VINCULAR_PAGAMENTO_EXISTENTE",candidates:[candidate({entidadeId:`exp-${id}`})]}))});
const confirmarLote=async rotulo=>{
  act(()=>button(rotulo).click());
  const dialogo=container.querySelector('[role="dialog"]');
  await act(async()=>[...dialogo.querySelectorAll("button")].find(item=>item.textContent.startsWith("Confirmar ")).click());
  return dialogo;
};
const idsConfirmados=()=>mocks.command.mock.calls.map(([comando])=>comando.payload.transactionId);

it("com uma conta escolhida, o lote mostra, conta e confirma só as transações dela",async()=>{
  mount(dadosLote());
  change(field("Conta"),"inter");
  expect(button("Revisar e confirmar em lote · 1")).toBeTruthy();
  expect([...container.querySelectorAll("button")].some(item=>item.textContent.includes("todas as contas"))).toBe(false);
  act(()=>button("Revisar e confirmar em lote · 1").click());
  const dialogo=container.querySelector('[role="dialog"]');
  expect(dialogo.getAttribute("aria-label")).toBe("Revisar e confirmar em lote · 1 transação");
  expect(dialogo.textContent).toContain("Só da conta Inter.");
  expect(dialogo.textContent).toContain("PIX INTER");
  expect(dialogo.textContent).not.toContain("PIX CAIXA");
  await act(async()=>button("Confirmar 1 selecionada",dialogo).click());
  expect(idsConfirmados()).toEqual(["i1"]);
});

it("com Todas as contas, o lote reúne e confirma as transações de todas as contas",async()=>{
  mount(dadosLote());
  const dialogo=await confirmarLote("Revisar e confirmar em lote · 2");
  expect(dialogo.textContent).toContain("PIX INTER");
  expect(dialogo.textContent).toContain("PIX CAIXA");
  expect(dialogo.textContent).not.toContain("Só da conta");
  expect(idsConfirmados().sort()).toEqual(["c1","i1"]);
});

it("conta salva que não existe mais volta a Todas as contas",()=>{
  const data={...base(),contasBancarias:[{id:"inter",nome:"Inter",ativa:true}],transacoes:[transaction({id:"i1",contaBancariaId:"inter"})]};
  const views=new Map([[JSON.stringify(["conc","","accountFilter"]),"conta-apagada"]]);
  mount(data,"admin",{views});
  expect(container.querySelector("#conc-escopo").textContent).toBe("Escopo: Todas as contas · A Obra em foco não filtra esta tela");
  expect(field("Conta").value).toBe("");
  expect(container.querySelectorAll(".reconciliation-table tbody tr")).toHaveLength(1);
});
