// @vitest-environment node
import { expect, it } from 'vitest';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createHash } from 'node:crypto';
import { gerarAfd, validarAfd } from './afd.js';
import { crc16Kermit } from './campos.js';
import { empregador, rep, opts, CPF, snapshotFixture } from './fixtures.test-helper.js';
import { textoAdministrativo } from './historico.js';
import { auditarSnapshot } from './auditoria.js';
import { exportarSnapshot } from './servico.js';
const t='2026-11-04T12:00:00Z';
const rows=()=>[
 {tipo:2,nsr:1,empregador,gravadoEm:t,responsavelCpf:CPF,local:'LOCAL SINTETICO'},
 {tipo:7,nsr:2,cpf:CPF,marcadoEm:t,gravadoEm:t,coletor:'01',offline:false},
 {tipo:5,nsr:3,operacao:'I',cpf:CPF,nome:'PESSOA SINTETICA',responsavelCpf:CPF,gravadoEm:t},
 {tipo:6,nsr:4,evento:'08',gravadoEm:t},
 {tipo:4,nsr:5,antes:t,depois:'2026-11-04T12:00:02Z',responsavelCpf:CPF},
 {tipo:7,nsr:6,cpf:CPF,marcadoEm:t,gravadoEm:t,coletor:'01',offline:true},
];
const gen=r=>gerarAfd({empregador,rep,registros:r,...opts});
function python(bytes,context={}){
 const dir=mkdtempSync(join(tmpdir(),'afd-independente-'));
 try{writeFileSync(join(dir,'afd.txt'),bytes);writeFileSync(join(dir,'context.json'),JSON.stringify(context.ancorasPorNsr||{}));
  const r=spawnSync('python',['scripts/verificar-afd-independente.py',join(dir,'afd.txt'),'--hash-anterior',context.hashAnterior||'','--contexto',join(dir,'context.json')],{encoding:'utf8',timeout:10000});
  if(r.error||!r.stdout)throw r.error||Error(r.stderr);return JSON.parse(r.stdout);
 }finally{rmSync(dir,{recursive:true,force:true});}
}
it('AFD misto 2/7/5/6/4/7 concorda com verificador Python independente',()=>{
 const p=gen(rows());expect(validarAfd(p.bytes).ok).toBe(true);const r=python(p.bytes);expect(r).toMatchObject({ok:true,assinaturaVerificada:false,hashes:p.hashes});
 expect(p.hashes[6]).toBe('6b07e2f6659726e1a79310c3fe3d3e1f9d459302b5f61cd10e8ed5b5a5936dcc');
 expect(r.contagens).toEqual({'2':1,'3':0,'4':1,'5':1,'6':1,'7':2});
});
it('ambos detectam adulteracao do SHA, CRC e NSR lexical',()=>{
 const lines=gen(rows()).bytes.toString('latin1').split('\r\n');
 for(const [i,mutate] of [[2,l=>l.slice(0,73)+'0'.repeat(64)],[3,l=>l.slice(0,-4)+'FFFF'],[2,l=>'2e0      '+l.slice(9)]]){
  const a=[...lines];a[i]=mutate(a[i]);const b=Buffer.from(a.join('\r\n'),'latin1');expect(validarAfd(b).ok).toBe(false);expect(python(b).ok).toBe(false);
 }
});
it('filtro com exclusao intermediaria precisa das ancoras externas sem reiniciar hash',()=>{
 const r=rows();r[1].gravadoEm='2026-11-03T12:00:00Z';r[4].depois='2026-11-03T12:00:00Z';
 const p=gen(r);const contexto={hashAnterior:p.hashAnteriorAoPeriodo,ancorasPorNsr:p.ancorasPorNsr};
 expect(validarAfd(p.bytes,contexto).ok).toBe(true);expect(python(p.bytes,contexto).ok).toBe(true);
 expect(validarAfd(p.bytes).ok).toBe(false);expect(python(p.bytes).ok).toBe(false);
 expect(p.hashes[6]).toBe(gerarAfd({empregador,rep,registros:r,...opts,de:'2026-11-03'}).hashes[6]);
});
it('CRC recalculado nao substitui assinatura: ambos deixam CAdES explicitamente nao verificado',()=>{
 const lines=gen(rows()).bytes.toString('latin1').split('\r\n');let l=lines[3].slice(0,47)+'OUTRO NOME'.padEnd(52)+lines[3].slice(99);l=l.slice(0,-4)+crc16Kermit(l.slice(0,-4));lines[3]=l;
 const b=Buffer.from(lines.join('\r\n'),'latin1');expect(validarAfd(b)).toMatchObject({ok:true,assinaturaVerificada:false});expect(python(b)).toMatchObject({ok:true,assinaturaVerificada:false});
});
it('CRC KERMIT corresponde ao vetor conhecido 123456789',()=>expect(crc16Kermit('123456789')).toBe('2189'));

