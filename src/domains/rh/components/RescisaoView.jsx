import { valorPorExtenso } from '../valor-por-extenso.js';
import { contar } from "../../../design-system/copy.js";
import {openReportPreview} from '../../../reports/report-preview.js';
import {useUnsavedChanges} from '../../../features/workflow/useUnsavedChanges.js';
// ===================================================================
// RescisaoView — tela "Cálculo de Rescisão", extraída de
// src/LegacyApp.jsx em 2026-08-20, mesma técnica já usada para os
// módulos anteriores (verbatim, mesma camada de dados, sem nova
// migration/RLS). Ver docs/PLANO_REDUCAO_LEGACYAPP_SUPABASE.md.
// ===================================================================

import { useEffect, useRef, useState } from "react";
import { useBreakpoint } from "../../../hooks/useBreakpoint";
import { Badge, Btn, Ic, Inp, Modal, PageHero, Sel, TabRow } from "../../../legacy/ui.jsx";
import { EmptyState } from "../../../design-system/patterns/FeedbackState.jsx";
import { formatBrazilianDocument } from "../../data/brazilian-documents";
import { avisoCPF } from "../employee-edit-draft.js";
import { Checkbox } from "../../../design-system/primitives/Checkbox.jsx";
import { Combobox } from "../../../design-system/primitives/Combobox.jsx";
import { RecordMore } from "../../../design-system/primitives/RecordMore.jsx";
import { RecordAction } from "../../../design-system/primitives/RecordAction.jsx";
import { confirmar } from "../../../design-system/confirmacao.js";
import { chaveDaTentativa } from "../../../lib/tentativa.js";
import { useWorkspaceState } from "../../../navigation/workspace-session.jsx";
import { escapeHtml, fmt, fmtDateFull, today, uid } from "../../../legacy/format.js";
import { OPERATIONAL_COMMAND } from "../../sync/operational-commands";
import { advanceBalance } from "../advance-commands";
import {
  calculateRescission, rescissionBase, RESCISSION_TYPE_LABEL, RESCISSION_TYPES,
} from "../rescission-calculations";
import { isRescissionActive } from "../rescission-commands";

const formatarMeses = (meses, casas = 2) => Number(meses).toLocaleString("pt-BR", { minimumFractionDigits: casas, maximumFractionDigits: casas });
const CAIXA = {background:"var(--arcd-surface-card)",border:"var(--arcd-border-width) solid var(--arcd-border-default)",padding:"var(--arcd-space-3)",borderRadius:"var(--arcd-box-radius)",display:"flex",flexDirection:"column",gap:"var(--arcd-space-2)"};
const AVISO = {display:"flex",flexWrap:"wrap",alignItems:"center",gap:"var(--arcd-space-2)",fontSize:"var(--arcd-type-label)"};
const TITULO = {fontSize:"var(--arcd-type-label)",fontWeight:"var(--arcd-font-weight-semibold)",color:"var(--arcd-text-primary)"};
const NOTA = {fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-secondary)"};
const cancelada = registro => String(registro.status||"").toLowerCase()==="cancelada";
// Verbas que só se definem com o motivo: ficam desmarcadas e bloqueadas até ele ser escolhido.
const VERBAS_DO_MOTIVO = ["incluir13", "incluirFerias", "incluirAviso"];
const ESCOLHA_O_MOTIVO = "Escolha o motivo da rescisão para liberar.";

