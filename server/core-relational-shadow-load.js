// Carga das tabelas em sombra do caixa da obra (027) e das notas fiscais (028)
// a partir do blob da empresa, com a mesma conferência dos scripts
// scripts/apply-work-cash-shadow.mjs e scripts/apply-supplier-invoices-shadow.mjs.
// Roda no servidor, com o cliente de serviço que a API já tem: o administrador
// aciona pela Central do administrador, sem lidar com credenciais.
// Só grava nas tabelas em sombra; nada no app lê delas (o blob continua oficial).
import { randomUUID } from "node:crypto";
import { decodeAppData } from "./data-codec.js";
import { assembleWorkCashEntries, compareWorkCashRows, coreWorkCashApplyArgs } from "./work-cash-relational.js";
import { assembleSupplierInvoices, coreSupplierInvoicesApplyArgs } from "./supplier-invoices-relational.js";
import { compareCoreRelationalEquivalence } from "./core-relational-equivalence.js";
import { readAll } from "./core-relational-read-compare.js";

export const RELATIONAL_SHADOW_LOAD_ACTION = "core-relational-shadow-load";
const MAX_DETAILS = 30;
const has = (object, key) => Object.prototype.hasOwnProperty.call(object || {}, key);
const must = ({ data, error }) => { if (error) throw error; return data; };

async function loadWorkCash(db, companyId, legacy, args) {
  const result = must(await db.rpc("core_work_cash_apply", {
    p_company_id: args.p_company_id, p_entries: args.p_entries, p_complete: true,
  }));
  // Paginado: o Supabase devolve no máximo 1000 linhas por consulta.
  const rows = await readAll(db, "core_work_cash_entries", "entry_key,position,payload,source_hash,archived_at", companyId);
  const divergences = compareWorkCashRows(args.p_entries, rows);
  const live = rows.filter(item => !item.archived_at);
  // Seção ausente no blob e sem linhas continua ausente (ausente ≠ []).
  const sections = has(legacy, "caixaObra") || live.length ? { caixaObra: assembleWorkCashEntries(rows) } : {};
  compareCoreRelationalEquivalence(legacy, sections)
    .forEach(item => divergences.push({ key: item.check, reason: item.section || "diverge" }));
  return { section: "caixaObra", result, divergences };
}

async function loadSupplierInvoices(db, companyId, legacy, args) {
  const result = must(await db.rpc("core_supplier_invoices_apply", {
    p_company_id: args.p_company_id, p_invoices: args.p_invoices, p_allocations: args.p_allocations,
    p_payments: args.p_payments, p_complete: true,
  }));
  const [invoiceRows, allocationRows, paymentRows] = await Promise.all([
    readAll(db, "core_supplier_invoices", "id,position,has_allocations,has_payments,source_hash,payload,archived_at", companyId),
    readAll(db, "core_supplier_invoice_allocations", "invoice_id,position,payload,archived_at", companyId),
    readAll(db, "core_supplier_invoice_payments", "invoice_id,position,payload,archived_at", companyId),
  ]);
  const divergences = [];
  const expected = new Map(args.p_invoices.map(item => [item.id, item.sourceHash]));
  const live = invoiceRows.filter(item => !item.archived_at);
  live.forEach(item => {
    if (!expected.has(item.id)) divergences.push({ key: item.id, reason: "unexpected" });
    else if (expected.get(item.id) !== item.source_hash) divergences.push({ key: item.id, reason: "hash_mismatch" });
  });
  expected.forEach((_, id) => { if (!live.some(item => item.id === id)) divergences.push({ key: id, reason: "missing" }); });
  const sections = has(legacy, "notasFiscais") || invoiceRows.length
    ? { notasFiscais: assembleSupplierInvoices(invoiceRows, allocationRows, paymentRows) } : {};
  compareCoreRelationalEquivalence(legacy, sections)
    .forEach(item => divergences.push({ key: item.check, reason: item.section || "diverge" }));
  return { section: "notasFiscais", result, divergences };
}

export async function loadRelationalShadow({ db, companyId }) {
  const row = must(await db.from("company_app_data").select("value")
    .eq("company_id", companyId).eq("key", "arced_ponto_v1").maybeSingle());
  if (!row?.value) return { ok: true, companyId, sections: [], message: "A empresa não tem dados para copiar." };
  const legacy = decodeAppData(row.value);
  // Os argumentos das duas seções são montados antes de gravar qualquer uma:
  // id ausente ou repetido em uma delas recusa tudo, sem cópia pela metade.
  const plan = [
    [loadWorkCash, coreWorkCashApplyArgs(companyId, legacy.caixaObra)],
    [loadSupplierInvoices, coreSupplierInvoicesApplyArgs(companyId, legacy.notasFiscais)],
  ];
  const sections = [];
  for (const [load, args] of plan) {
    const { section, result, divergences } = await load(db, companyId, legacy, args);
    sections.push({ section, result, divergences: divergences.length, details: divergences.slice(0, MAX_DETAILS) });
  }
  return { ok: sections.every(item => item.divergences === 0), companyId, sections };
}

export async function handleRelationalShadowLoad({ usuario, res, db, companyId }) {
  // A carga lê e grava a empresa inteira: administrador preso a uma obra não a dispara.
  if (usuario?.role !== "admin" || usuario?.obraId) {
    return res.status(403).json({ error: "Apenas administradores da empresa inteira copiam caixa e notas para as tabelas novas." });
  }
  try {
    const report = await loadRelationalShadow({ db, companyId });
    return res.status(report.ok ? 200 : 409).json(report);
  } catch (err) {
    // Id ausente ou repetido no blob: recusado antes de gravar, com a mensagem
    // do próprio validador. Erro do banco (rede, migration ausente, constraint)
    // e erro nativo (JSON, gzip, TypeError) trazem nomes de tabela, coluna ou
    // trechos dos dados: vão só para o registro do servidor.
    if (err instanceof Error && err.name === "Error" && !err.code) return res.status(422).json({ ok: false, companyId, error: err.message });
    const ref = randomUUID();
    console.error(`Carga relacional de ${companyId} falhou no banco (ref ${ref}):`, err?.message || err);
    return res.status(503).json({ ok: false, companyId, error: `A cópia falhou no banco. A gravação principal não foi afetada. Referência: ${ref}.` });
  }
}
