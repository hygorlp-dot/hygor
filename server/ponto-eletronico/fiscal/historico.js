import { exigir, sha256 } from "./campos.js";
import { canonicalizarRegistroFiscal } from "../../../src/domains/ponto-eletronico/registro-fiscal.js";

// Encadeamento interno: não confundir com o hash do leiaute AFD.
export function textoAdministrativo(r) {
  const payload = JSON.parse(r.conteudo_texto);
  exigir(JSON.stringify(payload.dados) === JSON.stringify(r.dados) && payload.tipo === r.tipo
    && payload.origem === r.origem && payload.chave === r.chave && payload.responsavelId === r.responsavel_id, "CONTEUDO_ADMINISTRATIVO_DIVERGENTE");
  return ["fiscal-admin-v1", r.company_id, r.estabelecimento_id, Number(r.nsr), r.event_id,
    r.gravado_em_texto, r.conteudo_texto, r.fiscal_previous_hash].join("|");
}
export function verificarHistoricoMisto(registros, administrativos, registroFiscalDoBanco, eventos, companyId, estabelecimentoId) {
  const instante = value => value instanceof Date ? value.getTime() : Date.parse(value);
  const eventMap = new Map(eventos.map(e => [e.event_id, e]));
  const todos = [...registros.map(r => ({ ...r, administrativo: false })), ...administrativos.map(r => ({ ...r, administrativo: true }))]
    .sort((a, b) => Number(a.nsr) - Number(b.nsr));
  let anterior = "0".repeat(64), nsr = 0;
  for (const r of todos) {
    exigir(r.company_id === companyId && r.estabelecimento_id === estabelecimentoId, "ESCOPO_ADMINISTRATIVO_INVALIDO");
    exigir(Number(r.nsr) === ++nsr && r.fiscal_previous_hash === anterior, "CADEIA_FISCAL_INVALIDA");
    exigir(instante(r.gravado_em) === instante(r.gravado_em_texto), "HORARIO_ADMINISTRATIVO_DIVERGENTE");
    const texto = r.administrativo ? textoAdministrativo(r) : canonicalizarRegistroFiscal(registroFiscalDoBanco(r, eventMap.get(r.event_id)));
    exigir(sha256(texto) === r.fiscal_hash, "HASH_FISCAL_DIVERGENTE");
    anterior = r.fiscal_hash;
  }
  return { ultimoNsr: nsr, ultimoHash: anterior };
}
export function avaliarTransicao(s) {
  const h = s.historicoFiscal, t = h?.transicao;
  if (!h?.disponivel || !t) return { completo: false, motivo: "HISTORICO_ADMINISTRATIVO_NAO_COMPROVADO" };
  const anteriores = s.registros.filter(r => Number(r.nsr) <= Number(t.ultimo_nsr_anterior));
  const topo = [...anteriores].sort((a, b) => Number(a.nsr) - Number(b.nsr)).at(-1);
  exigir(t.company_id === s.companyId && t.estabelecimento_id === s.estabelecimento.id
    && Number(t.batidas_anteriores) === anteriores.length && Number(t.ultimo_nsr_anterior) === Number(topo?.nsr || 0)
    && t.hash_anterior === (topo?.fiscal_hash || "0".repeat(64)), "TRANSICAO_FISCAL_DIVERGENTE");
  if (t.lacuna_anterior || Number(t.legados_anteriores) > 0) return { completo: false, motivo: "LACUNA_ADMINISTRATIVA_ANTERIOR" };
  return { completo: true, motivo: null };
}
