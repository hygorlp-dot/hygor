// @vitest-environment node
// Somente loopback e dados sintéticos. Exercita transporte, handler e SQL reais;
// não simula SQLCipher nativo, TLS Android nem a infraestrutura de produção.
import { it, expect, vi } from 'vitest';
import { createServer } from 'node:http';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { criarServidor, criarAparelho, DADOS_BASE, EMPRESA, JPEG, sha256 } from '../../../apps/ponto-obra/src/logica/cenario.test-helper.js';
import { criarTransporte } from '../../../apps/ponto-obra/src/servicos/transporte.js';
import { abrirArmazemNode } from '../../../apps/ponto-obra/src/dados/sqlite-node.test-helper.js';
import { sincronizarCadastro, enviarPendentes, enviarFotos } from '../../../apps/ponto-obra/src/logica/sincronizacao.js';
import { criarTratadorPonto } from '../handler.js';
import { lerMigration } from '../banco-pglite.test-helper.js';
import { applyAttendanceCommand } from '../../attendance-command.js';
import { SCHEDULE_44 } from '../../../src/domains/rh/work-schedule.js';
import { validarAej } from './aej.js';

vi.setConfig({ testTimeout: 60000 });

it('SQLite reaberto → HTTP → ARP → RH → AEJ; perda de resposta não duplica e AFD misto continua bloqueado', async () => {
  const dados = DADOS_BASE();
  dados.employees = [dados.employees[0]];
  dados.employees[0].name = 'PESSOA SINTETICA - SEM VALIDADE OFICIAL';
  dados.employees[0].workSchedules = [{ code: SCHEDULE_44, effectiveFrom: '2026-11-01' }];
  const s = await criarServidor({ dados });
  s.relogioServidor = Date.parse('2026-11-06T20:00:00.000Z');
  expect((await s.admin('ponto-estabelecimento-salvar', { estabelecimento: {
    id: s.estabelecimentoA, nome: 'EMPREGADOR SINTETICO', tipoInscricao: 'cnpj',
    numeroInscricao: '11222333000181', timezone: 'America/Bahia',
  } })).status).toBe(200);
  await s.pg.exec(lerMigration('027_ponto_historico_fiscal.up.sql'));
  await s.sql('select ponto_fiscal_ativar($1,$2::jsonb,$3::jsonb)', [EMPRESA,
    JSON.stringify({ id: 'rh-sintetico', cpf: '12345678909' }), JSON.stringify(dados.employees)]);
  const config = {
    rep: { inpi: '5120269999999', desenvolvedor: { tipo: 'cnpj', numero: '11222333000181' } },
    ptrp: { nome: 'PTRP SINTETICO', versao: '0.1.0', desenvolvedor: { tipo: 'cnpj', numero: '11222333000181', nome: 'SINTETICO', email: 'teste@example.invalid' } },
    locaisPorObra: { 'obra-a': { endereco: 'OBRA SINTETICA' } },
  };
  const assinar = vi.fn(() => { throw Error('NAO_ASSINAR_NESTE_ENSAIO'); });
  // A main guarda fotos pelo adaptador (OneDrive); o cenário já traz o de memória.
  s.tratar = criarTratadorPonto({ armazenamentoFotos: s.fotos, db: s.db, company: EMPRESA, lerDados: async () => s.dados,
    agora: () => new Date(s.relogioServidor), habilitarRelogioAuditavel: false,
    autenticarUsuario: async b => b.accessToken === 'admin' ? dados.usuarios[0] : null,
    lerConfigFiscal: async () => config, servicosAssinatura: { assinarEValidar: assinar } });
  const a = await criarAparelho(s);
  let perderResposta = false;
  const http = createServer(async (req, res) => {
    try {
      if (req.url !== '/api/data' || req.method !== 'POST') { res.writeHead(404).end(); return; }
      const chunks = []; for await (const chunk of req) chunks.push(chunk);
      const body = JSON.parse(Buffer.concat(chunks).toString());
      const result = await s.tratar({ action: body.action, body, headers: req.headers });
      if (perderResposta && body.action === 'ponto-enviar-marcacoes') {
        perderResposta = false; res.destroy(); return; // commit já ocorreu
      }
      res.writeHead(result.status, { 'content-type': 'application/json' });
      res.end(JSON.stringify(result.json));
    } catch { res.writeHead(500).end('{}'); }
  });
  const dir = await mkdtemp(join(tmpdir(), 'repp-http-local-'));
  let local;
  try {
    await new Promise((resolve, reject) => { http.once('error', reject); http.listen(0, '127.0.0.1', resolve); });
    const url = `http://127.0.0.1:${http.address().port}/api/data`;
    a.api = criarTransporte({ url, ambiente: 'homologacao', obterToken: async () => a.token });
    const admin = criarTransporte({ url, ambiente: 'homologacao' });
    const consultar = (tipo, extra = {}) => admin('ponto-fiscal', {
      accessToken: 'admin', estabelecimentoId: s.estabelecimentoA, tipo,
      de: '2026-11-06', ate: '2026-11-06', ...extra,
    });
    const arquivo = join(dir, 'coletor.sqlite');
    local = await abrirArmazemNode(arquivo); a.armazem = local.armazem;
    expect((await sincronizarCadastro({ armazem: a.armazem, api: a.api, monotonico: a.monotonico })).ok).toBe(true);
    const capturar = stamp => {
      const ms = Date.parse(stamp);
      return a.bater({ modoCaptura: { versaoCaptura: 1, offline: true },
        horaCaptura: { marcadoEmMs: ms, relogioParedeMs: ms, horaConfiavel: true, fonteHora: 'SIMULACAO_LOCAL' },
        fotoSha256: sha256(JPEG), caminhoFoto: 'foto-sintetica.jpg' });
    };
    const eventos = [await capturar('2026-11-06T10:00:17.000Z'), await capturar('2026-11-06T19:00:23.000Z')];
    const original = JSON.stringify(eventos);
    expect(eventos.map(e => e.localSequence)).toEqual([1, 2]);
    expect(eventos.every(e => !('nsr' in e))).toBe(true);
    await local.db.closeAsync(); local = null;
    local = await abrirArmazemNode(arquivo); a.armazem = local.armazem;
    expect(await a.armazem.eventosPendentes(10)).toEqual(eventos);
    perderResposta = true;
    expect(await enviarPendentes({ armazem: a.armazem, api: a.api })).toMatchObject({ semRede: true, enviadas: 0 });
    expect((await s.fiscais(s.estabelecimentoA)).length).toBe(2);
    expect((await a.armazem.contagem()).pendentes).toBe(2);
    expect(await enviarPendentes({ armazem: a.armazem, api: a.api })).toMatchObject({ enviadas: 2, pendentes: 0, erro: null });
    const nsrs = await Promise.all(eventos.map(e => a.armazem.registroFiscal(e.eventId)));
    expect(new Set(nsrs.map(r => r.nsr)).size).toBe(2);
    expect(nsrs[0].nsr).toBeGreaterThan(1); // cadastro administrativo já consumiu NSR
    expect((await s.fiscais(s.estabelecimentoA)).length).toBe(2);
    const apagadas = [];
    expect(await enviarFotos({ armazem: a.armazem, api: a.api, lerFotoBase64: async () => JPEG.toString('base64'),
      aposEnviar: async item => apagadas.push(item.id) })).toMatchObject({ enviadas: 2, falhas: 0 });
    expect(apagadas.sort()).toEqual(eventos.map(e => e.eventId).sort());
    expect(await a.armazem.contagem()).toEqual({ pendentes: 0, fotos: 0, fotosComProblema: 0 });
    const registrosAntes = JSON.stringify(await s.eventos());
    const rows = (await s.eventos()).map(e => ({ eventId: e.event_id, employeeId: e.employee_id,
      obraId: e.obra_id, marcadoEm: e.marcado_em_texto, tipoRegistro: e.tipo_registro,
      horaConfiavel: e.hora_confiavel, relogioAlterado: e.relogio_alterado, metodo: e.metodo }));
    const result = applyAttendanceCommand(dados, dados.usuarios[0], { action: 'attendance-sync-punches',
      automatic: true, operationId: '20000000-0000-4000-8000-000000000098', startsOn: '2026-11-06', endsOn: '2026-11-06' },
    '2026-11-06T20:30:00.000Z', rows);
    expect(result.ok, result.error).toBe(true); s.dados = result.data;
    expect(s.dados.attendance.e1['2026-11-06']).toMatchObject({ workedMinutes: 480 });
    const aej = await consultar('aej');
    expect(aej.status, JSON.stringify(await consultar('auditoria'))).toBe(200);
    expect(validarAej(Buffer.from(aej.arquivo.base64, 'base64')).ok).toBe(true);
    const audit = await consultar('auditoria');
    expect(audit.auditoria.integridadeValida).toBe(true);
    expect(audit.auditoria.pendencias).toEqual(expect.arrayContaining([
      expect.objectContaining({ codigo: 'INTERPRETACAO_AFD_MISTO_PENDENTE' }),
    ]));
    for (const assinado of [false, true]) {
      expect(await consultar('afd', { assinado })).toMatchObject({ status: 422, codigo: 'DADOS_FISCAIS_PENDENTES' });
    }
    const recibo = await consultar('comprovante', { assinado: true, eventId: eventos[0].eventId });
    expect(recibo.status).toBe(422);
    expect(assinar).not.toHaveBeenCalled();
    expect(await a.api('ponto-fiscal', { tipo: 'aej', estabelecimentoId: s.estabelecimentoA })).toMatchObject({ status: 401 });
    expect(JSON.stringify(await s.eventos())).toBe(registrosAntes);
    expect(JSON.stringify(eventos)).toBe(original);
  } finally {
    if (local) await local.db.closeAsync();
    http.closeAllConnections();
    await new Promise(resolve => http.close(resolve));
    await rm(dir, { recursive: true, force: true });
  }
});
