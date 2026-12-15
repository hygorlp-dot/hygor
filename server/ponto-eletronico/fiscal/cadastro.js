import { cpfValido } from "../../../src/domains/ponto-eletronico/estabelecimento.js";
// Dados mínimos; o banco compara somente campos fiscais e a lotação.
export function atorFiscal(usuario = {}) {
  const cpf = String(usuario.cpf || "").replace(/\D/g, "");
  return { id: String(usuario.id || "system"), cpf: cpfValido(cpf) ? cpf : null };
}
export function empregadosFiscais(value) {
  if (!Array.isArray(value?.employees)) return null;
  // Entrada nula ou que não é objeto é ignorada: não pode derrubar um salvamento da ERP.
  // Lotação: `obra` primeiro, como o resto do sistema (permissions.js, funcionarios.js);
  // quem transfere um funcionário grava só `obra`, e `obraId` antigo ficaria parado.
  return value.employees.filter(e => e && typeof e === "object").map(e => ({ id: e.id, name: e.name, cpf: e.cpf,
    obra: e.obra || e.obraId || "", active: e.active !== false }));
}
export async function sincronizarCadastroFiscal(transaction, company, usuario, value) {
  const empregados = empregadosFiscais(value);
  if (!empregados) return;
  await transaction`select public.ponto_fiscal_sincronizar_cadastro(${company},${transaction.json(atorFiscal(usuario))}::jsonb,${transaction.json(empregados)}::jsonb)`;
}

// O cadastro fiscal mudou entre o valor de antes e o de agora? Usado para não
// tomar as travas do histórico fiscal (e dos contadores da ARP) em gravações
// que não tocam trabalhadores. Sem o valor de antes, considera que mudou.
export function cadastroFiscalMudou(antes, depois) {
  const proximo = empregadosFiscais(depois);
  if (!proximo) return false;
  if (antes === null || antes === undefined) return true;
  return JSON.stringify(empregadosFiscais(antes)) !== JSON.stringify(proximo);
}
