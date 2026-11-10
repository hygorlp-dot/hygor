// @vitest-environment node
import {describe,it,expect} from 'vitest';
import {snapshotFixture,empregador,opts} from './fixtures.test-helper.js';
import {gerarAej,validarAej} from './aej.js';

async function arquivo(){
  const s=await snapshotFixture();
  return gerarAej({...s.config.tratamento,empregador,...opts,originais:s.eventos.map(e=>({eventId:e.event_id,employeeId:e.employee_id,cpf:e.cpf,marcadoEm:e.marcado_em_texto}))}).bytes;
}
async function alterar(tipo,mutacao){
  let alterado=false;
  const rows=(await arquivo()).toString('latin1').split('\r\n').map(l=>{
    const f=l.split('|');if(!alterado&&f[0]===tipo){alterado=true;mutacao(f);return f.join('|');}return l;
  });
  expect(alterado).toBe(true);return Buffer.from(rows.join('\r\n'),'latin1');
}
describe('AEJ 002: validacao dos bytes recebidos',()=>{
  it('aceita arquivo gerado e deixa assinatura externa explicitamente nao verificada',async()=>{
    expect(validarAej(await arquivo())).toMatchObject({ok:true,assinaturaVerificada:false});
  });
  it.each([
    ['nome do empregador acima de 150 caracteres','01',f=>{f[5]='X'.repeat(151);}],
    ['CNO com tamanho incorreto','01',f=>{f[4]='123';}],
    ['CAEPF com caracteres nao numericos','01',f=>{f[3]='X'.repeat(14);}],
    ['primeira entrada contratual vazia','04',f=>{f[3]='';}],
    ['segundo par contratual incompleto','04',f=>{f[5]='';f[6]='1800';}],
    ['marcacao fora do periodo declarado','05',f=>{f[2]='2026-11-05T07:00:00-0300';}],
    ['sequencia do par sem os tres digitos','05',f=>{f[5]='1';}],
    ['email do desenvolvedor invalido','08',f=>{f[6]='sem-arroba';}],
  ])('recusa %s mesmo com contadores e assinatura-placeholder intactos',async(_nome,tipo,mutacao)=>{
    expect(validarAej(await alterar(tipo,mutacao)).ok).toBe(false);
  });
});

it.each([[1], [2], [3, 1], [3, 2], [4]])('verifica a data do registro 07 em um AEJ com ocorrência %i', async (tipo, movimento) => {
  const s = await snapshotFixture();
  const ausencia = { vinculoId: 1, tipo, data: opts.de, responsavel: 'rh-teste', tratadoEm: opts.geradoEm };
  if (tipo === 3) Object.assign(ausencia, { minutos: 60, movimento });
  const { bytes } = gerarAej({ ...s.config.tratamento, empregador, ...opts, ausencias: [ausencia],
    originais: s.eventos.map(e => ({ eventId: e.event_id, employeeId: e.employee_id, cpf: e.cpf, marcadoEm: e.marcado_em_texto })) });
  expect(validarAej(bytes).ok).toBe(true);
  const alterado = bytes.toString('latin1').replace('07|1|' + tipo + '|' + opts.de, '07|1|' + tipo + '|2026-11-05');
  expect(validarAej(Buffer.from(alterado, 'latin1')).ok).toBe(false);
});
