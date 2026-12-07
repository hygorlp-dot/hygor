import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {createClient} from '@supabase/supabase-js';
import postgres from 'postgres';
import {decodeAppData, encodeAppData} from '../../server/data-codec.js';
import {pixIds} from '../../src/domains/financeiro/fiscal-payment-identities.js';
import {fichaDaCompra} from '../../src/domains/compras/purchase-dossier.js';
import {createReviewMicrosoftToken, readOnlyDatabaseFetch} from '../client-portal-real-source.mjs';

const company = 'arcd';
const mode = process.argv[2];
assert.ok(['--check', '--apply', '--verify'].includes(mode) && process.argv.length === 3);
const local = '.tools/vobi-20261203/b2-04';
const checksum = '8a841d9f335a33e2916a681bd9b707693dd050062b4956acde638056640c9e2a';
const sha = bytes => createHash('sha256').update(bytes).digest('hex');
const proof = await readFile(`${local}/documentos/comprovante-OC01865.pdf`);
assert.ok(proof.subarray(0, 5).toString() === '%PDF-' && sha(proof) === checksum, 'O arquivo não corresponde ao comprovante conferido.');
const source = JSON.parse(await readFile(`${local}/arcd-copia-isolada/companies/arcd.json`, 'utf8')).data;
const sourceOrder = source.pedidos.find(order => order.numero === 'OC01865');
const [sourcePayment] = sourceOrder.pagamentos;
const [paymentPix] = pixIds(sourcePayment);
assert.ok(paymentPix && sourcePayment.observacao.includes(checksum));
const filename = 'Comprovante Pix - OC01865 - 2026-08-13.pdf';
const rootKey = 'arced_ponto_v1';
const category = '08 - Financeiro e Fiscal';

const env = {...process.env, COMPANY_ID: company};
const connection = new URL(env.POSTGRES_URL_NON_POOLING);
assert.equal(connection.username, 'postgres.qylubfxunnpbbjnmgsdg', 'Destino PostgreSQL divergente.');
assert.equal(new URL(env.SUPABASE_URL).hostname, 'qylubfxunnpbbjnmgsdg.supabase.co', 'Destino da conexão Microsoft divergente.');
const db = postgres(connection.href, {ssl:'require', max:1, connect_timeout:15});
const remote = createClient(env.SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, {
  auth:{persistSession:false, autoRefreshToken:false}, global:{fetch:readOnlyDatabaseFetch()},
});
const token = createReviewMicrosoftToken({remote, env});
const encode = encodeURIComponent;
async function graph(path, options = {}) {
  return fetch(`https://graph.microsoft.com/v1.0${path}`, {
    ...options, headers:{...options.headers, authorization:`Bearer ${await token()}`},
    redirect:options.redirect || 'error', signal:AbortSignal.timeout(30000),
  });
}
async function body(response, message) {
  assert.ok(response.ok, `${message} HTTP ${response.status}.`);
  return response.json();
}

async function readSource(sql, lock = false) {
  const [row] = lock
    ? await sql`select value, updated_at::text as revision from public.company_app_data where company_id=${company} and key=${rootKey} for update`
    : await sql`select value, updated_at::text as revision from public.company_app_data where company_id=${company} and key=${rootKey}`;
  assert.ok(row, 'Base ARCD indisponível.');
  const data = decodeAppData(row.value);
  const orders = data.pedidos.filter(item => item.numero === 'OC01865' || item.id === sourceOrder.id);
  assert.ok(orders.length === 1 && orders[0].id === sourceOrder.id && orders[0].obraId === sourceOrder.obraId, 'Identidade da ordem divergente.');
  const [order] = orders;
  const matches = [...data.pedidos, ...data.notasFiscais].flatMap(item => item.pagamentos || [])
    .filter(item => item.id === sourcePayment.id || pixIds(item).includes(paymentPix));
  const [payment] = matches;
  assert.ok(matches.length === 1 && order.pagamentos.includes(payment) && payment.id === sourcePayment.id
    && payment.status === 'ativo' && payment.origem === 'cliente_direto' && payment.valor === 6854.35
    && payment.data === sourcePayment.data && pixIds(payment).includes(paymentPix), 'Identidade do Pix divergente ou duplicada.');
  assert.ok(order.itens.length === 47 && order.itens.every(item => Number(item.qtdRecebida) === 0 && !(item.recebimentos || []).length), 'Recebimentos da ordem divergentes.');
  assert.ok(!data.movEstoque.some(item => item.pedidoId === order.id || order.itens.some(line => line.id === item.pedidoItemId)), 'Há movimento de estoque da ordem.');
  const work = data.obras.find(item => item.id === order.obraId && item.name === 'B2-04');
  assert.ok(work?.oneDriveDriveId && work.oneDriveFolderId && work.oneDriveFolders?.[category], 'A pasta privada da obra não está cadastrada.');
  return {row, data, order, payment, work};
}

