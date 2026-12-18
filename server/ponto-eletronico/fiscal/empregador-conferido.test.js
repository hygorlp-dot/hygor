// @vitest-environment node
import { describe, it, expect } from 'vitest';
import { snapshotFixture, opts, ESTAB } from './fixtures.test-helper.js';
import { auditarSnapshot } from './auditoria.js';
import { exportarSnapshot } from './servico.js';
import { avaliarProntidaoFiscal } from './prontidao.js';

const codigo = 'EMPREGADOR_DIVERGENTE_DO_CADASTRO_CONFERIDO';
const esperado = { tipo: 'cnpj', numero: '69946654000109' };
describe('identificação conferida por estabelecimento, sem reescrever história', () => {
 it('bloqueia documentos com empregador divergente e preserva a cadeia original', async () => {
  const s = await snapshotFixture();
  s.config.empregadoresConferidos = { [ESTAB]: esperado };
  const antes = JSON.stringify(s), auditoria = await auditarSnapshot(s, opts);
  expect(auditoria.integridadeValida).toBe(true);
  expect(auditoria.pendencias).toContainEqual(expect.objectContaining({ codigo, alvo: ['afd', 'aej', 'comprovante'] }));
  expect(auditoria.aptoParaGeracao).toEqual({ afd: false, aej: false, comprovante: false });
  expect(avaliarProntidaoFiscal(s, auditoria).requisitos).toContainEqual(expect.objectContaining({ codigo: 'EMPREGADOR', status: 'pendente' }));
  for (const tipo of ['afd', 'aej']) await expect(exportarSnapshot(s, { tipo, ...opts })).rejects.toThrow('DADOS_FISCAIS_PENDENTES');
  expect(JSON.stringify(s)).toBe(antes);
 });
 it('aceita identificação coincidente sem confundir empregador com desenvolvedor', async () => {
  const s = await snapshotFixture();
  s.config.empregadoresConferidos = { [ESTAB]: { tipo: s.estabelecimento.tipo_inscricao, numero: s.estabelecimento.numero_inscricao } };
  s.config.rep.desenvolvedor = esperado;
  const auditoria = await auditarSnapshot(s, opts);
  expect(auditoria.aptoParaGeracao).toEqual({ afd: true, aej: true, comprovante: true });
  expect(avaliarProntidaoFiscal(s, auditoria).requisitos).toContainEqual(expect.objectContaining({ codigo: 'EMPREGADOR', status: 'evidencia_informada' }));
 });
 it('não aplica a conferência de outro estabelecimento nem inventa configuração ausente', async () => {
  for (const map of [undefined, { 'outro-estabelecimento': esperado }]) {
   const s = await snapshotFixture();
   if (map !== undefined) s.config.empregadoresConferidos = map;
   const auditoria = await auditarSnapshot(s, opts);
   expect(auditoria.aptoParaGeracao).toEqual({ afd: true, aej: true, comprovante: true });
   expect(avaliarProntidaoFiscal(s, auditoria).requisitos.some(r => r.codigo === 'EMPREGADOR')).toBe(false);
  }
 });
 it.each([null, false, [], { numero: esperado.numero }, { tipo: 'cnpj', numero: '00000000000000' }])('conferência inválida não libera documento (%j)', async entry => {
  const s = await snapshotFixture();s.config.empregadoresConferidos = { [ESTAB]: entry };
  const r = await auditarSnapshot(s, opts);
  expect(r.pendencias).toContainEqual(expect.objectContaining({ codigo: 'CONFIGURACAO_EMPREGADOR_CONFERIDO_INVALIDA' }));
  expect(r.aptoParaGeracao).toEqual({ afd: false, aej: false, comprovante: false });
 });
 it('mapa privado malformado não é tratado como ausência de conferência', async () => {
  for (const mapa of [null, false, []]) {
   const s = await snapshotFixture();s.config.empregadoresConferidos = mapa;
   const r = await auditarSnapshot(s, opts);
   expect(r.pendencias).toContainEqual(expect.objectContaining({ codigo: 'CONFIGURACAO_EMPREGADOR_CONFERIDO_INVALIDA' }));
   expect(r.aptoParaGeracao).toEqual({ afd: false, aej: false, comprovante: false });
  }
 });
});
