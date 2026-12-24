// Pendências do painel: uma fonte só para o Dashboard e o Modo TV (achados VG-3 e VG-4
// da crítica de 24/12/2026). Junta a fila do operador (construirFilaOperador) com os
// alertas executivos que ela ainda não cobre e devolve uma lista sem repetição, com as
// contagens que as duas telas mostram. Só leitura: não grava nem muda regra de custo.
import { statusRecebimentoMedicao } from "../conciliacao/index.js";
import { contar } from "../../design-system/copy.js";
import { construirFilaOperador } from "./operator-priorities.js";

// Telas que tratam do mesmo assunto contam como uma só ao comparar alerta e fila.
const GRUPO_DA_ABA = { ponto: "ponto", ponto_geral: "ponto" };
const grupo = tab => GRUPO_DA_ABA[tab] || tab;

const SETOR_DA_ABA = {
  dre: "Financeiro", dre_emp: "Financeiro", fin: "Financeiro", conc: "Financeiro", medicoes: "Financeiro",
  cmp: "Compras", est: "Compras", ponto: "Campo", ponto_geral: "RH", equipe: "RH", terc: "RH",
  conferencia: "Qualidade", obras: "Engenharia", rdo: "Engenharia", licenca: "Engenharia",
};
const setorDaAba = tab => SETOR_DA_ABA[tab] || (String(tab).startsWith("com_") ? "Comercial" : "Outras");

/**
 * Alertas que não nascem da fila do operador: conferências críticas, ponto do dia,
 * medições e atividades comerciais, mais os alertas executivos (calcAlertas).
 * @param {any} data
 * @param {{abas: string[], hoje: string, alertasBase?: {sev: number, texto: string, tab: string, obraId?: string}[]}} opcoes
 */
export function alertasComplementares(data, { abas, hoje, alertasBase = [] }) {
  const comercial = data.comercial || {};
  const fimMes = `${hoje.slice(0, 7)}-${String(new Date(Number(hoje.slice(0, 4)), Number(hoje.slice(5, 7)), 0).getDate()).padStart(2, "0")}`;
  const medicoesPendentes = (data.medicoes || []).filter(m => statusRecebimentoMedicao(m) !== "recebida" && m.dataVencimento && m.dataVencimento <= fimMes).length;
  const pontoPendente = (data.employees || []).some(e => e.active !== false) && data.dailyCheckDate !== hoje;
  const conferenciasCriticas = (data.conferencias || []).flatMap(c => (c.pendencias || [])
    .filter(p => p.status !== "resolvida" && p.impacto === "critico")
    .map(p => ({ sev: 3, texto: `${(data.obras || []).find(o => o.id === c.obraId)?.name || "Obra"}: ${p.descricao}`, tab: "conferencia", obraId: c.obraId })));
  const atividadesAtrasadas = (comercial.atividades || []).filter(a => a.status !== "concluida" && a.dataHora && a.dataHora < new Date().toISOString()).length;
  return [
    ...conferenciasCriticas,
    ...(pontoPendente ? [{ sev: 2, texto: "Verificação e distribuição da equipe ainda não concluídas", tab: "ponto" }] : []),
    ...(medicoesPendentes ? [{ sev: 2, texto: `${contar(medicoesPendentes, "medição aguardando", "medições aguardando")} recebimento`, tab: "medicoes" }] : []),
    ...(atividadesAtrasadas ? [{ sev: 2, texto: `${contar(atividadesAtrasadas, "atividade comercial atrasada", "atividades comerciais atrasadas")}`, tab: "com_tarefas" }] : []),
    ...alertasBase,
  ].filter(a => abas.includes(a.tab))
    .filter((a, i, lista) => lista.findIndex(x => x.texto === a.texto) === i);
}

/**
 * Lista única de pendências: a fila do operador e, depois, os alertas que ela não cobre.
 * Um alerta é a mesma pendência de uma linha da fila quando aponta para a mesma tela e
 * para a mesma obra (ou quando um dos dois não é de obra específica). Nesse caso ele não
 * entra de novo, mas a linha da fila fica com a maior gravidade dos dois. Alerta de outra
 * obra continua na lista (V-07).
 * @param {import("./operator-priorities.js").OperatorPriority[]} fila
 * @param {{sev: number, texto: string, tab: string, obraId?: string}[]} alertas
 */
export function consolidarPendencias(fila, alertas = []) {
  const linhas = fila.map(item => ({ ...item }));
  const cobre = (item, alerta) => {
    if (grupo(item.tab) !== grupo(alerta.tab)) return false;
    const obrasDaLinha = (item.obraIds || []).map(String).concat(item.obraId ? [String(item.obraId)] : []);
    return !alerta.obraId || !obrasDaLinha.length || obrasDaLinha.includes(String(alerta.obraId));
  };
  const naoCobertos = alertas.filter(alerta => {
    const linha = linhas.find(item => cobre(item, alerta));
    if (!linha) return true;
    const gravidade = Math.min(3, Math.max(1, Number(alerta.sev) || 1));
    if (gravidade > linha.severidade) linha.severidade = /** @type {1|2|3} */ (gravidade);
    return false;
  });
  const extras = naoCobertos.map((a, indice) => ({
    id: `alerta-${a.tab}-${indice}`, setor: setorDaAba(a.tab), titulo: a.texto, detalhe: "",
    quantidade: 1, severidade: /** @type {1|2|3} */ (Math.min(3, Math.max(1, Number(a.sev) || 1))),
    tab: a.tab, icon: "alert", obraId: a.obraId || "",
  }));
  const itens = [...linhas, ...extras].sort((a, b) => b.severidade - a.severidade || b.quantidade - a.quantidade);
  const criticas = itens.filter(item => item.severidade === 3).length;
  return { itens, total: itens.length, criticas, registros: itens.reduce((soma, item) => soma + (Number(item.quantidade) || 0), 0) };
}

/**
 * Pendências do painel para o usuário, no dia de hoje. O mês escolhido nos indicadores
 * do Dashboard não altera esta lista: ela é a mesma no Dashboard e no Modo TV.
 * @param {{data: any, currentUser: any, hoje: string, abas: string[], colors: any, calcAlertas: (data: any, year: number, month: number) => any[]}} entrada
 */
export function pendenciasDoPainel({ data, currentUser, hoje, abas, colors, calcAlertas }) {
  const fila = construirFilaOperador(data, currentUser, colors, hoje);
  const alertasBase = calcAlertas ? calcAlertas(data, Number(hoje.slice(0, 4)), Number(hoje.slice(5, 7)) - 1) : [];
  return consolidarPendencias(fila, alertasComplementares(data, { abas, hoje, alertasBase }));
}
