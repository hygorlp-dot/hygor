// Regras de leitura das telas do Comercial (crítica de 24/12/2026, CO-1, CO-2,
// CO-5 e CO-7): uma definição só para o agrupamento das etapas, o período dos
// números, o percentual e os filtros de leads. As telas consomem estas funções;
// não repita a regra em componente.
import { COM_ETAPAS, COM_JORNADA } from "./legacy-model.js";
import { pct1 } from "../../legacy/format.js";

/** Texto único para lead ou cartão sem próxima ação registrada. */
export const SEM_PROXIMA_ACAO = "Sem próxima ação";

/** Percentual do Comercial: sempre com uma casa e vírgula ("0,0%", "12,5%"). */
export const percentualComercial = valor => pct1(Number.isFinite(Number(valor)) ? Number(valor) : 0);

/** Etapas encerradas que não pertencem a nenhuma das seis fases do painel. */
export const GRUPO_ENCERRADAS = Object.freeze({ id:"encerradas", label:"Encerradas", desc:"Oportunidades perdidas", etapas:["perdido"] });

const rotuloEtapa = new Map(COM_ETAPAS);

/** Rótulo único de etapa que saiu da lista atual, em todas as telas. */
export const ETAPA_ANTIGA = "Etapa antiga";
export const nomeDaEtapa = id => rotuloEtapa.get(id) || ETAPA_ANTIGA;

/** Etapas que o painel não conta como oportunidade ativa (leadAtivos do painel). */
export const ETAPAS_FORA_DO_PAINEL = Object.freeze(["transferido", "perdido", "arquivado"]);

/**
 * Agrupa as etapas do Pipeline nas seis fases do painel (COM_JORNADA), na ordem
 * da jornada. Cada fase lista as próprias etapas, com os leads de cada uma.
 * `incluirEncerradas` acrescenta a fase "Encerradas" (Perdido), que o Pipeline
 * mostra e o painel não conta como oportunidade ativa. Lead com etapa que o sistema
 * não reconhece abre a lista num grupo próprio, para o total bater; Arquivado sai de propósito.
 */
export function gruposDoPipeline(leads = [], { incluirEncerradas = false } = {}) {
  const grupos = incluirEncerradas ? [...COM_JORNADA, GRUPO_ENCERRADAS] : COM_JORNADA;
  const soltos = leads.filter(lead => lead.etapa !== "arquivado" && !rotuloEtapa.has(lead.etapa));
  const semEtapa = { id: "sem-etapa", label: ETAPA_ANTIGA, desc: "", etapas: [{ id: "", label: "Não existe mais: escolha a atual", leads: soltos, qtd: soltos.length, valor: somaOrcamento(soltos) }], qtd: soltos.length, valor: somaOrcamento(soltos) };
  return [...(soltos.length ? [semEtapa] : []), ...grupos.map(grupo => {
    const etapas = grupo.etapas.map(id => {
      const lista = leads.filter(lead => lead.etapa === id);
      return { id, label: rotuloEtapa.get(id) || id, leads: lista, qtd: lista.length, valor: somaOrcamento(lista) };
    });
    const todos = etapas.flatMap(etapa => etapa.leads);
    return { id: grupo.id, label: grupo.label, desc: grupo.desc, etapas, qtd: todos.length, valor: somaOrcamento(todos) };
  })];
}

const somaOrcamento = lista => lista.reduce((soma, lead) => soma + (Number(lead.orcamentoEstimado) || 0), 0);

// ---------------------------------------------------------------- período
const MESES = ["janeiro","fevereiro","março","abril","maio","junho","julho","agosto","setembro","outubro","novembro","dezembro"];

/** "2026-12" → "dezembro de 2026". */
export function rotuloMes(anoMes) {
  const [ano, mes] = String(anoMes || "").split("-").map(Number);
  if (!ano || !mes || mes < 1 || mes > 12) return "período não informado";
  return `${MESES[mes - 1]} de ${ano}`;
}

const maiuscula = texto => texto.charAt(0).toLocaleUpperCase("pt-BR") + texto.slice(1);

