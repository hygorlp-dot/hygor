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
const memoryKey = 'arquivoNotasOrcamento20261125';
const reviewedIds = new Set(`
6vhwp56zog6g s5rpp29cog6g npm0p8ntog6g lmdr894eog6g 0ydc225bog6g hcjofsaxog6g
rwmnppg9og6g 0j03wrgzog6g g3ogkmfzog6g czuh6akhog6g kjw4eiorog6g ajqtn3dvog6g
6dgrqsydog6g m9lge0liog6g 4r2cfbgrog6g ur5ysi6log6g 5itk0eakog6g cf6doeonog6g
hy5umo3qog6g 0s1hovoqog6g y0rxj4jxog6g ff0gdxisog6g c56myxwhog6g za9wtxyzog6g
9rxafgppog6g jqdpzy13og6g mgecek1dog6g hjd4s33xog6g vhxfqfx1og6g wll58qiqog6g
u6x282hjog6g kd3gvsyfog6g iblcltguog6g gayzh00cog6g rnkxkgicog6g x4yfx9o0og6g
n8cyqxozog6g 3d3rnn6sog6g b09a8ph7og6g ia995q7zog6g 9ylmlqgst96h k4ty1vsfwg19
fabeja-r01-el-emenda-100 fabeja-r01-el-emenda-200 fabeja-r01-el-parafuso-3-8
fabeja-r01-el-parafuso-5-16 fabeja-r01-el-porca-3-8 fabeja-r01-el-porca-5-16
fabeja-r01-el-arruela-3-8 fabeja-r01-el-arruela-5-16 fabeja-r01-pci-infra-pendente
fabeja-r01-auditoria-reservatorios-inferiores fabeja-r01-nota-climatizacao
fabeja-r01-ac-memoria-redes fabeja-r01-ac-memoria-ar-exterior fabeja-r01-renova-eletrica-nota
fabeja-r01-renova-eletrica-reforcos fabeja-r01-frentes-pendente-reservoir fabeja-r01-frentes-pendente-fire
fabeja-r01-frentes-pendente-chase fabeja-r01-frentes-pendente-wet
`.trim().split(/\s+/));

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
  const previous = budget.memoriaCalculo.arquivoNotasCaixasEletricas20261125.publico;
  assert.equal(prior.total, previous.total);
  assert.equal(prior.qtdItens, previous.serviceCount);
  const originals = budget.itens.filter(item => reviewedIds.has(item.id));
  const activeIds = new Set(prior.items.map(i => i.id));
  assert.equal(originals.length, 61);
  assert.ok(originals.every(i => i.tipo === 'titulo' && typeof i.composicao === 'string' && i.composicao.trim() &&
    !(i.quantidade > 0 && i.precoUnit > 0) && !activeIds.has(i.id)));
  const stages = new Map(budget.etapas.map(i => [i.id, i]));
  function stagePath(id) {
    const stage = stages.get(id);
    assert.ok(stage);
    return stage.parentId ? `${stagePath(stage.parentId)} / ${stage.nome}` : stage.nome;
  }
  const notes = originals.map(i => ({
    id: i.id, stage: stagePath(i.etapaId), code: i.codigo ?? '', description: i.descricao,
    note: i.composicao, quantity: i.quantidade ?? null, unit: i.unidade ?? '',
  }));
  const revised = { ...budget, updatedAt: new Date().toISOString(), itens: budget.itens.filter(i => !reviewedIds.has(i.id)),
    memoriaCalculo: { ...budget.memoriaCalculo, [memoryKey]: {
      publico: { date: '2026-11-25', count: notes.length, total: prior.total, serviceCount: prior.qtdItens, notes },
      originais: originals,
    } },
  };
  assertBudgetHierarchy(revised);
  assert.equal(budget.itens.length - revised.itens.length, reviewedIds.size);
  assert.deepEqual(calculateBudget(revised), prior);
  assert.deepEqual(revised.etapas, budget.etapas);
  assert.deepEqual(revised.itens.filter(i => i.tipo !== 'titulo'), budget.itens.filter(i => i.tipo !== 'titulo'));
  if (mode === '--apply') {
    await writeFile(join(process.env.TEMP, `fabeja-outras-notas-antes-${randomUUID()}.json`), JSON.stringify({ before: budget, rowTimestamp: record.updated_at }), { flag: 'wx' });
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
  const { count, total, serviceCount } = budget.memoriaCalculo[memoryKey].publico;
  console.log(JSON.stringify({ count, total, serviceCount, remainingTitles: budget.itens.filter(i => i.tipo === 'titulo').length }));
} finally {
  await db.end();
}
