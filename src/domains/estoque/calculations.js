import { conversionFactorOf } from "../compras/unit-conversion.js";

export const TIPOS_MOV = [
  { v:"entrada",   l:"Entrada (compra)",       sinal:+1 },
  { v:"consumo",   l:"Consumo (aplicado)",     sinal:-1 },
  { v:"perda",     l:"Perda / quebra",         sinal:-1 },
  { v:"devolucao", l:"Devolução da obra",      sinal:+1 },
  { v:"ajuste",    l:"Ajuste de inventário",   sinal:+1 },
  // E1.1: só nascem pelos comandos de transferência, nunca pelo movimento avulso.
  { v:"transferencia_saida",   l:"Transferência para outra obra", sinal:-1, sistema:true },
  { v:"transferencia_entrada", l:"Transferência de outra obra",   sinal:+1, sistema:true },
];

export const SINAL_MOV = Object.fromEntries(TIPOS_MOV.map(t => [t.v, t.sinal]));
// Tipos que a pessoa escolhe no movimento avulso.
export const TIPOS_MOV_AVULSO = TIPOS_MOV.filter(t => !t.sistema);

const inactiveStatus = status => ["cancelado","cancelada","estornado","estornada"].includes(String(status||"").toLowerCase());

// Saldo por obra+material. NÃO é armazenado - é somado dos movimentos, para
// que todo saldo seja rastreável até sua origem.
export const calcSaldos = (movs) => {
  const m = {};
  (movs || []).filter(x=>!inactiveStatus(x?.status)).forEach(x => {
    const k = `${x.obraId}|${x.materialId}`;
    m[k] = (m[k] || 0) + (SINAL_MOV[x.tipo] ?? 0) * Number(x.qtd || 0);
  });
  return m;
};

export const saldoDe = (saldos, obraId, materialId) => saldos[`${obraId}|${materialId}`] || 0;

// Custo médio ponderado do insumo (decisão de 22/10/2026): soma de
// quantidade × custo das ENTRADAS ativas, dividida pela soma das quantidades,
// na unidade do cadastro e somando todas as obras. Recalculado a partir dos
// movimentos, um cancelamento de compra já tira a entrada da média. Sem
// entrada com custo, devolve null (quem chama mantém o valor cadastrado).
export const custoMedioPonderado = (movs, materialId) => {
  let quantidade = 0, valor = 0;
  (movs || []).forEach(x => {
    if (x?.materialId !== materialId || x.tipo !== "entrada" || inactiveStatus(x.status)) return;
    const qtd = Number(x.qtd || 0), custo = Number(x.valorUnit || 0);
    if (!(qtd > 0) || !(custo > 0)) return;
    quantidade += qtd; valor += qtd * custo;
  });
  return quantidade > 0 ? valor / quantidade : null;
};

// "Executei 120 m de alvenaria" → quanto sai de cada insumo
export const baixarPorComposicao = (comp, qtdExecutada) =>
  (comp?.itens || [])
    .filter(i => i.materialId && i.coef > 0)
    .map(i => ({
      materialId: i.materialId,
      qtd: Number((i.coef * Number(qtdExecutada || 0)).toFixed(4)),
    }));

// ── Reposicao por estoque minimo ───────────────────────────────────
const unidadeDe = valor => String(valor || "UN").trim().toUpperCase();

// Varre todas as obras ativas: material com minimo cadastrado e saldo abaixo
// dele vira uma linha. So considera obras onde o material JA circulou (teve
// movimento) - minimo global nao deve cobrar estoque de obra que nunca usou o item.
// Decisão de 27/12/2026 (L13): `jaPedido` soma, na unidade do estoque, os itens de solicitação
// ainda sem pedido e o que falta receber dos pedidos em rascunho, enviados ou parciais; `repor`
// é o que falta para o mínimo menos o já pedido. Com repor zero a linha continua (o material
// segue abaixo do mínimo), mas sai da lista de reposição. Item sem conversão segura para a
// unidade do cadastro não é descontado: o documento vai para `semConversao`, e a tela avisa.
export const materiaisAbaixoMinimo = (data) => {
  const saldos = calcSaldos(data.movEstoque);
  const minimos = (data.materiais || []).filter(m => m.ativo !== false && Number(m.estoqueMin || 0) > 0);
  if (!minimos.length) return [];
  const obrasAtivas = (data.obras || []).filter(o => o.status !== "done");
  const movimentou = new Set((data.movEstoque || []).filter(x=>!inactiveStatus(x?.status)).map(x => `${x.obraId}|${x.materialId}`));
  const abertos = [
    ...(data.solicitacoesCompra || []).filter(s => !s.deletedAt && !s.pedidoId && !["cancelada", "pedido_gerado"].includes(s.status)),
    ...(data.pedidos || []).filter(p => !p.deletedAt && ["rascunho", "enviado", "parcial"].includes(p.status)),
  ];
  const out = [];
  obrasAtivas.forEach(o => {
    minimos.forEach(m => {
      if (!movimentou.has(`${o.id}|${m.id}`)) return;
      const saldo = saldoDe(saldos, o.id, m.id);
      const minimo = Number(m.estoqueMin || 0);
      if (saldo >= minimo) return;
      let jaPedido = 0;
      const semConversao = [], estoque = unidadeDe(m.unidade);
      abertos.forEach(doc => doc.obraId === o.id && (doc.itens || []).forEach(item => {
        // Solicitação usa `quantidade`; pedido usa `qtd` e desconta o que já chegou.
        const qtd = Number(item.quantidade ?? item.qtd) - (item.qtdRecebida || 0);
        if (item.materialId !== m.id || !(qtd > 0)) return;
        const referencia = unidadeDe(item.unidadeRef || estoque);
        const fator = referencia === estoque && conversionFactorOf({ ...item, unidadeRef: referencia });
        if (fator > 0) jaPedido += qtd * fator;
        else semConversao.push(doc.numero || "sem número");
      }));
      out.push({
        obraId: o.id, obraNome: o.name,
        materialId: m.id, descricao: m.descricao, unidade: m.unidade || "un",
        saldo, minimo,
        jaPedido, repor: Math.max(0, Math.ceil((minimo - saldo - jaPedido) * 100 - 1e-6) / 100), semConversao,
      });
    });
  });
  return out.sort((a, b) => a.obraNome.localeCompare(b.obraNome) || a.descricao.localeCompare(b.descricao));
};

