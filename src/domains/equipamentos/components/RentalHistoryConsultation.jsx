import { useState } from "react";
import { Input } from "../../../design-system/primitives/Input.jsx";
import { Button } from "../../../design-system/primitives/Button.jsx";
import { contar } from "../../../design-system/copy.js";

const pageSize = 12;
const formatDate = value => value ? value.split("-").reverse().join("/") : "—";
const normalize = value => String(value || "").normalize("NFD").replace(/\p{Diacritic}/gu, "").toLocaleLowerCase("pt-BR");

export default function RentalHistoryConsultation({ records }) {
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(0);
  const items = records.filter(row => normalize(`${row.work} ${row.equipment} ${row.id}`).includes(normalize(query.trim())));
  const lastPage = Math.max(0, Math.ceil(items.length / pageSize) - 1);
  const index = Math.min(page, lastPage);
  return <details className="financial-analysis">
    <summary>Histórico de locações até outubro · {contar(records.length, "contrato", "contratos")}</summary>
    <Input type="search" label="Buscar no histórico" placeholder="Obra, equipamento ou contrato" value={query}
      onChange={event => { setQuery(event.target.value); setPage(0); }}/>
    {!items.length ? <p role="status">Nenhum contrato encontrado.</p> :
      <div className="finance-today__table-scroll" role="region" aria-label="Histórico de locações" tabIndex={0}>
        <table className="arcd-data-table__table">
          <thead><tr><th scope="col">Obra ou cliente</th><th scope="col">Equipamento</th><th scope="col">Período</th>
            <th scope="col" data-align="end">Quantidade</th><th scope="col">Contrato</th></tr></thead>
          <tbody>{items.slice(index * pageSize, (index + 1) * pageSize).map(row => <tr key={row.id}>
            <td>{row.work}</td><td>{row.equipment}</td><td>{formatDate(row.start)} a {formatDate(row.end)}</td>
            <td data-align="end">{row.quantity}</td><td>{row.id}</td>
          </tr>)}</tbody>
        </table>
      </div>}
    {lastPage > 0 && <div className="mrc-dialog-actions">
      <Button variant="secondary" disabled={!index} onClick={() => setPage(index - 1)}>Anterior</Button>
      <span aria-live="polite">Página {index + 1} de {lastPage + 1}</span>
      <Button variant="secondary" disabled={index === lastPage} onClick={() => setPage(index + 1)}>Próxima</Button>
    </div>}
  </details>;
}
