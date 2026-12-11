import { acceptedDiaries } from "../diario-obra/production.js";

// Evidência do diário de obra para a medição de um contrato de terceiro.
//
// O diário já registra, por dia, em qual ETAPA DO CONTRATO o terceirizado trabalhou
// (rdo.terceirizados[].etapaId) e quais serviços ele executou, com o avanço acumulado da
// tarefa (rdo.servicos[].tercIds / progressoAte). Não existe cadastro ligando etapa do
// contrato a tarefa do planejamento, então nada é ligado por semelhança de nome: a etapa
// recebe os serviços dos MESMOS dias em que o terceirizado esteve nela.
//
// O avanço do diário é o da tarefa inteira, não a parte do contrato. Por isso só há
// percentual sugerido quando as três condições valem juntas:
//   1. em TODO o histórico do contrato (não só desde a última medição) a etapa aponta
//      para uma única tarefa;
//   2. este terceirizado é o único executor dessa tarefa em todos os lançamentos (sem
//      equipe própria e sem outro terceiro);
//   3. a tarefa aparece no período desta medição.
// Fora disso a tela mostra só a evidência e o operador informa o percentual.
// É só sugestão: nada é gravado nem altera a medição sem o operador aplicar e salvar.
// Vale o mesmo critério de diário da produção (`acceptedDiaries`).

const clamp = value => Math.max(0, Math.min(100, Number(value) || 0));

/**
 * @param {{rdos?: any[]}} data
 * @param {{id: string, obraId?: string, etapas?: {id: string}[]}} contract
 * @param {{since?: string, until?: string}} [period] datas ISO; `since` é exclusiva (dia da última medição).
 * @returns {Record<string, {dias: number, meios: number, ultimaData: string, servicos: {tarefaId: string, descricao: string, progressoAte: number, data: string, exclusivo: boolean}[], sugestaoPct: number|null}>}
 */
export function diaryEvidenceByStage(data, contract, { since = "", until = "" } = {}) {
  const stageIds = new Set((contract?.etapas || []).map(stage => String(stage.id)));
  const id = String(contract?.id);
  /** @type {ReturnType<typeof diaryEvidenceByStage>} */
  const out = {};
  // Por etapa: tarefas de todo o histórico (decide se há sugestão) e as do período (o que a tela mostra).
  const history = new Map(), period = new Map();
  const bucket = (map, stageId) => map.get(stageId) || map.set(stageId, new Map()).get(stageId);
  acceptedDiaries(data, contract?.obraId, until).accepted.forEach(report => {
    const presence = (report.terceirizados || []).find(row => String(row.tercId) === id && row.status !== "falta");
    const stageId = String(presence?.etapaId || "");
    if (!presence || !stageIds.has(stageId)) return;
    const inPeriod = !since || report.data > since;
    if (inPeriod) {
      const entry = out[stageId] ||= { dias: 0, meios: 0, ultimaData: "", servicos: [], sugestaoPct: null };
      if (presence.status === "meio") entry.meios += 1; else entry.dias += 1;
      entry.ultimaData = report.data;
    }
    (report.servicos || []).filter(service => (service.tercIds || []).map(String).includes(id) && service.tarefaId).forEach(service => {
      const taskId = String(service.tarefaId);
      const alone = (service.tercIds || []).length === 1 && !(service.equipe || []).length;
      // Diários em ordem de data: o último registro de cada tarefa é o avanço mais recente.
      // "exclusivo" só continua verdadeiro se o terceiro esteve sozinho em todos os lançamentos.
      const record = { tarefaId: taskId, descricao: service.descricao || "Serviço", progressoAte: clamp(service.progressoAte), data: report.data,
        exclusivo: alone && (bucket(history, stageId).get(taskId)?.exclusivo ?? true) };
      bucket(history, stageId).set(taskId, record);
      if (inPeriod) bucket(period, stageId).set(taskId, record);
    });
  });
  Object.entries(out).forEach(([stageId, entry]) => {
    const all = [...bucket(history, stageId).values()];
    entry.servicos = [...bucket(period, stageId).values()].map(service => ({ ...service, exclusivo: bucket(history, stageId).get(service.tarefaId).exclusivo }));
    entry.sugestaoPct = all.length === 1 && entry.servicos.length === 1 && all[0].exclusivo ? all[0].progressoAte : null;
  });
  return out;
}
