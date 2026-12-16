// F2 do plano relacional (docs/PLANO-MIGRACAO-RELACIONAL-PEDIDOS-NOTAS-CAIXA-20261207.md,
// seção 2.4): desmonta data.caixaObra em linhas de core_work_cash_entries
// (migration 027) e monta de volta exatamente o mesmo array. Mesmas regras da
// F1 (server/procurement-registry-shadow.js):
//  - `payload` é o TEXTO JSON do item (ordem das chaves e \u0000 preservados);
//  - `position` guarda a ordem; nada recebe `id` que não tinha;
//  - item sem id tem chave pela posição ('pos:N'); com id, 'id:<id>';
//  - nenhum item é descartado: entrada inválida interrompe a carga.
// As colunas servem só para consulta; o razão continua lendo o payload.
import crypto from "node:crypto";
import { ledgerIsoDate, positiveCents } from "../src/domains/financeiro/ledger.js";

const isObject = value => Boolean(value) && typeof value === "object" && !Array.isArray(value);
// Colunas viajam cruas no jsonb da RPC, que recusa \u0000; só o payload é íntegro.
// Valor falso vira nulo, como o `||` com que o razão lê cada campo.
const columnText = value => value ? String(value).replaceAll("\u0000", "") : null;
// Data inexistente (2026-02-30) quebraria o ::date da RPC; vira nula só na coluna.
const columnDate = value => {
  const iso = ledgerIsoDate(value);
  if (!iso) return null;
  const parsed = new Date(`${iso}T00:00:00Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === iso ? iso : null;
};
const sha256 = value => crypto.createHash("sha256").update(value).digest("hex");

export const workCashEntryKey = (entry, position) =>
  entry?.id == null || entry.id === "" ? `pos:${position}` : `id:${String(entry.id)}`;

export const splitWorkCashEntries = caixaObra => {
  if (caixaObra != null && !Array.isArray(caixaObra)) throw new Error("data.caixaObra não é uma lista.");
  const seen = new Set();
  return (caixaObra || []).map((entry, position) => {
    if (!isObject(entry)) throw new Error(`Caixa da obra na posição ${position} não é um objeto.`);
    const key = workCashEntryKey(entry, position);
    if (key.includes("\u0000")) throw new Error(`Caixa da obra na posição ${position} tem id com caractere nulo.`);
    if (seen.has(key)) throw new Error(`Caixa da obra ${key} aparece mais de uma vez.`);
    seen.add(key);
    const payload = JSON.stringify(entry);
    return {
      key, position, payload,
      sourceHash: sha256(`${position}\n${payload}`),
      legacyId: key.startsWith("id:") ? key.slice(3) : null,
      projectId: columnText(entry.obraId),
      // Mesma leitura do razão: `tipo || natureza`.
      tipo: columnText(entry.tipo || entry.natureza),
      entryDate: columnDate(entry.data || entry.date),
      amountCents: positiveCents(entry.valor, entry.amount),
      categoria: columnText(entry.categoria),
      efeitoDre: columnText(entry.efeitoDRE),
      status: columnText(entry.status),
      transactionId: columnText(entry.transacaoId),
      // Os quatro vínculos que decidem custo no razão (perder um duplica custo).
      invoiceId: columnText(entry.notaFiscalId),
      orderId: columnText(entry.pedidoId),
      measurementId: columnText(entry.medicaoId),
      paymentId: columnText(entry.pagamentoId),
      receiptId: columnText(entry.recebimentoId),
      naturezaEntrada: columnText(entry.naturezaEntrada),
    };
  });
};

// Argumentos da RPC core_work_cash_apply. `keys` limita a escrita ao vivo aos
// itens alterados; a posição continua sendo a do array inteiro.
export const coreWorkCashApplyArgs = (companyId, caixaObra, { keys = null } = {}) => {
  const entries = splitWorkCashEntries(caixaObra);
  const wanted = keys ? new Set(keys) : null;
  return {
    p_company_id: String(companyId || ""),
    p_entries: wanted ? entries.filter(row => wanted.has(row.key)) : entries,
    p_complete: !wanted,
  };
};

// Inverso de splitWorkCashEntries a partir das linhas gravadas (archived_at
// marca lápide).
export const assembleWorkCashEntries = (rows = []) => rows
  .filter(row => !row.archived_at)
  .sort((a, b) => a.position - b.position)
  .map(row => JSON.parse(row.payload));

// Conferência por chave e source_hash (lote e status). Só chaves, sem conteúdo.
export const compareWorkCashRows = (entries, rows) => {
  const divergences = [];
  const expected = new Map(entries.map(entry => [entry.key, entry.sourceHash]));
  const live = new Map(rows.filter(row => !row.archived_at).map(row => [row.entry_key, row.source_hash]));
  live.forEach((sourceHash, key) => {
    if (!expected.has(key)) divergences.push({ key, reason: "unexpected" });
    else if (expected.get(key) !== sourceHash) divergences.push({ key, reason: "hash_mismatch" });
  });
  expected.forEach((_, key) => { if (!live.has(key)) divergences.push({ key, reason: "missing" }); });
  return divergences;
};

// Escrita ao vivo de melhor esforço (S1), para depois do commit do blob. Não
// está ligada em api/data.js nesta fatia. Item removido ou fora da posição
// anterior manda a lista inteira (arquiva e reposiciona); lista nova vazia com
// itens antes fica para o lote, para não arquivar tudo por engano.
export function createWorkCashLiveSync(db) {
  const sincronizarCaixaAoVivo = async ({ companyId, before, after, actor }) => {
    const list = after?.caixaObra;
    if (!Array.isArray(list)) return;
    try {
      const previous = new Map((Array.isArray(before?.caixaObra) ? before.caixaObra : [])
        .map((entry, index) => [workCashEntryKey(entry, index), { entry, index }]));
      const keys = list.map(workCashEntryKey);
      const afterKeys = new Set(keys);
      const removed = [...previous.keys()].some(key => !afterKeys.has(key));
      const moved = keys.some((key, index) => previous.has(key) && previous.get(key).index !== index);
      const complete = (removed || moved) && list.length > 0;
      const changed = keys.filter((key, index) =>
        JSON.stringify(previous.get(key)?.entry) !== JSON.stringify(list[index]));
      if (!complete && !changed.length) return;
      const { error } = await db.rpc("core_work_cash_apply",
        coreWorkCashApplyArgs(companyId, list, complete ? {} : { keys: changed }));
      if (error) throw error;
    } catch (err) {
      console.error(`Falha ao sincronizar caixa da obra em core_work_cash_entries (ator=${actor?.id || "desconhecido"}):`, err.message);
    }
  };
  return { sincronizarCaixaAoVivo };
}
