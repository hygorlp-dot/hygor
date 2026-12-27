import { Button } from '../../../components/ui/button.jsx';
import { contar } from '../../../design-system/copy.js';
import { fmtDate, today } from '../../../legacy/format.js';
import { previousOperationDay, summarizeOperationDay } from '../daily-operation.js';
import { emOperacao } from '../gestao-a-vista.js';
import './dashboard-daily-operation.css';

export function DashboardDailyOperation({ data, workId, diaryWorks, tabs, onTab }) {
  const attendanceTab = ['ponto_geral', 'ponto'].find(tab => tabs.includes(tab));
  const showDiaries = tabs.includes('rdo');
  if (!attendanceTab && !showDiaries) return null;

  const day = today();
  const scope = {
    workId,
    // Obra pausada não entra na meta de diários do dia (mesma regra da pendência e do Modo TV, L12).
    diaryWorks: showDiaries ? new Set(diaryWorks.filter(emOperacao).map(work => String(work.id))) : null,
    showAttendance: Boolean(attendanceTab),
  };
  const days = [day, previousOperationDay(day)].map(date => ({ date, ...summarizeOperationDay(data, date, scope) }));
  const { attendance: ponto, diaries: diarios } = days[0];
  // Presenças e diários de hoje já estão em Pendências e no Placar: aqui fica uma linha, e abrir compara com ontem.
  return <details className="dashboard-daily">
    <summary><h2>Operação em campo</h2> <span>Hoje: {[
      ponto && contar(ponto.present, 'presença', 'presenças'),
      ponto && contar(ponto.absent, 'falta', 'faltas'),
      diarios?.total > 0 && `${diarios.completed} de ${contar(diarios.total, 'diário concluído', 'diários concluídos')}`,
    ].filter(Boolean).join(' · ') || 'sem registro'}</span></summary>
    <div className="dashboard-daily__days">
      {days.map(({ date, attendance, diaries }) => {
        const isToday = date === day;
        return <div className="dashboard-daily__day" key={date}>
          <div className="dashboard-daily__header">
            <h3>{isToday ? 'Hoje' : 'Ontem'}</h3>
            <time dateTime={date}>{fmtDate(date)}</time>
          </div>
          <dl className="dashboard-daily__metrics">
            {attendanceTab && <>
              <div><dt>Presenças</dt><dd>{attendance?.present ?? '—'}</dd></div>
              <div><dt>Faltas</dt><dd>{attendance?.absent ?? '—'}</dd></div>
            </>}
            {showDiaries && <div><dt>Diários concluídos</dt><dd>{diaries?.total ? `${diaries.completed} de ${diaries.total}` : '—'}</dd></div>}
          </dl>
          {isToday && diaries?.total > 0 && <progress aria-label="Meta diária de obras com diário concluído" value={diaries.completed} max={diaries.total}/>}
        </div>;
      })}
    </div>
    <div className="dashboard-queue-filters">
      {attendanceTab && <Button type="button" variant="link" size="sm" onClick={() => onTab(attendanceTab)}>Abrir Ponto</Button>}
      {showDiaries && <Button type="button" variant="link" size="sm" onClick={() => onTab('rdo')}>Abrir Diário de obra</Button>}
    </div>
  </details>;
}
