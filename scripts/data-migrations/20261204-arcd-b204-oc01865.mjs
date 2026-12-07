import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFile, writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import postgres from 'postgres';
import {decodeAppData, encodeAppData} from '../../server/data-codec.js';
import {mergeDomainRows, SPLITTABLE_DOMAINS} from '../../server/domain-row-routing.js';
import {pixEndToEndId, pixIds} from '../../src/domains/financeiro/fiscal-payment-identities.js';
import {buildFinancialLedger, selectAccountsPayable, selectCashFlow, selectDRE} from '../../src/domains/financeiro/ledger.js';
import {isDateInClosedPeriod} from '../../src/domains/financeiro/workflows.js';

const company = 'arcd';
const key = 'arced_ponto_v1';
const number = 'OC01865';
const cents = 685435;
const sha = bytes => createHash('sha256').update(bytes).digest('hex');
const normalize = value => String(value || '').normalize('NFKD').replace(/\p{M}/gu, '').replace(/[^a-z0-9]/gi, '').toUpperCase();
const folder = '.tools/vobi-20261203/b2-04';
const modes = ['--check', '--apply', '--verify'];
const mode = process.argv[2];
assert.ok(modes.includes(mode) && process.argv.length === 3, 'Use --check, --apply ou --verify.');

const snapshot = await readFile(`${folder}/arcd-copia-isolada/companies/arcd.json`);
assert.equal(sha(snapshot), '9d2e88d4df485d812d8a805dd88e814b04c033606d79822374e82ff3288ea522', 'A cópia aprovada foi alterada.');
const proof = await readFile(`${folder}/documentos/comprovante-OC01865.pdf`);
assert.equal(sha(proof), '8a841d9f335a33e2916a681bd9b707693dd050062b4956acde638056640c9e2a', 'O comprovante é divergente.');

const source = JSON.parse(snapshot).data;
const order = source.pedidos.find(item => item.numero === number);
assert.ok(source.obras.some(work => work.name === 'B2-04' && work.id === order.obraId));
const [payment] = order.pagamentos;
const pix = pixEndToEndId(payment.e2eId);
assert.ok(pix && order.status === 'enviado' && order.origemPagamento === 'cliente_direto');
assert.ok(order.pagamentos.length === 1 && payment.status === 'ativo' && payment.origem === 'cliente_direto'
  && payment.tipo === 'adiantamento' && !payment.transacaoId && Math.round(payment.valor * 100) === cents);
assert.ok(order.itens.length === 47 && new Set(order.itens.map(item => item.id)).size === 47
  && order.itens.every(item => item.qtdRecebida === 0 && !item.recebimentos.length && item.qtd > 0)
  && Math.round(order.itens.reduce((sum, item) => sum + item.qtd * item.precoUnit, 0) * 100) === cents);
const materialIds = new Set(order.itens.map(item => item.materialId));
const materials = source.materiais.filter(item => materialIds.has(item.id));
assert.ok(materialIds.size === 47 && materials.length === 47 && materials.every(item => item.ativo && item.descricao && item.unidade));
const names = new Set(materials.map(item => normalize(item.descricao)));

const matchesOrder = item => item.id === order.id || normalize(item.numero) === number;
const matchesPix = item => item.id === payment.id || pixIds(item).includes(pix);
const connectedReceipt = item => item.pedidoId === order.id || order.itens.some(line => line.id === item.pedidoItemId);
const countLinked = data => ({
  orders: (data.pedidos || []).filter(matchesOrder),
  payments: [...(data.pedidos || []), ...(data.notasFiscais || [])].flatMap(item => (item.pagamentos || []).filter(matchesPix)),
  bank: (data.transacoes || []).filter(item => pixIds(item).includes(pix)),
  movements: (data.movEstoque || []).filter(connectedReceipt),
  invoices: (data.notasFiscais || []).filter(connectedReceipt),
});

function checkLedger(before, after) {
  const prior = buildFinancialLedger(before);
  const next = buildFinancialLedger(after);
  const {thirdPartyPaidCents: beforeThirdParty, thirdPartyEvents: beforeEvents, ...beforeCash} = selectCashFlow(prior);
  const {thirdPartyPaidCents: afterThirdParty, thirdPartyEvents: afterEvents, ...afterCash} = selectCashFlow(next);
  assert.ok(afterEvents.some(event => event.sourceId === order.id && event.amountCents === cents));
  assert.equal(afterThirdParty - beforeThirdParty, cents);
  assert.equal(afterCash.cashInCents, beforeCash.cashInCents, `A operação alteraria entradas de caixa em ${afterCash.cashInCents - beforeCash.cashInCents} centavos.`);
  assert.equal(afterCash.cashOutCents, beforeCash.cashOutCents, `A operação alteraria saídas de caixa em ${afterCash.cashOutCents - beforeCash.cashOutCents} centavos.`);
  assert.deepEqual(afterCash.events.map(event => event.id).sort(), beforeCash.events.map(event => event.id).sort(), 'As identidades do caixa mudariam.');
  assert.deepEqual(selectDRE(next), selectDRE(prior), 'A operação alteraria o DRE realizado.');
  assert.deepEqual(selectAccountsPayable(next), selectAccountsPayable(prior), 'A operação alteraria contas a pagar.');
}