// Curva ABC pelo VALOR consumido (80/95 é o corte clássico)
export const calcCurvaABC = (movs, materiais) => {
  const val = {};
  (movs || []).filter(x => x.tipo === "consumo" && !inactiveStatus(x?.status)).forEach(x => {
    val[x.materialId] = (val[x.materialId] || 0) + Number(x.qtd||0) * Number(x.valorUnit||0);
  });
  const lista = Object.entries(val)
    .map(([id, v]) => ({
      id, valor: v,
      nome: (materiais || []).find(m => m.id === id)?.descricao || "-",
    }))
    .sort((a, b) => b.valor - a.valor);

  const total = lista.reduce((s, x) => s + x.valor, 0);
  let acum = 0;
  return lista.map(x => {
    acum += x.valor;
    const pct = total ? (acum / total) * 100 : 0;
    return { ...x, pctAcum: pct, classe: pct <= 80 ? "A" : pct <= 95 ? "B" : "C" };
  });
};

// Curva ABC por COMPOSICAO (servico executado).
//
// A curva de insumos acima nunca mostra composicao: executar "120 m2 de
// alvenaria" nao gera movimento de "alvenaria", gera consumo de cimento,
// areia e bloco. O servico se dissolve nos insumos. Aqui ele e remontado:
// todo consumo gerado por "Executar servico" carrega servicoId, entao basta
// agrupar por ele para saber quanto cada SERVICO custou de material.
// Consumo avulso (baixa manual, sem servico) ganha linha propria - se ficasse
// de fora, a curva mentiria sobre o total gasto.
export const calcCurvaABCServicos = (movs, composicoes) => {
  const val = {};
  (movs || []).filter(x => x.tipo === "consumo" && !inactiveStatus(x?.status)).forEach(x => {
    const k = x.servicoId || "__avulso__";
    if (!val[k]) val[k] = { valor: 0, execucoes: new Set() };
    val[k].valor += Number(x.qtd || 0) * Number(x.valorUnit || 0);
    if (x.servicoId) val[k].execucoes.add(`${x.data}|${x.descricao}`);
  });

  const lista = Object.entries(val)
    .map(([id, v]) => ({
      id, valor: v.valor, execucoes: v.execucoes.size,
      avulso: id === "__avulso__",
      nome: id === "__avulso__"
        ? "Consumo avulso (sem composicao)"
        : (composicoes || []).find(c => c.id === id)?.nome || "Composicao removida",
    }))
    .filter(x => x.valor > 0)
    .sort((a, b) => b.valor - a.valor);

  const total = lista.reduce((s, x) => s + x.valor, 0);
  let acum = 0;
  return lista.map(x => {
    acum += x.valor;
    const pct = total ? (acum / total) * 100 : 0;
    return { ...x, pctAcum: pct, classe: pct <= 80 ? "A" : pct <= 95 ? "B" : "C" };
  });
};

// ── Transferência entre obras (E1.1) ───────────────────────────────
// A saída (`transferencia_saida`) baixa o saldo da origem na hora; a entrada
// (`transferencia_entrada`) só nasce quando a obra de destino confirma a
// chegada e aponta para a saída em `transferenciaSaidaId`. Sem entrada ativa,
// a transferência está em trânsito.
export const entradaDaTransferencia = (movs, saidaId) => (movs || []).find(x =>
  x?.tipo === "transferencia_entrada" && x.transferenciaSaidaId === saidaId && !inactiveStatus(x.status)) || null;

export const transferenciasEmTransito = (movs, obraId = "") => (movs || [])
  .filter(x => x?.tipo === "transferencia_saida" && !inactiveStatus(x.status)
    && (!obraId || x.obraId === obraId || x.obraDestinoId === obraId)
    && !entradaDaTransferencia(movs, x.id))
  .sort((a, b) => String(a.data || "").localeCompare(String(b.data || "")));
