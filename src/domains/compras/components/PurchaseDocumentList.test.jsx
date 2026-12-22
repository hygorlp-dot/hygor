// CMP-VOBI RF02/RF05: uma linha por documento e itens montados só no detalhe.
import { useState } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { botao, campo, clicar, desmontarTudo, dialogos, montar, preencher, texto, todos } from "../test-fixtures/dom.js";
import { PurchaseDocumentList } from "./PurchaseDocumentList.jsx";

const tela = vi.hoisted(() => ({ isMobile: false }));
vi.mock("../../../hooks/useBreakpoint", () => ({ useBreakpoint: () => ({ isMobile: tela.isMobile, isDesktop: !tela.isMobile, pick: (m, _t, d) => (tela.isMobile ? m : d), cols: () => "1fr" }) }));

const docs = n => Array.from({ length: n }, (_, k) => ({
  id: `d-${k + 1}`, code: `SC-${String(k + 1).padStart(4, "0")}`, title: `Título ${k + 1}`, cells: { obra: "Obra QA", itens: "31 itens" },
}));
const COLUNAS = [{ id: "documento", header: "Título" }, { id: "obra", header: "Obra", compact: true }, { id: "itens", header: "Itens", compact: true }];
const renderDetail = vi.fn(doc => <ul>{Array.from({ length: 31 }, (_, k) => <li key={k}><button type="button">{`Cotar item ${k + 1} · ${doc.code}`}</button></li>)}</ul>);

function Lista({ todosDocs, inicial = "", ...props }) {
  const [query, setQuery] = useState(inicial);
  const documentos = todosDocs.filter(d => `${d.code} ${d.title}`.includes(query));
  return <PurchaseDocumentList id="solicitacoes" label="Solicitações de compra" noun={["solicitação", "solicitações"]} documents={documentos} allDocuments={todosDocs}
    total={todosDocs.length} columns={COLUNAS} scopeKey="o-1" query={query} onQueryChange={setQuery} searchLabel="Buscar solicitações"
    emptyTitle="Nenhuma solicitação" renderDetail={renderDetail} detailTitle={d => `${d.title} · ${d.code}`} {...props} />;
}
const linhas = () => [...document.querySelectorAll('[id^="purchase-record-"]')].map(no => no.id.replace("purchase-record-", ""));
afterEach(async () => { await desmontarTudo(); renderDetail.mockClear(); tela.isMobile = false; });

describe("lista de documentos de compra", () => {
  it.each([["desktop", false], ["celular", true]])("uma entrada por documento no %s, sem montar item nem ação de cotar", async (_nome, celular) => {
    tela.isMobile = celular;
    await montar(<Lista todosDocs={docs(2)} />);
    expect(linhas()).toEqual(["d-1", "d-2"]);
    expect(renderDetail).not.toHaveBeenCalled();
    expect(todos("button", /Cotar/)).toHaveLength(0);
    expect(document.querySelector("table") === null).toBe(celular);
  });

  it("abrir monta os 31 itens daquele documento; voltar fecha e mantém a busca", async () => {
    await montar(<Lista todosDocs={docs(3)} />);
    await preencher(campo("Buscar solicitações"), "SC-0002");
    await clicar(botao("Título 2 · SC-0002 Ver detalhes"));
    expect(dialogos()).toHaveLength(1);
    expect(todos("button", /^Cotar item \d+ · SC-0002$/)).toHaveLength(31);
    await clicar(botao("Voltar à lista"));
    expect(dialogos()).toHaveLength(0);
    expect(campo("Buscar solicitações").value).toBe("SC-0002");
    expect(linhas()).toEqual(["d-2"]);
  });

  it("trocar de obra fecha o detalhe aberto", async () => {
    const { atualizar } = await montar(<Lista todosDocs={docs(2)} />);
    await clicar(botao("Título 1 · SC-0001 Ver detalhes"));
    await atualizar(<Lista todosDocs={docs(2)} scopeKey="o-2" />);
    expect(dialogos()).toHaveLength(0);
  });

  it("conta o recorte, explica a busca sem resultado e limpa", async () => {
    await montar(<Lista todosDocs={docs(3)} />);
    await preencher(campo("Buscar solicitações"), "SC-0003");
    expect(texto(document.querySelector(".purchase-order-count"))).toBe("1 solicitação de 3");
    await preencher(campo("Buscar solicitações"), "inexistente");
    expect(texto(document.body)).toContain("Nada encontrado para “inexistente”");
    await clicar(todos("button", "Limpar busca")[0]);
    expect(linhas()).toHaveLength(3);
  });

  it("documento destacado abre a sua página e depois a paginação volta a obedecer", async () => {
    const todosDocs = docs(45);
    const { atualizar } = await montar(<Lista todosDocs={todosDocs} highlightId="d-30" />);
    expect(linhas()).toContain("d-30");
    await clicar(botao("Próxima"));
    expect(linhas()[0]).toBe("d-41");
    await clicar(botao("Anterior"));
    await clicar(botao("Anterior"));
    expect(linhas()[0]).toBe("d-1");
    // Mudar um filtro externo recomeça da primeira página, mesmo com o destaque mantido.
    await clicar(botao("Próxima"));
    await atualizar(<Lista todosDocs={todosDocs} highlightId="d-30" filterKey="atrasados" />);
    expect(linhas()[0]).toBe("d-1");
  });
});
