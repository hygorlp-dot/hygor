import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import postgres from 'postgres';
import { decodeAppData, encodeAppData } from '../../server/data-codec.js';
import { calculateBudget, budgetIsImmutable } from '../../src/domains/orcamentos/calculations.js';
import { assertBudgetHierarchy } from '../../src/domains/orcamentos/hierarchy.js';

const [mode] = process.argv.slice(2);
assert.ok(['--dry-run', '--apply'].includes(mode));
const db = postgres(process.env.POSTGRES_URL_NON_POOLING, { ssl: 'require', max: 1, connect_timeout: 12 });
const company = 'arcd';
const key = 'arced_ponto_v1__orcamentos';
const budgetId = 'dieurms4og6f';
const memoryKey = 'validacaoPendenciasPagina420261125';
const sources = {
  orse: 'https://orse.cehop.se.gov.br/downloads/20260601-00.ORSE',
  orseSha256: 'f1384a72398fb571b31de0fe0b0db918c90914c4362c3b75faa88170cb3bba90',
  sinapi93203: 'https://www.caixa.gov.br/Downloads/sinapi-cadernos-tecnicos/SINAPI-CT-VERGAS-CONTRAVERGAS-E-FIXACAO-DE-ALVENARIA.pdf',
  duracaoEstanqueidade: 'https://der.es.gov.br/Media/der/Documentos/Tabela%20Referencial%20de%20Pre%C3%A7o/Referencial%20de%20Edifica%C3%A7%C3%B5es/CADERNO_ESPECIFICACOES/04-ESTRUTURA.pdf',
  p1000: 'https://www.viapol.com.br/media/468575/viaplus-1000-top-2019-laudo-de-potabilidade.pdf',
  p7000: 'https://viapol.com.br/media/708351/id-394985_5-a-25qui-viaplus-7000-ok.pdf',
  sistema: 'https://www.viapol.com.br/produtos/viaplus-7000/',
  idf: 'https://www.sgb.gov.br/web/guest/chuvas-intensas-e-equacoes-idf-pernambuco',
  nr4: 'https://www.gov.br/trabalho-e-emprego/pt-br/acesso-a-informacao/participacao-social/comissao-tripartitaria-paritaria-permanente/normas-regulamentadora/normas-regulamentadoras-vigentes/norma-regulamentadora-no-4-nr-4',
  art: 'https://normativos.confea.org.br/Ementas/Visualizar?id=76099',
};
const detailed = {
  roof: 'O modelo metálico registra 64 treliças, com 128 banzos e 492 diagonais/montantes, total de 8.632,748204 kg. O guindaste cobre 62 treliças (12 + 34 + 16). As peças 848896 e 850313, de 1,32 m e 1,30 m, estão incluídas no peso e nos 128 apoios. O método e o custo de movimentação dessas duas peças ainda precisam ser definidos.',
  gutters: 'Calhas de 50,60 m e 19,00 m, total de 69,60 m. A H07/09 mostra nove pontos DN 100, com oito códigos distintos e duas chamadas AP-08 em posições diferentes. Manter em separado o total de 142,21 m de PVC DN 100 da H09/09. As áreas em planta de 766,315 m² e 285,650 m² equivalem a 21,29 L/s e 7,93 L/s por 100 mm/h, pelo cálculo i × A ÷ 3.600. Confirmar a correspondência de cada saída às duas calhas, a chuva de projeto, a seção, os bocais e os extravasores.',
  enc: 'A soma de 95 registros da exportação geométrica do CFP27 é de 868,507 m, sendo 500,652 m no térreo e 367,855 m no 1º pavimento. O caderno SINAPI 93203 mede o comprimento da parede elevada para a fixação com espuma de poliuretano. A medição geométrica deve ser compatibilizada com o detalhe executivo da junta e com o desempenho de cada ambiente.',
  reservoir: 'Cada reservatório tem 46,00 m² internos de pisos e paredes, calculados por 3,68 × 3,68 + 4 × 3,68 × 2,205. Área total de 92,00 m², vinculada aos IDs 25435830 e 25453238. A altura é inferida do modelo. Os relatórios 240919/240920 e QUI/ID-394.985/5/A/25 documentam ensaios de componentes de referência. Exigir comprovação do sistema efetivamente proposto, compatibilidade entre camadas e ensaio de estanqueidade após a cura, com critério de 72 h submetido ao responsável técnico. Confirmar teto, juntas, passagens e custos associados no detalhe aprovado.',
  pumps: 'H04/09, detalhes 4 a 6 para o reservatório 01 e 7 a 9 para o 02. São dois conjuntos de recalque, com duas motobombas e um quadro de alternância por conjunto. A composição prevê dois contatores e dois dispositivos de proteção por quadro e teste funcional local. Faltam diagramas de força/comando e dados de placa para validar a alimentação, a corrente, as proteções, os sensores e o teste de falha.',
  orse: 'A competência de junho de 2026 foi localizada no portal CEHOP e o arquivo 20260601-00.ORSE foi baixado e identificado por SHA-256. A composição 7916 demonstra a inclusão de encargos e terceiros no custo de referência. O demonstrativo completo horista e mensalista da competência ainda precisa ser exportado do ORSE e anexado ao processo.',
  administrative: 'Em 24 meses, as premissas orçadas correspondem a 7,5 meses-postos de engenheiro, 11 de mestre, 24 de técnico de segurança, 4,5 de almoxarife e 6 de estágio. O plano de frentes e o efetivo por canteiro permanecem necessários para validar a cobertura e o enquadramento do SESMT pela NR-4.',
};

