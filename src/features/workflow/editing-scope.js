const editors=new Set();
// `unsaved` (valor ou função): a tela tem alterações que se perdem ao sair dela; a navegação pergunta antes.
export function registerWorkspaceEditor(unsaved=false){
  const editor={unsaved};editors.add(editor);return ()=>editors.delete(editor);
}
export const hasWorkspaceEditor=()=>editors.size>0;
export const hasUnsavedScreen=()=>[...editors].some(editor=>typeof editor.unsaved==="function"?editor.unsaved():editor.unsaved);
