// @vitest-environment node
import { expect, it } from 'vitest';
import { buildAttendanceImport } from '../../../src/domains/ponto/clt-attendance.js';
import { snapshotFixture, CPF, opts } from './fixtures.test-helper.js';
import { gerarAejDoSnapshot } from './aej-snapshot.js';

async function faltaConfirmada() {
  const s = await snapshotFixture();
  s.eventos = [];
  s.config.ptrp = s.config.tratamento.ptrp;
  delete s.config.tratamento;
  const day = opts.de, mes = day.slice(0, 7), obra = 'obra-sintetica';
  const employee = { ...s.employees[0], cpf: CPF, obra, startDate: day, endDate: day, remunerationMode: 'clt' };
  s.obras = [{ obra_id: obra }];
  const dados = s.dadosPonto = { employees: [employee], obras: [{ id: obra }], attendanceLocks: { [day + '__' + obra]: { locked: true } },
    attendance: { [employee.id]: { [day]: { status: 'F', obraId: obra } } } };
  const options = { reviewed: true, dsrPolicy: 'none', classifications: { [day]: { absence: 'unjustified' } } };
  const imported = buildAttendanceImport(dados, employee, mes, options);
  expect(imported.errors).toEqual([]);
  const draft = { confirmed: true, competence: mes, contractPeriodReviewed: true, ...imported.fields,
    attendanceSource: { options, importedAt: opts.geradoEm, importedBy: 'rh-teste', signature: imported.signature } };
  employee.cltPayroll = { drafts: { [mes]: draft } };
  return { s, draft, dados, day, obra };
}

it('converte a classificação do RH em um registro 07 sem gerar batidas', async () => {
  const { s, day } = await faltaConfirmada();
  const arquivo = gerarAejDoSnapshot(s, opts);
  expect(arquivo.bytes.toString('latin1').split('\r\n').filter(l => /^(05|07)\|/.test(l))).toEqual(['07|1|2|' + day + '||']);
  expect(arquivo.validacaoEstrutural.ok).toBe(true);
});
it.each(['reaberto','manual','rascunho','conflito'])('recusa ausência com %s', async caso => {
  const { s, draft, dados, day, obra } = await faltaConfirmada();
  if (caso === 'reaberto') dados.attendanceLocks[day + '__' + obra].locked = false;
  if (caso === 'manual') draft.attendanceSource.manualReason = 'Ajuste de folha';
  if (caso === 'rascunho') draft.confirmed = false;
  if (caso === 'conflito') s.eventos = (await snapshotFixture()).eventos;
  expect(() => gerarAejDoSnapshot(s, opts)).toThrow();
});

async function ocorrenciasConfirmadas(itens) {
  const { s, dados, draft, day, obra } = await faltaConfirmada();
  const employee = dados.employees[0];
  dados.attendance[employee.id][day] = { status: 'FG', obraId: obra };
  const source = draft.attendanceSource;
  source.options.classifications = { [day]: { ocorrenciasAej: itens } };
  const imported = buildAttendanceImport(dados, employee, draft.competence, source.options);
  source.signature = imported.signature;
  Object.assign(draft, imported.fields);
  return { s, dados, draft, day, obra, imported };
}

it.each([
  [[{tipo:'dsr'}], ['1|DATA||']],
  [[{tipo:'folgaFeriado'}], ['4|DATA||']],
  [[{tipo:'credito',minutos:'75'},{tipo:'debito',minutos:30}], ['3|DATA|75|1','3|DATA|30|2']],
])('exporta as ocorrências confirmadas na ordem dos movimentos', async (itens, linhas) => {
  const { s, day, imported } = await ocorrenciasConfirmadas(itens);
  expect(imported.errors).toEqual([]);
  const arquivo = gerarAejDoSnapshot(s, opts);
  expect(arquivo.validacaoEstrutural.ok).toBe(true);
  expect(arquivo.bytes.toString('latin1').split('\r\n').filter(l=>/^(05|07)\|/.test(l))).toEqual(
    linhas.map(l=>'07|1|'+l.replace('DATA',day)));
});
it.each([
  [{tipo:'credito'}], [{tipo:'debito',minutos:0}], [{tipo:'credito',minutos:'1.5'}],
  [{tipo:'debito',minutos:-1}], [{tipo:'dsr',minutos:10}], [{tipo:'desconhecido'}],
])('bloqueia ocorrência inválida na importação e na exportação', async item => {
  const { s, imported } = await ocorrenciasConfirmadas([item]);
  expect(imported.errors.length).toBeGreaterThan(0);
  expect(()=>gerarAejDoSnapshot(s, opts)).toThrow();
});
it('reabrir o fechamento invalida a compensação confirmada', async () => {
  const { s,dados,day,obra } = await ocorrenciasConfirmadas([{tipo:'debito',minutos:'45'}]);
  dados.attendanceLocks[day+'__'+obra].locked=false;
  expect(()=>gerarAejDoSnapshot(s, opts)).toThrow('CLASSIFICACAO_DA_FOLHA_DESATUALIZADA');
});