/** Opções do seletor de período dos relatórios: últimos 12 meses, o ano e todo o histórico. */
export function periodosRelatorio(hoje) {
  const [ano, mes] = String(hoje).slice(0, 7).split("-").map(Number);
  const meses = Array.from({ length: 12 }, (_, i) => {
    const d = new Date(Date.UTC(ano, mes - 1 - i, 1));
    const valor = `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
    return { value: `mes:${valor}`, label: maiuscula(rotuloMes(valor)) };
  });
  return [{ value: "tudo", label: "Todo o histórico" }, ...meses, { value: `ano:${ano}`, label: `Ano de ${ano}` }];
}

/** Rótulo do período para escrever junto dos números ("dezembro de 2026", "todo o histórico"). */
export function rotuloPeriodo(periodo) {
  if (!periodo || periodo === "tudo") return "todo o histórico";
  if (periodo.startsWith("mes:")) return rotuloMes(periodo.slice(4));
  if (periodo.startsWith("ano:")) return `ano de ${periodo.slice(4)}`;
  return "todo o histórico";
}

/** A data (ISO) cai no período? Sem data, só entra em "Todo o histórico". */
export function dataNoPeriodo(data, periodo) {
  if (!periodo || periodo === "tudo") return true;
  const texto = String(data || "");
  if (!texto) return false;
  if (periodo.startsWith("mes:")) return texto.slice(0, 7) === periodo.slice(4);
  if (periodo.startsWith("ano:")) return texto.slice(0, 4) === periodo.slice(4);
  return true;
}

/**
 * Conversão (%), uma regra só para todas as telas: dos `leads` do recorte,
 * quantos têm venda entre as `vendas` recebidas. Conta o lead, não a venda:
 * nunca passa de 100%. Venda de lead de fora do recorte não entra.
 */
export function conversaoComercial(leads, vendas) {
  const vendidos = new Set(vendas.map(venda => venda.leadId));
  return leads.length ? leads.filter(lead => vendidos.has(lead.id)).length / leads.length * 100 : 0;
}

/**
 * Relatório comercial do período: leads pela data de cadastro, vendas pela data
 * de fechamento. A conversão é do mês em que o lead entrou, mesmo com a venda
 * fechada depois (decisão do responsável, 27/12/2026). `vendasAnteriores` conta as vendas do período cujo lead foi
 * cadastrado fora dele: aparecem à parte, sem entrar na conversão. Leads sem data de cadastro entram só em "Todo o histórico" e
 * são contados em `leadsSemData`, para a tela avisar. `todosLeads` (inclusive
 * excluídos) serve só para achar a origem das vendas.
 */
export function relatorioComercial({ leads = [], todosLeads = leads, vendas = [], usuarios = [], periodo = "tudo" }) {
  const leadsPeriodo = leads.filter(lead => dataNoPeriodo(lead.createdAt, periodo));
  const vendasPeriodo = vendas.filter(venda => dataNoPeriodo(venda.fechadaEm, periodo));
  // A origem da venda vem do lead vinculado, mesmo que ele tenha sido retirado
  // da operação (excluído): só a contagem de leads usa a lista visível.
  const leadPorId = new Map(todosLeads.map(lead => [lead.id, lead]));
  const vendedores = usuarios.map(usuario => {
    const ls = leadsPeriodo.filter(lead => lead.responsavelId === usuario.id);
    const vs = vendasPeriodo.filter(venda => venda.responsavelId === usuario.id);
    return { id: usuario.id, nome: usuario.nome, leads: ls.length, vendas: vs.length, receita: vs.reduce((s, v) => s + (Number(v.valor) || 0), 0), conversao: conversaoComercial(ls, vendas) };
  }).filter(linha => linha.leads || linha.vendas);
  const porOrigem = {};
  const origem = chave => (porOrigem[chave] ??= { origem: chave, leads: 0, vendas: 0, receita: 0 });
  leadsPeriodo.forEach(lead => { origem(origemDoLead(lead)).leads++; });
  vendasPeriodo.forEach(venda => { const linha = origem(origemDoLead(leadPorId.get(venda.leadId))); linha.vendas++; linha.receita += Number(venda.valor) || 0; });
  const fases = gruposDoPipeline(leadsPeriodo, { incluirEncerradas: true }).map(({ id, label, qtd, valor }) => ({ id, label, qtd, valor }));
  return {
    rotulo: rotuloPeriodo(periodo), vendedores, origens: Object.values(porOrigem), fases,
    leadsSemData: periodo === "tudo" ? 0 : leads.filter(lead => !lead.createdAt).length,
    vendasAnteriores: vendasPeriodo.filter(venda => { const data = leadPorId.get(venda.leadId)?.createdAt; return data && !dataNoPeriodo(data, periodo); }).length,
  };
}

// ---------------------------------------------------------------- leads
export const TEMPERATURAS = Object.freeze([
  { value:"frio", label:"Frio" }, { value:"morno", label:"Morno" }, { value:"quente", label:"Quente" },
]);

const normalizar = texto => String(texto || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLocaleLowerCase("pt-BR");

/** Origem do lead como o relatório e o filtro mostram. */
export const origemDoLead = lead => lead?.origem || "Não informada";

/** Algum dos textos contém a busca, sem diferenciar acento nem maiúscula. */
export const contemBusca = (textos, busca) => normalizar(textos.join(" ")).includes(normalizar(busca).trim());

/** Pendência da próxima ação do lead: "sem" (sem data), "atrasada" ou "" (em dia, ou lead encerrado). */
export function situacaoDaAcao(lead, agora = Date.now()) {
  if (ETAPAS_FORA_DO_PAINEL.includes(lead.etapa) || lead.status === "arquivado") return "";
  if (!lead.proximaAtividadeEm) return "sem";
  return Date.parse(lead.proximaAtividadeEm) < agora ? "atrasada" : "";
}

/** Filtro da tela Relacionamentos: busca livre, próxima ação, etapa, responsável, temperatura e origem. Ação atrasada primeiro. */
export function filtrarLeads(leads = [], { busca = "", etapa = "", responsavelId = "", temperatura = "", acao = "", origem = "" } = {}, agora = Date.now()) {
  return leads.filter(lead => contemBusca([lead.nome, lead.telefone, lead.email, lead.cidade, lead.servico, lead.origem], busca)
    && (!etapa || lead.etapa === etapa)
    && (!responsavelId || (responsavelId === "sem" ? !lead.responsavelId : lead.responsavelId === responsavelId))
    && (!temperatura || lead.temperatura === temperatura)
    && (!origem || origemDoLead(lead) === origem)
    && (!acao || situacaoDaAcao(lead, agora) === acao))
    .sort((a, b) => (situacaoDaAcao(b, agora) === "atrasada") - (situacaoDaAcao(a, agora) === "atrasada"));
}

/** Ordem de Relacionamentos. Por ação, a data mais antiga vem primeiro; sem data ou encerrado, no fim. */
export function ordenarLeads(leads, ordem) {
  const quando = lead => ETAPAS_FORA_DO_PAINEL.includes(lead.etapa) || lead.status === "arquivado" ? "9" : lead.proximaAtividadeEm || "9";
  return [...leads].sort((a, b) => ordem === "valor" ? (Number(b.orcamentoEstimado) || 0) - (Number(a.orcamentoEstimado) || 0)
    : ordem === "nome" ? String(a.nome).localeCompare(String(b.nome), "pt-BR") : quando(a).localeCompare(quando(b)));
}

// ---------------------------------------------------------------- termos
/** Definições curtas, mostradas na primeira aparição de cada termo (Tooltip). */
export const DEFINICOES = Object.freeze({
  vgv: "VGV (valor geral de vendas): soma do preço de tabela das unidades. Disponível conta as livres; vendido, as vendidas; reservado, as reservadas.",
  receita: "Receita: soma dos valores das vendas fechadas no período. Não é o valor recebido nem a receita reconhecida no DRE.",
  ticket: "Ticket médio: valor das vendas dividido pela quantidade de vendas do período.",
  conversao: "Conversão: percentual dos leads do período que viraram venda nele.",
});

// ---------------------------------------------------------------- gráficos
/**
 * Fatias de um gráfico de pizza: maior para menor, com percentual. Acima de
 * `limite` categorias (uma cor de tema para cada), as menores viram "Outras",
 * e `inclui` lista os nomes agrupados para a legenda.
 */
export function fatiasDoGrafico(linhas = [], limite = 8) {
  const total = linhas.reduce((soma, linha) => soma + (Number(linha.value) || 0), 0);
  const ordenadas = [...linhas].sort((a, b) => b.value - a.value);
  const visiveis = ordenadas.length > limite ? ordenadas.slice(0, limite - 1) : ordenadas;
  const resto = ordenadas.length > limite ? ordenadas.slice(limite - 1) : [];
  const fatias = resto.length ? [...visiveis, { name: "Outras", value: resto.reduce((s, l) => s + l.value, 0), inclui: resto.map(l => l.name) }] : visiveis;
  return fatias.map((fatia, indice) => ({ ...fatia, indice, pct: total ? fatia.value / total * 100 : 0 }));
}
