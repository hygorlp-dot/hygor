import { useEffect, useRef } from "react";
import { Btn, Ic, Inp, Sel } from "../../../legacy/ui.jsx";
import { uid } from "../../../legacy/format.js";
import { purchaseUnitOf } from "../unit-conversion.js";
import { dividirCentavosPorEtapa, quantidadePrincipal, rateioHerdado, validarRateioEtapas } from "../stage-split.js";
import "./item-stage-split.css";

const qtd = valor => Number(valor || 0).toLocaleString("pt-BR", { maximumFractionDigits: 3 });
const arredondar = (valor, casas) => String(Math.round(valor * 10 ** casas) / 10 ** casas);

// Divide um item do pedido entre etapas do orçamento, no mesmo item: a etapa
// principal (o seletor acima) fica com o restante. Mesmo padrão das remessas.
export function ItemStageSplit({ item, linhasOrc, onChange }) {
  const partes = item.rateioEtapas || [];
  const caixa = useRef(null), focar = useRef(false);
  // Ao abrir a divisão ou acrescentar uma etapa, o foco vai para a nova linha.
  useEffect(() => {
    if (focar.current) caixa.current?.querySelector(".item-stage-split__row:last-of-type select")?.focus();
    focar.current = false;
  });
  if ((!partes.length && !item.orcNivel1Id) || linhasOrc.length < 2) return null;
  const unidade = purchaseUnitOf(item);
  const nome = id => linhasOrc.find(linha => linha.id === id)?.descricao || "Etapa";
  const nova = () => { focar.current = true; onChange([...partes, { id: uid(), orcNivel1Id: "", qtd: "" }]); };
  if (!partes.length) return <Btn size="sm" v="ghost" onClick={nova}><Ic n="plus"/> Dividir entre etapas</Btn>;
  const atualizar = (indice, campos) => onChange(partes.map((parte, k) => (k === indice ? { ...parte, ...campos } : parte)));
  // Cada lista esconde a etapa principal e as etapas já escolhidas nas outras linhas.
  const opcoes = indice => [{ v: "", l: "Selecione a etapa" }, ...linhasOrc
    .filter(linha => linha.id !== item.orcNivel1Id && !partes.some((parte, k) => k !== indice && parte.orcNivel1Id === linha.id))
    .map(linha => ({ v: linha.id, l: linha.descricao }))];
  const erro = validarRateioEtapas({ ...item, rateioEtapas: partes.filter(parte => parte.orcNivel1Id || parte.qtd) });
  const principal = quantidadePrincipal(item), total = Number(item.qtd ?? item.quantidade ?? 0);
  // A quantidade é o dado gravado; o % é outra forma de preencher. O % digitado
  // só é mostrado enquanto ainda corresponde à quantidade e ao total do item.
  const pct = parte => parte.pct !== undefined && Math.abs(total * Number(parte.pct) / 100 - Number(parte.qtd)) < 1e-3 ? parte.pct
    : total > 0 && parte.qtd !== "" ? arredondar(Number(parte.qtd) / total * 100, 2) : "";
  return <fieldset ref={caixa} className="item-stage-split">
    <legend>Divisão entre etapas</legend>
    <p className="item-stage-split__note" data-tone={principal > 0 ? undefined : "warning"}>
      {nome(item.orcNivel1Id)} (principal): <b>{qtd(principal)} {unidade}</b>{total > 0 ? ` (${qtd(principal / total * 100)}%)` : ""} · {qtd(total - principal)} de {qtd(total)} {unidade} nas outras etapas
    </p>
    {partes.map((parte, indice) => {
      const etapa = parte.orcNivel1Id ? nome(parte.orcNivel1Id) : `etapa ${indice + 2}`;
      return <div key={parte.id || indice} className="item-stage-split__row">
        <Sel label={`Etapa ${indice + 2}`} value={parte.orcNivel1Id} onChange={v => atualizar(indice, { orcNivel1Id: v })} options={opcoes(indice)}/>
        <Inp label={`Qtd. ${indice + 2} (${unidade})`} type="number" value={parte.qtd} onChange={v => atualizar(indice, { qtd: v, pct: undefined })}/>
        <Inp label={`% ${indice + 2}`} type="number" value={pct(parte)} onChange={v => atualizar(indice, { pct: v, qtd: v === "" ? "" : arredondar(total * Number(v) / 100, 4) })}/>
        <Btn size="sm" v="ghost" ariaLabel={`Remover ${etapa} da divisão`} onClick={() => { focar.current = partes.length > 1; onChange(partes.filter((_, k) => k !== indice)); }}>Remover</Btn>
      </div>;
    })}
    <p aria-live="polite" className="item-stage-split__note" data-tone={erro ? "danger" : undefined}>{erro}</p>
    <Btn size="sm" v="ghost" onClick={nova}><Ic n="plus"/> Etapa</Btn>
  </fieldset>;
}

// Leitura da divisão que o item herdará da solicitação (mesma regra do pedido:
// etapa principal igual e quantidades das etapas extras ajustadas ao item).
export function StageSplitNote({ item, origem, linhasOrc }) {
  const rateio = item.orcNivel1Id === origem?.orcNivel1Id ? rateioHerdado(origem, item.qtd) : [];
  if (!rateio.length) return null;
  const total = Number(item.qtd);
  return <p className="item-stage-split__note">Etapas: {dividirCentavosPorEtapa({ ...item, rateioEtapas: rateio }, 0).filter(parte => parte.qtd > 0)
    .map(parte => `${linhasOrc.find(linha => linha.id === parte.orcNivel1Id)?.descricao || "Etapa"} ${qtd(parte.qtd)} ${purchaseUnitOf(item)} (${qtd(parte.qtd / total * 100)}%)`).join(" · ")}</p>;
}
