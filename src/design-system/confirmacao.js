// Perguntas de confirmação no padrão da tela, no lugar de window.confirm e
// window.prompt. Ao contrário deles, NÃO param a página: depois do await, leia
// os dados de novo (dispatchCommand(atual => …) ou update(atual => …)).
let abrir = null;

const perguntar = opcoes => new Promise(resolver => {
  // O item que abriu a pergunta recebe o foco de volta.
  abrir({ ...opcoes, resolver, triggerRef: { current: document.activeElement } });
});

const textoSimples = ({ title, description }) => [title, description].filter(Boolean).join("\n\n");

/**
 * @param {{title:string,description?:import("react").ReactNode,confirmLabel?:string,cancelLabel?:string,tone?:"primary"|"danger"}} opcoes
 * @returns {Promise<boolean>}
 */
export async function confirmar(opcoes) {
  if (!abrir) return window.confirm(textoSimples(opcoes));
  return await perguntar(opcoes) !== null;
}

/**
 * Devolve o motivo sem espaços nas pontas, ou "" quando a pessoa desiste.
 * @param {{title:string,description?:import("react").ReactNode,confirmLabel?:string,cancelLabel?:string,tone?:"primary"|"danger",reasonLabel?:string,minReason?:number}} opcoes
 * @returns {Promise<string>}
 */
export async function pedirMotivo(opcoes) {
  if (!abrir) return String(window.prompt(textoSimples(opcoes)) || "").trim();
  return String(await perguntar({ tone: "danger", ...opcoes, requireReason: true }) || "").trim();
}

export const registrarConfirmacao = receber => {
  abrir = receber;
  return () => { if (abrir === receber) abrir = null; };
};
