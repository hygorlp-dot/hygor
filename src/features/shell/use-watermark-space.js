import { useEffect } from "react";

/**
 * A marca d'água só aparece onde há área livre: o fim do conteúdo, mais uma
 * folga, precisa ficar acima do topo do emblema, e a página não pode rolar.
 * Assim ela nunca fica atrás de tabelas, indicadores ou cartões e não soma altura.
 * @param {{conteudoFim:number, alturaJanela:number, alturaMarca:number, folga:number, rola:boolean}} medidas
 */
export function temAreaLivreParaMarca({ conteudoFim, alturaJanela, alturaMarca, folga, rola }) {
  if (rola || !(alturaMarca > 0)) return false;
  return conteudoFim + folga <= alturaJanela - alturaMarca - folga;
}

const px = valor => Number.parseFloat(valor) || 0;

/**
 * Mede a área de trabalho e marca `data-watermark="livre"` ou `"ocupada"` na <main>.
 * O CSS do tema (vidro-erp.css) só mostra o emblema com "livre". O atributo vai
 * direto no elemento, sem novo render do app.
 * @param {string} mainId
 * @param {unknown} chave muda quando a tela muda (aba, obra)
 */
export function useWatermarkSpace(mainId, chave) {
  useEffect(() => {
    const main = document.getElementById(mainId);
    if (!main || typeof ResizeObserver === "undefined") return undefined;
    let quadro = 0;
    const medir = () => {
      cancelAnimationFrame(quadro);
      quadro = requestAnimationFrame(() => {
        const marca = getComputedStyle(main, "::after");
        const alturaMarca = px(marca.height);
        const conteudoFim = [...main.children].reduce((fim, filho) => Math.max(fim, filho.getBoundingClientRect().bottom), main.getBoundingClientRect().top);
        const rola = document.documentElement.scrollHeight > window.innerHeight + 1;
        const livre = temAreaLivreParaMarca({ conteudoFim, alturaJanela:window.innerHeight, alturaMarca, folga:px(marca.bottom), rola });
        main.dataset.watermark = livre ? "livre" : "ocupada";
      });
    };
    const observador = new ResizeObserver(medir);
    observador.observe(main);
    for (const filho of main.children) observador.observe(filho);
    const filhos = new MutationObserver(() => { for (const filho of main.children) observador.observe(filho); medir(); });
    filhos.observe(main, { childList:true });
    window.addEventListener("resize", medir);
    medir();
    return () => { cancelAnimationFrame(quadro); observador.disconnect(); filhos.disconnect(); window.removeEventListener("resize", medir); };
  }, [mainId, chave]);
}
