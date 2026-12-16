import React, { useMemo, useState } from "react";
import { RecordAction } from "../../../design-system/primitives/RecordAction.jsx";
import { Inp } from "../../../legacy/ui.jsx";
import { matchesPurchaseSearch } from "../workspace";

const LIMITE = 12;

// Insumos ativos do catálogo que correspondem ao termo, por código, descrição ou unidade.
export const catalogMatches = (materiais = [], termo = "") => termo.trim()
  ? materiais.filter(m => m.ativo !== false && !m.deletedAt && matchesPurchaseSearch(termo, m.codigo, m.descricao, m.unidade))
  : [];

// Busca no catálogo próprio (Cadastros > Insumos), compartilhada por
// solicitação, cotação e pedido para o mesmo insumo aparecer nos três.
export function CatalogMaterialSearch({ materiais = [], onPick, title = "Reutilizar material do catálogo",
  label = "Pesquisar no catálogo", emptyHint = "Nenhum material encontrado no catálogo." }) {
  const [termo, setTermo] = useState("");
  const encontrados = useMemo(() => catalogMatches(materiais, termo), [materiais, termo]);
  const escolher = material => { onPick(material); setTermo(""); };
  return <div className="purchase-request-search">
    <h4>{title}</h4>
    <Inp label={label} value={termo} onChange={setTermo} placeholder="Ex.: cimento CP II…"/>
    {termo.trim() && <div className="purchase-catalog-results">
      {encontrados.slice(0, LIMITE).map(material => <RecordAction type="button" className="purchase-request-result" key={material.id} onClick={() => escolher(material)}>
        <b>{material.codigo || "PRÓPRIO"}</b><span>{material.descricao}</span><strong>Adicionar · {material.unidade || "UN"}</strong></RecordAction>)}
      {!encontrados.length && <p className="purchase-request-hint">{emptyHint}</p>}
      {encontrados.length > LIMITE && <p className="purchase-request-hint">Mostrando {LIMITE} de {encontrados.length}. Acrescente uma palavra para refinar.</p>}
    </div>}
  </div>;
}
