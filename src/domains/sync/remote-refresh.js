// Busca das alterações salvas por outras pessoas. O sinal de presença informa
// quando os dados da empresa mudaram; a tela só troca a fotografia quando não
// há nada do próprio usuário em andamento, para nunca apagar o que ele digita.

/**
 * @param {{vista?:string|null, recebida?:string|null, ocupado?:boolean}} estado
 *   vista: versão que esta tela já conhece; recebida: versão informada agora;
 *   ocupado: há salvamento pendente, edição protegida ou conferência aberta.
 * @returns {boolean}
 */
export const deveBuscarAlteracoesDeOutros = ({ vista, recebida, ocupado }) =>
  Boolean(vista && recebida && vista !== recebida && !ocupado);
