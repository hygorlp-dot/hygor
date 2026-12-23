import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { ChevronRight, Search } from "lucide-react";
import { contar } from "../../../design-system/copy.js";
import { Button } from "../../../design-system/primitives/Button";
import { Input } from "../../../design-system/primitives/Input";
import { RecordAction } from "../../../design-system/primitives/RecordAction.jsx";
import { RecordPanel } from "../../../features/workflow/RecordPanel.jsx";
import { useWorkspaceState } from "../../../features/workflow/workspace-session.jsx";
import { useBreakpoint } from "../../../hooks/useBreakpoint";
import "./purchase-document-list.css";

const PAGE_SIZE = 20;

// Lista de solicitações (SC) ou pedidos (PC): uma linha por documento.
// Os itens e as ações de cada documento só são montados ao abrir o detalhe
// (`renderDetail`), num painel amplo no desktop e em tela cheia no celular.
// Quem chama filtra os documentos (busca e filtros) e informa o total do
// recorte; aqui ficam a apresentação, a contagem, o estado vazio e a página.
//
// documents / allDocuments: [{ id, code, title, cells:{[colunaId]:node} }]
// columns: [{ id, header, compact?, align? }] — `compact` aparece no resumo do celular; `align:"end"` põe a coluna à direita.
export function PurchaseDocumentList({
  id, label, noun, documents, allDocuments = documents, total, columns, scopeKey,
  query, onQueryChange, searchLabel, searchPlaceholder, searchHint,
  toolbar = null, countActions = null, filtersActive = false, onClearFilters,
  emptyTitle, emptyText, highlightId = "", filterKey = "", renderMenu, renderDetail, detailTitle,
}) {
  const { isMobile } = useBreakpoint();
  const [singular, plural] = noun;
  const [page, setPage] = useWorkspaceState("cmp", `${id}:page`, 0, scopeKey);
  const [selection, setSelection] = useState(null);
  // Trocar de obra fecha o detalhe: o documento aberto pertence ao recorte anterior.
  useEffect(() => { setSelection(null); }, [scopeKey]);

  const pages = Math.max(1, Math.ceil(documents.length / PAGE_SIZE));
  const currentPage = Math.min(page, pages - 1);
  // Mudar um filtro externo recomeça da primeira página, como a busca.
  const lastFilter = useRef(filterKey);
  useLayoutEffect(() => {
    if (lastFilter.current === filterKey) return;
    lastFilter.current = filterKey;
    setPage(0);
  }, [filterKey, setPage]);
  // Navegar até um documento (vínculo, retorno) abre a página em que ele está,
  // antes de o foco ser levado até a linha. Vale uma vez por destino: depois
  // disso a paginação é de quem usa a lista.
  const shownHighlight = useRef("");
  useLayoutEffect(() => {
    if (!highlightId) { shownHighlight.current = ""; return; }
    if (shownHighlight.current === highlightId) return;
    const index = documents.findIndex(doc => doc.id === highlightId);
    if (index < 0) return;
    shownHighlight.current = highlightId;
    setPage(Math.floor(index / PAGE_SIZE));
  }, [highlightId, documents, setPage]);

  const visible = useMemo(() => documents.slice(currentPage * PAGE_SIZE, currentPage * PAGE_SIZE + PAGE_SIZE),
    [documents, currentPage]);
  const searching = Boolean(String(query || "").trim());
  const filtered = searching || filtersActive;
  const changeQuery = value => { setPage(0); onQueryChange(value); };
  const clearSearch = () => changeQuery("");
  const selected = selection ? allDocuments.find(doc => doc.id === selection) : null;
  const recordKey = docId => `${id}:${docId}`;
  const open = doc => setSelection(doc.id);
  const close = () => setSelection(null);
  const compactColumns = columns.filter(column => column.compact);

  const opener = doc => <RecordAction className="purchase-document-open" aria-haspopup="dialog" onClick={() => open(doc)}>
    <strong>{doc.title}</strong><span> · {doc.code}</span>{" "}
    <span className="purchase-document-hint">Ver detalhes<ChevronRight size={14} aria-hidden="true"/></span>
  </RecordAction>;

  return <section className="purchase-document-list" aria-label={label}>
    <div className="purchase-order-toolbar purchase-document-toolbar">
      <Input label={searchLabel} type="search" name={`${id}-search`} autoComplete="off" value={query}
        onChange={event => changeQuery(event.target.value)} placeholder={searchPlaceholder} description={searchHint}/>
      {toolbar}
    </div>
    {total > 0 && <div className="purchase-order-count-row">
      <p className="purchase-order-count" role="status">
        {filtered ? `${contar(documents.length, singular, plural)} de ${total}` : contar(total, singular, plural)}
      </p>
      <span className="purchase-clear-actions">
        {searching && <Button variant="ghost" size="sm" onClick={clearSearch}>Limpar busca</Button>}
        {countActions}
      </span>
    </div>}

    {!total ? <div className="purchase-empty purchase-document-empty"><h4>{emptyTitle}</h4>{emptyText && <p>{emptyText}</p>}</div>
      : !documents.length ? <div className="purchase-empty purchase-document-empty" role="status">
        <Search size={28} aria-hidden="true"/>
        <h4>{searching ? `Nada encontrado para “${String(query).trim()}”` : `Nenhum resultado com estes filtros`}</h4>
        <p>{searching ? "Procure pelo código (com ou sem hífen), pelo título, por um material, fornecedor ou obra." : "Altere ou limpe os filtros para ver os demais documentos."}</p>
        <span className="purchase-clear-actions">
          {searching && <Button variant="secondary" onClick={clearSearch}>Limpar busca</Button>}
          {filtersActive && onClearFilters && <Button variant="ghost" onClick={onClearFilters}>Limpar filtros</Button>}
        </span>
      </div>
        : isMobile ? <ul className="purchase-document-cards" aria-label={label}>
          {visible.map(doc => <li key={doc.id} id={`purchase-record-${doc.id}`} tabIndex={-1}
            data-purchase-highlight={highlightId === doc.id} data-record={recordKey(doc.id)}>
            <div className="purchase-document-card-head">{opener(doc)}{renderMenu?.(doc)}</div>
            <div className="purchase-document-meta">
              {compactColumns.map(column => <span key={column.id}>{doc.cells[column.id]}</span>)}
            </div>
          </li>)}
        </ul>
          : <div className="purchase-table-scroll" tabIndex={0} role="region" aria-label={label}>
            <table className="arcd-data-table__table purchase-document-table">
              <caption className="purchase-sr-only">{label}: uma linha por documento. Abra o documento para ver os itens e as ações.</caption>
              <thead><tr>
                <th scope="col">{columns[0]?.header}</th>
                {columns.slice(1).map(column => <th key={column.id} scope="col" data-align={column.align}>{column.header}</th>)}
                <th scope="col"><span className="purchase-sr-only">Mais ações</span></th>
              </tr></thead>
              <tbody>{visible.map(doc => <tr key={doc.id} id={`purchase-record-${doc.id}`} tabIndex={-1}
                data-purchase-highlight={highlightId === doc.id} data-record={recordKey(doc.id)}>
                <th scope="row">{opener(doc)}</th>
                {columns.slice(1).map(column => <td key={column.id} data-align={column.align}>{doc.cells[column.id]}</td>)}
                <td className="purchase-document-more">{renderMenu?.(doc)}</td>
              </tr>)}</tbody>
            </table>
          </div>}

    {documents.length > PAGE_SIZE && <div className="purchase-pagination">
      <Button variant="secondary" size="sm" disabled={!currentPage} onClick={() => setPage(currentPage - 1)}>Anterior</Button>
      <span>Página {currentPage + 1} de {pages}</span>
      <Button variant="secondary" size="sm" disabled={currentPage + 1 >= pages} onClick={() => setPage(currentPage + 1)}>Próxima</Button>
    </div>}

    {selection && <RecordPanel key={`${scopeKey}:${selection}`} recordKey={recordKey(selection)}
      positionKey={`cmp:${id}:${scopeKey}:${selection}`} pageId="cmp"
      title={selected ? detailTitle(selected) : "Documento indisponível"} onClose={close}>
      <div className="purchase-document-detail">
        {selected ? renderDetail(selected, { close })
          : <p role="status">O documento saiu deste recorte ou não está disponível para a obra selecionada. Volte à lista para consultar os documentos atuais.</p>}
        <div className="mrc-record-panel__actions"><Button variant="secondary" onClick={close}>Voltar à lista</Button></div>
      </div>
    </RecordPanel>}
  </section>;
}
