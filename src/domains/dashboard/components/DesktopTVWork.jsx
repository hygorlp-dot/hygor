import { contar } from "../../../design-system/copy.js";
import "./desktop-tv.css";

const STATUS = ["Operação regular", "Monitoramento", "Ação necessária", "Atenção crítica"];

export function DesktopTVWork({ item, photo }) {
  const progress = Math.max(0, Math.min(100, item.progresso));
  // O diário é cobrado de todos os lotados na obra hoje (inclusive MEI); a equipe exibida segue o Placar.
  // Obra pausada não tem diário esperado (mesma regra do Dashboard).
  const lotados = item.pausada ? 0 : item.lotados ?? item.equipe;
  const semAvanco = !item.temPlanejamento && !(Number(item.progresso) > 0);
  const indicators = [
    ["Diário de obra", item.diarioHoje ? "Concluído" : lotados ? "Pendente" : item.pausada ? "Não esperado (pausada)" : "Não esperado (sem equipe)", !item.diarioHoje && lotados > 0],
    ["Atividades atrasadas", item.atrasadas, item.atrasadas > 0],
    ["Fichas de qualidade abertas", item.qualidade, item.qualidade > 0],
    ["Compras pendentes", item.compras, false],
  ];

  // Diário, atrasos, qualidade e compras já aparecem nos indicadores acima; o rodapé mostra só o que falta dizer.
  const pendencias = item.necessidades.filter(texto => !/^Diário de hoje|atrasadas?$|de qualidade|de compra$/.test(texto));
  const paradaSemAlerta = item.pausada && item.severidade < 2;

  return (
    <article className="desktop-tv-work">
      <header>
        <div>
          <p className="desktop-tv-work__status" data-tone={item.severidade === 3 ? "critical" : item.severidade === 2 ? "warning" : undefined}>
            {paradaSemAlerta ? "Pausada" : item.situacaoRotulo ? `${item.situacaoRotulo}${item.motivo ? ` · ${item.motivo}` : ""}` : STATUS[item.severidade]}
          </p>
          <h2>{item.obra.name}</h2>
          <p>{item.pausada && !paradaSemAlerta && "Pausada · "}{contar(item.equipe, "pessoa", "pessoas")} na equipe{item.obra.engineer && ` · Eng. ${item.obra.engineer}`}</p>
        </div>
        {photo && <img key={photo.url} src={photo.url} alt={photo.legenda} onError={event => { event.currentTarget.hidden = true; }} />}
      </header>
      {/* Sem cronograma e sem avanço medido, "0% executado" com barra vazia parecia obra parada.
          Mostra só o fato (crítica de 25/12/2026). */}
      {semAvanco
        ? <div className="desktop-tv-work__progress" data-empty="true">
          <div>
            <strong><span>Sem avanço lançado</span></strong>
            <span>Sem cronograma</span>
          </div>
        </div>
        : <div className="desktop-tv-work__progress">
          <div>
            <strong>{item.progresso.toLocaleString("pt-BR")}% <span>executado</span></strong>
            <span data-tone={item.desvioFisico < 0 ? "warning" : undefined}>
              {item.temPlanejamento ? `${item.planejado}% planejado` : "Sem cronograma"}
            </span>
          </div>
          <progress max={100} value={progress} aria-label={`Avanço de ${item.obra.name}`} />
        </div>}
      <dl className="desktop-tv-work__stats">
        {indicators.map(([label, value, warning]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd data-tone={warning ? "warning" : undefined}>{value}</dd>
          </div>
        ))}
      </dl>
      <footer>
        <span>{pendencias.slice(0, 2).join(" · ") || !item.necessidades.length && "Sem pendências operacionais"}{pendencias.length > 2 && ` · mais ${pendencias.length - 2}`}</span>
        {item.prazo !== null && <span data-tone={item.prazo < 0 ? "critical" : undefined}>
          {item.prazo < 0
            ? `Prazo vencido há ${contar(-item.prazo, "dia", "dias")}`
            : item.prazo === 0 ? "Prazo vence hoje" : `${contar(item.prazo, "dia", "dias")} até o prazo`}
        </span>}
      </footer>
    </article>
  );
}
