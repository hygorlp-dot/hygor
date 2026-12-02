import { decodeAppData, encodeAppData } from "../server/data-codec.js";

export const targets = [
  { collection:"despesasEmpresa", type:"despesa_empresa", id:"om2tva7oeu7s", obraId:"", cents:160000, due:"2026-12-30" },
  { collection:"despesasEmpresa", type:"despesa_empresa", id:"t8qr06ho4vpb", obraId:"", cents:280000, due:"2026-12-30" },
  { collection:"outrasDesp", type:"despesa_obra", id:"fq2u15hgpk3m", obraId:"mrc-obra-b2-04-0277-2026", cents:16000, due:null },
];

export function prepareMrcExpensePayables(value, direction) {
  const data = decodeAppData(value);
  const linked = direction === "up";
  let changed = false;
  for (const target of targets) {
    const rows = data[target.collection] || [];
    const matches = rows.filter(item => item.id === target.id);
    const item = matches[0];
    if (matches.length !== 1 || item.status !== "ativo" || item.competencia !== "2026-12" ||
        (item.obraId || "") !== target.obraId || Math.round(Number(item.valor) * 100) !== target.cents ||
        (item.vencimento || null) !== target.due || item.pago || item.dataPagamento ||
        item.pagamentoId || item.transacaoId || item.caixaObraId) {
      throw new Error("Despesa de origem divergente ou já liquidada. Nenhuma alteração foi aplicada.");
    }
    if ((item.contasPagarRegistrado === true) === linked) continue;
    const next = { ...item };
    if (linked) next.contasPagarRegistrado = true;
    else delete next.contasPagarRegistrado;
    data[target.collection] = rows.map(row => row === item ? next : row);
    changed = true;
  }
  return { value:changed ? encodeAppData(data) : value, changed };
}
