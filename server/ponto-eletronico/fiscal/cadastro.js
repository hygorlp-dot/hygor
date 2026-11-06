import { cpfValido } from "../../../src/domains/ponto-eletronico/estabelecimento.js";
// Dados mínimos; o banco compara somente campos fiscais e a lotação.
export function atorFiscal(usuario = {}) {
  const cpf = String(usuario.cpf || "").replace(/\D/g, "");
  return { id: String(usuario.id || "system"), cpf: cpfValido(cpf) ? cpf : null };
}
export function empregadosFiscais(value) {
  if (!Array.isArray(value?.employees)) return null;
  return value.employees.map(e => ({ id: e.id, name: e.name, cpf: e.cpf,
    obra: e.obraId || e.obra || "", active: e.active !== false }));
}
export async function sincronizarCadastroFiscal(transaction, company, usuario, value) {
  const empregados = empregadosFiscais(value);
  if (!empregados) return;
  await transaction`select public.ponto_fiscal_sincronizar_cadastro(${company},${transaction.json(atorFiscal(usuario))}::jsonb,${transaction.json(empregados)}::jsonb)`;
}
