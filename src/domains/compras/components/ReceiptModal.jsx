import {UNCONFIRMED_COMMAND} from '../../../features/workflow/command-attempt.js';
import {HelpButton} from '../../../features/help/HelpButton.jsx';
import {useHelpTopic} from '../../../features/help/HelpContext.jsx';
import { useState, useRef } from "react";
import { ScopeNote } from "../../../design-system/patterns/ScopeNote.jsx";
import { Input } from "../../../design-system/primitives/Input.jsx";
import { Btn, Ic, Modal } from "../../../legacy/ui.jsx";
import { fmt } from "../../../legacy/format.js";
import { saldoPagamentoPedido, statusPagamentoPedido } from "../calculations";
import { quantidadesQueFaltam, validarRecebimento } from "../receipt";
import { hasValidUnitConversion, purchaseUnitOf, referenceQuantityOf } from "../unit-conversion";

const quantidadePtBr = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 4 });

// R6: o mesmo modal para "Receber" (Compras) e "Chegou" (tela da obra). Já vem
// preenchido com tudo o que falta; quem recebeu só uma parte ajusta aqui.
export function ModalRecebimento({ pedido, onClose, onReceber, nomeMat, nomeForn, obraNome, notice = null, titulo = "", attempt = null }) {
  useHelpTopic("cmp","cmp_recebimentos",20);
  const [salvando,setSalvando]=useState(false);
  const lock=useRef(false),[error,setError]=useState('');
  const [erroItem, setErroItem] = useState(null);
  const retomando = Boolean(attempt?.command);
  const [qtds, setQtds] = useState(() =>
    Object.fromEntries(Object.entries(attempt?.command?.payload?.receivedQuantities||quantidadesQueFaltam(pedido)).map(([id, falta]) => [id, String(falta)]))
  );

  const confirmar = async () => {
    if (lock.current) return;
    const validacao = retomando ? null : validarRecebimento(pedido, qtds);
    if (validacao && !validacao.ok) {
      const item = pedido.itens.find(linha => linha.id === validacao.itemId);
      if (item) {
        setError('');
        setErroItem({ id: item.id, message: `${nomeMat(item.materialId)}. ${validacao.erro}` });
      } else {
        setErroItem(null);
        setError(validacao.erro);
      }
      return;
    }
    lock.current = true;
    setSalvando(true);
    setError('');
    setErroItem(null);
    try {
      const result = await onReceber(pedido, qtds);
      if (result?.ok === false) setError(result.reason || 'Recebimento não confirmado. Confira o aviso e mantenha esta ficha aberta.');
    } catch {
      setError(UNCONFIRMED_COMMAND);
    } finally {
      lock.current = false;
      setSalvando(false);
    }
  };

  const set = (id, v) => {
    setQtds(q => ({ ...q, [id]: v }));
    if (erroItem?.id === id) setErroItem(null);
  };

  const linhas = pedido.itens.map(i => {
    const falta = Number(i.qtd) - Number(i.qtdRecebida || 0);
    const chegou = Number(qtds[i.id] || 0);
    return { ...i, falta, chegou, excede: chegou > falta + 1e-6 };
  });

  const quantidadeInvalida = linhas.some(l => !Number.isFinite(l.chegou) || l.chegou < 0);
  const valorTotal = linhas.reduce((s,l) => s + l.chegou * Number(l.precoUnit||0), 0);

  return (
    <Modal title={titulo||`Receber - ${pedido.numero}`} onClose={()=>!salvando&&onClose()} wide panelClass="purchase-form-panel" footer={<>
      {error&&<p className="arcd-dialog__error" role="alert">{error}</p>}
      <Btn v="ghost" onClick={onClose} disabled={salvando}>Cancelar</Btn>
      <Btn onClick={confirmar} loading={salvando&&"Confirmando…"} disabled={salvando || (!retomando && (quantidadeInvalida || !linhas.some(l=>l.chegou>0)))}>
        <Ic n="check"/> Dar entrada no estoque
      </Btn>
    </>}>
      <HelpButton pageId="cmp" allowedTabs={["cmp"]}/>
      {!salvando&&attempt?.command&&<p role="status">{UNCONFIRMED_COMMAND}</p>}
      <fieldset disabled={salvando} className="mrc-dialog-fields">
        {obraNome&&<ScopeNote title="Obra que recebe o material">{obraNome}</ScopeNote>}
        {retomando ? (attempt.command.payload.stockEntries || []).map(entry => (
          <Input key={entry.id} label={`Chegou agora (${entry.unidadeCompra}) · ${nomeMat(entry.materialId)}`}
            type="number" value={entry.qtdCompra} disabled description="Quantidade da confirmação original."/>
        )) : <>
        <div style={{background:"var(--arcd-surface-muted)",border:"var(--arcd-border-width) solid var(--arcd-border-default)",borderRadius:"var(--arcd-radius-control)",padding:"var(--arcd-space-2) var(--arcd-space-3)"}}>
          <p style={{fontSize:"var(--arcd-type-body)",fontWeight:"var(--arcd-font-weight-semibold)",color:"var(--arcd-text-primary)"}}>{nomeForn(pedido.fornecedorId)}</p>
          <p style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-secondary)",marginTop:"var(--arcd-space-half)"}}>
            Informe quanto chegou. Em uma entrega parcial, o saldo continua em aberto.
          </p>
          {/* Conferência de pagamento: informa, não bloqueia (compra a prazo é o caso normal). */}
          <p className="purchase-receipt-payment" data-pago={statusPagamentoPedido(pedido)==="pago"||undefined}
             style={{fontSize:"var(--arcd-type-label)",marginTop:"var(--arcd-space-1)",fontWeight:"var(--arcd-font-weight-semibold)",color:statusPagamentoPedido(pedido)==="pago"?"var(--arcd-success-text)":"var(--arcd-warning-text)"}}>
            {statusPagamentoPedido(pedido)==="pago"?"Pagamento: quitado.":`Pagamento: ${fmt(saldoPagamentoPedido(pedido))} em aberto. O recebimento não depende dele.`}
          </p>
        </div>

        {linhas.map(l => (
          <div key={l.id} style={{
            background: l.excede ? "color-mix(in srgb, var(--arcd-danger-text) 3%, transparent)" : "var(--arcd-surface-card)",
            border:`var(--arcd-border-width) solid ${l.excede ? "var(--arcd-danger-text)" : "var(--arcd-border-default)"}`,
            borderRadius:"var(--arcd-radius-control)", padding:"var(--arcd-space-2) var(--arcd-space-3)",
          }}>
            <p className="brk" style={{fontSize:"var(--arcd-type-body)",fontWeight:"var(--arcd-font-weight-semibold)",color:"var(--arcd-text-primary)"}}>{nomeMat(l.materialId)}</p>
            <p style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-secondary)",marginTop:"var(--arcd-space-half)",marginBottom:"var(--arcd-space-2)"}}>
              Pedido: {quantidadePtBr.format(l.qtd)} {purchaseUnitOf(l)}
              {Number(l.qtdRecebida) > 0 && ` · já recebido: ${quantidadePtBr.format(l.qtdRecebida)}`}
              {l.falta > 0 && ` · falta: ${quantidadePtBr.format(l.falta)}`}
              {` · saldo após esta entrada: ${quantidadePtBr.format(Math.max(0,l.falta-l.chegou))} ${purchaseUnitOf(l)}`}
            </p>
            <Input label={`Chegou agora (${purchaseUnitOf(l)})`} type="number" inputMode="decimal" min="0" step="any" disabled={salvando}
                   value={qtds[l.id]??''} onChange={event=>set(l.id, event.target.value)} error={erroItem?.id===l.id?erroItem.message:''}/>
            {hasValidUnitConversion(l)&&purchaseUnitOf(l)!==String(l.unidadeRef||"").toUpperCase()&&<p style={{fontSize:"var(--arcd-type-caption)",color:"var(--arcd-text-secondary)",marginTop:"var(--arcd-space-1)"}}>{quantidadePtBr.format(l.chegou)} {purchaseUnitOf(l)} equivalem a {quantidadePtBr.format(referenceQuantityOf(l,l.chegou))} {l.unidadeRef} no estoque.</p>}
            {l.excede && (
              <p style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-danger-text)",marginTop:"var(--arcd-space-1)",fontWeight:"var(--arcd-font-weight-semibold)"}}>
                Quantidade acima do saldo. Confira a diferença com o fornecedor; o registro pode continuar com o que realmente chegou.
              </p>
            )}
          </div>
        ))}

        <div style={{background:"color-mix(in srgb, var(--arcd-success-text) 4%, transparent)",border:"1.5px solid var(--arcd-success-text)",
                     borderRadius:"var(--arcd-radius-control)",padding:"var(--arcd-space-2) var(--arcd-space-3)"}}>
          <p style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-secondary)"}}>
            Valor dos materiais desta entrada
          </p>
          <p style={{fontSize:"var(--arcd-type-card-title)",fontWeight:"var(--arcd-font-weight-semibold)",color:"var(--arcd-success-text)",marginTop:"var(--arcd-space-half)",
                     fontFamily:"var(--arcd-font-sans)"}}>{fmt(valorTotal)}</p>
          <p style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-secondary)",marginTop:"var(--arcd-space-1)",lineHeight:"var(--arcd-line-height-normal)"}}>
            Esta ação confirma a chegada física e atualiza o estoque.
            O pagamento é acompanhado separadamente; receber não registra uma saída financeira.
          </p>
        </div>

        </>}
      </fieldset>
      {notice}
    </Modal>
  );
}
