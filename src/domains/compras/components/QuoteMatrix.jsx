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
 *   necessidade      texto opcional já formatado da data necessária (ex.: "20/01/2027"),
 *                    mostrado sob cada item. Sem o dado, nada é exibido.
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
  adicionarParticipante, alterarCampoParticipante, alternarSelecao, bloqueioRemocao, definirMotivoIndisponivel, definirPreco,
  desfazerIndisponivel, desfazerLote, itemEditavel, itensParaMarcarEmLote, limparSelecaoDoItem, lotesDoParticipante,
  marcarIndisponivel, marcarTodosIndisponiveis, menoresCustosFinais, MOTIVO_INDISPONIVEL_MAX, ofertaApta, participantesVisiveis,
  removerParticipante, ROTULOS_ESTADO_PARTICIPANTE, TOM_ESTADO_PARTICIPANTE, selecaoSemIndisponiveis, selecionarItensDisponiveis, trocarFornecedor,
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
  itensVisiveis = null, readOnly = false, novoId = novoIdPadrao, supplierRating = null, necessidade = "",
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
  const [celula, setCelula] = useState(null);
  const [motivoCelula, setMotivoCelula] = useState("");
  const [focoPendente, setFocoPendente] = useState("");
  const gravada = useRef(quote); // Como a cotação estava ao abrir; o formulário monta uma matriz por abertura.
  const raiz = useRef(null);
  const botaoAdicionar = useRef(null);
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
  const materialDe = item => materiais.find(m => String(m.id) === String(item.materialId));
  const nomeItem = item => materialDe(item)?.descricao || item.descricaoRef || "Material";
  const usados = new Set(participantes.map(p => p.fornecedorId).filter(Boolean));

  // Trocar "Indisponível" por "Desfazer" desmonta o botão usado: o foco segue para o
  // controle equivalente da mesma célula, sem voltar ao começo da página.
  useEffect(() => {
    if (!focoPendente) return;
    const alvo = [...(raiz.current?.querySelectorAll("[data-foco]") || [])].find(el => el.dataset.foco === focoPendente && !el.disabled);
    if (!alvo) return;
    (focoPendente.startsWith("fornecedor:") ? alvo.closest("th") : alvo).scrollIntoView?.({ block: "nearest", inline: "nearest" });
    alvo.focus({ preventScroll: true });
    setFocoPendente("");
  }, [focoPendente, participantes, selecao]);

  const aplicar = proxima => { if (editavel) onChange(proxima); };
  const adicionar = () => {
    const resultado = adicionarParticipante(quote, { id: novoId() });
    if (!resultado.ok) { setAviso(resultado.reason); return; }
    aplicar(resultado.quote);
    setFocoPendente(`fornecedor:${resultado.participante.id}`);
    setAviso("Nova coluna de fornecedor adicionada. Escolha o fornecedor.");
  };
  const trocar = (p, fornecedorId) => {
    const resultado = trocarFornecedor(quote, p.id, fornecedorId, gravada.current);
    if (!resultado.ok) { setAviso(resultado.reason); return; }
    aplicar(resultado.quote);
    if (fornecedorId) setAviso(""); // O pedido de escolher o fornecedor já foi atendido.
  };
  // O menu passa por baixo da coluna fixa do item: ao abrir, a tabela rola até ele aparecer inteiro.
  const mostrarMenu = evento => {
    const menu = evento.target;
    if (menu.open && menu.matches(".record-more")) menu.querySelector(":scope > div")?.scrollIntoView?.({ block: "nearest", inline: "nearest" });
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
    if (r.conflitos) partes.push(`${contar(r.conflitos, "item já escolhido para outro fornecedor ficou como estava", "itens já escolhidos para outro fornecedor ficaram como estavam")}`);
    if (r.inelegiveis) partes.push(`${contar(r.inelegiveis, "item sem oferta apta", "itens sem oferta apta")}`);
    setAviso(`${partes.join(" · ")}. Confirme na decisão do mapa.`);
  };
  const aplicarMarcas = proxima => {
    aplicar(proxima);
    if (!comSelecao) return;
    const limpa = selecaoSemIndisponiveis(proxima, selecao);
    if (Object.keys(limpa).length !== Object.keys(selecao).length) onSelecaoChange(limpa);
  };
  const marcarCelula = (p, item, motivo = "") => {
    aplicarMarcas(marcarIndisponivel(quote, p.id, item.id, { motivo }));
    setFocoPendente(`desfazer:${p.id}:${item.id}`);
    setAviso(`${nomeItem(item)} marcado como indisponível para ${rotulo(p)}.`);
  };
  // Célula com preço preenchido só é marcada depois de confirmar que o preço será apagado.
  const pedirMarcacao = (p, item, evento) => {
    const digitado = p.participante.precos?.[item.id];
    if (digitado == null || String(digitado).trim() === "" || Number(digitado) === 0) { marcarCelula(p, item); return; }
    retornoDialogo.current = evento.currentTarget;
    setMotivoCelula("");
    setCelula({ participante: p, item, preco: Number(digitado) });
  };
  const editarMotivo = (p, item, motivo, evento) => {
    retornoDialogo.current = evento.currentTarget;
    setMotivoCelula(motivo);
    setCelula({ participante: p, item, somenteMotivo: true });
  };
  const confirmarCelula = () => {
    const { participante: p, item, somenteMotivo } = celula;
    if (somenteMotivo) {
      aplicar(definirMotivoIndisponivel(quote, p.id, item.id, motivoCelula));
      setAviso(`Motivo atualizado em ${nomeItem(item)} para ${rotulo(p)}.`);
    } else marcarCelula(p, item, motivoCelula);
    setCelula(null);
  };
  const desfazerCelula = (p, item) => {
    aplicar(desfazerIndisponivel(quote, p.id, item.id));
    setFocoPendente(`preco:${p.id}:${item.id}`);
    setAviso(`${nomeItem(item)} voltou a aguardar preço de ${rotulo(p)}.`);
  };
  const confirmarLote = () => {
    const { participante } = loteAberto;
    const r = marcarTodosIndisponiveis(quote, participante.id, { itemIds: itensVisiveis, motivo: motivoLote, loteId: novoId() });
    aplicarMarcas(r.quote);
    setAviso(`${contar(r.marcados, "item marcado", "itens marcados")} como indisponível para ${rotulo(participante)}.`);
    setLoteAberto(null); setMotivoLote("");
  };
  const confirmarRemocao = () => {
    const r = removerParticipante(quote, remocao.id);
    if (!r.ok) { setAviso(r.reason); setRemocao(null); return; }
    aplicar(r.quote);
    if (comSelecao) onSelecaoChange(Object.fromEntries(Object.entries(selecao).filter(([, pid]) => String(pid) !== String(remocao.id))));
    retornoDialogo.current = botaoAdicionar.current;
    setAviso(`${rotulo(remocao)} saiu da cotação. Os preços dos outros fornecedores não mudaram.`);
    setRemocao(null);
  };

  const custos = new Map(participantes.map(p => [p.id, custoFinalDaProposta(quote, p.participante)]));
  const menoresCustos = menoresCustosFinais(quote);
  const semPrazo = p => p.participante.prazoDias == null || p.participante.prazoDias === "";
  const prazo = p => (semPrazo(p) ? "Prazo não informado" : contar(Number(p.participante.prazoDias), "dia", "dias"));
  const semOferta = p => p.emRevisao || !p.contagens.ofertados;
  // Quem recusou tudo mostra traço nas condições; quem ainda vai responder mantém o que já foi digitado.
  const semCondicao = (p, vazia) => p.estado === "indisponivel_total" || (vazia && semOferta(p));
  const lote = loteAberto ? itensParaMarcarEmLote(quote, loteAberto.participante.id, itensVisiveis) : [];
  const lotePrecos = loteAberto ? lote.filter(id => precoDaProposta(quote, loteAberto.participante.participante, id) > 0).length : 0;
  const termoCusto = (p, chave) => {
    const r = custos.get(p.id);
    const vazia = r.missing.includes(chave);
    if (p.emRevisao || semCondicao(p, vazia)) return <NaoSeAplica />;
    if (vazia) return "Não informado";
    if (r.invalid.includes(chave)) return "Valor inválido";
    return reais(p.participante.custoFinal?.[chave]);
  };

  return <section ref={raiz} className="quote-matrix" aria-labelledby={`${baseId}-titulo`}>
    <header className="quote-matrix__top">
      <h3 id={`${baseId}-titulo`}>Fornecedores ({participantes.length.toLocaleString("pt-BR")})</h3>
      {editavel && <Button ref={botaoAdicionar} variant="secondary" onClick={adicionar}>+ Adicionar fornecedor</Button>}
    </header>
    {usados.size < 2 && <p className="quote-matrix__note">A cotação precisa de ao menos 2 fornecedores diferentes para ser salva.</p>}
    {recorte && <p className="quote-matrix__note">Mostrando {itens.length.toLocaleString("pt-BR")} de {contar(todosItens.length, "item", "itens")}. A busca não altera o que é gravado.</p>}
    <p className="sr-only" role="status" aria-live="polite">{aviso}</p>
    {aviso && <p className="quote-matrix__note" aria-hidden="true">{aviso}</p>}

    <div className="quote-matrix__scroll" data-selecao={comSelecao || undefined} role="region" aria-label="Mapa de propostas por item e fornecedor" tabIndex={0} onToggleCapture={mostrarMenu}>
      <table className="arcd-data-table__table quote-matrix__table">
        <thead className="arcd-sticky-table-header-cells"><tr>
          <th scope="col" className="quote-matrix__item">Item e quantidade de referência</th>
          {participantes.map((p, indice) => {
            const bloqueio = bloqueioRemocao(quote, p.id);
            const lotes = lotesDoParticipante(quote, p.id);
            const bloqueioLote = !p.fornecedorId ? "escolha o fornecedor." : p.emRevisao ? "revise a resposta recebida."
              : itensParaMarcarEmLote(quote, p.id, itensVisiveis).length ? "" : "nenhum item a marcar.";
            const travado = !editavel || p.temDecisao || p.emRevisao;
            return <th key={p.id} scope="col" className="quote-matrix__supplier">
              <div className="quote-matrix__supplier-head">
                {travado ? <strong>{rotulo(p)}</strong>
                  : <Select data-foco={`fornecedor:${p.id}`}
                    label={`Fornecedor ${indice + 1}`} value={p.fornecedorId} onChange={e => trocar(p, e.target.value)}
                    placeholder="Selecione o fornecedor"
                    options={fornecedores.filter(f => String(f.id) === p.fornecedorId || !usados.has(String(f.id))).map(f => ({ value: f.id, label: f.nome }))} />}
                <RecordMore label={`Mais ações de ${rotulo(p)}`}>
                  {editavel && <Button variant="ghost" size="sm" disabled={Boolean(bloqueioLote)}
                    onClick={e => { fecharMenu(e); setMotivoLote(""); setLoteAberto({ participante: p }); }}>Marcar todos como indisponíveis</Button>}
                  {editavel && bloqueioLote && <small>Marcação bloqueada: {bloqueioLote}</small>}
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
              <small className="quote-matrix__extra">{semCondicao(p, semPrazo(p)) ? "Prazo —" : prazo(p)}{supplierRating ? ` · Nota ${supplierRating(p.fornecedorId) || "sem histórico"}` : ""}</small>
              {/* Sem item disponível o botão some, mas guarda a altura: os títulos das colunas ficam na mesma linha entre fornecedores. */}
              {comSelecao && <Button variant="ghost" size="sm" data-vazio={itens.some(item => itemEditavel(quote, item.id) && ofertaApta(quote, p.participante, item.id)) ? undefined : true} aria-label={`Selecionar itens disponíveis${recorte ? " na busca" : ""} · ${rotulo(p)}`}
                onClick={() => selecionarDisponiveis(p)}>Selecionar itens disponíveis{recorte ? " na busca" : ""}</Button>}
              <div className="quote-matrix__slots quote-matrix__slots--head" aria-hidden="true">
                {comSelecao && <span>Escolha</span>}<span>Qtd. ref.</span><span>Unitário</span><span>Total</span>
              </div>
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
                {materialDe(item)?.codigo && <small>{materialDe(item).codigo}</small>}
                <small>{quantidade(qtd)} {unidade}{decidido ? " · pedido gerado" : ""}</small>
                {necessidade && <small>Necessidade: {necessidade}</small>}
                {comSelecao && escolha && !decidido && <Button variant="ghost" size="sm" aria-label={`Deixar pendente · ${nome}`}
                  onClick={() => { onSelecaoChange(limparSelecaoDoItem(selecao, item.id)); setFocoPendente(`escolha:${item.id}`); }}>Deixar pendente</Button>}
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
                  <div className="quote-matrix__slots">
                    {comSelecao && <label className="quote-matrix__choice">
                      <ChoiceControl type="radio" name={`${baseId}-escolha-${item.id}`} checked={decisaoDaqui || escolha === p.id}
                        data-foco={apta ? `escolha:${item.id}` : undefined}
                        disabled={decidido || !apta} aria-label={`Escolher ${contexto}`}
                        onChange={() => onSelecaoChange(alternarSelecao(quote, selecao, item.id, p.id))} />
                      <span aria-hidden="true">{decisaoDaqui ? "Pedido gerado" : escolha === p.id ? (apta ? "Escolhido" : "Sem oferta") : "Escolher"}</span>
                    </label>}
                    <p className="quote-matrix__slot"><span className="quote-matrix__slot-label">Qtd. ref. </span>{quantidade(qtd)} {unidade}</p>
                    <div className="quote-matrix__slot">
                      {p.emRevisao ? "Aguardando revisão"
                        : indisponivel ? <strong>Indisponível</strong>
                          : <><span className="quote-matrix__slot-label">Unitário </span>
                            {celulaEditavel && p.fornecedorId
                              ? <Input data-foco={`preco:${p.id}:${item.id}`} aria-label={`Unitário (R$) · ${contexto}`} type="number" min="0" step="0.0001" inputMode="decimal"
                                value={p.participante.precos?.[item.id] ?? ""} placeholder="Sem preço"
                                onChange={e => aplicar(definirPreco(quote, p.id, item.id, e.target.value))} />
                              : preco > 0 ? reais(preco) : "Sem preço"}</>}
                    </div>
                    <p className="quote-matrix__slot"><span className="quote-matrix__slot-label">Total </span>{!p.emRevisao && preco > 0 && qtd > 0 ? reais(preco * qtd) : <NaoSeAplica />}</p>
                  </div>
                  {!p.emRevisao && indisponivel && marca?.motivo && <small>Motivo: {marca.motivo}</small>}
                  {!p.emRevisao && indisponivel && marca?.origem === "fornecedor" && <small>Informado pelo fornecedor</small>}
                  {(melhor || (celulaEditavel && p.fornecedorId)) && <div className="quote-matrix__actions">
                    {melhor && <small className="quote-matrix__best">Menor preço</small>}
                    {!(celulaEditavel && p.fornecedorId) ? null : indisponivel ? <>
                      <Button variant="ghost" size="sm" data-foco={`desfazer:${p.id}:${item.id}`} aria-label={`Desfazer indisponível · ${contexto}`}
                        onClick={() => desfazerCelula(p, item)}>Desfazer</Button>
                      {marca?.origem !== "fornecedor" && <Button variant="ghost" size="sm" aria-label={`${marca?.motivo ? "Editar" : "Informar"} motivo · ${contexto}`}
                        onClick={e => editarMotivo(p, item, marca?.motivo || "", e)}>{marca?.motivo ? "Editar motivo" : "Informar motivo"}</Button>}
                    </> : <Button variant="ghost" size="sm" aria-label={`Marcar indisponível · ${contexto}`}
                      onClick={e => pedirMarcacao(p, item, e)}>Indisponível</Button>}
                  </div>}
                </td>;
              })}
            </tr>;
          })}
          {!itens.length && <tr><td colSpan={participantes.length + 1}>{recorte ? "Nenhum item corresponde à busca." : "Nenhum item nesta cotação."}</td></tr>}
        </tbody>
        <tfoot>
          <tr>
            <th scope="row" className="quote-matrix__item">
              <Button variant="ghost" size="sm" aria-expanded={detalhes} aria-controls={detalhes ? `${baseId}-detalhes` : undefined} onClick={() => setDetalhes(v => !v)}>
                Subtotal e detalhes</Button>
            </th>
            {participantes.map(p => <td key={p.id}>{p.emRevisao ? "Aguardando revisão" : semOferta(p) ? <NaoSeAplica /> : <strong>{reais(custos.get(p.id).subtotal)}</strong>}
              <small>{p.contagens.ofertados.toLocaleString("pt-BR")} de {contar(todosItens.length, "item", "itens")} com oferta</small></td>)}
          </tr>
          {detalhes && <>
            {Object.entries(CAMPOS_CUSTO_FINAL).map(([chave, label]) => <tr key={chave}>
              <th scope="row" className="quote-matrix__item">{label}</th>
              {participantes.map(p => <td key={p.id}>{termoCusto(p, chave)}</td>)}
            </tr>)}
            <tr><th scope="row" className="quote-matrix__item">Prazo de entrega</th>{participantes.map(p => <td key={p.id}>{semCondicao(p, semPrazo(p)) ? <NaoSeAplica /> : prazo(p)}</td>)}</tr>
            <tr><th scope="row" className="quote-matrix__item">Pagamento</th>{participantes.map(p => <td key={p.id}>{semCondicao(p, !p.participante.condicoesPagamento) ? <NaoSeAplica /> : p.participante.condicoesPagamento || "Não informado"}</td>)}</tr>
            {editavel && <tr><th scope="row" className="quote-matrix__item">Editar condições</th>{participantes.map(p => <td key={p.id}>
              {p.fornecedorId ? <div role="group" className="quote-matrix__conditions" aria-label={`Condições de ${rotulo(p)}`}>
                <Input label="Prazo (dias)" type="number" min="0" value={p.participante.prazoDias ?? ""} disabled={p.temDecisao || p.emRevisao}
                  onChange={e => aplicar(alterarCampoParticipante(quote, p.id, "prazoDias", e.target.value))} />
                <CommercialTerms proposal={p.participante} disabled={p.temDecisao || p.emRevisao} onChange={(campo, valor) => aplicar(alterarCampoParticipante(quote, p.id, campo, valor))} />
              </div> : <NaoSeAplica />}
            </td>)}</tr>}
          </>}
          <tr>
            <th scope="row" className="quote-matrix__item">Custo final da proposta</th>
            {participantes.map(p => {
              const r = custos.get(p.id);
              if (semOferta(p)) return <td key={p.id}><NaoSeAplica /></td>;
              const falta = [...r.missing, ...r.invalid].map(chave => CAMPOS_CUSTO_FINAL[chave]);
              return <td key={p.id}><strong>{r.complete ? reais(r.total) : "A revisar"}</strong>
                {falta.length > 0 && <small>Falta conferir: {falta.join(", ")}</small>}
                {!r.coberturaCompleta && <small>Cesta incompleta: valor só dos itens ofertados</small>}
                {menoresCustos.has(p.id) && <small className="quote-matrix__best">Menor custo final entre cestas completas</small>}</td>;
            })}
          </tr>
        </tfoot>
      </table>
    </div>
    {detalhes && <div id={`${baseId}-detalhes`}><CostComparison quote={quote} supplierName={id => nomeFornecedor(id) || "Fornecedor"} /></div>}

    <Dialog open={Boolean(loteAberto)} onOpenChange={aberto => { if (!aberto) { setLoteAberto(null); setMotivoLote(""); } }} triggerRef={retornoDialogo}
      title="Marcar todos como indisponíveis?" footer={<>
        <Button variant="secondary" onClick={() => { setLoteAberto(null); setMotivoLote(""); }}>Cancelar</Button>
        <Button onClick={confirmarLote}>Marcar {loteAberto ? contar(lote.length, "item", "itens") : ""}</Button>
      </>}>
      {loteAberto && <div className="quote-matrix__dialog">
        <p>{contar(lote.length, "item editável", "itens editáveis")} de {rotulo(loteAberto.participante)} {lote.length === 1 ? "ficará indisponível" : "ficarão indisponíveis"}. Itens que já viraram pedido ou já estão marcados não mudam.</p>
        {lotePrecos > 0 && <p><strong>{contar(lotePrecos, "preço preenchido será apagado", "preços preenchidos serão apagados")}.</strong> Desfazer a marcação não traz os preços de volta.</p>}
        {recorte && <p><strong>A busca está ativa:</strong> só os itens visíveis serão marcados.</p>}
        <p>O fornecedor continua participando da cotação. Você pode desfazer depois pelo menu do fornecedor.</p>
        <Textarea label="Motivo (opcional)" maxLength={MOTIVO_INDISPONIVEL_MAX} value={motivoLote} onChange={e => setMotivoLote(e.target.value)} />
      </div>}
    </Dialog>

    <Dialog open={Boolean(celula)} onOpenChange={aberto => { if (!aberto) setCelula(null); }} triggerRef={retornoDialogo}
      title={celula?.somenteMotivo ? "Motivo da indisponibilidade" : "Marcar item como indisponível?"} footer={<>
        <Button variant="secondary" onClick={() => setCelula(null)}>Cancelar</Button>
        <Button onClick={confirmarCelula}>{celula?.somenteMotivo ? "Aplicar motivo" : "Marcar indisponível"}</Button>
      </>}>
      {celula && <div className="quote-matrix__dialog">
        <p>{nomeItem(celula.item)} · {rotulo(celula.participante)}</p>
        {!celula.somenteMotivo && <p>O preço preenchido ({reais(celula.preco)}) será apagado desta célula. Desfazer a marcação não traz o preço de volta.</p>}
        <Textarea label="Motivo (opcional)" maxLength={MOTIVO_INDISPONIVEL_MAX} value={motivoCelula} onChange={e => setMotivoCelula(e.target.value)} />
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
