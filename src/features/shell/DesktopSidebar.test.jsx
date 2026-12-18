import {afterEach,beforeEach,expect,it,vi} from 'vitest';
import {act} from 'react';
import {createRoot} from 'react-dom/client';
import {DesktopSidebar} from './DesktopSidebar.jsx';
import {ThemeProvider} from '../../design-system/theme/ThemeProvider.jsx';

globalThis.IS_REACT_ACT_ENVIRONMENT=true;
let container,root;
beforeEach(()=>{container=document.createElement('div');document.body.append(container);root=createRoot(container);});
afterEach(()=>{act(()=>root.unmount());container.remove();});

const props=over=>({
  SIDEBAR_W:240,sidebarResizing:false,sidebarCompacta:false,setSidebarCompacta:vi.fn(),setBuscaAberta:vi.fn(),
  visibleGroups:[{id:'eng_grp',label:'Engenharia',icon:'building',color:'#336699',tabs:['obras','orc']}],
  gruposAbertos:{eng_grp:true},groupBadge:{},activeGroup:{id:'eng_grp'},setGruposAbertos:vi.fn(),toggleGrupo:vi.fn(),
  tab:'orc',tabBadge:{},irPara:vi.fn(),obrasMenuEngenharia:[{id:'o1',name:'Obra Aurora'}],obraAberta:null,
  currentUser:{id:'a',nome:'Admin',role:'admin'},trocarDeUsuario:vi.fn(),sairDoSistema:vi.fn(),
  sidebarWidth:240,setSidebarWidth:vi.fn(),setSidebarResizing:vi.fn(),...over,
});
const render=async p=>act(async()=>root.render(<ThemeProvider><DesktopSidebar {...p}/></ThemeProvider>));
const botao=texto=>[...container.querySelectorAll('button')].find(b=>b.textContent.includes(texto));

it('marca a aba atual e navega para a aba e para a obra clicadas',async()=>{
  const p=props();
  await render(p);
  expect(botao('Orçamento').getAttribute('aria-current')).toBe('page');
  expect(botao('Obras').getAttribute('aria-current')).toBeNull();
  await act(async()=>botao('Obras').click());
  expect(p.irPara).toHaveBeenCalledWith('obras');
  await act(async()=>botao('Obra Aurora').click());
  expect(p.irPara).toHaveBeenCalledWith('obras','o1');
});

it('o grupo fechado não mostra suas abas e abre pelo cabeçalho',async()=>{
  const p=props({gruposAbertos:{}});
  await render(p);
  expect(botao('Orçamento')).toBeUndefined();
  await act(async()=>botao('Engenharia').click());
  expect(p.toggleGrupo).toHaveBeenCalledWith('eng_grp');
});
