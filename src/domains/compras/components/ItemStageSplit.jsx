import { Btn, Ic, Inp, Sel } from "../../../legacy/ui.jsx";
import { purchaseUnitOf } from "../unit-conversion.js";
import { quantidadePrincipal, validarRateioEtapas } from "../stage-split.js";
import "./item-stage-split.css";

// Divide um item do pedido entre etapas do orçamento, no mesmo item: a etapa
// principal (o seletor acima) fica com o restante. Mesmo padrão das remessas.
export function ItemStageSplit({ item, linhasOrc, onChange }) {
  const partes = item.rateioEtapas || [];
  const unidade = purchaseUnitOf(item);
  if (!partes.length && !item.orcNivel1Id || linhasOrc.length < 2) return null;
  const nova = () => onChange([...partes, { orcNivel1Id: "", qtd: "" }]);
  if (!partes.length) return <Btn size="sm" v="ghost" onClick={nova}><Ic n="plus"/> Dividir entre etapas</Btn>;
  const atualizar = (indice, campo, valor) => onChange(partes.map((parte, k) => (k === indice ? { ...parte, [campo]: valor } : parte)));
  const opcoes = [{ v: "", l: "Selecione a etapa" }, ...linhasOrc.filter(linha => linha.id !== item.orcNivel1Id).map(linha => ({ v: linha.id, l: linha.descricao }))];
  const erro = validarRateioEtapas({ ...item, rateioEtapas: partes.filter(parte => parte.orcNivel1Id || parte.qtd) });
  return <fieldset className="item-stage-split">
    <legend>Divisão entre etapas</legend>
    <p className="item-stage-split__note">A etapa principal fica com o restante: <b>{quantidadePrincipal(item).toLocaleString("pt-BR")} {unidade}</b></p>
    {partes.map((parte, indice) => <div key={indice} className="item-stage-split__row">
      <Sel label={`Etapa ${indice + 2}`} value={parte.orcNivel1Id} onChange={v => atualizar(indice, "orcNivel1Id", v)} options={opcoes}/>
      <Inp label={`Qtd. (${unidade})`} type="number" value={parte.qtd} onChange={v => atualizar(indice, "qtd", v)}/>
      <Btn size="sm" v="ghost" onClick={() => onChange(partes.filter((_, k) => k !== indice))}>Remover etapa</Btn>
    </div>)}
    {erro && <p role="alert" className="item-stage-split__note">{erro}</p>}
    <Btn size="sm" v="ghost" onClick={nova}><Ic n="plus"/> Etapa</Btn>
  </fieldset>;
}
