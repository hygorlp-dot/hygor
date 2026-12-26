import { useEffect } from "react";

// Marca a região com rolagem lateral quando há conteúdo escondido à esquerda ou à direita,
// para a borda esmaecida avisar que dá para rolar (crítica de 25/12/2026: "Prontu…" cortado sem sinal).
// Usado pelas abas de fluxo (FlowTabs) e por regiões com a classe .mrc-scroll-edges.
/** @param {{current: HTMLElement | null}} ref @param {unknown[]} [deps] */
export function useScrollEdges(ref,deps=[]){
  useEffect(()=>{
    const faixa=ref.current;
    if(!faixa)return undefined;
    const marcar=()=>{
      faixa.toggleAttribute("data-more-start",faixa.scrollLeft>1);
      faixa.toggleAttribute("data-more-end",faixa.scrollLeft+faixa.clientWidth<faixa.scrollWidth-1);
    };
    marcar();
    faixa.addEventListener("scroll",marcar,{passive:true});
    // Observa a faixa e cada item: rótulo ou contador que muda de largura também reavalia as bordas.
    const observador=typeof ResizeObserver==="undefined"?null:new ResizeObserver(marcar);
    observador?.observe(faixa);
    [...faixa.children].forEach(item=>observador?.observe(item));
    return()=>{faixa.removeEventListener("scroll",marcar);observador?.disconnect();};
  },deps);
}
