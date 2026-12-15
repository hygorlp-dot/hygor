// Operação pontual de dados, fora do prebuild. A cópia fica independente da origem.
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
import postgres from 'postgres';

const selection = [
  {source:'ORSE', competence:'2026-06', uf:null, desonerado:null},
  {source:'SINAPI', competence:'2026-07', uf:'PE', desonerado:false},
];
const fields = {
  items:'source, code, description, unit, price_des, price_not, search_text, detail_url',
  inputs:'source, code, description, unit, classification, price_des, price_not, search_text',
  components:'source, composition_code, item_type, item_code, description, unit, coefficient, situation',
};
const actor = 'migration:20261215-mrc-bases-preco';

export async function copyReferenceBases(query, mode) {
  assert.ok(['--check','--apply','--verify'].includes(mode), 'Use --check, --apply ou --verify.');
  if (mode === '--apply') {
    // Evita que uma importação simultânea gere duplicatas ou misture versões.
    await query("set local lock_timeout = '4s'");
    await query(`lock table public.budget_reference_bases, public.budget_reference_items,
      public.budget_reference_inputs, public.budget_reference_components in share row exclusive mode`);
  }
  const results = [];
  for (const spec of selection) {
    const bases = await query(`select id, company_id, status, mode, item_count, desonerado
      from public.budget_reference_bases where company_id in ('arcd','mrc')
      and source=$1 and competence=$2 and uf is not distinct from $3
      and (source='ORSE' or desonerado is not distinct from $4)`,
      [spec.source, spec.competence, spec.uf, spec.desonerado]);
    const origins = bases.filter(b=>b.company_id==='arcd');
    const copies = bases.filter(b=>b.company_id==='mrc');
    assert.ok(origins.length===1 && copies.length<=1, 'Base ausente ou ambígua.');
    const [origin] = origins;
    assert.ok(bases.every(b=>b.status==='ready' && b.mode==='uploaded' &&
      b.desonerado===spec.desonerado && b.item_count===origin.item_count), 'Versão da base divergente.');
    let targetId = copies[0]?.id;
    const insert = !targetId && mode==='--apply';
    if (insert) {
      const [base] = await query(`insert into public.budget_reference_bases
          (company_id,source,competence,uf,desonerado,file_name,file_hash,mode,status,item_count,created_by)
        select 'mrc',source,competence,uf,desonerado,file_name,file_hash,mode,status,item_count,$2
        from public.budget_reference_bases where id=$1 and company_id='arcd' returning id`, [origin.id, actor]);
      targetId = base.id;
    }
    if (mode==='--verify') assert.ok(targetId, 'Base ausente na MRC.');
    const counts = {};
    for (const [kind, columns] of Object.entries(fields)) {
      // Nome e projeção vêm exclusivamente da lista fixa acima. Os IDs são parâmetros.
      const table = 'public.budget_reference_' + kind;
      const sourceRows = `select ${columns} from ${table} where company_id='arcd' and base_id=$1`;
      const [source] = await query(`select count(*)::int as n from (${sourceRows}) s`, [origin.id]);
      assert.ok(source.n>0 && (kind!=='items' || source.n===origin.item_count), 'Base de origem incompleta.');
      counts[kind] = source.n;
      if (!targetId) continue;
      if (insert) {
        await query(`insert into ${table} (company_id,base_id,${columns})
          select 'mrc',$2,${columns} from (${sourceRows}) s`, [origin.id,targetId]);
      }
      // A chave única de cada tabela faz parte da projeção. Compare também preços e coeficientes.
      const [check] = await query(`select
        (select count(*)::int from ${table} where company_id='mrc' and base_id=$2) as n,
        exists(${sourceRows} except select ${columns} from ${table}
          where company_id='mrc' and base_id=$2) as differs`, [origin.id,targetId]);
      assert.ok(check.n===source.n && !check.differs, 'Conteúdo divergente na MRC.');
    }
    if (insert) {
      await query(`insert into public.audit_events
        (company_id,aggregate_type,aggregate_id,action,actor_id,actor_name,correlation_id,after_snapshot,source)
        select 'mrc','budget_reference_base',id::text,'copy_reference_base',$2,'Importação de bases de preço',
          gen_random_uuid(),jsonb_build_object('source',source,'competence',competence,'uf',uf,
            'desonerado',desonerado,'items',item_count,'inputs',$3::int,'components',$4::int),'data-migration'
        from public.budget_reference_bases where company_id='mrc' and id=$1`,
        [targetId, actor, counts.inputs, counts.components]);
    }
    results.push({...spec, ...counts, state:insert?'copied':targetId?'verified':'pending'});
  }
  return results;
}

async function main(mode) {
  const url = new URL(process.env.POSTGRES_URL_NON_POOLING);
  assert.ok(url.hostname.endsWith('.pooler.supabase.com') && url.username==='postgres.qylubfxunnpbbjnmgsdg',
    'Destino PostgreSQL divergente.');
  url.searchParams.delete('sslmode');
  const ca = await readFile(process.env.MRC_CA_FILE,'utf8');
  const db = postgres(url.href,{ssl:{ca,rejectUnauthorized:true},max:1,prepare:false,connect_timeout:12});
  try {
    const isolation = mode==='--apply'?'isolation level serializable':'isolation level repeatable read read only';
    const report = await db.begin(isolation,async tx=>{
      const result = await copyReferenceBases((sql,params=[])=>tx.unsafe(sql,params),mode);
      assert.deepEqual(result.map(b=>[b.items,b.inputs,b.components]),[[9930,9491,57351],[8400,3326,56312]],
        'Totais diferentes da conferência em 15/12/2026.');
      return result;
    });
    console.log(JSON.stringify(report));
  } finally {
    await db.end({timeout:3});
  }
}

if (process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href) {
  main(process.argv[2]).catch(error=>{
    console.error(error instanceof assert.AssertionError ? error.message.split('\n')[0] : error.code || 'Erro na cópia das bases.');
    process.exitCode=1;
  });
}
