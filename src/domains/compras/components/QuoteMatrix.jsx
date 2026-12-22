/*
 * QuoteMatrix — matriz de cotação (CMP-VOBI • RF03/RF04). Componente controlado,
 * sem estado global: só guarda estado de interface (diálogos, rodapé aberto, foco).
 *
 * Contrato de props (para o A3 integrar no ModalCotacao e no fluxo de decisão):
 *   value            cotação ou rascunho do formulário: { itens, propostas, convidados?,
 *                    indisponiveis?, decisoes?, respostasFornecedor?, enviosFornecedor? }.
 *   onChange(next)   recebe a cotação inteira nova (nunca mutada). Sem onChange = só leitura.
 *                    Ao marcar "Indisponível" o preço da célula sai de `precos`.
 *   fornecedores     [{ id, nome }] para o seletor de cada coluna e os nomes.
 *   materiais        [{ id, descricao, codigo?, unidade? }] para o nome de cada item.
 *   selecao          { [itemId]: propostaId } opcional. Com onSelecaoChange, mostra a escolha
 *   onSelecaoChange  exclusiva por item (rádio) e "Selecionar itens disponíveis". A confirmação
 *                    continua no fluxo de decisão existente (avaliarEscolhasCotacao + QUOTE_MAP_DECIDED).
 *   itensVisiveis    ids dos itens após a busca (null/undefined = todos). Só filtra a exibição;
 *                    o que é gravado não muda. Marcar em lote respeita o recorte e avisa.
 *   readOnly         bloqueia preço, marca, fornecedor e condições.
 *   novoId()         id estável da nova participação (padrão: crypto.randomUUID).
 *   supplierRating(fornecedorId) texto opcional da nota do fornecedor.
 */
import { useEffect, useId, useMemo, useRef, useState } from "react";
import { contar } from "../../../design-system/copy.js";
import { Badge } from "../../../design-system/primitives/Badge.jsx";
import { Button } from "../../../design-system/primitives/Button.jsx";
import { ChoiceControl } from "../../../design-system/primitives/ChoiceControl.jsx";
import { Dialog } from "../../../design-system/primitives/Dialog.jsx";
import { Input } from "../../../design-system/primitives/Input.jsx";
import { RecordMore } from "../../../design-system/primitives/RecordMore.jsx";
import { Select } from "../../../design-system/primitives/Select.jsx";
import { Textarea } from "../../../design-system/primitives/Textarea.jsx";
import { CAMPOS_CUSTO_FINAL, custoFinalDaProposta } from "../final-cost.js";
import { estaIndisponivel } from "../quote-availability.js";
import { decisoesDaCotacao, itensDaCotacao, mapaDaCotacao, precoDaProposta } from "../quote-map.js";
import {
  adicionarParticipante, alterarCampoParticipante, alternarSelecao, bloqueioRemocao, definirPreco,
  desfazerIndisponivel, desfazerLote, itemEditavel, itensParaMarcarEmLote, limparSelecaoDoItem, lotesDoParticipante,
  marcarIndisponivel, marcarTodosIndisponiveis, MOTIVO_INDISPONIVEL_MAX, ofertaApta, participantesVisiveis,
  removerParticipante, ROTULOS_ESTADO_PARTICIPANTE, TOM_ESTADO_PARTICIPANTE, selecionarItensDisponiveis, trocarFornecedor,
} from "../quote-participants.js";
import { purchaseUnitOf } from "../unit-conversion.js";
import { CommercialTerms, CostComparison } from "./PurchaseFinalCost.jsx";
import "./quote-matrix.css";

