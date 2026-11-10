import { gerarAej, validarAej } from "./aej.js";
import { tratamentoDoPontoExistente } from "./tratamento.js";
import { dh, exigir, periodo } from "./campos.js";

// Mesma geração e validação para exportação e diagnóstico, sem persistir tratamento.
export function gerarAejDoSnapshot(s, options = {}) {
  const e = s.estabelecimento;
  const eventos = (s.eventos || []).filter(e => e.tipo_registro === "ponto");
  const dias = eventos.map(event => dh(event.marcado_em_texto, e.timezone).slice(0, 10));
  for (const days of Object.values(s.dadosPonto?.attendance || {})) {
    for (const [day, record] of Object.entries(days || {})) if (record?.status) dias.push(day);
  }
  for (const employee of s.dadosPonto?.employees || []) {
    for (const draft of Object.values(employee.cltPayroll?.drafts || {})) {
      for (const [day, choice] of Object.entries(draft?.attendanceSource?.options?.classifications || {})) {
        if (choice?.ocorrenciasAej?.length) dias.push(day);
      }
    }
  }
  dias.sort();
  const de = options.de ?? dias[0], ate = options.ate ?? dias.at(-1);
  periodo(de, ate);
  const geradoEm = options.geradoEm ?? eventos.at(-1)?.marcado_em_texto ?? new Date().toISOString();
  const tratamento = s.config?.tratamento ?? (s.dadosPonto && tratamentoDoPontoExistente(s, s.dadosPonto, { de, ate }));
  exigir(tratamento, "TRATAMENTO_AEJ_PENDENTE");
  const originais = eventos.filter(event => {
    const day = dh(event.marcado_em_texto, e.timezone).slice(0, 10);
    return day >= de && day <= ate;
  }).map(event => ({ eventId: event.event_id, employeeId: event.employee_id, cpf: event.cpf, marcadoEm: event.marcado_em_texto }));
  const arquivo = gerarAej({ ...tratamento, empregador: { tipo: e.tipo_inscricao, numero: e.numero_inscricao, nome: e.nome,
    timezone: e.timezone, cno: e.cno, caepf: e.caepf }, de, ate, geradoEm, originais });
  const validacaoEstrutural = validarAej(arquivo.bytes);
  exigir(validacaoEstrutural.ok, "SAIDA_FISCAL_INVALIDA");
  return { ...arquivo, validacaoEstrutural };
}