// Vetores de interpretação, NÃO vetores homologados pelo MTE.
const digest = bytes => createHash('sha256').update(bytes).digest('hex');
const administrativa = tipo => rows().find(r => r.tipo === tipo);
const sequencia = tipos => tipos.map((tipo, i) => ({
 ...(tipo === 7 ? rows()[1] : administrativa(tipo)), nsr: i + 1,
}));
const linhas = pacote => pacote.bytes.toString('latin1').split('\r\n').slice(1, -3);
function comparar(pacote) {
 const contexto = { hashAnterior: pacote.hashAnteriorAoPeriodo, ancorasPorNsr: pacote.ancorasPorNsr };
 expect(validarAfd(pacote.bytes, contexto).ok).toBe(true);
 const incluidos = Object.fromEntries(linhas(pacote).filter(l => l[9] === '7')
  .map(l => [Number(l.slice(0, 9)), pacote.hashes[Number(l.slice(0, 9))]]));
 expect(python(pacote.bytes, contexto)).toMatchObject({ ok: true, hashes: incluidos, assinaturaVerificada: false });
}
for (const tipo of [2, 4, 5, 6]) {
 it(`primeira marcação após tipo ${tipo} usa somente seus 73 bytes, sem inventar SHA administrativo`, () => {
  const r = sequencia([tipo, 7]); const antes = JSON.stringify(r); const pacote = gen(r);
  const primeira = linhas(pacote)[1];
  // Prefixo construído diretamente dos campos oficiais, sem registroAfd/dh/sha256 do gerador.
  const prefixo = '2'.padEnd(9) + '7' + '2026-11-04T09:00:00-0300' + CPF.padEnd(12)
   + '2026-11-04T09:00:00-0300' + '01' + '0';
  expect(prefixo.length).toBe(73); expect(primeira.slice(0, 73)).toBe(prefixo);
  expect(pacote.hashes[2]).toBe(digest(Buffer.from(prefixo, 'latin1')));
  comparar(pacote); expect(JSON.stringify(r)).toBe(antes);
 });
 it(`7/${tipo}/7 mantém SHA do último tipo 7 e rejeita duas interpretações alternativas`, () => {
  const pacote = gen(sequencia([7, tipo, 7])); const [primeira, admin, ultima] = linhas(pacote);
  const prefixo = ultima.slice(0, 73);
  // Valores fixados com hashlib/Python, independentemente do gerador JavaScript.
  expect(primeira.slice(73)).toBe('02929afde704fedebc61cc23c66658187cfd747da82156e77ac614893682709f');
  expect(ultima.slice(73)).toBe('23a9b72e7e510fae6b019f5820c848d6d436165aabc115d42aa6c0c51ff41db2');
  expect(ultima.slice(73)).toBe(digest(Buffer.from(prefixo + primeira.slice(73), 'latin1')));
  comparar(pacote);
  const alternativas = [
   digest(Buffer.from(prefixo, 'latin1')), // reiniciar depois de administrativo
   digest(Buffer.from(prefixo + digest(Buffer.from(admin, 'latin1')), 'latin1')), // SHA da linha administrativa
  ];
  expect(new Set([ultima.slice(73), ...alternativas]).size).toBe(3);
  for (const hash of alternativas) {
   const adulterado = Buffer.from(pacote.bytes.toString('latin1').replace(ultima, prefixo + hash), 'latin1');
   expect(validarAfd(adulterado).erros).toContain('HASH_AFD_INVALIDO');
   expect(python(adulterado).erros).toContain('HASH_INVALIDO');
  }
 });
 it(`filtro após tipo ${tipo} mantém hash idêntico ao arquivo completo e exige contexto`, () => {
  const r = sequencia([7, tipo, 7]);
  r[0].gravadoEm = '2026-11-03T12:00:00Z';
  const completo = gerarAfd({ empregador, rep, registros: r, ...opts, de: '2026-11-03' });
  const recorte = gen(r); const antes = JSON.stringify(r);
  expect(recorte.hashes[3]).toBe(completo.hashes[3]);
  expect(recorte.hashAnteriorAoPeriodo).toBe(completo.hashes[1]);
  comparar(recorte);
  expect(validarAfd(recorte.bytes).erros).toContain('HASH_AFD_INVALIDO');
  expect(python(recorte.bytes).erros).toContain('HASH_INVALIDO');
  expect(JSON.stringify(r)).toBe(antes);
 });
}
it('sequência explícita 2/7/5/7 conserva NSR e todos os registros administrativos', () => {
 const r = sequencia([2, 7, 5, 7]); const pacote = gen(r);
 comparar(pacote);
 expect(linhas(pacote).map(l => [Number(l.slice(0, 9)), Number(l[9])])).toEqual([[1, 2], [2, 7], [3, 5], [4, 7]]);
 expect(pacote.contagens).toMatchObject({ 2: 1, 5: 1, 7: 2 });
});
it('histórico íntegro misto permanece bloqueado para AFD e comprovante oficial, sem mudar a ARP', async () => {
 const s = await snapshotFixture();
 const admin = { company_id: s.companyId, estabelecimento_id: s.estabelecimento.id,
  nsr: 5, event_id: 'administrativo-sintetico', tipo: 6, origem: 'teste-local', chave: 'teste-5',
  responsavel_id: 'responsavel-sintetico', dados: { evento: '08' }, gravado_em: opts.geradoEm,
  gravado_em_texto: opts.geradoEm, fiscal_previous_hash: s.contador.ultimo_hash_fiscal };
 admin.conteudo_texto = JSON.stringify({ dados: admin.dados, tipo: admin.tipo, origem: admin.origem,
  chave: admin.chave, responsavelId: admin.responsavel_id });
 admin.fiscal_hash = digest(Buffer.from(textoAdministrativo(admin)));
 s.historicoFiscal.administrativos.push(admin);
 s.contador = { ultimo_nsr: 5, ultimo_hash_fiscal: admin.fiscal_hash };
 const antes = JSON.stringify(s);
 const auditoria = await auditarSnapshot(s, opts);
 expect(auditoria.integridadeValida).toBe(true);
 expect(auditoria.pendencias).toEqual(expect.arrayContaining([
  expect.objectContaining({ codigo: 'INTERPRETACAO_AFD_MISTO_PENDENTE', alvo: ['afd', 'comprovante'] }),
 ]));
 expect(auditoria.aptoParaGeracao).toMatchObject({ afd: false, comprovante: false, aej: true });
 await expect(exportarSnapshot(s, { tipo: 'afd', ...opts })).rejects.toThrow('DADOS_FISCAIS_PENDENTES');
 expect(JSON.stringify(s)).toBe(antes);
});