function Rescisao({ data, showToast, currentUser, dispatchCommand }) {
  const { formGrid, isDesktop } = useBreakpoint();
  const campos = useRef({});
  const envio = useRef(""), tentativa = useRef(null);
  const campo = k => el => { campos.current[k] = el; };
  const emptyForm = {
    empId: "", empName: "", empCPF: "", empFuncao: "", obraId: "", obraName: "",
    admissao: "", demissao: today(), valorMensal: "", diasNoMes: "",
    tipo: "",
    // Preenchido por selectEmp() quando o funcionário já tem terminationType
    // registrado em Equipe, só para controlar a nota "herdado" abaixo do
    // campo - nunca trava o campo, o usuário pode sobrescrever livremente.
    tipoHerdado: "",
    valorFixoAcordo: "",
    incluirSaldo: true, incluir13: true, incluirFerias: true,
    incluirAviso: false, avisoDias: "", // vazio = dias sugeridos pelo tempo de casa
    descAdiantamento: "", descOutros: "", obsDesc: "",
    obs: "",
  };

  const [form, setForm]       = useState(emptyForm);
  const [history, setHistory] = useWorkspaceState("resc", "history", false); // aba Histórico
  const [salva, setSalva] = useState("");
  const [busca, setBusca] = useWorkspaceState("resc", "search", "");
  const [situacao, setSituacao] = useWorkspaceState("resc", "status", "todas");
  const [erroMotivo, setErroMotivo] = useState("");
  const [salvando, setSalvando] = useState(false);
  const [rescCancelModal, setRescCancelModal] = useState(null);
  const [rescCancelReason, setRescCancelReason] = useState("");
  // Protege a saída da tela com rascunho; Limpar cálculo pergunta pela confirmação da base.
  useUnsavedChanges(form,()=>{envio.current="";setForm(emptyForm);},{identity:"rescission-calculation",busy:salvando,naTela:true});
  const F = k => v => setForm(f => ({ ...f, [k]: v }));
  // Pedido do responsável em 26/12/2026: na justa causa, 13º e férias proporcionais vêm
  // desmarcados ao escolher o motivo; quem preenche pode marcá-los à mão. Ao sair da justa
  // causa, voltam ao padrão marcado. Só muda o padrão das caixas, não o cálculo.
  const comMotivo = (f, tipo) => {
    if (tipo === f.tipo) return { ...f, tipo };
    if (tipo === "justa_causa") return { ...f, tipo, incluir13: false, incluirFerias: false };
    if (f.tipo === "justa_causa") return { ...f, tipo, incluir13: true, incluirFerias: true }; // inclusive ao limpar o motivo
    return { ...f, tipo };
  };
  const escolherMotivo = tipo => setForm(f => comMotivo(f, tipo));
  // Depois de salvar, o foco vai para o registro no histórico, onde está Gerar PDF.
  useEffect(() => { if (history && salva) { campos.current[salva]?.focus(); setSalva(""); } }, [history, salva]);
  const semHerdado = f => f.tipoHerdado && f.tipoHerdado === f.tipo ? "" : f.tipo;

  // Ao selecionar funcionário da lista
  const selectEmp = empId => {
    if (empId !== form.empId) envio.current = "";
    if (!empId) { setForm(f => comMotivo({ ...f, empId:"", empName:"", empCPF:"", empFuncao:"", obraId:"", obraName:"", admissao:"", valorMensal:"", diasNoMes:"", tipoHerdado:"" }, semHerdado(f))); return; }
    const emp = data.employees.find(e => e.id === empId);
    if (!emp) return;
    const obra = data.obras.find(o => o.id === emp.obra);
    // Decisão do responsável em 26/12/2026: o desconto sugerido é o saldo, sem as
    // parcelas de folhas já fechadas (e sem adiantamento cancelado, achado de 20/08/2026).
    const pendAdv = advanceBalance(data, empId).saldo;
    // O motivo de desligamento registrado em Equipe já é salvo no vocabulário
    // de RESCISSION_TYPES (ver DISMISSAL_TO_RESCISSION_TYPE), então pode ser
    // herdado diretamente aqui. Só funcionários desligados depois desta
    // mudança têm o campo - registros antigos ficam sem herança, sem
    // migração retroativa.
    const tipoHerdado = RESCISSION_TYPES.some(item => item.v === emp.terminationType) ? emp.terminationType : "";
    // Trocar de pessoa recomeça o cálculo: dias, descontos e observações são de quem estava antes.
    setForm(f => {
      const base = f.empId && f.empId !== empId ? { ...emptyForm, demissao: f.demissao } : f;
      return comMotivo({
        ...base,
        empId, empName: emp.name, empCPF: emp.cpf||"",
        empFuncao: emp.role||"", obraId: obra?.id||"", obraName: obra?.name||"",
        admissao: emp.startDate||"",
        valorMensal: String(rescissionBase(emp, f.demissao || today()).valor),
        descAdiantamento: pendAdv > 0 ? String(pendAdv) : "",
        tipoHerdado,
      }, tipoHerdado || semHerdado(f));
    });
  };

  const calc = calculateRescission(form);
  // De onde vieram as sugestões: só texto, nenhum deles preenche campo nem muda o cálculo.
  const cadastro = data.employees.find(e => e.id === form.empId);
  const base = cadastro && rescissionBase(cadastro, form.demissao || today());
  const adiant = cadastro && advanceBalance(data, cadastro.id);
  const erroRescisao = form.admissao && form.demissao && form.demissao < form.admissao ? "A rescisão não pode ser anterior à admissão." : "";
  const erroDias = form.diasNoMes !== "" && !(Number(form.diasNoMes) >= 0 && Number(form.diasNoMes) <= 31) ? "Informe de 0 a 31 dias." : "";
  // Mesmo teste do cálculo e do servidor: só um motivo da lista libera as verbas (tipo legado fica bloqueado).
  const motivoValido = RESCISSION_TYPES.some(item => item.v === form.tipo);
  const usaSaldo = form.tipo !== "acordo_interno" && form.incluirSaldo;
  // Sem trabalhador, só o primeiro passo: os outros campos quase todos vêm do cadastro.
  const pendencias = !form.empName.trim() ? [["empId", "Escolha o funcionário ou informe o nome."]] : [
    !form.admissao && ["admissao", "Informe a data de admissão."],
    !form.demissao && ["demissao", "Informe a data de rescisão."],
    erroRescisao && ["demissao", erroRescisao],
    !(Number(form.valorMensal) > 0 || Number(form.valorFixoAcordo) > 0) && ["valorMensal", "Informe o valor mensal."],
    !motivoValido && ["tipo", "Escolha o motivo da rescisão."],
    usaSaldo && String(form.diasNoMes) === "" && ["diasNoMes", "Informe os dias trabalhados no mês ou desmarque Saldo de salário."],
    usaSaldo && erroDias && ["diasNoMes", `Dias trabalhados no mês: ${erroDias.toLowerCase()}`],
  ].filter(Boolean);
  const avisoAplica = ["sem_justa_causa", "acordo_mutuo"].includes(form.tipo);
  const verbaLiberada = key => key === "incluirAviso" ? avisoAplica : !VERBAS_DO_MOTIVO.includes(key) || motivoValido;
  const temDados = JSON.stringify(form) !== JSON.stringify(emptyForm);
  // Avulsa (sem funcionário da lista) não tem trava por pessoa no servidor: o id do envio sem resposta
  // vale até o registro aparecer no Histórico, e digitar de novo não cria outra rescisão.
  const confirmado = () => (data.rescisoes || []).some(r => r.id === envio.current);
  const limparCalculo = async () => {
    if (salvando) return;
    if (temDados && !await confirmar({ title: "Limpar cálculo?", description: `Limpa só o rascunho. Rescisões do histórico são preservadas.${envio.current ? " O último envio não foi confirmado: confira o Histórico antes de lançar de novo." : ""}`,
      confirmLabel: "Limpar cálculo", cancelLabel: "Continuar editando", tone: "danger" })) return;
    if (form.empId || confirmado()) envio.current = "";
    setForm(emptyForm);
  };
  const motivoBloqueio = pendencias.map(([, texto]) => texto).join(" ");
  const reabrir = async registro => {
    if ((form.empName || form.valorMensal) && !await confirmar({ title: `Reabrir a rescisão de ${registro.empName}?`,
      description: "O rascunho atual é substituído. As rescisões do histórico são preservadas.", confirmLabel: "Substituir rascunho", cancelLabel: "Continuar editando", tone: "danger" })) return;
    envio.current = ""; setForm({ ...registro, id: uid() }); setHistory(false);
  };

  // Salvar rescisão
  const salvar = async () => {
    if (motivoBloqueio) { showToast(motivoBloqueio, "error"); return; }
    if (!dispatchCommand) { showToast("A rescisão exige conexão com o servidor.", "error"); return; }
    if (!await confirmar({ title: `Salvar a rescisão de ${form.empName.trim()}?`, confirmLabel: "Salvar rescisão", cancelLabel: "Continuar editando",
      description: `Rescisão em ${fmtDateFull(form.demissao)} · líquido de ${fmt(calc.totalLiquido)}. Depois de salva, a correção é cancelar o registro e reabrir.` })) return;
    setSalvando(true);
    // Repetir depois de uma falha mantém o id do cálculo; corrigir troca só a chave, e o servidor recusa o segundo registro.
    if (!form.empId && confirmado()) envio.current = "";
    const id = envio.current ||= uid();
    const idempotencyKey = chaveDaTentativa(tentativa, `rescisao-criar-${id}`, form);
    let result;
    try{
      result=await dispatchCommand(() => ({
        type:OPERATIONAL_COMMAND.PAYROLL_RESCISSION_CREATED,
        idempotencyKey,
        expectedVersion:0,
        actorId:currentUser?.id||"",
        actorName:currentUser?.nome||"",
        payload:{ rescission:{ ...form, id } },
      }));
    }catch{
      result={ok:false,reason:"O servidor não respondeu ao registro da rescisão."};
    }finally{
      setSalvando(false);
    }
    if (!result.ok) { showToast(result.reason||"Não foi possível salvar a rescisão.", "error"); return; }
    envio.current = "";
    setForm(emptyForm);
    setBusca(""); setSituacao("todas"); setSalva(id); setHistory(true);
    showToast(`Rescisão de ${form.empName.trim()} salva no histórico.`);
  };

  const cancelarRescisao = registro => { setRescCancelModal(registro); setRescCancelReason(""); setErroMotivo(""); };

  const confirmCancelarRescisao = async () => {
    const registro = rescCancelModal;
    if (!registro) return;
    if(!rescCancelReason.trim()){setErroMotivo("Informe o motivo do cancelamento.");campos.current.motivo?.focus();return;}
    if(!dispatchCommand){showToast("O cancelamento exige conexão com o servidor.","error");return;}
    setSalvando(true);
    let result;
    try{
      result=await dispatchCommand(atual=>{
        const vigente=(atual.rescisoes||[]).find(item=>item.id===registro.id);
        return {
          type:OPERATIONAL_COMMAND.PAYROLL_RESCISSION_CANCELLED,
          idempotencyKey:`rescisao-cancelar-${registro.id}-${uid()}`,
          expectedVersion:Number(vigente?.version||0),
          actorId:currentUser?.id||"",
          actorName:currentUser?.nome||"",
          payload:{rescissionId:registro.id,reason:rescCancelReason.trim()},
        };
      });
    }catch{
      result={ok:false,reason:"O servidor não respondeu ao cancelamento da rescisão."};
    }finally{
      setSalvando(false);
    }
    if(!result.ok){showToast(result.reason||"Não foi possível cancelar a rescisão.","error");return;}
    if(registro.id===envio.current)envio.current="";setRescCancelModal(null); setRescCancelReason("");
    showToast("Rescisão cancelada e preservada.");
  };

  // Gerar PDF
  // Aceita um registro do histórico. O registro salvo é {...form, ...calc},
  // logo carrega tanto os dados cadastrais quanto o cálculo - é o que permite
  // reemitir o PDF direto do histórico, sem reabrir o formulário.
  const gerarPDF = (registro = null) => {
    const fonte = registro || form;
    const c     = registro || calc;
    if (!c) { showToast("Complete o cálculo primeiro.", "error"); return; }
    const tempoStr = `${c.anos > 0 ? c.anos+"a " : ""}${c.totalMeses % 12}m ${c.diasResto}d`;
    const rows = c.isAcordoInterno
      ? [["Acordo interno - valor fixo x tempo ativo",
          `${fmt(c.valorFixoAcordo)} x ${formatarMeses(c.mesesAtivos)} meses`,
          c.totalBruto]]
      : [
          fonte.incluirSaldo  && ["Saldo de salário",   `${contar(Number(fonte.diasNoMes)||0,"dia","dias")} em ${fmtDateFull(fonte.demissao)}`, c.saldoSalario],
          fonte.incluir13     && [`13º salário proporcional`, `${c.avos13}/12 avos`, c.dec13],
          fonte.incluirFerias && [`Férias proporcionais + 1/3`, `${c.avosFerias}/12 avos x 4/3`, c.feriasTotal],
          fonte.incluirAviso  && c.avisoPrevio > 0 && ["Aviso prévio", contar(c.avisoDias||30,"dia","dias"), c.avisoPrevio],
        ].filter(Boolean);
    const descs = [
      Number(fonte.descAdiantamento||0) > 0 && ["Adiantamentos", Number(fonte.descAdiantamento)],
      Number(fonte.descOutros||0) > 0       && [fonte.obsDesc||"Outros descontos", Number(fonte.descOutros)],
    ].filter(Boolean);

    const html = `<!DOCTYPE html><html><head><meta charset="UTF-8">
<title>Rescisão - ${escapeHtml(fonte.empName)}</title>
<style>
  *{box-sizing:border-box;margin:0;padding:0}
  body{font-family:'Arial',sans-serif;color:#111;background:#fff;padding:32px;font-size:12px}
  .header{display:flex;align-items:center;gap:16px;padding-bottom:16px;border-bottom:3px solid #111;margin-bottom:20px}
  .company-info h1{font-size:18px;font-weight:900;letter-spacing:1px}
  .company-info p{font-size:11px;color:#555;margin-top:3px}
  h2{font-size:15px;font-weight:900;text-transform:uppercase;letter-spacing:1px;margin:18px 0 10px;border-bottom:1px solid #ccc;padding-bottom:5px}
  .info-grid{display:grid;grid-template-columns:1fr 1fr;gap:6px 24px;margin-bottom:16px}
  .info-item p.lbl{font-size:10px;color:#777;text-transform:uppercase;font-weight:700;letter-spacing:.5px}
  .info-item p.val{font-size:13px;font-weight:600;margin-top:1px}
  table{width:100%;border-collapse:collapse;margin:12px 0}
  th{background:#111;color:#fff;padding:8px 10px;text-align:left;font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:.5px}
  td{padding:8px 10px;border-bottom:1px solid #eee;font-size:12px}
  td.right{text-align:right;font-weight:700}
  tr.desc td{color:#c00}
  tr.subtotal td{background:#f5f5f5;font-weight:900;font-size:13px}
  tr.total td{background:#111;color:#fff;font-size:15px;font-weight:900;padding:12px 10px}
  .ext-valor{font-size:12px;color:#555;margin:10px 0 20px;font-style:italic}
  .declaracao{background:#f9f9f9;border:1px solid #ddd;padding:14px;margin:20px 0;font-size:11px;line-height:1.6}
  .signs{display:grid;grid-template-columns:1fr 1fr;gap:40px;margin-top:40px}
  .sign-box{border-top:1px solid #111;padding-top:8px;text-align:center}
  .sign-box p{font-size:11px;color:#333;margin-top:4px}
  .sign-box .name{font-weight:900;font-size:13px;margin-top:2px}
  .footer{margin-top:30px;text-align:center;font-size:10px;color:#aaa;border-top:1px solid #eee;padding-top:10px}
  @media print{button{display:none!important}}
</style>
</head>
<body>
<button onclick="window.print()" style="position:fixed;top:10px;right:10px;background:#111;color:#D4AF37;border:none;padding:10px 18px;font-size:13px;font-weight:700;cursor:pointer;z-index:99"> Imprimir / PDF</button>

<div class="header">
  <div class="company-info">
    <h1>${escapeHtml(data.config.companyName||"ArcD Construtora")}</h1>
    ${data.config.cnpj?`<p>CNPJ: ${escapeHtml(data.config.cnpj)}</p>`:""}
    <p>Recibo de Rescisão de Contrato de Trabalho</p>
  </div>
</div>

<h2>Dados do Trabalhador</h2>
<div class="info-grid">
  <div class="info-item"><p class="lbl">Nome</p><p class="val">${escapeHtml(fonte.empName)}</p></div>
  <div class="info-item"><p class="lbl">CPF</p><p class="val">${escapeHtml(fonte.empCPF||"-")}</p></div>
  <div class="info-item"><p class="lbl">Função</p><p class="val">${escapeHtml(fonte.empFuncao||"-")}</p></div>
  <div class="info-item"><p class="lbl">Obra</p><p class="val">${escapeHtml(fonte.obraName||"-")}</p></div>
  <div class="info-item"><p class="lbl">Data de Admissão</p><p class="val">${fmtDateFull(fonte.admissao)||"-"}</p></div>
  <div class="info-item"><p class="lbl">Data de Rescisão</p><p class="val">${fmtDateFull(fonte.demissao)||"-"}</p></div>
  <div class="info-item"><p class="lbl">Tempo de Serviço</p><p class="val">${tempoStr}</p></div>
  <div class="info-item"><p class="lbl">Motivo</p><p class="val">${escapeHtml(RESCISSION_TYPE_LABEL[fonte.tipo]||fonte.tipo)}</p></div>
  <div class="info-item"><p class="lbl">Valor Mensal</p><p class="val">${fmt(fonte.valorMensal||0)}</p></div>
</div>

<h2>Demonstrativo de Valores</h2>
<table>
  <thead><tr><th>Verba</th><th>Base de Cálculo</th><th style="text-align:right">Valor (R$)</th></tr></thead>
  <tbody>
    ${rows.map(([v,b,val])=>`<tr><td>${escapeHtml(v)}</td><td style="color:#555">${escapeHtml(b)}</td><td class="right">${fmt(val)}</td></tr>`).join("")}
    <tr class="subtotal"><td colspan="2">Subtotal de Vencimentos</td><td class="right">${fmt(c.totalBruto)}</td></tr>
    ${descs.map(([v,val])=>`<tr class="desc"><td>(-) ${escapeHtml(v)}</td><td></td><td class="right">${fmt(val)}</td></tr>`).join("")}
    <tr class="total"><td colspan="2">TOTAL LÍQUIDO A RECEBER</td><td class="right">${fmt(c.totalLiquido)}</td></tr>
  </tbody>
</table>

<p class="ext-valor">Valor por extenso: <strong>${valorPorExtenso(c.totalLiquido)}</strong></p>

${fonte.obs?`<div class="declaracao"><strong>Observações:</strong> ${escapeHtml(fonte.obs)}</div>`:""}

<div class="declaracao">
  Declaro ter recebido da empresa <strong>${escapeHtml(data.config.companyName||"ArcD Construtora")}</strong> a importância acima discriminada,
  referente à rescisão do meu contrato de trabalho, dando plena, geral e irrevogável quitação de todos
  os valores acima mencionados, nada mais tendo a reclamar a qualquer título.
  <br><br>
  <strong>Caruaru - PE, ${new Date().toLocaleDateString("pt-BR",{day:"2-digit",month:"long",year:"numeric"})}</strong>
</div>

<div class="signs">
  <div class="sign-box">
    <p class="name">${escapeHtml(fonte.empName)}</p>
    <p>Trabalhador(a)</p>
    <p>CPF: ${escapeHtml(fonte.empCPF||"________________")}</p>
  </div>
  <div class="sign-box">
    <p class="name">${escapeHtml(data.config.hrName||"Responsável")}</p>
    <p>${escapeHtml(data.config.companyName||"ArcD Construtora")}</p>
    ${data.config.cnpj?`<p>CNPJ: ${escapeHtml(data.config.cnpj)}</p>`:""}
  </div>
</div>

<div class="footer">Documento gerado pelo MARCELL · ${new Date().toLocaleString("pt-BR")} · Via do empregador / Via do trabalhador</div>
</body></html>`;
    openReportPreview(html);
  };

  // Bug real de fluxo encontrado na auditoria de 20/08/2026 (persona "Riley",
  // crítica de design do módulo RH): o seletor só listava funcionários
  // ativos, mas confirmar o desligamento em Equipe já marca active:false
  // imediatamente - o funcionário desaparecia do seletor exatamente no
  // momento em que o RH precisa dele para calcular a rescisão, forçando
  // preenchimento manual (CPF/obra/admissão à mão, sem autocomplete).
  // Corrigido: continua listando todo ativo, e também todo inativo que
  // ainda não tem rescisão em aberto registrada.
  // isRescissionActive (achado de revisão da PR: reusar o mesmo helper de
  // rescission-commands.js, mesmo padrão já usado para isAdvanceActive) em
  // vez de checar só a string "cancelada" à mão.
  const rescindedEmpIds = new Set((data.rescisoes||[]).filter(isRescissionActive).map(r=>r.empId));
  const activeEmps = data.employees.filter(e => e.active !== false || !rescindedEmpIds.has(e.id));
  const rescisoes  = (data.rescisoes||[]).slice().reverse();
  const achadas = rescisoes.filter(r => (situacao === "todas" || cancelada(r) === (situacao === "canceladas")) && `${r.empName} ${r.obraName||""}`.toLocaleLowerCase("pt-BR").includes(busca.trim().toLocaleLowerCase("pt-BR")));

  return (
    <div className="anim" style={{display:"flex",flexDirection:"column",gap:"var(--arcd-space-3)"}}>

      <PageHero
        eyebrow="Documentos"
        title="Rescisão"
        description="Gere o cálculo e o PDF para assinatura do trabalhador."
      />

      <TabRow label="Visão da rescisão" tabs={[["calculo","Cálculo"],["historico","Histórico",rescisoes.length]]} active={history?"historico":"calculo"} onChange={v=>setHistory(v==="historico")}/>

      {!history && <div style={{display:"grid",gridTemplateColumns:isDesktop?"minmax(0,1fr) 320px":"minmax(0,1fr)",gap:"var(--arcd-space-3)",alignItems:"start"}}>
      <div style={{display:"flex",flexDirection:"column",gap:"var(--arcd-space-3)",minWidth:0}}>
      {/* Selecionar funcionário */}
      <div style={CAIXA}>
        <h2 style={TITULO}>Trabalhador</h2>
        <Combobox label="Funcionário" ref={campo("empId")} value={form.empId} onChange={selectEmp} placeholder="Digite o nome ou a função"
          options={[...(form.empId?[{value:"",label:"Preencher à mão"}]:[]),...activeEmps.map(e=>({value:e.id,label:e.name,description:e.role}))]}/>
        <div style={{display:"grid",gridTemplateColumns:formGrid(2),gap:"var(--arcd-space-2)"}}>
          <Inp label="Nome completo *" inputRef={campo("empName")} value={form.empName} onChange={F("empName")} placeholder="Nome do trabalhador"/>
          <Inp label="CPF (sai no documento)" value={form.empCPF} onChange={v=>F("empCPF")(formatBrazilianDocument(v,"PF"))} placeholder="000.000.000-00" description={avisoCPF(form.empCPF)}/>
          <Inp label="Função" value={form.empFuncao} onChange={F("empFuncao")} placeholder="Pedreiro, servente..."/>
          <Inp label="Obra" value={form.obraName} onChange={F("obraName")} placeholder="Nome da obra"/>
        </div>
      </div>

      {/* Datas e valores */}
      <div style={CAIXA}>
        <h2 style={TITULO}>Período e valores</h2>
        <div style={{display:"grid",gridTemplateColumns:formGrid(2),gap:"var(--arcd-space-2)"}}>
          <Inp label="Data de admissão *" inputRef={campo("admissao")} type="date" value={form.admissao}    onChange={F("admissao")}/>
          <Inp label="Data de rescisão *" inputRef={campo("demissao")} type="date" value={form.demissao}    onChange={F("demissao")} error={erroRescisao}/>
          <Inp label="Valor mensal *" prefix="R$" inputRef={campo("valorMensal")} type="number" value={form.valorMensal} onChange={F("valorMensal")}
            description={base ? `${base.origem}: ${fmt(base.valor)}.${base.valor === Number(form.valorMensal) ? "" : " Valor alterado à mão."}` : "Salário mensal ou diária × 26."}/>
          <Inp label={usaSaldo ? "Dias trabalhados no mês *" : "Dias trabalhados no mês"} inputRef={campo("diasNoMes")} type="number" min={0} max={31} error={erroDias} value={form.diasNoMes} onChange={F("diasNoMes")} placeholder="Ex.: 12"
            description="Usado no saldo de salário. Se não houver, informe 0."/>
        </div>
        {cadastro?.endDate && cadastro.endDate !== form.demissao && <div role="status" style={AVISO}>
          <span>Último dia cadastrado em Equipes: {fmtDateFull(cadastro.endDate)}.</span>
          <Btn v="secondary" size="sm" onClick={()=>F("demissao")(cadastro.endDate)}>Usar esta data</Btn>
        </div>}
        <div ref={el=>{campos.current.tipo=el?.querySelector("select");}}><Sel label="Motivo da rescisão *" value={form.tipo} onChange={escolherMotivo} options={[{v:"",l:"Selecione o motivo"},...RESCISSION_TYPES]} description="Acordo interno paga o valor fixo combinado por mês trabalhado, sem 13º, férias e aviso."/></div>
        {form.tipoHerdado && form.tipoHerdado === form.tipo && (
          <p style={NOTA}>Herdado do desligamento registrado em Equipes. Revise se necessário.</p>
        )}

        {/* Acordo interno - campo especial */}
        {form.tipo === "acordo_interno" && (
          <div style={{...CAIXA,background:"var(--arcd-surface-muted)"}}>
            <Inp
              label="Valor fixo mensal do acordo *"
              prefix="R$"
              type="number"
              value={form.valorFixoAcordo}
              onChange={F("valorFixoAcordo")}
              placeholder={form.valorMensal ? `Sugerido: ${Number(form.valorMensal).toLocaleString("pt-BR")}` : "Ex.: 3.000,00"}
            />
            {calc && calc.isAcordoInterno && (
              <div>
                <p style={{fontSize:"var(--arcd-type-body)",fontWeight:"var(--arcd-font-weight-semibold)"}}>
                  {fmt(Number(form.valorFixoAcordo||form.valorMensal||0))} x {formatarMeses(calc.mesesAtivos)} meses = {fmt(calc.totalBruto)}
                </p>
                <p style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-muted)",marginTop:"var(--arcd-space-half)"}}>
                  ({contar(calc.totalMeses,"mês completo","meses completos")} + {contar(calc.diasResto,"dia","dias")} = {formatarMeses(calc.mesesAtivos,4)} meses)
                </p>
              </div>
            )}
          </div>
        )}

        {form.admissao && form.demissao && calc && (
            <p style={{fontSize:"var(--arcd-type-body)",fontWeight:"var(--arcd-font-weight-semibold)"}}>
               {calc.anos > 0 ? `${contar(calc.anos,"ano","anos")}, ` : ""}{contar(calc.totalMeses % 12,"mês","meses")} e {contar(calc.diasResto,"dia","dias")} de serviço{" · "}
               <span style={{color:"var(--arcd-text-muted)"}}>{contar(calc.avos13,"mês contado","meses contados")} para o 13º e {calc.avosFerias} para férias</span>
            </p>
        )}
      </div>

      {/* Verbas rescisórias - ocultar no acordo interno */}
      {form.tipo !== "acordo_interno" && (
      <div style={CAIXA}>
        <h2 style={TITULO}>Verbas rescisórias</h2>
        {[
          ["incluirSaldo",  "Saldo de salário"],
          ["incluir13",     "13º salário proporcional"],
          ["incluirFerias", "Férias proporcionais + 1/3"],
          ["incluirAviso",  "Aviso prévio indenizado"],
        ].map(([key, label]) => (
          <div key={key} style={{padding:"var(--arcd-space-2)",borderRadius:"var(--arcd-box-radius)",border:"var(--arcd-border-width) solid var(--arcd-border-default)"}}>
              <Checkbox className="w-full" label={label} checked={form[key]&&verbaLiberada(key)} disabled={!verbaLiberada(key)} onChange={event=>F(key)(event.target.checked)} aria-describedby={(calc&&form[key])||!verbaLiberada(key)?`rescisao-${key}`:undefined}/>
              {!verbaLiberada(key) ? <p id={`rescisao-${key}`} style={NOTA}>{motivoValido?"Não se aplica a este motivo.":ESCOLHA_O_MOTIVO}</p>
              : calc && form[key] && (
                <p id={`rescisao-${key}`} style={NOTA}>
                  {key==="incluirSaldo"  && `${contar(Number(form.diasNoMes)||0,"dia","dias")} x ${fmt(Number(form.valorMensal||0)/30)} = ${fmt(calc.saldoSalario)}`}
                  {key==="incluir13"     && `${calc.avos13}/12 x ${fmt(Number(form.valorMensal||0))} = ${fmt(calc.dec13)}`}
                  {key==="incluirFerias" && `${calc.avosFerias}/12 x ${fmt(Number(form.valorMensal||0))} x 4/3 = ${fmt(calc.feriasTotal)}`}
                  {key==="incluirAviso"  && `${contar(calc.avisoDias,"dia","dias")} x ${fmt(Number(form.valorMensal||0)/30)}${form.tipo==="acordo_mutuo"?" x 1/2":""} = ${fmt(calc.avisoPrevio)}`}
                </p>
              )}
          </div>
        ))}
        {calc && avisoAplica && form.incluirAviso && <Inp label="Dias de aviso prévio" type="number" min={1} max={90} value={form.avisoDias ?? ""} onChange={F("avisoDias")} placeholder={String(calc.avisoSugerido)}
          description={`Aviso prévio: ${contar(calc.avisoSugerido,"dia","dias")} (30 + 3 por ano, ${contar(calc.anos,"ano completo","anos completos")}; limite de 90). Em branco, vale a sugestão.`}/>}
      </div>
      )} {/* fim {form.tipo !== "acordo_interno"} */}

      {/* Descontos */}
      <div style={CAIXA}>
        <h2 style={TITULO}>Descontos</h2>
        <div style={{display:"grid",gridTemplateColumns:formGrid(2),gap:"var(--arcd-space-2)"}}>
          <Inp label="Adiantamentos" prefix="R$" type="number" value={form.descAdiantamento} onChange={F("descAdiantamento")}
            description={adiant?.original > 0 ? `Saldo de ${fmt(adiant.saldo)}: ${fmt(adiant.original)} menos ${fmt(adiant.descontado)} de parcelas em folhas fechadas. Confira na Folha.` : undefined}/>
          <Inp label="Outros descontos" prefix="R$" type="number" value={form.descOutros} onChange={F("descOutros")}/>
        </div>
        {Number(form.descOutros||0)>0 && <Inp label="Descrição dos outros descontos" value={form.obsDesc} onChange={F("obsDesc")} placeholder="Ex.: materiais, equipamentos..."/>}
      </div>

      {/* Observações */}
      <div style={CAIXA}><Inp label="Observações (aparece no documento)" value={form.obs} onChange={F("obs")} multiline placeholder="Informações adicionais, acordos, pendências..."/></div>
      </div>

      {/* Resultado e ações: ao lado e à vista no computador, no fim do formulário no celular. */}
      <aside aria-label="Resultado da rescisão" style={{...CAIXA,...(isDesktop?{position:"sticky",top:"var(--arcd-space-3)"}:{})}}>
      {calc && (
        <div>
          <h2 style={TITULO}>Total líquido a receber</h2>
          <p aria-live="polite" style={{fontWeight:"var(--arcd-font-weight-semibold)",fontSize:"var(--arcd-type-page-title)",fontVariantNumeric:"tabular-nums"}}>{fmt(calc.totalLiquido)}</p>
          <p style={NOTA}>{valorPorExtenso(calc.totalLiquido)}</p>
          <p style={{fontSize:"var(--arcd-type-label)",marginTop:"var(--arcd-space-2)"}}>Vencimentos {fmt(calc.totalBruto)} · Descontos {fmt(calc.totalDesc)}</p>
          {calc.totalDesc > calc.totalBruto && <p role="alert" style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-warning-text)",marginTop:"var(--arcd-space-2)"}}>Os descontos passam dos vencimentos em {fmt(calc.totalDesc - calc.totalBruto)}, por isso o líquido ficou em zero. Confira os descontos.</p>}
        </div>
      )}

      {pendencias.length>0&&<div style={{display:"flex",flexDirection:"column",alignItems:"flex-start",gap:"var(--arcd-space-2)",fontSize:"var(--arcd-type-label)"}}>
        <p>Falta para calcular, gerar o PDF e salvar:</p>
        {pendencias.map(([k,texto])=><RecordAction key={k} className="underline" onClick={()=>campos.current[k]?.focus()}>{texto}<Ic n="chevR" s={13}/></RecordAction>)}
      </div>}

      <div className="mrc-dialog-actions">
        <Btn v="secondary" onClick={()=>gerarPDF()} disabled={Boolean(motivoBloqueio)} disabledReason={motivoBloqueio}><Ic n="file"/> Gerar PDF</Btn>
        <Btn v="primary" onClick={salvar} disabled={Boolean(motivoBloqueio)} disabledReason={motivoBloqueio} loading={salvando&&"Salvando…"}><Ic n="check"/> Salvar no histórico</Btn>
      </div>
      {/* Longe de Gerar PDF e Salvar: limpar apaga o rascunho inteiro. */}
      <div style={{borderTop:"var(--arcd-border-width) solid var(--arcd-border-default)",paddingTop:"var(--arcd-space-2)"}}>
        <Btn v="quiet" size="sm" onClick={limparCalculo} disabled={salvando}><Ic n="x"/> Limpar cálculo</Btn>
      </div>
      </aside>
      </div>}

      {/* Histórico */}
      {history && rescisoes.length > 0 && <div style={{display:"grid",gridTemplateColumns:formGrid(2),gap:"var(--arcd-space-2)"}}>
        <Inp label="Buscar no histórico" value={busca} onChange={setBusca} placeholder="Nome do trabalhador ou obra"/>
        <Sel label="Situação" value={situacao} onChange={setSituacao} options={[{v:"todas",l:"Todas"},{v:"salvas",l:"Salvas"},{v:"canceladas",l:"Canceladas"}]}/>
      </div>}
      {history && !achadas.length && (rescisoes.length
        ? <EmptyState title="Nenhuma rescisão com estes filtros" action={<Btn v="secondary" onClick={()=>{setBusca("");setSituacao("todas");}}>Limpar filtros</Btn>}/>
        : <EmptyState title="Nenhuma rescisão salva ainda" description="As rescisões salvas no cálculo aparecem aqui." action={<Btn v="secondary" onClick={()=>setHistory(false)}>Calcular rescisão</Btn>}/>)}

      {history && achadas.map(r => (
        <div key={r.id} style={CAIXA}>
          <div style={{display:"flex",justifyContent:"space-between",alignItems:"flex-start",gap:"var(--arcd-space-2)"}}>
            <div>
              <p ref={campo(r.id)} tabIndex={-1} style={{fontWeight:"var(--arcd-font-weight-semibold)",fontSize:"var(--arcd-type-card-title)"}}>{r.empName} {cancelada(r)&&<Badge tone="danger">Cancelada</Badge>}</p>
              <p style={NOTA}>
                {r.empFuncao&&`${r.empFuncao} · `}{r.obraName&&`${r.obraName} · `}
                {fmtDateFull(r.admissao)} → {fmtDateFull(r.demissao)}
              </p>
              <p style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-muted)",marginTop:"var(--arcd-space-half)"}}>{RESCISSION_TYPE_LABEL[r.tipo]||r.tipo}</p>
            </div>
            <div style={{textAlign:"right",flexShrink:0}}>
              <p style={{fontWeight:"var(--arcd-font-weight-semibold)",fontSize:"var(--arcd-type-section-title)",fontVariantNumeric:"tabular-nums"}}>{fmt(r.totalLiquido)}</p>
              <p style={NOTA}>{new Date(r.createdAt).toLocaleDateString("pt-BR")}</p>
            </div>
          </div>
          <div className="flex gap-1 mt-2">
            {/* "Reabrir" só existe para registro cancelado - salvar() sempre
                cria uma rescisão NOVA (id:uid(), único comando é
                PAYROLL_RESCISSION_CREATED, não existe comando de edição).
                Reabrir uma rescisão ATIVA e salvar duplicava o registro
                financeiro da mesma demissão, sem cancelar o original - risco
                real de contar a rescisão em dobro no razão/DRE (achado de
                auditoria de 20/08/2026). Para corrigir uma rescisão ativa, o
                caminho correto é cancelar (com motivo e trilha de auditoria)
                e então reabrir o cancelado. */}
            {cancelada(r)&&<Btn size="sm" v="secondary" onClick={()=>reabrir(r)}>
              <Ic n="edit"/> Reabrir
            </Btn>}
            <Btn size="sm" v="secondary" onClick={()=>gerarPDF(r)}>
              <Ic n="file"/> Gerar PDF
            </Btn>
            {!cancelada(r)&&<RecordMore label={`Mais ações da rescisão de ${r.empName}`}><Btn size="sm" v="destructive" disabled={salvando} onClick={()=>cancelarRescisao(r)}>Cancelar rescisão</Btn></RecordMore>}
          </div>
        </div>
      ))}

      {rescCancelModal&&<Modal title="Cancelar rescisão" onClose={()=>setRescCancelModal(null)}><div className="team-confirm"><p>Cancele a rescisão de <strong>{rescCancelModal.empName}</strong>. O registro é preservado no histórico para auditoria.</p><Inp label="Motivo do cancelamento *" inputRef={campo("motivo")} error={rescCancelReason.trim()?"":erroMotivo} value={rescCancelReason} onChange={setRescCancelReason} multiline placeholder="Explique por que esta rescisão está sendo cancelada"/><div><Btn v="secondary" full onClick={()=>setRescCancelModal(null)}>Manter rescisão</Btn><Btn v="destructive" full loading={salvando} onClick={confirmCancelarRescisao}>Confirmar cancelamento</Btn></div></div></Modal>}
    </div>
  );
}

export default Rescisao;
