// Painel "Suas obras hoje" (gestão à vista, 30/10/2026). Só leitura: junta, por
// obra ativa, dados que já existem nas fontes oficiais e classifica a situação.
// Fontes: orçado = orçamento APROVADO (rascunho nunca entra no custo × orçado);
// custo = soma dos DREs mensais desde o início até o último mês fechado (o mês
// corrente ainda rateia salário de dias que não chegaram); avanço = avancoFisicoOficial
// (mesma regra do DRE), com o cronograma só como alternativa identificada;
// etapas = cronograma do Planejamento; entrega = fim do contrato.
import { calculateBudget, getActiveBudgetBaseline, getPlanningBudget } from "../orcamentos/calculations.js";
import { contar } from "../../design-system/copy.js";
import { montarTarefas, progressoPlano } from "../planejamento/legacy-engine.js";
import { avancoFisicoOficial } from "../dre/calculations.js";
import { remunerationModeOnDate } from "../rh/remuneration-mode.js";

// Regra aprovada pelo dono em 30/10/2026. Pontos percentuais e dias corridos.
export const SITUACAO_REGRA = Object.freeze({ criticoDesvio: 5, atencaoDesvio: 2, atencaoDiasEntrega: 30 });
export const SITUACOES = Object.freeze({ critico: "Crítico", atencao: "Atenção", ok: "Em dia" });

const ENCERRADAS = new Set(["done", "concluida", "concluido", "cancelada", "cancelado", "arquivada", "arquivado"]);
export const dashboardActiveWorks = (data, workId) => (data.obras || []).filter(obra =>
  obra?.id && !ENCERRADAS.has(String(obra.status || '').toLowerCase()) && (!workId || String(obra.id) === String(workId)));
// Obra pausada fica no placar (para não sumir da vista), mas não conta como em operação:
// o indicador "Obras ativas" do Dashboard e "Obras em operação" do Modo TV usam esta regra.
export const emOperacao = obra => String(obra?.status || "").toLowerCase() !== "paused";
/** Linhas do placar das obras em operação (sem as pausadas). */
export const linhasEmOperacao = (resumo, obras = []) => {
  const pausadas = new Set(obras.filter(obra => !emOperacao(obra)).map(obra => String(obra.id)));
  return (resumo?.linhas || []).filter(linha => !pausadas.has(String(linha.id)));
};
const dia = 86400000;
const diasEntre = (de, ate) => Math.round((Date.parse(`${ate}T12:00:00Z`) - Date.parse(`${de}T12:00:00Z`)) / dia);
const ultimoDiaUtil = hoje => {
  const d = new Date(`${hoje}T12:00:00Z`);
  do d.setUTCDate(d.getUTCDate() - 1); while ([0, 6].includes(d.getUTCDay()));
  return d.toISOString().slice(0, 10);
};
// Quem é da equipe da obra numa data: ativo, lotado nela (cadastro + transferências, sem a
// última obra guardada depois de desvincular, como em labor-projection.js), fora do regime MEI
// e já admitido. O Placar ("sem ponto no último dia útil") e o Modo TV ("pessoas na equipe")
// usam esta mesma regra. `lotacao(employee, date)` devolve a obra do dia.
export const membroDaEquipe = (emp, obraId, date, lotacao) => emp?.active !== false
  && String(lotacao({ ...emp, lastObra: "" }, date) || "") === String(obraId)
  && remunerationModeOnDate(emp, date) !== "mei" && (!emp.startDate || emp.startDate <= date);
const umaCasa = valor => valor === null ? null : Math.round(valor * 10) / 10;
const statusDe = registro => (typeof registro === "string" ? registro : registro?.status) || "";

export function situacaoDaObra({ desvio, diasEntrega, pendenciasPonto }, regra = SITUACAO_REGRA) {
  if (desvio !== null && desvio > regra.criticoDesvio) return { situacao: "critico", motivo: `Custo ${fmtPontos(desvio)} à frente do avanço` };
  if (diasEntrega !== null && diasEntrega < 0) return { situacao: "critico", motivo: `Prazo vencido há ${contar(-diasEntrega, "dia", "dias")}` };
  if (desvio !== null && desvio >= regra.atencaoDesvio) return { situacao: "atencao", motivo: `Custo ${fmtPontos(desvio)} à frente do avanço` };
  if (diasEntrega !== null && diasEntrega < regra.atencaoDiasEntrega) return { situacao: "atencao", motivo: diasEntrega === 0 ? "Entrega hoje" : `Entrega em ${contar(diasEntrega, "dia", "dias")}` };
  if (pendenciasPonto > 0) return { situacao: "atencao", motivo: `${contar(pendenciasPonto, "pessoa", "pessoas")} sem ponto no último dia útil` };
  return { situacao: "ok", motivo: "Sem alerta nos critérios da obra" };
}
const fmtPontos = valor => `${Math.round(valor).toLocaleString("pt-BR")} ponto${Math.round(valor) === 1 ? "" : "s"}`;

