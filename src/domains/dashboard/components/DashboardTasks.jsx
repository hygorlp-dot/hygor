import { contar } from '../../../design-system/copy.js';
import { RecordAction } from '../../../design-system/primitives/RecordAction.jsx';
import { fmtDate } from '../../../legacy/format.js';
import './dashboard-tasks.css';

// "Minhas tarefas": os registros por trás de cada pendência da fila, um por linha.
// Abrir leva à tela responsável (e ao próprio registro, quando a tela sabe abri-lo).
export function DashboardTasks({queue, onOpen}) {
  const groups = queue.filter(item => item.registros?.length);
  if (!groups.length) return null;
  return <div className="dashboard-tasks" role="group" aria-labelledby="dashboard-tasks-title">
    <h4 id="dashboard-tasks-title">Minhas tarefas por registro</h4>
    {groups.map(item => <details key={item.id} className="dashboard-tasks__group" data-critical={item.severidade === 3}>
      <summary><span>{item.titulo}</span><span>{contar(item.quantidade, 'registro', 'registros')}</span></summary>
      <ul>
        {item.registros.map(registro => <li key={registro.id}>
          <RecordAction layout="row" onClick={() => onOpen(item, registro)} aria-label={`Abrir ${registro.rotulo}`}>
            <span className="dashboard-tasks__record">
              <strong>{registro.rotulo}</strong>
              <span>{registro.detalhe}</span>
            </span>
            {registro.data && <time dateTime={registro.data}>{fmtDate(registro.data)}</time>}
          </RecordAction>
        </li>)}
      </ul>
      {item.quantidade > item.registros.length && <p>Mostrando os {item.registros.length} mais antigos. Abra a tela para ver todos.</p>}
    </details>)}
  </div>;
}
