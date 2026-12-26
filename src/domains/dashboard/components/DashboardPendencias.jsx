import { Button } from '../../../components/ui/button.jsx';
import { contar } from '../../../design-system/copy.js';
import { Badge } from '../../../design-system/primitives/Badge.jsx';
import { RecordAction } from '../../../design-system/primitives/RecordAction.jsx';
import { fmtDate } from '../../../legacy/format.js';
import { useWorkspaceState } from '../../../navigation/workspace-session.jsx';
import './dashboard-pendencias.css';

// A lista já chega da mais grave para a menos grave; o resto abre em "Ver todas".
const A_VISTA = 5;

function WorkLabel({item}) {
  if (!item.names?.length) return item.setor;
  if (item.hasOtherRecords) return `${contar(item.names.length, 'obra identificada', 'obras identificadas')} e outros registros`;
  if (item.names.length > 2) return `${item.names[0]} e ${contar(item.names.length - 1, 'outra obra', 'outras obras')}`;
  return item.names.join(' · ');
}

// Resumo que acompanha a lista: diz o que cada número conta.
export function resumoPendenciasTexto({total, criticas}) {
  if (!total) return 'Nenhuma pendência no seu acesso hoje.';
  return `${contar(total, 'pendência', 'pendências')} no seu acesso hoje · ${contar(criticas, 'crítica', 'críticas')}`;
}

// Lista única de pendências do Dashboard (VG-4, 24/12/2026). Substitui "Atenção agora",
// "Principais pendências", "Minhas tarefas por registro" e "Outras pendências": cada
// pendência aparece uma vez, com os registros dela dentro da própria linha.
export function DashboardPendencias({pendencias, onOpen, onOpenRecord}) {
  const [filtro, setFiltro] = useWorkspaceState('home', 'pendenciasArea', 'todas');
  const [todas, setTodas] = useWorkspaceState('home', 'pendenciasTodas', false);
  const setores = [...new Set(pendencias.itens.map(item => item.setor))];
  const setorAtivo = setores.includes(filtro) ? filtro : 'todas';
  const lista = setorAtivo === 'todas' ? pendencias.itens : pendencias.itens.filter(item => item.setor === setorAtivo);
  return <section id="dashboard-missoes" tabIndex={-1} className="dashboard-pendencias" aria-labelledby="dashboard-pendencias-title">
    <header className="dashboard-pendencias__header">
      <div>
        <h2 id="dashboard-pendencias-title">Pendências de hoje</h2>
        <p className="dashboard-pendencias__resumo" data-testid="pendencias-resumo">{resumoPendenciasTexto(pendencias)}</p>
      </div>
      {setores.length > 1 && <div className="dashboard-pendencias__filtros" role="group" aria-label="Filtrar pendências por área">
        {['todas', ...setores].map(setor => <Button key={setor} type="button" size="sm" variant={setorAtivo === setor ? 'secondary' : 'quiet'}
          aria-pressed={setorAtivo === setor} onClick={() => setFiltro(setor)}>{setor === 'todas' ? 'Todas' : setor}</Button>)}
      </div>}
    </header>
    {!lista.length
      ? <p className="dashboard-pendencias__vazio">Nenhuma pendência no seu acesso hoje.</p>
      : <ol className="dashboard-pendencias__lista">
        {lista.map((item, index) => <li key={item.id} className="dashboard-pendencias__item" data-critical={item.severidade === 3} hidden={!todas && index >= A_VISTA}>
          <div className="dashboard-pendencias__linha">
            <div className="dashboard-pendencias__detalhe">
              <strong>{item.titulo}{item.severidade === 3 && <> <Badge tone="danger">Crítica</Badge></>}</strong>
              {item.detalhe && <p>{item.detalhe}</p>}
              <p><WorkLabel item={item}/>{item.date && <> · {item.dateLabel} <time dateTime={item.date}>{fmtDate(item.date)}</time></>}</p>
            </div>
            <span className="dashboard-pendencias__quantidade">{contar(item.quantidade, 'registro', 'registros')}</span>
            <Button type="button" size="sm" variant={index === 0 ? 'primary' : 'secondary'}
              aria-label={`Abrir ${item.titulo.toLocaleLowerCase('pt-BR')}`} onClick={() => onOpen(item)}>Abrir</Button>
          </div>
          {item.registros?.length > 0 && <details className="dashboard-pendencias__registros">
            <summary>Ver {contar(item.registros.length, 'registro', 'registros')}</summary>
            <ul>
              {item.registros.map(registro => <li key={registro.id}>
                <RecordAction layout="row" onClick={() => onOpenRecord(item, registro)} aria-label={`Abrir ${registro.rotulo}`}>
                  <span className="dashboard-pendencias__registro"><strong>{registro.rotulo}</strong><span>{registro.detalhe}</span></span>
                  {registro.data && <time dateTime={registro.data}>{fmtDate(registro.data)}</time>}
                </RecordAction>
              </li>)}
            </ul>
            {item.quantidade > item.registros.length && <p>Mostrando os {item.registros.length} mais antigos. Abra a tela para ver todos.</p>}
          </details>}
        </li>)}
      </ol>}
    {lista.length > A_VISTA && <Button type="button" variant="quiet" size="sm" aria-expanded={todas} onClick={() => setTodas(valor => !valor)}>{todas ? `Ver só as ${A_VISTA} primeiras` : `Ver todas (${lista.length})`}</Button>}
  </section>;
}
