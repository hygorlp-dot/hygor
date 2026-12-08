// F0 do plano relacional (docs/PLANO-MIGRACAO-RELACIONAL-PEDIDOS-NOTAS-CAIXA-20261207.md, seção 2.6):
// prova que trocar uma seção do blob pela versão montada das tabelas não muda
// o texto, o razão nem os fatos que alimentam financial_events.
import { buildFinancialLedger } from "../src/domains/financeiro/ledger.js";
import { buildLegacyFinancialFacts } from "./financial-shadow.js";

const RELATIONAL_SECTIONS = Object.freeze({
  pedidos: ["pagamentos", "itens", "recebimentos"],
  notasFiscais: ["pagamentos", "rateios"],
  caixaObra: [],
});

const isObject = value => Boolean(value) && typeof value === "object" && !Array.isArray(value);
const hasNul = value => JSON.stringify(value ?? null).includes("\\u0000");

const inspectList = list => {
  const report = { total: 0, naoObjeto: 0, semId: 0, idRepetido: 0, comNul: 0 };
  if (!Array.isArray(list)) return report;
  const ids = new Map();
  list.forEach(item => {
    report.total += 1;
    if (!isObject(item)) { report.naoObjeto += 1; return; }
    if (item.id == null || item.id === "") report.semId += 1;
    else ids.set(String(item.id), (ids.get(String(item.id)) || 0) + 1);
    if (hasNul(item)) report.comNul += 1;
  });
  report.idRepetido = [...ids.values()].filter(count => count > 1).length;
  return report;
};

// Só contagens: nunca devolve conteúdo de registro (dado financeiro).
export const inspectLegacySections = data => Object.fromEntries(
  Object.entries(RELATIONAL_SECTIONS).map(([section, children]) => {
    const list = data?.[section];
    const childReports = Object.fromEntries(children.map(child => {
      const merged = { total: 0, naoObjeto: 0, semId: 0, idRepetido: 0, comNul: 0, listaInvalida: 0 };
      (Array.isArray(list) ? list : []).filter(isObject).forEach(parent => {
        if (parent[child] == null) return;
        if (!Array.isArray(parent[child])) { merged.listaInvalida += 1; return; }
        const part = inspectList(parent[child]);
        Object.keys(part).forEach(key => { merged[key] += part[key]; });
      });
      return [child, merged];
    }));
    return [section, {
      presente: Object.prototype.hasOwnProperty.call(data || {}, section),
      lista: list == null || Array.isArray(list),
      ...inspectList(list), filhos: childReports,
    }];
  }),
);

const same = (left, right) => JSON.stringify(left) === JSON.stringify(right);

// `sections` traz só as seções já montadas das tabelas, ex. { pedidos:[...] }.
export const compareCoreRelationalEquivalence = (data, sections) => {
  const divergences = [];
  const assembled = { ...data, ...sections };
  Object.keys(sections).forEach(section => {
    if (!same(data?.[section], sections[section])) divergences.push({ check: "texto", section });
  });
  const legacyLedger = buildFinancialLedger(data), relationalLedger = buildFinancialLedger(assembled);
  if (!same(legacyLedger.events, relationalLedger.events)) divergences.push({ check: "razao_eventos" });
  if (!same(legacyLedger.issues, relationalLedger.issues)) divergences.push({ check: "razao_pendencias" });
  const facts = value => buildLegacyFinancialFacts(value, { includeDreSnapshots: false });
  if (!same(facts(data), facts(assembled))) divergences.push({ check: "fatos_financeiros" });
  return divergences;
};
