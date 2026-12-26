import {afterEach,beforeEach,expect,it,vi} from 'vitest';
import {act} from 'react';
import {createRoot} from 'react-dom/client';

vi.mock('../../../api',async importOriginal=>({...await importOriginal(),
  chamarIA:vi.fn(async()=>({ok:false})),
  verificarStatusIA:vi.fn(async()=>({ok:true,configured:false})),
  listarPresencas:vi.fn(async()=>({ok:true,presencas:[]})),
}));
vi.mock('./BasesPrecoAdmin',()=>({default:()=>null}));
vi.mock('./NucleoRelacionalAdmin',()=>({default:()=>null}));
vi.mock('./FinanceiroCanonicoAdmin',()=>({default:()=>null}));
vi.mock('./ClientPortalAccess.jsx',()=>({default:()=>null}));

const {default:CentralAdministrador}=await import('./CentralAdministradorView.jsx');
const {WorkflowContext}=await import('../../../features/workflow/WorkflowNavigation.jsx');

globalThis.IS_REACT_ACT_ENVIRONMENT=true;
let container,root;
beforeEach(()=>{container=document.createElement('div');document.body.append(container);root=createRoot(container);});
afterEach(()=>{act(()=>root.unmount());container.remove();});

const admin={id:'a',nome:'Admin',role:'admin'};
const data=changeLog=>({usuarios:[admin],obras:[],changeLog});
const flush=()=>act(async()=>{await new Promise(resolve=>setTimeout(resolve,0));});
const button=label=>[...container.querySelectorAll('button')].find(b=>b.textContent.includes(label));
const render=async(d,intent=null)=>{await act(async()=>root.render(<WorkflowContext.Provider value={{navigate:null,views:null,intent}}>
  <CentralAdministrador data={d} update={vi.fn()} showToast={vi.fn()} currentUser={admin}/></WorkflowContext.Provider>));await flush();};
const type=(el,value)=>{const setter=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set;setter.call(el,value);el.dispatchEvent(new Event('input',{bubbles:true}));};
const search=()=>{const l=[...container.querySelectorAll('label')].find(x=>x.textContent.trim()==='Pesquisar');return document.getElementById(l.htmlFor);};

it('sem registros e sem filtro: um vazio só, sem falar de filtros, e sem pesquisa, indicador ou botão desabilitado',async()=>{
  await render(data([]));
  const texto=container.textContent;
  expect(container.querySelector('h1').textContent).toBe('Central do administrador');
  expect(texto).toContain('Nenhuma alteração registrada');
  expect(texto).not.toContain('Nenhum resultado em');
  expect(texto).not.toContain('com estes filtros');
  expect(button('Limpar filtros')).toBeUndefined();
  expect(button('Gerar resumo por IA')).toBeUndefined();
  expect(button('Exportar auditoria')).toBeUndefined();
  expect(container.querySelector('dl')).toBeNull();
});

it('com filtro ativo sem resultado: o vazio fala do filtro e Limpar filtros restaura a lista',async()=>{
  await render(data([{id:'l1',at:'2026-12-20T10:00:00',message:'Obra Aurora alterada',operadorId:'a'}]));
  expect(container.textContent).toContain('Obra Aurora alterada');
  await act(async()=>type(search(),'inexistente'));
  expect(container.textContent).toContain('Nenhuma alteração com estes filtros');
  const resumo=button('Gerar resumo por IA');
  expect(resumo.getAttribute('aria-disabled')).toBe('true');
  expect(resumo.getAttribute('data-mrc-role')).toBe('secondary');
  expect(container.textContent).toContain('Não há alterações para resumir ou exportar.');
  const {chamarIA}=await import('../../../api');
  await act(async()=>resumo.click());
  expect(chamarIA).not.toHaveBeenCalled();
  await act(async()=>button('Limpar filtros').click());
  expect(container.textContent).toContain('Obra Aurora alterada');
  expect(container.textContent).not.toContain('com estes filtros');
});

it('o atalho vindo de Ajustes abre Usuários e permissões',async()=>{
  await render(data([]),{tabId:'admin_central',action:'open-users',sequence:1,scope:{}});
  expect(container.querySelector('[aria-current="page"]')?.textContent).toContain('Usuários e permissões');
});

it('sem resposta da IA, o resumo diz que é automático e Tentar com IA troca pelo texto da IA',async()=>{
  const api=await import('../../../api');
  api.verificarStatusIA.mockResolvedValue({ok:true,configured:true});
  await render(data([{id:'l1',at:'2026-12-20T10:00:00',message:'Mudança',operadorId:'a',type:'salary_change'}]));
  await act(async()=>button('Gerar resumo por IA').click());
  expect(container.textContent).toContain('Resumo automático (a IA não respondeu)');
  expect(container.textContent).not.toMatch(/Resumo executivo por IA/i);
  api.chamarIA.mockResolvedValueOnce({ok:true,answer:'Texto da IA.'});
  await act(async()=>button('Tentar com IA').click());
  expect(container.textContent).toContain('Resumo executivo por IA');
  expect(container.textContent).toContain('Texto da IA.');
  expect(button('Tentar com IA')).toBeUndefined();
  api.verificarStatusIA.mockResolvedValue({ok:true,configured:false});
});

it('tipo de evento aparece com nome, e código desconhecido vira Outra alteração',async()=>{
  await render(data([{id:'l1',at:'2026-12-20T10:00:00',message:'A',type:'salary_change'},{id:'l2',at:'2026-12-20T11:00:00',message:'B',type:'xpto_novo'}]));
  const opcoes=[...container.querySelectorAll('option')].map(o=>o.textContent);
  expect(opcoes).toContain('Mudança de salário');
  expect(opcoes).toContain('Outra alteração (xpto novo)');
  expect(container.textContent).not.toMatch(/salary_change|xpto_novo/);
});

it('período invertido mostra o erro no campo Até',async()=>{
  await render(data([{id:'l1',at:'2026-12-20T10:00:00',message:'A'}]));
  const campo=nome=>document.getElementById([...container.querySelectorAll('label')].find(l=>l.textContent.trim()===nome).htmlFor);
  await act(async()=>type(campo('Desde'),'2026-12-20'));
  await act(async()=>type(campo('Até'),'2026-12-01'));
  expect(campo('Até').getAttribute('aria-invalid')).toBe('true');
  expect(container.textContent).toContain('A data final vem antes da inicial.');
});

it('a auditoria exportada traz o tipo e o perfil com o nome da tela, não o código',async()=>{
  const criar=vi.fn(()=>'blob:x');let csv='',arquivo='';
  vi.stubGlobal('Blob',class{constructor(partes){csv=partes.join('');}});
  const original=[URL.createObjectURL,URL.revokeObjectURL];URL.createObjectURL=criar;URL.revokeObjectURL=()=>{};
  const clique=vi.spyOn(HTMLAnchorElement.prototype,'click').mockImplementation(function(){arquivo=this.download;});
  try{
    await render(data([{id:'e',type:'salary_change',message:'Salário alterado',operadorId:'a',at:'2026-12-01T10:00:00'}]));
    await act(async()=>button('Exportar auditoria').click());
  }finally{vi.unstubAllGlobals();clique.mockRestore();[URL.createObjectURL,URL.revokeObjectURL]=original;}
  expect(arquivo).toMatch(/^auditoria-marcell-/);
  expect(csv).toContain('"Mudança de salário"');
  expect(csv).toContain('"Administrador');
  expect(csv).not.toContain('salary_change');
});