async function read(sql, lock = false) {
  const rows = await sql`select value, updated_at from public.company_app_data
    where company_id=${company} and key=${key} ${lock ? sql`for update` : sql``}`;
  assert.equal(rows.length, 1);
  return rows[0];
}

async function revise(sql) {
  const record = await read(sql, mode === '--apply');
  const data = decodeAppData(record.value);
  const budget = data.orcamentos.find(i => i.id === budgetId);
  assert.ok(budget?.obraId === 'da3v6mk9nhy5' && budget.status === 'rascunho' && !budgetIsImmutable(budget));
  if (budget.memoriaCalculo[memoryKey]) return budget;

  const prior = calculateBudget(budget);
  const earlier = budget.memoriaCalculo.conferenciaCapaUnifilar20261125.publico;
  assert.equal(prior.total, earlier.total);
  const byId = new Map(budget.itens.map(item => [item.id, item]));
  const edits = new Map();
  function annotate(id, quantity, note, rows) {
    const item = byId.get(id);
    assert.equal(item?.quantidade, quantity, id);
    if (rows) {
      assert.ok(item.memorialMedicao);
      assert.equal(rows.reduce((sum, row) => sum + row[2], 0), quantity);
    }
    const memory = item.memorialMedicao;
    const components = splitComposition(item.composicao);
    if (components) assert.ok(memory);
    edits.set(id, {
      ...item,
      composicao: components ? components.json : [item.composicao, note].filter(Boolean).join('\n\n'),
      ...(memory ? { memorialMedicao: { ...memory, note: [memory.note, components?.legacyNote, note].filter(Boolean).join('\n\n'),
        ...(rows ? { rows: rows.map(([rowId, local, value]) => ({ id: rowId, local, operation: 'add', values: { quantity: value } })) } : {}),
      } } : {}),
    });
  }
  function splitComposition(value) {
    if (typeof value !== 'string' || !value.startsWith('[')) return null;
    const boundary = value.indexOf('\n\n');
    const json = boundary < 0 ? value : value.slice(0, boundary);
    assert.ok(Array.isArray(JSON.parse(json)));
    return { json, legacyNote: boundary < 0 ? '' : value.slice(boundary + 2) };
  }
  const roof = byId.get('fabeja-r01-cobertura-trelicas-pratt').memorialMedicao.rows;
  assert.equal(roof.length, 64);
  assert.ok(roof.some(row => row.id === 'revit-848896') && roof.some(row => row.id === 'revit-850313'));
  assert.ok(Math.abs(roof.reduce((sum, row) => sum + row.values.quantity, 0) - 8632.748204) < .0001);
  const walls = byId.get('30g7rbe5og6g').memorialMedicao.rows;
  assert.equal(walls.length, 95);
  assert.ok(Math.abs(walls.reduce((sum, row) => sum + row.values.quantity, 0) - 868.507) < .00001);
  assert.equal(Math.round((3.68 ** 2 + 4 * 3.68 * 2.205) * 100) / 100, 46);
  annotate('fabeja-r01-cobertura-trelicas-pratt', 8632.748204, detailed.roof);
  annotate('fabeja-r01-cob-ligacoes', 128, detailed.roof);
  annotate('fabeja-r01-cob-calhas', 69.6, detailed.gutters);
  annotate('7wr8i70ck6lr', 142.21, detailed.gutters);
  annotate('30g7rbe5og6g', 868.507, detailed.enc);
  annotate('pjknqk85og6g', 92, detailed.reservoir, [
    ['res-25435830', 'H01/09 e modelo · reservatório 25435830 · pisos e paredes', 46],
    ['res-25453238', 'H01/09 e modelo · reservatório 25453238 · pisos e paredes', 46],
  ]);
  annotate('fabeja-r01-frentes-recalque', 2, detailed.pumps, [
    ['h04-res01', 'H04/09, detalhes 4 a 6 · quadro do reservatório 01', 1],
    ['h04-res02', 'H04/09, detalhes 7 a 9 · quadro do reservatório 02', 1],
  ]);

  const updates = new Map([
    ['Encargos ORSE', ['Base publicada e identificada', detailed.orse]],
    ['Encunhamento', ['95 registros de medição conferidos', detailed.enc]],
    ['Administração local', ['R$ 511.224,89 de custo direto · 8,83%', detailed.administrative]],
    ['Cobertura metálica', ['64 treliças modeladas e 62 no guindaste', 'Os dois encontros somam 69,60 m de calhas. H07 apresenta nove pontos DN 100 com AP-08 repetido. Faltam dimensionamento, rufos e ligações executivos, cadastro final das saídas e definição de movimentação das duas treliças menores.']],
    ['Impermeabilização', ['92,00 m² discriminados por reservatório', 'Localizados dois relatórios de ensaio de componentes de referência. Aprovar o sistema completo de água potável e confirmar no detalhe os arremates, o teto e o ensaio de estanqueidade.']],
    ['Comando de bombas', ['Dois quadros vinculados à H04/09', 'Um painel por par de motobombas nos detalhes 4 a 9. Aprovar os diagramas de força e comando, as proteções e os ensaios.']],
  ]);
  const checks = earlier.checks.map(([name, status, detail]) => [name, ...(updates.get(name) ?? [status, detail])]);
  const revised = { ...budget, updatedAt: new Date().toISOString(), itens: budget.itens.map(item => edits.get(item.id) ?? item),
    memoriaCalculo: { ...budget.memoriaCalculo, [memoryKey]: {
      publico: { date: '2026-11-25', total: prior.total, count: prior.qtdItens, checks, detailed, sources, changedItems: [...edits.keys()] },
      originais: [...edits.keys()].map(id => byId.get(id)),
    } },
  };
  assertBudgetHierarchy(revised);
  const calc = calculateBudget(revised);
  assert.equal(calc.qtdItens, prior.qtdItens);
  assert.equal(calc.totalCentavos, prior.totalCentavos);
  assert.equal(calc.custoDiretoCentavos, prior.custoDiretoCentavos);
  assert.deepEqual(calc.items.map(i => [i.id, i.quantidade, i.custoUnitario, i.totalCentavos]),
    prior.items.map(i => [i.id, i.quantidade, i.custoUnitario, i.totalCentavos]));

  if (mode === '--apply') {
    await writeFile(join(process.env.TEMP, `fabeja-pagina4-antes-${randomUUID()}.json`), JSON.stringify({ before: budget, rowTimestamp: record.updated_at }), { flag: 'wx' });
    const next = { ...data, orcamentos: data.orcamentos.map(i => i.id === budgetId ? revised : i) };
    const changes = await sql`update public.company_app_data set value=${sql.json(encodeAppData(next))},
      updated_at=greatest(clock_timestamp(),updated_at+interval '1 millisecond') where company_id=${company} and key=${key} returning key`;
    assert.equal(changes.length, 1);
    assert.deepEqual(decodeAppData((await read(sql)).value), next);
  }
  return revised;
}

try {
  const budget = mode === '--apply' ? await db.begin(revise) : await revise(db);
  if (mode === '--apply') {
    const actual = decodeAppData((await read(db)).value).orcamentos.find(i => i.id === budgetId);
    assert.deepEqual(actual, budget);
  }
  console.log(JSON.stringify(budget.memoriaCalculo[memoryKey].publico, null, 2));
} finally {
  await db.end();
}
