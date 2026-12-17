import { Btn, Ic, Inp, Sel } from "../../../legacy/ui.jsx";
import { Button as StandardButton } from "../../../components/ui/button.jsx";
import { fmt } from "../../../legacy/format.js";
import { purchaseUnitOf } from "../unit-conversion.js";
import { dividirValorPorEtapa, quantidadePrincipal, validarRateioEtapas } from "../stage-split.js";
import "./item-stage-split.css";

const numero = valor => new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 4 }).format(Number(valor) || 0);
const percentual = (parte, total) => `${new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 1 }).format(total > 0 ? parte / total * 100 : 0)}%`;

// Divide um item do pedido entre etapas do orçamento, no mesmo item: a etapa
// principal (o seletor acima) fica com o restante. Mesmo padrão das remessas.
export function ItemStageSplit({ item, linhasOrc, onChange }) {
  const partes = Array.isArray(item.rateioEtapas) ? item.rateioEtapas : [];
  const unidade = purchaseUnitOf(item);
  const total = Number(item.qtd || 0);
  const nome = id => linhasOrc.find(linha => linha.id === id)?.descricao || "Etapa fora do orçamento atual";
  const atualizar = (indice, campo, valor) => onChange(partes.map((parte, k) => (k === indice ? { ...parte, [campo]: valor } : parte)));
  const opcoes = indice => {
    const usadas = new Set([item.orcNivel1Id, ...partes.filter((_, k) => k !== indice).map(parte => parte.orcNivel1Id)]);
    return [{ v: "", l: "Selecione a etapa" }, ...linhasOrc.filter(linha => !usadas.has(linha.id)).map(linha => ({ v: linha.id, l: linha.descricao }))];
  };
  const livres = linhasOrc.filter(linha => linha.id !== item.orcNivel1Id && !partes.some(parte => parte.orcNivel1Id === linha.id));

  if (!item.orcNivel1Id || !linhasOrc.length) return null;
  if (!partes.length) {
    return <div className="item-stage-split__start">
      <Btn size="sm" v="ghost" disabled={!livres.length} onClick={() => onChange([{ orcNivel1Id: "", qtd: "" }])}>
        <Ic n="plus"/> Dividir entre etapas
      </Btn>
      <p className="item-stage-split__note">Use quando o mesmo material atende várias etapas, como o aço da obra toda.</p>
    </div>;
  }

  const erro = validarRateioEtapas({ ...item, qtd: total, rateioEtapas: partes.filter(parte => parte.orcNivel1Id || parte.qtd !== "") });
  const principal = quantidadePrincipal({ ...item, rateioEtapas: partes });
  const valores = dividirValorPorEtapa({ ...item, qtd: total, rateioEtapas: partes }, total * Number(item.precoUnit || 0));
  const valorDe = id => valores.find(parte => parte.orcNivel1Id === id)?.valor || 0;
  const dividirIgualmente = () => {
    const etapas = partes.length + 1, cada = Math.floor(total / etapas * 10000) / 10000;
    onChange(partes.map(parte => ({ ...parte, qtd: String(cada) })));
  };

  return <fieldset className="item-stage-split">
    <legend>Divisão entre etapas</legend>
    <p className="item-stage-split__note">
      {nome(item.orcNivel1Id)} (etapa principal) fica com o restante: <b>{numero(principal)} {unidade}</b> · {percentual(principal, total)} · {fmt(valorDe(item.orcNivel1Id))}
    </p>
    {partes.map((parte, indice) => (
      <div key={indice} className="item-stage-split__row">
        <Sel label={`Etapa ${indice + 2}`} value={parte.orcNivel1Id || ""} onChange={v => atualizar(indice, "orcNivel1Id", v)} options={opcoes(indice)}/>
        <Inp label={`Qtd. (${unidade})`} type="number" min={0} value={parte.qtd} onChange={v => atualizar(indice, "qtd", v)}/>
        <StandardButton variant="secondary" type="button" onClick={() => onChange(partes.filter((_, k) => k !== indice))}>Remover etapa</StandardButton>
        {parte.orcNivel1Id && Number(parte.qtd) > 0 && <p className="item-stage-split__note">{percentual(Number(parte.qtd), total)} · {fmt(valorDe(parte.orcNivel1Id))}</p>}
      </div>
    ))}
    {erro && <p role="alert" className="item-stage-split__note">{erro}</p>}
    <div className="item-stage-split__actions">
      <Btn size="sm" v="ghost" disabled={!livres.length} onClick={() => onChange([...partes, { orcNivel1Id: "", qtd: "" }])}><Ic n="plus"/> Etapa</Btn>
      <Btn size="sm" v="ghost" disabled={!(total > 0)} onClick={dividirIgualmente}>Dividir igualmente</Btn>
    </div>
  </fieldset>;
}
