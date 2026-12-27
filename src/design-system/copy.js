// Somente linguagem compartilhada. Textos de negócio pertencem ao módulo.
// Preserve chaves; ao mudar um rótulo operacional, revise ajuda e manual.
export const UI_TEXT = Object.freeze({
  navigation:Object.freeze({skipToContent:"Ir para o conteúdo principal"}),
  companyScope:Object.freeze({label:"Empresa",switching:"Trocando empresa…"}),
  actions:Object.freeze({retry:"Tentar de novo",retrySave:"Tentar salvar novamente",confirm:"Confirmar",cancel:"Cancelar",previous:"Anterior",next:"Próxima"}),
  columns:Object.freeze({title:'Colunas',fields:'Campos visíveis',description:'Campos obrigatórios permanecem marcados. Ocultar não altera registros nem totais.',session:'Sem gravação neste navegador. As escolhas valem apenas nesta sessão.',reset:'Restaurar colunas padrão',done:'Concluir'}),
  feedback:Object.freeze({refreshFailure:({offline=false,protectedEdit=false}={})=>`${offline?"Sem conexão. Reconecte-se e tente atualizar novamente.":"Não foi possível atualizar. Tente novamente."} ${protectedEdit?"A edição protegida foi mantida.":"Os dados exibidos foram mantidos."}`,recordUnavailable:"Registro indisponível",workUnavailable:"Nenhuma obra disponível",loading:"Carregando"}),
  discardEdits:Object.freeze({title:"Descartar o que foi digitado?",description:"As alterações desta janela ainda não foram salvas.",confirmLabel:"Descartar alterações",cancelLabel:"Continuar editando",tone:"danger"}),
  confirmation:Object.freeze({reason:"Motivo",reasonRequired:"Informe o motivo para continuar."}),
  // Escopo de exibição (WorkScopeNote, topo e vazios). Não são valores gravados.
  workScope:Object.freeze({title:"Escopo",focus:"Obra em foco",work:name=>/^obra\b/i.test(name)?name:`Obra ${name}`,allWorks:"Todas as obras",allWorksWithDone:"Todas as obras, inclusive concluídas",company:"Empresa · todas as obras",access:name=>`Seu acesso · obra ${name}`,allAccess:"Todo o seu acesso",noWork:"Nenhuma obra escolhida",follows:"segue a Obra em foco",local:"filtro desta tela; a Obra em foco não muda",notFiltered:"A Obra em foco não filtra esta tela",done:"Concluídas",account:name=>`Conta ${name}`,allAccounts:"Todas as contas",allWithCompany:"Todas as obras e empresa",activeWorks:"Empresa · obras ativas",inCurve:"Na curva"}),
  pagination:Object.freeze({label:"Paginação",page:(current,total)=>`Página ${current} de ${total}`,results:label=>`Resultados de ${label}`,range:(start,end,count,label,singular)=>`${start}–${end} de ${count} ${count===1&&singular?singular:label}`,empty:label=>`Nenhum resultado em ${label}`}),
});

const inteiro = new Intl.NumberFormat("pt-BR", {maximumFractionDigits:0});

// "3 críticas", "1 crítica", "0 críticas". Substitui o "crítica(s)" de texto de sistema.
// Quem precisa de outra frase para o zero (ex.: "nenhuma pendência") decide no módulo.
export const contar = (quantidade, singular, plural) => {
  const n = Number(quantidade) || 0;
  return `${inteiro.format(n)} ${Math.abs(n) === 1 ? singular : plural}`;
};

const umaCasa = new Intl.NumberFormat("pt-BR", {maximumFractionDigits:1});

// Para quantidades fracionadas (dias com meio período): "10,5 dias", "1 dia", "0,5 dia".
// Recebe o NÚMERO, nunca um texto já formatado ("10,5" vira NaN). Singular só para 0,5 e 1.
export const contarDecimal = (quantidade, singular, plural) => {
  const n = Number(quantidade) || 0;
  return `${umaCasa.format(n)} ${Math.abs(n) > 0 && Math.abs(n) <= 1 ? singular : plural}`;
};

// Explicação curta da sigla DRE, para Termo/TermoDica na primeira vez que aparece na tela.
export const DICA_DRE = "Demonstração do Resultado: receitas menos custos e despesas do período.";
