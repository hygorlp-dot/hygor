import { useMemo, useState } from "react";
import { contar } from "../../../design-system/copy.js";
import { DataTablePagination } from "../../../design-system/data/DataTablePagination.jsx";
import "../../../design-system/data/styles.css";
import { TaskDisclosure } from "../../../design-system/patterns/TaskDisclosure.jsx";
import { Input } from "../../../design-system/primitives/Input.jsx";

const PAGE_SIZE = 12;
const formatDate = value => (value ? String(value).split("-").reverse().join("/") : "—");
const normalize = value => String(value || "").normalize("NFD").replace(/\p{Diacritic}/gu, "").toLocaleLowerCase("pt-BR");

export default function RentalHistoryConsultation({ records = [] }) {
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(0);

  const items = useMemo(() => {
    const term = normalize(query.trim());
    if (!term) return records;
    return records.filter(row => normalize(`${row.work} ${row.equipment} ${row.id}`).includes(term));
  }, [records, query]);

  const pageCount = Math.max(1, Math.ceil(items.length / PAGE_SIZE));
  const index = Math.min(page, pageCount - 1);
  const pageRows = items.slice(index * PAGE_SIZE, (index + 1) * PAGE_SIZE);
  const countLabel = items.length
    ? contar(items.length, "contrato encontrado", "contratos encontrados")
    : "Nenhum contrato encontrado.";

  return (
    <TaskDisclosure summary={`Histórico de locações até outubro · ${contar(records.length, "contrato", "contratos")}`}>
      <Input
        type="search"
        label="Buscar no histórico"
        placeholder="Obra, equipamento ou contrato"
        value={query}
        onChange={event => {
          setQuery(event.target.value);
          setPage(0);
        }}
      />
      <p role="status">{countLabel}</p>
      {items.length > 0 && (
        <div
          className="arcd-data-table arcd-data-table--scroll"
          role="region"
          aria-label="Histórico de locações"
          tabIndex={0}
        >
          <table className="arcd-data-table__table">
            <thead>
              <tr>
                <th scope="col">Obra ou cliente</th>
                <th scope="col">Equipamento</th>
                <th scope="col">Período</th>
                <th scope="col" data-align="end">Quantidade</th>
                <th scope="col">Contrato</th>
              </tr>
            </thead>
            <tbody>
              {pageRows.map(row => (
                <tr key={row.id}>
                  <td>{row.work}</td>
                  <td>{row.equipment}</td>
                  <td>{formatDate(row.start)} a {formatDate(row.end)}</td>
                  <td data-align="end">{row.quantity}</td>
                  <td>{row.id}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <DataTablePagination page={index} pageCount={pageCount} onPageChange={setPage} />
        </div>
      )}
    </TaskDisclosure>
  );
}
