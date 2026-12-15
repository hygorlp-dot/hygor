import { currentCompany } from "./company-context.js";
import { coreSupplierInvoicesApplyArgs } from "./supplier-invoices-relational.js";

// F3 (S1): escrita ao vivo da sombra de notas fiscais, DEPOIS do commit do
// blob e de melhor esforço, como sincronizarPedidosAoVivo (procurement-live-sync.js).
// Falha só vai para o log; o comando já persistido não é desfeito e o lote
// (scripts/apply-supplier-invoices-shadow.mjs) ressincroniza.
// Ainda NÃO ligada em api/data.js.
export function createSupplierInvoicesLiveSync(db) {
  const sincronizarNotasFiscaisAoVivo = async ({ companyId, invoiceIds = [], mergedData, actor, complete = false }) => {
    const notas = mergedData?.notasFiscais;
    if (!Array.isArray(notas)) return;
    const ids = [...new Set(invoiceIds.map(id => String(id ?? "").trim()).filter(Boolean))];
    if (!complete && !ids.length) return;
    try {
      const { error } = await db.rpc("core_supplier_invoices_apply",
        coreSupplierInvoicesApplyArgs(companyId, notas, complete ? {} : { ids }));
      if (error) throw error;
    } catch (err) {
      console.error(`Falha ao sincronizar notas fiscais ${complete ? "(lista completa)" : ids.join(",")} em core_supplier_invoices (ator=${actor?.id || "desconhecido"}):`, err.message);
    }
  };

  // Diferença before × after: nota removida ou fora da posição anterior envia a
  // lista inteira (arquiva a removida e corrige position). Lista nova vazia com
  // notas antes fica para o lote, para não arquivar tudo por engano.
  const sincronizarNotasFiscaisAlteradas = async (before, after, actor) => {
    if (!Array.isArray(after?.notasFiscais)) return;
    const key = record => String(record?.id ?? "").trim();
    const previous = new Map((before?.notasFiscais || []).map((record, index) => [key(record), { record, index }]));
    const afterKeys = new Set(after.notasFiscais.map(key));
    const removed = [...previous.keys()].some(id => !afterKeys.has(id));
    const moved = after.notasFiscais.some((record, index) =>
      previous.has(key(record)) && previous.get(key(record)).index !== index);
    const complete = (removed || moved) && after.notasFiscais.length > 0;
    const changed = after.notasFiscais
      .filter(record => JSON.stringify(previous.get(key(record))?.record) !== JSON.stringify(record))
      .map(key);
    await sincronizarNotasFiscaisAoVivo({ companyId: currentCompany(), invoiceIds: changed, mergedData: after, actor, complete });
  };

  return { sincronizarNotasFiscaisAoVivo, sincronizarNotasFiscaisAlteradas };
}