const reais = valor => Number(valor || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const quantidade = valor => Number(valor || 0).toLocaleString("pt-BR", { maximumFractionDigits: 4 });
const novoIdPadrao = () => globalThis.crypto?.randomUUID?.() || `part-${Date.now().toString(36)}`;

function NaoSeAplica() {
  return <span className="quote-matrix-dash"><span aria-hidden="true">—</span><span className="sr-only">Não se aplica</span></span>;
}

export default function QuoteMatrix({
  value, onChange, fornecedores = [], materiais = [], selecao = null, onSelecaoChange = null,
  itensVisiveis = null, readOnly = false, novoId = novoIdPadrao, supplierRating = null,
}) {
  const baseId = useId();
  const quote = value || {};
  const editavel = Boolean(onChange) && !readOnly;
  const comSelecao = Boolean(onSelecaoChange) && selecao != null;
  const [detalhes, setDetalhes] = useState(false);
  const [aviso, setAviso] = useState("");
  const [loteAberto, setLoteAberto] = useState(null);
  const [motivoLote, setMotivoLote] = useState("");
  const [remocao, setRemocao] = useState(null);
  const [focoPendente, setFocoPendente] = useState("");
  const seletores = useRef(new Map());
  const retornoDialogo = useRef(null);

  const participantes = useMemo(() => participantesVisiveis(quote), [quote]);
  const todosItens = useMemo(() => itensDaCotacao(quote), [quote]);
  const recorte = itensVisiveis ? new Set([...itensVisiveis].map(String)) : null;
  const itens = recorte ? todosItens.filter(item => recorte.has(String(item.id))) : todosItens;
  const mapa = useMemo(() => mapaDaCotacao(quote), [quote]);
  const melhorPorItem = new Map(mapa.linhas.map(linha => [String(linha.item.id), linha.melhorPropostaId]));
  const decisoes = decisoesDaCotacao(quote);
  const nomeFornecedor = id => fornecedores.find(f => String(f.id) === String(id))?.nome || "";
  const rotulo = p => nomeFornecedor(p.fornecedorId) || "Fornecedor não escolhido";
  const nomeItem = item => materiais.find(m => String(m.id) === String(item.materialId))?.descricao || item.descricaoRef || "Material";
  const usados = new Set(participantes.map(p => p.fornecedorId).filter(Boolean));

  useEffect(() => {
    if (!focoPendente) return;
    const alvo = seletores.current.get(focoPendente);
    if (!alvo) return;
    alvo.scrollIntoView?.({ block: "nearest", inline: "nearest" });
    alvo.focus({ preventScroll: true });
    setFocoPendente("");
  }, [focoPendente, participantes]);

  const aplicar = proxima => { if (editavel) onChange(proxima); };
  const adicionar = () => {
    const resultado = adicionarParticipante(quote, { id: novoId() });
    if (!resultado.ok) { setAviso(resultado.reason); return; }
    aplicar(resultado.quote);
    setFocoPendente(resultado.participante.id);
    setAviso("Nova coluna de fornecedor adicionada. Escolha o fornecedor.");
  };
  const trocar = (p, fornecedorId) => {
    const resultado = trocarFornecedor(quote, p.id, fornecedorId);
    if (!resultado.ok) { setAviso(resultado.reason); return; }
    aplicar(resultado.quote);
  };
  const fecharMenu = evento => {
    const menu = evento.currentTarget.closest("details");
    retornoDialogo.current = menu?.querySelector("summary") || null;
    if (menu) menu.open = false;
  };
  const selecionarDisponiveis = p => {
    const r = selecionarItensDisponiveis(quote, selecao, p.id, itensVisiveis);
    onSelecaoChange(r.selecao);
    const partes = [`${contar(r.preparados, "item preparado", "itens preparados")} para ${rotulo(p)}`];
    if (r.conflitos) partes.push(`${contar(r.conflitos, "item já escolhido", "itens já escolhidos")} para outro fornecedor ficou como estava`);
    if (r.inelegiveis) partes.push(`${contar(r.inelegiveis, "item sem oferta apta", "itens sem oferta apta")}`);
    setAviso(`${partes.join(" · ")}. Confirme na decisão do mapa.`);
  };
  const confirmarLote = () => {
    const { participante } = loteAberto;
    const r = marcarTodosIndisponiveis(quote, participante.id, { itemIds: itensVisiveis, motivo: motivoLote, loteId: novoId() });
    aplicar(r.quote);
    setAviso(`${contar(r.marcados, "item marcado", "itens marcados")} como indisponível para ${rotulo(participante)}.`);
    setLoteAberto(null); setMotivoLote("");
  };
  const confirmarRemocao = () => {
    const r = removerParticipante(quote, remocao.id);
    if (!r.ok) { setAviso(r.reason); setRemocao(null); return; }
    aplicar(r.quote);
    if (comSelecao) onSelecaoChange(Object.fromEntries(Object.entries(selecao).filter(([, pid]) => String(pid) !== String(remocao.id))));
    setAviso(`${rotulo(remocao)} saiu da cotação. Os preços dos outros fornecedores não mudaram.`);
    setRemocao(null);
  };

  const custos = new Map(participantes.map(p => [p.id, custoFinalDaProposta(quote, p.participante)]));
  const prazo = p => (p.participante.prazoDias == null || p.participante.prazoDias === "" ? "Prazo não informado" : contar(Number(p.participante.prazoDias), "dia", "dias"));
  const termoCusto = (p, chave) => {
    const r = custos.get(p.id);
    if (r.missing.includes(chave)) return "Não informado";
    if (r.invalid.includes(chave)) return "Valor inválido";
    return reais(p.participante.custoFinal?.[chave]);
  };

  return <section className="quote-matrix" aria-labelledby={`${baseId}-titulo`}>
    <header className="quote-matrix__top">
      <h3 id={`${baseId}-titulo`}>Fornecedores ({participantes.length.toLocaleString("pt-BR")})</h3>
      {editavel && <Button variant="secondary" onClick={adicionar}>+ Adicionar fornecedor</Button>}
    </header>
    {participantes.length < 2 && <p className="quote-matrix__note">A cotação precisa de ao menos 2 fornecedores diferentes para ser salva.</p>}
    {recorte && <p className="quote-matrix__note">Mostrando {itens.length.toLocaleString("pt-BR")} de {contar(todosItens.length, "item", "itens")}. A busca não altera o que é gravado.</p>}
    <p className="sr-only" role="status" aria-live="polite">{aviso}</p>
    {aviso && <p className="quote-matrix__note" aria-hidden="true">{aviso}</p>}

    <div className="quote-matrix__scroll" role="region" aria-label="Mapa de propostas por item e fornecedor" tabIndex={0}>
      <table className="arcd-data-table__table quote-matrix__table">
        <thead className="arcd-sticky-table-header-cells"><tr>
          <th scope="col" className="quote-matrix__item">Item e quantidade de referência</th>
          {participantes.map((p, indice) => {
            const bloqueio = bloqueioRemocao(quote, p.id);
            const lotes = lotesDoParticipante(quote, p.id);
            const travado = !editavel || p.temDecisao || p.emRevisao;
            return <th key={p.id} scope="col" className="quote-matrix__supplier">
              <div className="quote-matrix__supplier-head">
                {travado ? <strong>{rotulo(p)}</strong>
                  : <Select ref={el => { if (el) seletores.current.set(p.id, el); else seletores.current.delete(p.id); }}
                    label={`Fornecedor ${indice + 1}`} value={p.fornecedorId} onChange={e => trocar(p, e.target.value)}
                    placeholder="Selecione o fornecedor"
                    options={fornecedores.filter(f => String(f.id) === p.fornecedorId || !usados.has(String(f.id))).map(f => ({ value: f.id, label: f.nome }))} />}
                <RecordMore label={`Mais ações de ${rotulo(p)}`}>
                  {editavel && <Button variant="ghost" size="sm" disabled={!itensParaMarcarEmLote(quote, p.id, itensVisiveis).length}
                    onClick={e => { fecharMenu(e); setMotivoLote(""); setLoteAberto({ participante: p }); }}>Marcar todos como indisponíveis</Button>}
                  {editavel && lotes.map((loteId, n) => <Button key={loteId} variant="ghost" size="sm"
                    onClick={e => { fecharMenu(e); aplicar(desfazerLote(quote, p.id, loteId)); setAviso(`Marcação em lote desfeita para ${rotulo(p)}. Marcações individuais foram mantidas.`); }}>
                    Desfazer marcação em lote{lotes.length > 1 ? ` ${n + 1}` : ""}</Button>)}
                  {editavel && <Button variant="danger" size="sm" disabled={Boolean(bloqueio)}
                    onClick={e => { fecharMenu(e); setRemocao(p); }}>Remover fornecedor</Button>}
                  {editavel && bloqueio && <small>Remoção bloqueada: {bloqueio}</small>}
                  {!editavel && <small>Sem ações disponíveis nesta cotação.</small>}
                </RecordMore>
              </div>
              <Badge tone={TOM_ESTADO_PARTICIPANTE[p.estado] || "neutral"}>{ROTULOS_ESTADO_PARTICIPANTE[p.estado] || "Sem estado"}</Badge>
              <small>{contar(p.contagens.ofertados, "ofertado", "ofertados")} · {contar(p.contagens.indisponiveis, "indisponível", "indisponíveis")} · {p.contagens.semResposta.toLocaleString("pt-BR")} sem resposta</small>
              <small>{prazo(p)}{supplierRating ? ` · Nota ${supplierRating(p.fornecedorId) || "sem histórico"}` : ""}</small>
              {comSelecao && <Button variant="ghost" size="sm" onClick={() => selecionarDisponiveis(p)}>Selecionar itens disponíveis</Button>}
            </th>;
          })}
        </tr></thead>
        <tbody>
          {itens.map(item => {
            const nome = nomeItem(item), decidido = !itemEditavel(quote, item.id), escolha = comSelecao ? String(selecao[item.id] || "") : "";
            const unidade = purchaseUnitOf(item), qtd = Number(item.qtd || 0);
            return <tr key={item.id}>
              <th scope="row" className="quote-matrix__item">
                <span>{nome}</span>
                <small>{quantidade(qtd)} {unidade}{decidido ? " · pedido gerado" : ""}</small>
                {comSelecao && escolha && !decidido && <Button variant="ghost" size="sm" onClick={() => onSelecaoChange(limparSelecaoDoItem(selecao, item.id))}>Deixar pendente</Button>}
              </th>
              {participantes.map(p => {
                const marca = quote.indisponiveis?.[p.id]?.[item.id];
                const indisponivel = estaIndisponivel(quote, p.id, item.id);
                const preco = precoDaProposta(quote, p.participante, item.id);
                const apta = ofertaApta(quote, p.participante, item.id);
                const contexto = `${nome} · ${rotulo(p)}`;
                const celulaEditavel = editavel && !decidido && !p.emRevisao;
                const melhor = apta && melhorPorItem.get(String(item.id)) === p.id;
                const decisaoDaqui = decidido && String(decisoes[item.id]?.propostaId) === p.id;
                return <td key={p.id} className="quote-matrix__cell" data-state={indisponivel ? "indisponivel" : melhor ? "melhor" : undefined}>
                  {comSelecao && <label className="quote-matrix__choice">
                    <ChoiceControl type="radio" name={`${baseId}-escolha-${item.id}`} checked={decisaoDaqui || escolha === p.id}
                      disabled={decidido || !apta} aria-label={`Escolher ${contexto}`}
                      onChange={() => onSelecaoChange(alternarSelecao(quote, selecao, item.id, p.id))} />
                    <span aria-hidden="true">{decisaoDaqui ? "Pedido gerado" : escolha === p.id ? "Escolhido" : "Escolher"}</span>
                  </label>}
                  {p.emRevisao ? <p>Aguardando revisão</p>
                    : indisponivel ? <div className="quote-matrix__unavailable">
                      <strong>Indisponível</strong>
                      {marca?.motivo && <small>Motivo: {marca.motivo}</small>}
                      {marca?.origem === "fornecedor" && <small>Informado pelo fornecedor</small>}
                      {celulaEditavel && <Button variant="ghost" size="sm" aria-label={`Desfazer indisponível · ${contexto}`}
                        onClick={() => aplicar(desfazerIndisponivel(quote, p.id, item.id))}>Desfazer</Button>}
                    </div>
                      : <>
                        {celulaEditavel && p.fornecedorId
                          ? <Input label="Unitário (R$)" aria-label={`Unitário (R$) · ${contexto}`} type="number" min="0" step="0.0001" inputMode="decimal"
                            value={p.participante.precos?.[item.id] ?? ""} placeholder="Sem preço"
                            onChange={e => aplicar(definirPreco(quote, p.id, item.id, e.target.value))} />
                          : <p>{preco > 0 ? <><span className="sr-only">Unitário </span>{reais(preco)}</> : "Sem preço"}</p>}
                        <p className="quote-matrix__total">Total: {preco > 0 && qtd > 0 ? reais(preco * qtd) : <NaoSeAplica />}</p>
                        {melhor && <small>Menor preço</small>}
                        {celulaEditavel && p.fornecedorId && <Button variant="ghost" size="sm" aria-label={`Marcar indisponível · ${contexto}`}
                          onClick={() => aplicar(marcarIndisponivel(quote, p.id, item.id))}>Indisponível</Button>}
                      </>}
                </td>;
              })}
            </tr>;
          })}
          {!itens.length && <tr><td colSpan={participantes.length + 1}>{recorte ? "Nenhum item corresponde à busca." : "Nenhum item nesta cotação."}</td></tr>}
        </tbody>
        <tfoot>
          <tr>
            <th scope="row" className="quote-matrix__item">
              <Button variant="ghost" size="sm" aria-expanded={detalhes} aria-controls={`${baseId}-detalhes`} onClick={() => setDetalhes(v => !v)}>
                Subtotal e detalhes</Button>
            </th>
            {participantes.map(p => <td key={p.id}><strong>{reais(custos.get(p.id).subtotal)}</strong>
              <small>{p.contagens.ofertados.toLocaleString("pt-BR")} de {contar(todosItens.length, "item", "itens")} com oferta</small></td>)}
          </tr>
          {detalhes && <>
            {Object.entries(CAMPOS_CUSTO_FINAL).map(([chave, label]) => <tr key={chave}>
              <th scope="row" className="quote-matrix__item">{label}</th>
              {participantes.map(p => <td key={p.id}>{p.tipo === "convidado" && !p.participante.custoFinal ? <NaoSeAplica /> : termoCusto(p, chave)}</td>)}
            </tr>)}
            <tr><th scope="row" className="quote-matrix__item">Prazo de entrega</th>{participantes.map(p => <td key={p.id}>{prazo(p)}</td>)}</tr>
            <tr><th scope="row" className="quote-matrix__item">Pagamento</th>{participantes.map(p => <td key={p.id}>{p.participante.condicoesPagamento || "Não informado"}</td>)}</tr>
            {editavel && <tr><th scope="row" className="quote-matrix__item">Editar condições</th>{participantes.map(p => <td key={p.id}>
              {p.fornecedorId ? <>
                <Input label="Prazo (dias)" type="number" min="0" value={p.participante.prazoDias ?? ""} disabled={p.temDecisao}
                  onChange={e => aplicar(alterarCampoParticipante(quote, p.id, "prazoDias", e.target.value))} />
                <CommercialTerms proposal={p.participante} disabled={p.temDecisao} onChange={(campo, valor) => aplicar(alterarCampoParticipante(quote, p.id, campo, valor))} />
              </> : <NaoSeAplica />}
            </td>)}</tr>}
          </>}
          <tr>
            <th scope="row" className="quote-matrix__item">Custo final</th>
            {participantes.map(p => { const r = custos.get(p.id); return <td key={p.id}><strong>{r.complete ? reais(r.total) : r.subtotal > 0 ? "A revisar" : <NaoSeAplica />}</strong>
              {r.complete && !r.coberturaCompleta && <small>Cesta incompleta</small>}
              {mapa.menorTotalCompletoPropostaId === p.id && <small>Menor custo final entre cestas completas</small>}</td>; })}
          </tr>
        </tfoot>
      </table>
    </div>
    {detalhes && <div id={`${baseId}-detalhes`}><CostComparison quote={quote} supplierName={id => nomeFornecedor(id) || "Fornecedor"} /></div>}

    <Dialog open={Boolean(loteAberto)} onOpenChange={aberto => { if (!aberto) { setLoteAberto(null); setMotivoLote(""); } }} triggerRef={retornoDialogo}
      title="Marcar todos como indisponíveis?" footer={<>
        <Button variant="secondary" onClick={() => { setLoteAberto(null); setMotivoLote(""); }}>Cancelar</Button>
        <Button onClick={confirmarLote}>Marcar {loteAberto ? contar(itensParaMarcarEmLote(quote, loteAberto.participante.id, itensVisiveis).length, "item", "itens") : ""}</Button>
      </>}>
      {loteAberto && <div className="quote-matrix__dialog">
        <p>{contar(itensParaMarcarEmLote(quote, loteAberto.participante.id, itensVisiveis).length, "item editável", "itens editáveis")} de {rotulo(loteAberto.participante)} {itensParaMarcarEmLote(quote, loteAberto.participante.id, itensVisiveis).length === 1 ? "ficará" : "ficarão"} indisponíveis, e o preço dessas células será apagado. Itens que já viraram pedido ou já estão marcados não mudam.</p>
        {recorte && <p><strong>A busca está ativa:</strong> só os itens visíveis serão marcados.</p>}
        <p>O fornecedor continua participando da cotação. Você pode desfazer depois pelo menu do fornecedor.</p>
        <Textarea label="Motivo (opcional)" maxLength={MOTIVO_INDISPONIVEL_MAX} value={motivoLote} onChange={e => setMotivoLote(e.target.value)} />
      </div>}
    </Dialog>

    <Dialog open={Boolean(remocao)} onOpenChange={aberto => { if (!aberto) setRemocao(null); }} triggerRef={retornoDialogo}
      title="Remover fornecedor da cotação?" footer={<>
        <Button variant="secondary" onClick={() => setRemocao(null)}>Manter fornecedor</Button>
        <Button variant="danger" onClick={confirmarRemocao}>Remover fornecedor</Button>
      </>}>
      {remocao && <p>{rotulo(remocao)} e os preços dessa coluna saem do mapa ao salvar. Os preços dos outros fornecedores não mudam.</p>}
    </Dialog>
  </section>;
}