// O custo vai até o último mês fechado: no mês corrente o motor ainda rateia
// salário de dias que não chegaram (achado da revisão do DRE, 30/10/2026).
export const ultimoMesFechado = hoje => {
  const mesAtual = Number(hoje.slice(5, 7)) - 1;
  return { ano: Number(hoje.slice(0, 4)) - (mesAtual === 0 ? 1 : 0), mes: mesAtual === 0 ? 11 : mesAtual - 1 };
};

/**
 * Avanço da obra, um número só para o Placar do Dashboard e o Modo TV (decisão de
 * 26/12/2026): o do boletim ou medição oficial (ponderado pelo valor) e, sem ele, o do
 * cronograma (ponderado pela duração das etapas), com uma casa decimal.
 */
export function avancoDaObra(data, obraId) {
  const plano = (data.planos || []).find(item => item.obraId === obraId) || null;
  const tarefas = plano ? montarTarefas(plano, getPlanningBudget(data, obraId, plano).budget) : [];
  const medido = avancoFisicoOficial(data, obraId);
  const cronograma = tarefas.length ? progressoPlano(tarefas) : null;
  return { tarefas, avanco: umaCasa(medido ?? cronograma), avancoFonte: medido !== null ? "medicao" : cronograma !== null ? "cronograma" : null };
}

export function resumoGestaoAVista(data, { hoje, custoAcumulado, obraDoDia, workId, showAttendance = true }) {
  const { ano, mes } = ultimoMesFechado(hoje);
  const ontemUtil = ultimoDiaUtil(hoje);
  const obras = dashboardActiveWorks(data, workId);
  const linhas = obras.map(obra => {
    const aprovado = getActiveBudgetBaseline(data, obra.id, "controle").budget;
    const orcado = aprovado ? calculateBudget(aprovado).custoDireto : null;
    const acumulado = custoAcumulado(data, obra.id, ano, mes);
    const custo = acumulado ? acumulado.custo : null;
    const { tarefas, avanco, avancoFonte } = avancoDaObra(data, obra.id);
    const gastoPct = umaCasa(orcado && custo !== null ? custo / orcado * 100 : null);
    const desvio = gastoPct !== null && avanco !== null ? umaCasa(gastoPct - avanco) : null;
    const atual = tarefas.find(tarefa => Number(tarefa.progresso || 0) < 100) || null;
    const totalDias = tarefas.reduce((soma, tarefa) => soma + Math.max(1, Number(tarefa.dias || 0)), 0);
    const etapas = tarefas.map(tarefa => ({
      id: tarefa.id, nome: tarefa.nome,
      estado: Number(tarefa.progresso || 0) >= 100 ? "feita" : tarefa === atual ? "atual" : "futura",
      peso: totalDias ? Math.max(1, Number(tarefa.dias || 0)) / totalDias * 100 : 0,
    }));
    const entrega = /^\d{4}-\d{2}-\d{2}$/.test(String(obra.contractEnd || "")) ? obra.contractEnd : null;
    const diasEntrega = entrega ? diasEntre(hoje, entrega) : null;
    const equipe = showAttendance ? data.employees || [] : [];
    const lotados = equipe.filter(emp => membroDaEquipe(emp, obra.id, ontemUtil, (pessoa, quando) => obraDoDia(pessoa, quando, null)));
    const pendenciasPonto = lotados.filter(emp => !statusDe(data.attendance?.[emp.id]?.[ontemUtil])).length;
    const equipeHoje = equipe.filter(emp => {
      const registro = data.attendance?.[emp.id]?.[hoje];
      return ["P", "M"].includes(statusDe(registro)) && obraDoDia(emp, hoje, registro) === obra.id;
    }).length;
    return {
      id: obra.id, nome: obra.name || "Obra sem nome", orcado, custo, gastoPct, avanco, avancoFonte,
      desvio, etapas, etapaAtual: atual?.nome || (tarefas.length ? "Cronograma concluído" : null),
      entrega, diasEntrega, equipeHoje, pendenciasPonto,
      ...situacaoDaObra({ desvio, diasEntrega, pendenciasPonto }),
    };
  });
  const ordem = { critico: 0, atencao: 1, ok: 2 };
  linhas.sort((a, b) => ordem[a.situacao] - ordem[b.situacao] || (b.desvio ?? -Infinity) - (a.desvio ?? -Infinity) || a.nome.localeCompare(b.nome, "pt-BR"));
  const contagem = { critico: 0, atencao: 0, ok: 0 };
  linhas.forEach(linha => { contagem[linha.situacao] += 1; });
  const custoAte = `${ano}-${String(mes + 1).padStart(2, "0")}`;
  return { linhas, contagem, custoAte, equipeHoje: linhas.reduce((soma, linha) => soma + linha.equipeHoje, 0) };
}