async function verifyBytes(drivePath, item) {
  const content = await graph(`${drivePath}/${encode(item.id)}/content`, {redirect:'manual'});
  let response = content;
  if ([301,302,303,307,308].includes(content.status)) {
    const url = new URL(content.headers.get('location'));
    const microsoftHost = /(?:^|\.)(?:sharepoint\.com|1drv\.com|onedrive\.com|live\.com|livefilestore\.com|storage\.msn\.com|microsoftpersonalcontent\.com)$/.test(url.hostname);
    assert.ok(url.protocol === 'https:' && !url.username && !url.password && !url.port && microsoftHost, 'O redirecionamento do arquivo saiu do OneDrive.');
    response = await fetch(url, {redirect:'error', signal:AbortSignal.timeout(30000)});
  }
  assert.ok(response.ok && sha(Buffer.from(await response.arrayBuffer())) === checksum, 'O original armazenado diverge do comprovante conferido.');
}

async function main() {
  const initial = await db.begin('read only', readSource);
  const {work, payment} = initial;
  const parent = work.oneDriveFolders[category];
  const drivePath = `/drives/${encode(work.oneDriveDriveId)}/items`;
  const folder = await body(await graph(`${drivePath}/${encode(parent)}?$select=id,name,parentReference,folder,remoteItem`), 'Pasta financeira indisponível.');
  assert.ok(folder.id === parent && folder.name === category && folder.folder && !folder.remoteItem
    && folder.parentReference?.id === work.oneDriveFolderId && folder.parentReference.driveId === work.oneDriveDriveId, 'O destino não pertence ao espaço financeiro da B2-04.');
  const path = `${drivePath}/${encode(parent)}:/${encode(filename)}`;
  const lookup = await graph(`${path}?$select=id,name,webUrl,size,parentReference,file`);
  let item = lookup.status === 404 ? null : await body(lookup, 'Falha ao verificar se o PDF já existe.');
  assert.ok((payment.comprovantes || []).every(doc => doc.id === item?.id && doc.sha256 === checksum), 'Há outro anexo que requer conferência.');
  if (!item && mode === '--apply') {
    item = await body(await graph(`${path}:/content?%40microsoft.graph.conflictBehavior=fail`, {
      method:'PUT', headers:{'content-type':'application/pdf','if-none-match':'*'}, body:proof,
    }), 'Falha no envio do comprovante privado.');
  }
  if (!item) {
    assert.equal(mode, '--check', 'O arquivo esperado está ausente.');
    console.log(JSON.stringify({state:'ready', order:'OC01865', pixCount:1, evidenceCount:0, stockEntries:0}));
    return;
  }
  assert.ok(item.name === filename && item.size === proof.length && item.file && item.parentReference?.id === parent
    && item.parentReference?.driveId === work.oneDriveDriveId && new URL(item.webUrl).protocol === 'https:', 'O arquivo encontrado diverge do comprovante ou do destino.');
  await verifyBytes(drivePath, item);
  const document = {id:item.id, driveId:work.oneDriveDriveId, nome:filename, legenda:'Comprovante do Pix direto do cliente',
    url:item.webUrl, tipo:'application/pdf', tamanho:proof.length, sha256:checksum};

  if (mode !== '--check') {
    await db.begin(mode === '--apply' ? 'isolation level serializable' : 'read only', async sql => {
      let {row, data, order, payment:existing, work:currentWork} = await readSource(sql, mode === '--apply');
      assert.ok(currentWork.oneDriveDriveId === document.driveId && currentWork.oneDriveFolders[category] === parent, 'A pasta mudou durante a operação.');
      if (!existing.comprovantes?.length && mode === '--apply') {
        const pay = {...existing, comprovantes:[document], version:Number(existing.version || 0) + 1};
        const updated = {...order, pagamentos:order.pagamentos.map(item => item.id === existing.id ? pay : item), version:Number(order.version || 0) + 1};
        const next = {...data, pedidos:data.pedidos.map(item => item.id === order.id ? updated : item)};
        const saved = await sql`update public.company_app_data set value=${sql.json(encodeAppData(next))},
          updated_at=greatest(clock_timestamp(),updated_at+interval '1 millisecond') where company_id=${company}
          and key=${rootKey} and updated_at::text=${row.revision} returning value`;
        assert.equal(saved.length, 1, 'A revisão da base mudou.');
        data = decodeAppData(saved[0].value);
        assert.deepEqual(data, next, 'O resultado gravado diverge do vínculo documental.');
        existing = data.pedidos.find(item => item.id === order.id).pagamentos.find(item => item.id === existing.id);
      }
      assert.deepEqual(existing.comprovantes, [document], 'O PDF não aparece uma única vez no pagamento original.');
      assert.ok(fichaDaCompra(data, {pedidoId:order.id}).documents.some(doc => doc.id === item.id && doc.restricted), 'A ficha não reconheceu o anexo financeiro privado.');
    });
  }
  console.log(JSON.stringify({state:mode === '--check' ? 'file-verified' : 'attached', order:'OC01865', pixCount:1, evidenceCount:1, stockEntries:0}));
}

try { await main(); }
catch (error) {
  console.error(error instanceof assert.AssertionError ? error.message.split('\n')[0] : error.code || 'Falha ao acessar o destino privado do comprovante.');
  process.exitCode = 1;
} finally { await db.end({timeout:3}); }