const connection = new URL(process.env.POSTGRES_URL_NON_POOLING);
assert.equal(connection.username, 'postgres.qylubfxunnpbbjnmgsdg', 'Destino PostgreSQL divergente.');
const db = postgres(connection.href, {ssl:'require', max:1, connect_timeout:12});
const keys = [key, ...SPLITTABLE_DOMAINS.map(domain => `${key}__${domain}`)];

async function run(sql) {
  const rows = mode === '--apply'
    ? await sql`select key,value,updated_at::text as revision from public.company_app_data where company_id=${company} and key in ${sql(keys)} order by key for update`
    : await sql`select key,value,updated_at::text as revision from public.company_app_data where company_id=${company} and key in ${sql(keys)} order by key`;
  const row = rows.find(item => item.key === key);
  assert.ok(row, 'Base da ARCD indisponível.');
  const core = decodeAppData(row.value);
  const withDomains = payload => mergeDomainRows(payload, Object.fromEntries(rows.filter(item => item.key !== key)
    .map(item => [item.key.slice(key.length + 2), decodeAppData(item.value)])));
  const data = withDomains(core);
  assert.equal(data.obras.filter(work => work.id === order.obraId && work.name === 'B2-04' && work.status === 'active').length, 1, 'A obra ativa não corresponde à cópia aprovada.');
  const supplier = source.fornecedores.find(item => item.id === order.fornecedorId);
  assert.equal(data.fornecedores.filter(item => item.id === order.fornecedorId && item.ativo !== false
    && normalize(item.cpfCnpj || item.cnpj || item.documento || item.nome) === normalize(supplier.cpfCnpj || supplier.cnpj || supplier.documento || supplier.nome)).length, 1, 'O fornecedor ativo não corresponde à cópia aprovada.');
  const linked = countLinked(data);
  const [shadow] = await sql`select
    (select count(*)::int from public.bank_transactions where company_id=${company} and e2e_id=${pix}) as bank,
    (select count(*)::int from public.purchase_orders where company_id=${company} and (upper(regexp_replace(number,'[^A-Za-z0-9]','','g'))=${number} or legacy_id=${order.id})) as orders,
    (select count(*)::int from public.core_purchase_orders where company_id=${company} and (upper(regexp_replace(numero,'[^A-Za-z0-9]','','g'))=${number} or id=${order.id})) as projected`;
  assert.equal(linked.bank.length + linked.movements.length + linked.invoices.length + shadow.bank, 0, 'Há movimento, nota ou Pix bancário conflitante.');
  const materialMatches = data.materiais.filter(item => materialIds.has(item.id) || names.has(normalize(item.descricao)));

  if (linked.orders.length || mode === '--verify') {
    assert.deepEqual(linked.orders, [order], 'A ordem é ausente, divergente ou duplicada.');
    assert.deepEqual(linked.payments, [payment], 'O Pix é ausente, divergente ou duplicado.');
    assert.deepEqual(materialMatches, materials);
    checkLedger({...data, pedidos:data.pedidos.filter(item => !matchesOrder(item)),
      materiais:data.materiais.filter(item => !materialIds.has(item.id))}, data);
    return {state:'verified', order:number, items:47, pixCount:1, pixCents:cents, stockEntries:0};
  }

  assert.equal(linked.payments.length + shadow.orders + shadow.projected, 0, 'Existe outro registro com a OC ou o Pix.');
  assert.equal(materialMatches.length, 0, 'Há cadastro semelhante, confira a identidade do material.');
  assert.equal(isDateInClosedPeriod(data, order.data), false, 'A competência da ordem está fechada.');
  const next = {...core, pedidos:[...core.pedidos, order], materiais:[...core.materiais, ...materials]};
  checkLedger(data, withDomains(next));

  if (mode === '--apply') {
    const backup = resolve(folder, `backup-producao-oc01865-${sha(row.revision).slice(0, 12)}.json`);
    const previous = JSON.stringify({company, key, revision:row.revision, pedidos:core.pedidos, materiais:core.materiais});
    try {
      await writeFile(backup, previous, {flag:'wx', mode:0o600});
    } catch (error) {
      if (error.code !== 'EEXIST') throw error;
      assert.ok(await readFile(backup, 'utf8') === previous, 'A cópia da revisão diverge dos dados atuais.');
    }
    const written = await sql`update public.company_app_data set value=${sql.json(encodeAppData(next))},
      updated_at=greatest(clock_timestamp(),updated_at+interval '1 millisecond')
      where company_id=${company} and key=${key} and updated_at::text=${row.revision} returning value`;
    assert.equal(written.length, 1, 'A revisão preparada já mudou ou a gravação não materializou a ordem.');
    assert.deepEqual(decodeAppData(written[0].value), next);
  }

  return {state:mode === '--apply' ? 'imported' : 'ready', order:number, items:47, materialRegistrations:47,
    pixCount:1, pixCents:cents, stockEntries:0, realizedDreDelta:0, companyCashDelta:0, payableDelta:0};
}

try {
  const result = await db.begin(mode === '--apply' ? 'isolation level serializable' : 'isolation level repeatable read read only', run);
  console.log(JSON.stringify(result));
} catch (error) {
  console.error(error instanceof assert.AssertionError
    ? `${error.message.split('\n')[0]} ${error.stack.match(/20261204-arcd-b204-oc01865\.mjs:\d+/)?.[0] || ''}`
    : error.code || 'Falha ao conferir a importação.');
  process.exitCode = 1;
} finally {
  await db.end({timeout:3});
}
